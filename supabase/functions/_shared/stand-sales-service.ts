// Stand-sales orchestration shared by the edge functions and the local tests.
// No Deno imports. Customer emails are queued, never delivered from here.

import { buildStoredOffer, documentOwnedBy, idFileError, validateOfferRecord } from "./offer-validation.ts";
import { writeKumvuraOfferToPrimarySheet } from "./kumvura-inventory-sheets.ts";
import { kumvuraCustomerFromWizardApplication } from "./kumvura-sheet-customer.ts";
import { agreementFromReservation } from "./sale-agreement-record.ts";
import { offerMismatches, type OfferMatchInput } from "./offer-match.ts";
import { matchesSoldPurchaser, PURCHASER_MISMATCH, type PurchaserIdentity } from "./sold-purchaser-gate.ts";
import type { KumvuraSheetRow } from "./kumvura-inventory-sheets.ts";
import { renderStandSalesEmail } from "./stand-sales-email.ts";
import { DUE_NOW_CENTS, VAT_NOTE, bandOf, priceBands, quoteBalance, standPriceCents } from "./stand-pricing.ts";
import {
  bracedApplicationId,
  buildLiteForm,
  isHold,
  isStaffAttention,
  newMerchantReference,
  newNonce,
  parseAuthoriseInfo,
  processIveriReturn,
  recheckAllAttempts,
  reviewBeforeStart,
  summariseChecks,
  type ApplyPaymentInput,
  type ApplyStatus,
  type AuthoriseInfo,
  type IveriConfig,
  type IveriReturnDeps,
  type IveriReturnOutcome,
  type PaymentAttempt,
} from "./iveri.ts";

export class SalesError extends Error {
  status: number;
  code: string;
  outcome?: IveriReturnOutcome;
  constructor(status: number, message: string, code: string, outcome?: IveriReturnOutcome) {
    super(message);
    this.status = status;
    this.code = code;
    this.outcome = outcome;
  }
}

export interface SalesApplication {
  id: string;
  standNumber: string;
  standInventoryId: string;
  fullName: string;
  email: string;
  phone: string;
  stage: "contact" | "offer" | "paid";
  offer: Record<string, unknown> | null;
  wizardDraft: Record<string, unknown> | null;
  paidAt: string | null;
  paymentReference: string | null;
  paymentAmountCents: number | null;
  portalUserId: string | null;
  accessTokenHash: string;
  /** Present only once the pending agreement_status column exists. */
  agreementStatus?: string | null;
}

export interface StandListing {
  standNumber: string;
  phase: string | null;
  landUse: string | null;
  sizeSqm: number | null;
  priceCents: number | null;
  band: "A" | "B" | "C" | null;
  available: boolean;
  status: string | null;
}

export interface StaffQueueRow {
  reference: string;
  standNumber: string;
  status: string;
  cardStatus: number | null;
  createdAt: string;
  held: boolean;
  canDismiss: boolean;
}

export interface SalesStore {
  readPrimaryStand(standNumber: string): Promise<KumvuraSheetRow | null>;
  listStands(): Promise<StandListing[]>;
  standByNumber(standNumber: string): Promise<{ id: string; standNumber: string; available: boolean; sizeSqm: number | null } | null>;
  insertApplication(row: {
    standInventoryId: string;
    standNumber: string;
    fullName: string;
    email: string;
    phone: string;
    accessTokenHash: string;
  }): Promise<SalesApplication>;
  /** One database row. Never reads or synchronizes the inventory sheets. */
  standForStart(standNumber: string): Promise<{ id: string; standNumber: string; available: boolean; status: string | null } | null>;
  findOpenContact(standNumber: string, email: string): Promise<SalesApplication | null>;
  reuseContact(id: string, patch: { fullName: string; phone: string; accessTokenHash: string }): Promise<void>;
  applicationForPortalUser?(userId: string): Promise<SalesApplication | null>;
  getApplication(id: string): Promise<SalesApplication | null>;
  applicationsForStand?(standNumber: string): Promise<SalesApplication[]>;
  saveOffer(id: string, offer: Record<string, unknown>, submittedAt: string): Promise<void>;
  saveWizardDraft(id: string, draft: Record<string, unknown>, contact?: { fullName: string; email: string; phone: string }): Promise<void>;
  clearWizardDraft(id: string): Promise<void>;
  createSignedIdUpload(path: string): Promise<{ signedUrl: string; token: string; path: string }>;
  listAttempts(applicationId: string): Promise<PaymentAttempt[]>;
  getAttempt(reference: string): Promise<PaymentAttempt | null>;
  holdReason(reference: string): Promise<string | null>;
  insertAttempt(row: { reference: string; applicationId: string; standNumber: string; nonce: string }): Promise<void>;
  markAttempt(reference: string, status: PaymentAttempt["status"], cardStatus: number | null): Promise<void>;
  applyPayment(input: ApplyPaymentInput): Promise<ApplyStatus>;
  queueEmail(applicationId: string, template: string, to: string, subject: string, html: string): Promise<void>;
  listStaffQueue(nowMs: number): Promise<StaffQueueRow[]>;
  dismissAttempt(reference: string, staffUserId: string): Promise<PaymentAttempt | null>;
  profileForStand(standNumber: string): Promise<{ id: string } | null>;
  createPortalUser(input: { email: string; password: string; fullName: string; phone: string; standNumber: string }): Promise<string>;
  setPortalUser(applicationId: string, userId: string): Promise<void>;
  isStaff(userId: string): Promise<boolean>;
}

export async function sha256Hex(value: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export function newAccessToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function requireBuyer(store: SalesStore, applicationId: string, accessToken: string): Promise<SalesApplication> {
  const app = await store.getApplication(applicationId);
  const hash = await sha256Hex(accessToken);
  if (!app || hash !== app.accessTokenHash) throw new SalesError(403, "This application link is not valid.", "forbidden");
  return app;
}

function depsFor(store: SalesStore, config: IveriConfig, authorise: (reference: string) => Promise<AuthoriseInfo>): IveriReturnDeps {
  return {
    getAttempt: (reference) => store.getAttempt(reference),
    holdReason: (reference) => store.holdReason(reference),
    authoriseInfo: authorise,
    applyPayment: (input) => store.applyPayment(input),
    markAttempt: (reference, status, cardStatus) => store.markAttempt(reference, status, cardStatus),
    emailFor: (attempt) => {
      return renderStandSalesEmail({
        template: "payment_thank_you",
        to: "",
        standNumber: attempt.standNumber,
        fullName: "",
        amountCents: DUE_NOW_CENTS,
        reference: attempt.reference,
      });
    },
    source: config.simulations ? "mock-iveri" : "iveri",
  };
}

async function authoriseFromGateway(config: IveriConfig, reference: string, fetchImpl: typeof fetch): Promise<AuthoriseInfo> {
  const res = await fetchImpl(config.authoriseInfoUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      Lite_Merchant_ApplicationId: bracedApplicationId(config.applicationId),
      Lite_Merchant_Trace: reference,
    }).toString(),
  });
  if (!res.ok) throw new Error("AuthoriseInfo unavailable");
  return parseAuthoriseInfo(await res.text());
}

function withBuyerEmail(store: SalesStore, config: IveriConfig, authorise: (reference: string) => Promise<AuthoriseInfo>, app: SalesApplication): IveriReturnDeps {
  const deps = depsFor(store, config, authorise);
  deps.emailFor = (attempt) =>
    renderStandSalesEmail({
      template: "payment_thank_you",
      to: app.email,
      standNumber: attempt.standNumber,
      fullName: app.fullName,
      amountCents: DUE_NOW_CENTS,
      reference: attempt.reference,
    });
  return deps;
}

export async function startCardPayment(input: {
  store: SalesStore;
  config: IveriConfig;
  applicationId: string;
  accessToken: string;
  returnUrl: string;
  fetchImpl?: typeof fetch;
  authoriseInfo?: (reference: string) => Promise<AuthoriseInfo>;
}) {
  const app = await requireBuyer(input.store, input.applicationId, input.accessToken);
  if (app.stage === "paid") throw new SalesError(409, "This application has already been paid.", "already_paid");
  if (!app.offer || app.stage !== "offer") throw new SalesError(409, "Complete the offer form first.", "offer_required");
  const stand = await input.store.standByNumber(app.standNumber);
  if (!stand?.available) throw new SalesError(409, "Sorry, this stand is no longer available.", "stand_unavailable");
  const attempts = await input.store.listAttempts(app.id);
  const authorise = input.authoriseInfo ?? ((reference: string) => authoriseFromGateway(input.config, reference, input.fetchImpl ?? fetch));
  const deps = withBuyerEmail(input.store, input.config, authorise, app);
  const review = await reviewBeforeStart(deps, attempts);
  if (review.kind === "stop") {
    if (review.code === "already_approved") {
      return { alreadyApproved: true, outcome: review.outcome, amountCents: DUE_NOW_CENTS, simulationAllowed: input.config.simulations, vatNote: VAT_NOTE };
    }
    throw new SalesError(review.status, review.outcome.message, review.code, review.outcome);
  }
  const reference = newMerchantReference(app.standNumber);
  const nonce = newNonce();
  await input.store.insertAttempt({ reference, applicationId: app.id, standNumber: app.standNumber, nonce });
  const form = await buildLiteForm({
    config: input.config,
    amountCents: DUE_NOW_CENTS,
    email: app.email,
    reference,
    nonce,
    description: `LakeCity stand ${app.standNumber}: down payment and legal fee`,
    returnUrl: input.returnUrl,
  });
  return {
    reference,
    amountCents: DUE_NOW_CENTS,
    action: form.action,
    fields: form.fields,
    simulationAllowed: input.config.simulations,
    vatNote: VAT_NOTE,
  };
}

export async function checkCardPayments(input: {
  store: SalesStore;
  config: IveriConfig;
  applicationId: string;
  accessToken: string;
  fetchImpl?: typeof fetch;
  authoriseInfo?: (reference: string) => Promise<AuthoriseInfo>;
}) {
  const app = await requireBuyer(input.store, input.applicationId, input.accessToken);
  const attempts = await input.store.listAttempts(app.id);
  if (attempts.length === 0) throw new SalesError(404, "There is no card payment to check yet.", "no_attempt");
  const authorise = input.authoriseInfo ?? ((reference: string) => authoriseFromGateway(input.config, reference, input.fetchImpl ?? fetch));
  const deps = withBuyerEmail(input.store, input.config, authorise, app);
  const outcomes = await recheckAllAttempts(deps, attempts);
  const summary = summariseChecks(outcomes);
  if (!summary) throw new SalesError(404, "There is no card payment to check yet.", "no_attempt");
  return { ...summary, stage: (await input.store.getApplication(app.id))?.stage ?? app.stage, checked: outcomes.length };
}

export async function handleGatewayReturn(input: {
  store: SalesStore;
  config: IveriConfig;
  reference: string;
  kind?: string;
  fetchImpl?: typeof fetch;
  authoriseInfo?: (reference: string) => Promise<AuthoriseInfo>;
}) {
  const attempt = await input.store.getAttempt(input.reference);
  if (!attempt) return null;
  const app = await input.store.getApplication(attempt.applicationId);
  if (!app) return null;
  const authorise = input.authoriseInfo ?? ((reference: string) => authoriseFromGateway(input.config, reference, input.fetchImpl ?? fetch));
  const deps = withBuyerEmail(input.store, input.config, authorise, app);
  return processIveriReturn(deps, { reference: input.reference, kind: input.kind });
}

export async function sweepOpenAttempts(input: {
  store: SalesStore;
  config: IveriConfig;
  fetchImpl?: typeof fetch;
  listOpen: () => Promise<PaymentAttempt[]>;
}) {
  const open = await input.listOpen();
  let checked = 0;
  for (const attempt of open) {
    const app = await input.store.getApplication(attempt.applicationId);
    if (!app) continue;
    const deps = withBuyerEmail(
      input.store,
      input.config,
      (reference) => authoriseFromGateway(input.config, reference, input.fetchImpl ?? fetch),
      app,
    );
    await processIveriReturn(deps, { reference: attempt.reference });
    checked += 1;
  }
  return { checked };
}

export function validateContact(input: { fullName: string; email: string; phone: string }) {
  const errors: Record<string, string> = {};
  if (input.fullName.trim().length < 3) errors.fullName = "Enter your full name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) errors.email = "Enter a valid email.";
  const digits = input.phone.replace(/\D/g, "");
  if (digits.length < 9) errors.phone = "Enter a phone number we can use for verification.";
  return errors;
}

export function validateOffer(input: Record<string, unknown>, fullName: string) {
  return validateOfferRecord(input, fullName);
}

/** Start answers from the database only; the sheet sync stays on the listing and payment paths. */
export async function createApplication(store: SalesStore, input: { standNumber: string; fullName: string; email: string; phone: string }) {
  const errors = validateContact(input);
  if (Object.keys(errors).length) throw new SalesError(400, Object.values(errors)[0], "invalid_contact");
  const stand = await store.standForStart(String(input.standNumber ?? "").trim());
  if (!stand) throw new SalesError(404, "That stand is not in this campaign.", "stand_missing");
  if (!stand.available) {
    const sold = (stand.status ?? "").trim().toLowerCase() === "sold";
    throw new SalesError(sold ? 200 : 409, sold ? PURCHASER_MISMATCH : "Sorry, this stand is no longer available.", "stand_unavailable");
  }
  const accessToken = newAccessToken();
  const accessTokenHash = await sha256Hex(accessToken);
  const fullName = input.fullName.trim(), email = input.email.trim(), phone = input.phone.trim();
  // A retry by the same email continues its unfinished contact row instead of adding another.
  const open = await store.findOpenContact(stand.standNumber, email);
  if (open) {
    await store.reuseContact(open.id, { fullName, phone, accessTokenHash });
    return { applicationId: open.id, accessToken, standNumber: open.standNumber };
  }
  const app = await store.insertApplication({ standInventoryId: stand.id, standNumber: stand.standNumber, fullName, email, phone, accessTokenHash });
  return { applicationId: app.id, accessToken, standNumber: app.standNumber };
}

/** The agreement is released only for a paid application whose retyped offer matches exactly. */
export async function matchOfferForAgreement(store: SalesStore, input: { applicationId: string; accessToken: string; match?: Partial<OfferMatchInput> }) {
  const app = await requireBuyer(store, input.applicationId, input.accessToken);
  if (app.stage !== "paid") throw new SalesError(409, "Your payment has not been confirmed yet.", "not_paid");
  const mismatches = offerMismatches(app.offer, input.match);
  return mismatches.length ? { mismatches } : { mismatches, agreement: agreementFromReservation(app) };
}

/** Signed-in portal view: status always, the document only once paid. */
export async function portalAgreement(store: SalesStore, userId: string) {
  const app = await store.applicationForPortalUser?.(userId) ?? null;
  if (!app) return { found: false as const };
  const paid = app.stage === "paid";
  return { found: true as const, standNumber: app.standNumber, stage: app.stage, agreementStatus: app.agreementStatus ?? null, agreement: paid ? agreementFromReservation(app) : null };
}

/** Sold resume is read-only and never calls start, even when a browser has an old session. */
export async function resumeSoldPurchaser(store: SalesStore, input: PurchaserIdentity & { standNumber: string; match?: Partial<OfferMatchInput> }) {
  const standNumber = String(input.standNumber ?? "").trim();
  const primary = await store.readPrimaryStand(standNumber);
  const status = primary?.statusRaw.trim().toLowerCase();
  if (status === "available") return { kind: "new-buyer" as const };
  if (!primary || status !== "sold") {
    return { error: "Sorry, this stand is no longer available.", code: "stand_unavailable" };
  }
  if (!matchesSoldPurchaser(primary.customerCells, input)) {
    return { error: PURCHASER_MISMATCH, code: "purchaser_mismatch" };
  }
  const [firstName, surname, idNumber, phone, email, address] = primary.customerCells;
  // Read only after primary identity verification. Do not mint tokens or use listing sync.
  const candidates = await store.applicationsForStand?.(standNumber) ?? [];
  const matching = candidates.filter((app) => {
    const customer = kumvuraCustomerFromWizardApplication(app);
    if (app.standNumber !== standNumber || !customer) return false;
    // Stored offers have a full name, not separate given-name/surname fields.
    const normalizeName = (value: string) => value.trim().toLowerCase().replace(/\s+/g, " ");
    if (normalizeName(`${customer.firstName} ${customer.surname}`) !== normalizeName(`${firstName} ${surname}`)) return false;
    return matchesSoldPurchaser(primary.customerCells, { ...customer, firstName, surname });
  });
  // Multiple reservations must not select an arbitrary buyer quote.
  const reservation = matching.length === 1 ? matching[0] : null;
  // Printing needs a confirmed payment and an exact retype of the saved offer.
  const paid = reservation?.stage === "paid";
  const mismatches = paid && input.match ? offerMismatches(reservation.offer, input.match) : null;
  return { kind: "agreement" as const, mismatches: mismatches?.length ? mismatches : undefined, purchaser: { standNumber, firstName, surname, idNumber, phone, email, address, sizeSqm: primary.areaSqm, paid,
    ...(reservation && mismatches && mismatches.length === 0 ? { agreement: agreementFromReservation(reservation) } : {}),
  } };
}

export async function submitOffer(store: SalesStore, input: { applicationId: string; accessToken: string; offer: Record<string, unknown> }) {
  const app = await requireBuyer(store, input.applicationId, input.accessToken);
  if (app.stage === "paid") throw new SalesError(409, "The offer can no longer be changed.", "already_paid");
  const errors = validateOffer(input.offer, app.fullName);
  if (Object.keys(errors).length) throw new SalesError(400, Object.values(errors)[0], "invalid_offer");
  const submittedAt = new Date().toISOString();
  const offer = buildStoredOffer(input.offer, app.fullName, submittedAt);
  // Capture the server quote once; rendering never recalculates a saved offer.
  const existingQuote = app.offer?.quote;
  if (existingQuote) offer.quote = existingQuote;
  else {
    const stand = await store.standByNumber(app.standNumber);
    if (stand?.sizeSqm && stand.sizeSqm > 0) {
      const quote = quoteBalance(stand.sizeSqm);
      offer.quote = { ...quote, sizeSqm: stand.sizeSqm, depositCents: quote.downCents, lastInstalmentCents: quote.finalMonthlyCents, dueDay: 5, quotedAt: submittedAt };
    }
  }
  const people = Array.isArray(offer.people) ? offer.people as Array<{ idDocument?: { storagePath?: string } | null }> : [];
  people.forEach((person, index) => {
    const path = person.idDocument?.storagePath ?? "";
    if (!documentOwnedBy(app.id, index + 1, path)) {
      throw new SalesError(400, `Add a photo of the ID or passport for person ${index + 1}.`, "invalid_offer");
    }
  });
  await store.saveOffer(app.id, offer, submittedAt);
  const customer = kumvuraCustomerFromWizardApplication({ ...app, offer });
  if (customer) {
    try {
      await writeKumvuraOfferToPrimarySheet(app.standNumber, customer);
    } catch (sheetError) {
      console.error(
        "[stand-sales] Kumvura primary sheet offer update failed",
        sheetError instanceof Error ? sheetError.message : "unknown",
      );
    }
  }
  const email = renderStandSalesEmail({ template: "offer_completed", to: app.email, standNumber: app.standNumber, fullName: app.fullName });
  await store.queueEmail(app.id, email.template, email.to, email.subject, email.html);
  return { ok: true };
}

export async function saveWizardDraft(store: SalesStore, input: { applicationId: string; accessToken: string; draft: Record<string, unknown>; contact?: { fullName?: string; email?: string; phone?: string } }) {
  const app = await requireBuyer(store, input.applicationId, input.accessToken);
  if (app.stage === "paid") {
    await store.clearWizardDraft(app.id);
    return { ok: true, cleared: true };
  }
  const contact = input.contact;
  const named = contact?.fullName && contact.email && contact.phone
    ? { fullName: contact.fullName.trim(), email: contact.email.trim(), phone: contact.phone.trim() }
    : undefined;
  await store.saveWizardDraft(app.id, input.draft ?? {}, named && Object.keys(validateContact(named)).length === 0 ? named : undefined);
  return { ok: true, cleared: false };
}

export async function prepareIdUpload(store: SalesStore, input: { applicationId: string; accessToken: string; personIndex: number; fileName: string; contentType: string; byteSize: number }) {
  const app = await requireBuyer(store, input.applicationId, input.accessToken);
  if (app.stage === "paid") throw new SalesError(409, "The offer can no longer be changed.", "already_paid");
  const personIndex = Number(input.personIndex);
  if (!Number.isInteger(personIndex) || personIndex < 1 || personIndex > 4) {
    throw new SalesError(400, "An offer can include at most 4 people.", "invalid_offer");
  }
  const problem = idFileError(String(input.fileName ?? ""), String(input.contentType ?? ""), Number(input.byteSize));
  if (problem) throw new SalesError(400, problem, "invalid_file");
  const path = `${app.id}/person-${personIndex}/${crypto.randomUUID()}`;
  const signed = await store.createSignedIdUpload(path);
  return { path: signed.path || path, token: signed.token, signedUrl: signed.signedUrl };
}

export async function createPortalLogin(store: SalesStore, input: { applicationId: string; accessToken: string; standNumber: string; password: string }) {
  const app = await requireBuyer(store, input.applicationId, input.accessToken);
  if (app.stage !== "paid") throw new SalesError(409, "Your payment has not been confirmed yet.", "not_paid");
  if (input.standNumber.trim() !== app.standNumber) throw new SalesError(403, "The stand number does not match this application.", "stand_mismatch");
  if (input.password.length < 8) throw new SalesError(400, "Use a password of at least 8 characters.", "weak_password");
  if (app.portalUserId) return { ok: true, already: true };
  const existing = await store.profileForStand(app.standNumber);
  if (existing) throw new SalesError(409, "This stand already has a portal login. Sign in with your stand number and password.", "login_exists");
  const userId = await store.createPortalUser({
    email: app.email,
    password: input.password,
    fullName: app.fullName,
    phone: app.phone,
    standNumber: app.standNumber,
  });
  await store.setPortalUser(app.id, userId);
  const email = renderStandSalesEmail({ template: "portal_ready", to: app.email, standNumber: app.standNumber, fullName: app.fullName });
  await store.queueEmail(app.id, email.template, email.to, email.subject, email.html);
  return { ok: true, already: false };
}

export async function recheckAttempt(store: SalesStore, config: IveriConfig, attempt: PaymentAttempt) {
  const app = await store.getApplication(attempt.applicationId);
  if (!app) throw new SalesError(404, "That payment attempt cannot be dismissed.", "not_found");
  const deps = withBuyerEmail(store, config, (reference) => authoriseFromGateway(config, reference, fetch), app);
  return processIveriReturn(deps, { reference: attempt.reference });
}

export async function dismissForStaff(
  store: SalesStore,
  staffUserId: string,
  reference: string,
  recheck: (attempt: PaymentAttempt) => Promise<IveriReturnOutcome>,
) {
  if (!(await store.isStaff(staffUserId))) throw new SalesError(403, "Staff access is required.", "not_staff");
  const current = await store.getAttempt(reference);
  if (!current || current.status === "approved" || current.dismissedAt) {
    throw new SalesError(404, "That payment attempt cannot be dismissed.", "not_found");
  }
  if (!isHold(current)) {
    const outcome = await recheck(current);
    if (outcome.cardStatus === 0 || outcome.result === "approved" || outcome.result === "second_charge") {
      throw new SalesError(409, "The bank approved this attempt. It is now held for Accounts. Dismiss it again only if you mean to release that hold.", "payment_held");
    }
    if (outcome.result === "pending") {
      throw new SalesError(409, "We couldn't confirm this attempt with the bank, so it was left in place.", "recheck_unavailable");
    }
  }
  const attempt = await store.dismissAttempt(reference, staffUserId);
  if (!attempt) throw new SalesError(404, "That payment attempt cannot be dismissed.", "not_found");
  return { ok: true, reference: attempt.reference, status: attempt.status };
}

export async function queueForStaff(store: SalesStore, staffUserId: string) {
  if (!(await store.isStaff(staffUserId))) throw new SalesError(403, "Staff access is required.", "not_staff");
  return store.listStaffQueue(Date.now());
}

export function decorateStands(
  rows: Array<{
    standNumber: string;
    phase: string | null;
    landUse: string | null;
    sizeSqm: number | null;
    status: string | null;
    wizardSaleStatus: string | null;
    paid: boolean;
    /** When set, Kumvura Google Sheet column K (source workbook) is authoritative for availability. */
    sheetAvailable?: boolean | null;
  }>,
): StandListing[] {
  const prices = rows.filter((r) => r.sizeSqm && r.sizeSqm > 0).map((r) => standPriceCents(r.sizeSqm!));
  const bands = priceBands(prices);
  return rows.map((row) => {
    const priceCents = row.sizeSqm && row.sizeSqm > 0 ? standPriceCents(row.sizeSqm) : null;
    const official = (row.status ?? "").trim().toLowerCase();
    const marketable = official === "available";
    const wizardFree = !row.wizardSaleStatus || row.wizardSaleStatus === "available";
    const sheetDriven = row.sheetAvailable === true || row.sheetAvailable === false;
    return {
      standNumber: row.standNumber,
      phase: row.phase,
      landUse: row.landUse,
      sizeSqm: row.sizeSqm,
      priceCents,
      band: priceCents !== null && bands ? bandOf(priceCents, bands) : null,
      available: sheetDriven ? row.sheetAvailable === true : marketable && wizardFree && !row.paid,
      status: row.status,
    };
  });
}

export function staffRowFromAttempt(attempt: PaymentAttempt, nowMs: number): StaffQueueRow | null {
  if (!isStaffAttention(attempt, nowMs)) return null;
  const held = attempt.status === "error" && attempt.cardStatus === 0 && !attempt.dismissedAt;
  return {
    reference: attempt.reference,
    standNumber: attempt.standNumber,
    status: attempt.status,
    cardStatus: attempt.cardStatus,
    createdAt: attempt.createdAt,
    held,
    canDismiss: attempt.status !== "approved",
  };
}

export type { IveriConfig, IveriReturnOutcome, PaymentAttempt };
