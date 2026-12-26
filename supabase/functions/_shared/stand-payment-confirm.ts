// Staff confirmation of stand payments made outside the card flow (EcoCash,
// bank deposit, ZikiMall). The buyer can only ask for a review here; a sale
// becomes paid solely through ConfirmStore.confirmByStaff.

import { dueNowCentsForStand, formatUsd, quoteFromOffer } from "./stand-pricing.ts";
import { SalesError, type SalesApplication } from "./stand-sales-service.ts";
import {
  COMMAND_HELP,
  PAYMENT_METHOD_LABELS,
  TWILIO_WHATSAPP_FROM,
  amountMatchesDue,
  confirmerByEmail,
  confirmerByPhone,
  isPaymentMethod,
  normalizePhone,
  parseAmountCents,
  parseStaffCommand,
  staffNotificationPhones,
  type PaymentConfirmer,
  type PaymentMethod,
  type TwilioCredentials,
} from "./stand-payment-staff.ts";

export type ConfirmationChannel = "portal" | "whatsapp" | "customer";
export type ConfirmationAction = "proof_sent" | "confirm" | "reject" | "denied" | "mismatch" | "duplicate";

export interface ConfirmationRow {
  applicationId: string | null;
  standNumber: string | null;
  channel: ConfirmationChannel;
  action: ConfirmationAction;
  actorUserId: string | null;
  actorPhone: string | null;
  actorName: string | null;
  amountCents: number | null;
  method: PaymentMethod | null;
  reference: string | null;
  note: string | null;
  messageSid: string | null;
  createdAt?: string;
}

export interface StaffConfirmInput {
  applicationId: string;
  amountCents: number;
  method: PaymentMethod | null;
  reference: string | null;
  channel: "portal" | "whatsapp";
  actorUserId: string | null;
  actorPhone: string | null;
  actorName: string | null;
  messageSid: string | null;
}

/** "applied", "already_confirmed", "duplicate", "mismatch", "not_awaiting" or "not_applied:<why>". */
export type StaffConfirmResult = string;

export interface ConfirmStore {
  getApplication(id: string): Promise<SalesApplication | null>;
  applicationsForStand(standNumber: string): Promise<SalesApplication[]>;
  /** Sales with a submitted offer that are not paid yet. */
  listAwaitingPayment(): Promise<SalesApplication[]>;
  listConfirmations(applicationIds: string[]): Promise<ConfirmationRow[]>;
  findConfirmationBySid(messageSid: string): Promise<ConfirmationRow | null>;
  /** "duplicate" when the same MessageSid, or a second proof_sent for the sale, already exists. */
  insertConfirmation(row: ConfirmationRow): Promise<"inserted" | "duplicate">;
  /** The only call that can mark a sale paid. */
  confirmByStaff(input: StaffConfirmInput): Promise<StaffConfirmResult>;
  isStaff(userId: string): Promise<boolean>;
}

export interface StaffUser {
  id: string;
  email: string | null;
}

export type NotifyStaff = (input: { name: string; standNumber: string; amount: string; method: string }) => Promise<void>;

function blankRow(patch: Partial<ConfirmationRow> & Pick<ConfirmationRow, "channel" | "action">): ConfirmationRow {
  return {
    applicationId: null,
    standNumber: null,
    actorUserId: null,
    actorPhone: null,
    actorName: null,
    amountCents: null,
    method: null,
    reference: null,
    note: null,
    messageSid: null,
    ...patch,
  };
}

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/** Buyer tapped "I have sent my proof of payment". Saved once per sale; never changes the stage. */
export async function recordProofSent(
  store: ConfirmStore,
  notify: NotifyStaff,
  app: SalesApplication,
  method: unknown,
): Promise<{ recorded: boolean; alreadyRecorded: boolean; stage: SalesApplication["stage"] }> {
  if (app.stage === "paid") return { recorded: false, alreadyRecorded: false, stage: app.stage };
  if (!app.offer || app.stage !== "offer") throw new SalesError(409, "Complete the offer form first.", "offer_required");
  if (!isPaymentMethod(method)) throw new SalesError(400, "Choose how you paid.", "method_required");
  const dueCents = quoteFromOffer(app.offer)?.dueNowCents ?? dueNowCentsForStand(app.standNumber);
  const outcome = await store.insertConfirmation(
    blankRow({
      channel: "customer",
      action: "proof_sent",
      applicationId: app.id,
      standNumber: app.standNumber,
      amountCents: dueCents,
      method,
      actorName: app.fullName,
    }),
  );
  if (outcome === "duplicate") return { recorded: false, alreadyRecorded: true, stage: app.stage };
  try {
    await notify({ name: app.fullName, standNumber: app.standNumber, amount: formatUsd(dueCents), method: PAYMENT_METHOD_LABELS[method] });
  } catch (error) {
    console.error("[stand-payment] staff notification failed", error instanceof Error ? error.message : "unknown");
  }
  return { recorded: true, alreadyRecorded: false, stage: app.stage };
}

export interface PendingSaleRow {
  applicationId: string;
  standNumber: string;
  fullName: string;
  amountDueCents: number;
  proofSentAt: string | null;
  method: PaymentMethod | null;
  rejectedNote: string | null;
  rejectedAt: string | null;
  rejectedBy: string | null;
}

async function requireStaff(store: ConfirmStore, user: StaffUser): Promise<void> {
  if (!(await store.isStaff(user.id))) throw new SalesError(403, "This page is for LakeCity staff.", "not_staff");
}

export async function pendingForStaff(store: ConfirmStore, user: StaffUser, list?: readonly PaymentConfirmer[]): Promise<{ canConfirm: boolean; rows: PendingSaleRow[] }> {
  await requireStaff(store, user);
  const apps = await store.listAwaitingPayment();
  const history = apps.length ? await store.listConfirmations(apps.map((app) => app.id)) : [];
  const rows = apps.map((app): PendingSaleRow => {
    const own = history.filter((row) => row.applicationId === app.id);
    const proof = own.find((row) => row.action === "proof_sent") ?? null;
    const reject = own
      .filter((row) => row.action === "reject")
      .sort((a, b) => String(b.createdAt ?? "").localeCompare(String(a.createdAt ?? "")))[0] ?? null;
    return {
      applicationId: app.id,
      standNumber: app.standNumber,
      fullName: app.fullName,
      amountDueCents: quoteFromOffer(app.offer)?.dueNowCents ?? dueNowCentsForStand(app.standNumber),
      proofSentAt: proof?.createdAt ?? null,
      method: proof?.method ?? null,
      rejectedNote: reject?.note ?? null,
      rejectedAt: reject?.createdAt ?? null,
      rejectedBy: reject?.actorName ?? null,
    };
  });
  // Buyers who said they sent proof come first, oldest request first.
  rows.sort((a, b) => {
    if (Boolean(a.proofSentAt) !== Boolean(b.proofSentAt)) return a.proofSentAt ? -1 : 1;
    return String(a.proofSentAt ?? "").localeCompare(String(b.proofSentAt ?? "")) || a.standNumber.localeCompare(b.standNumber);
  });
  return { canConfirm: Boolean(confirmerByEmail(user.email, list)), rows };
}

async function requireConfirmer(
  store: ConfirmStore,
  user: StaffUser,
  attempted: { applicationId: string; verb: "confirm" | "reject" },
  list?: readonly PaymentConfirmer[],
): Promise<PaymentConfirmer> {
  await requireStaff(store, user);
  const confirmer = confirmerByEmail(user.email, list);
  if (confirmer) return confirmer;
  const app = await store.getApplication(attempted.applicationId).catch(() => null);
  await store
    .insertConfirmation(
      blankRow({
        channel: "portal",
        action: "denied",
        applicationId: app?.id ?? null,
        standNumber: app?.standNumber ?? null,
        actorUserId: user.id,
        actorName: user.email,
        note: `Tried to ${attempted.verb} without being a payment confirmer.`,
      }),
    )
    .catch(() => undefined);
  throw new SalesError(403, "Only payment confirmers can confirm", "not_confirmer");
}

export type ConfirmOutcome =
  | { result: "confirmed"; standNumber: string }
  | { result: "already_confirmed"; standNumber: string }
  | { result: "mismatch"; standNumber: string; amountDueCents: number }
  | { result: "not_awaiting"; standNumber: string }
  | { result: "failed"; standNumber: string; reason: string };

async function confirmSale(store: ConfirmStore, app: SalesApplication, input: Omit<StaffConfirmInput, "applicationId">): Promise<ConfirmOutcome> {
  const audit = (action: ConfirmationAction, note: string) =>
    store
      .insertConfirmation(
        blankRow({
          channel: input.channel,
          action,
          applicationId: app.id,
          standNumber: app.standNumber,
          actorUserId: input.actorUserId,
          actorPhone: input.actorPhone,
          actorName: input.actorName,
          amountCents: input.amountCents,
          method: input.method,
          reference: input.reference,
          note,
          messageSid: input.messageSid,
        }),
      )
      .catch(() => "duplicate" as const);

  if (app.stage === "paid") {
    await audit("duplicate", "Already confirmed.");
    return { result: "already_confirmed", standNumber: app.standNumber };
  }
  if (!app.offer || app.stage !== "offer") {
    await audit("mismatch", "The buyer has not submitted an offer.");
    return { result: "not_awaiting", standNumber: app.standNumber };
  }
  const expectedDue = quoteFromOffer(app.offer)?.dueNowCents ?? dueNowCentsForStand(app.standNumber);
  if (!amountMatchesDue(input.amountCents, expectedDue)) {
    await audit("mismatch", `Amount ${formatUsd(input.amountCents)} is not the amount due ${formatUsd(expectedDue)}.`);
    return { result: "mismatch", standNumber: app.standNumber, amountDueCents: expectedDue };
  }

  const outcome = await store.confirmByStaff({ ...input, applicationId: app.id });
  if (outcome === "applied") return { result: "confirmed", standNumber: app.standNumber };
  if (outcome === "already_confirmed" || outcome === "duplicate") {
    await audit("duplicate", "Already confirmed.");
    return { result: "already_confirmed", standNumber: app.standNumber };
  }
  if (outcome === "mismatch") {
    await audit("mismatch", "Amount is not the amount due.");
    return { result: "mismatch", standNumber: app.standNumber, amountDueCents: expectedDue };
  }
  await audit("mismatch", `Not applied: ${outcome}`.slice(0, 200));
  return outcome === "not_awaiting"
    ? { result: "not_awaiting", standNumber: app.standNumber }
    : { result: "failed", standNumber: app.standNumber, reason: outcome };
}

export async function confirmFromPortal(
  store: ConfirmStore,
  user: StaffUser,
  body: { applicationId?: unknown; amount?: unknown; method?: unknown; reference?: unknown },
  list?: readonly PaymentConfirmer[],
): Promise<ConfirmOutcome> {
  const applicationId = cleanText(body.applicationId, 64);
  const confirmer = await requireConfirmer(store, user, { applicationId, verb: "confirm" }, list);
  const amountCents = parseAmountCents(typeof body.amount === "number" ? body.amount : cleanText(body.amount, 32));
  const reference = cleanText(body.reference, 120);
  if (amountCents === null) throw new SalesError(400, "Enter the amount received.", "amount_required");
  if (!isPaymentMethod(body.method)) throw new SalesError(400, "Choose how the payment was made.", "method_required");
  if (!reference) throw new SalesError(400, "Enter the payment reference.", "reference_required");
  const app = await store.getApplication(applicationId);
  if (!app) throw new SalesError(404, "That sale could not be found.", "not_found");
  return confirmSale(store, app, {
    amountCents,
    method: body.method,
    reference,
    channel: "portal",
    actorUserId: user.id,
    actorPhone: null,
    actorName: confirmer.name,
    messageSid: null,
  });
}

export async function rejectFromPortal(
  store: ConfirmStore,
  user: StaffUser,
  body: { applicationId?: unknown; note?: unknown },
  list?: readonly PaymentConfirmer[],
): Promise<{ result: "rejected" | "already_confirmed"; standNumber: string }> {
  const applicationId = cleanText(body.applicationId, 64);
  const confirmer = await requireConfirmer(store, user, { applicationId, verb: "reject" }, list);
  const note = cleanText(body.note, 500);
  if (!note) throw new SalesError(400, "Add a note saying why.", "note_required");
  const app = await store.getApplication(applicationId);
  if (!app) throw new SalesError(404, "That sale could not be found.", "not_found");
  if (app.stage === "paid") return { result: "already_confirmed", standNumber: app.standNumber };
  await store.insertConfirmation(
    blankRow({ channel: "portal", action: "reject", applicationId: app.id, standNumber: app.standNumber, actorUserId: user.id, actorName: confirmer.name, note }),
  );
  return { result: "rejected", standNumber: app.standNumber };
}

/** The sale a WhatsApp command means: the one unpaid offer for that stand, preferring the buyer who sent proof. */
async function saleForStand(store: ConfirmStore, standNumber: string): Promise<{ app: SalesApplication | null; method: PaymentMethod | null; problem: string | null }> {
  const all = await store.applicationsForStand(standNumber);
  const paid = all.find((app) => app.stage === "paid") ?? null;
  const waiting = all.filter((app) => app.stage === "offer" && app.offer);
  if (!waiting.length) return { app: paid, method: null, problem: paid ? null : `No buyer is waiting to pay for stand ${standNumber}.` };
  const history = await store.listConfirmations(waiting.map((app) => app.id));
  const proofs = history.filter((row) => row.action === "proof_sent");
  const withProof = waiting.filter((app) => proofs.some((row) => row.applicationId === app.id));
  const candidates = withProof.length ? withProof : waiting;
  if (candidates.length > 1) {
    return { app: null, method: null, problem: `More than one buyer is waiting on stand ${standNumber}. Please confirm this one on the staff page.` };
  }
  const app = candidates[0];
  return { app, method: proofs.find((row) => row.applicationId === app.id)?.method ?? null, problem: null };
}

export interface WhatsAppResult {
  /** Text for the TwiML reply. null means stay silent. */
  reply: string | null;
  /** True when a listed confirmer sent a CONFIRM or REJECT command, valid or not. */
  handled: boolean;
  outcome: "confirmed" | "rejected" | "already_confirmed" | "mismatch" | "denied" | "duplicate" | "invalid" | "ignored" | "failed";
}

export async function handleStaffWhatsApp(
  store: ConfirmStore,
  message: { from: string; body: string; messageSid: string },
  list?: readonly PaymentConfirmer[],
): Promise<WhatsAppResult> {
  const command = parseStaffCommand(message.body);
  const confirmer = confirmerByPhone(message.from, list);
  const phone = normalizePhone(message.from) || null;
  const sid = message.messageSid.trim() || null;

  if (!confirmer) {
    // Customers and strangers also write to this number. Nothing changes for them,
    // and only an attempted command is kept on record.
    if (command.kind === "none") return { reply: null, handled: false, outcome: "ignored" };
    await store
      .insertConfirmation(
        blankRow({
          channel: "whatsapp",
          action: "denied",
          standNumber: "standNumber" in command ? command.standNumber : null,
          actorPhone: phone,
          note: `Not on the confirmer list; tried ${command.kind === "invalid" ? command.verb : command.kind}.`,
          messageSid: sid,
        }),
      )
      .catch(() => undefined);
    return { reply: null, handled: false, outcome: "denied" };
  }

  if (command.kind === "none") {
    // Ordinary chat from a confirmer is left alone; only "help" gets the command reminder.
    const asksHelp = /^(help|\?)$/i.test(message.body.trim());
    return { reply: asksHelp ? COMMAND_HELP : null, handled: asksHelp, outcome: "ignored" };
  }
  if (command.kind === "invalid") return { reply: `${command.problem} ${COMMAND_HELP}`, handled: true, outcome: "invalid" };

  if (sid && (await store.findConfirmationBySid(sid))) {
    return { reply: `That message was already processed for stand ${command.standNumber}.`, handled: true, outcome: "duplicate" };
  }

  const found = await saleForStand(store, command.standNumber);
  if (!found.app) return { reply: found.problem ?? `No buyer is waiting to pay for stand ${command.standNumber}.`, handled: true, outcome: "failed" };
  const app = found.app;

  if (command.kind === "reject") {
    if (app.stage === "paid") return { reply: `Stand ${app.standNumber} is already confirmed as paid.`, handled: true, outcome: "already_confirmed" };
    const saved = await store.insertConfirmation(
      blankRow({ channel: "whatsapp", action: "reject", applicationId: app.id, standNumber: app.standNumber, actorPhone: phone, actorName: confirmer.name, note: command.reason, messageSid: sid }),
    );
    if (saved === "duplicate") return { reply: `That message was already processed for stand ${app.standNumber}.`, handled: true, outcome: "duplicate" };
    return { reply: `Noted: payment for stand ${app.standNumber} not received. It stays pending.`, handled: true, outcome: "rejected" };
  }

  const outcome = await confirmSale(store, app, {
    amountCents: command.amountCents,
    method: found.method,
    reference: command.reference,
    channel: "whatsapp",
    actorUserId: null,
    actorPhone: phone,
    actorName: confirmer.name,
    messageSid: sid,
  });
  switch (outcome.result) {
    case "confirmed":
      return { reply: `Confirmed: stand ${app.standNumber}, ${formatUsd(command.amountCents)}. The buyer's welcome page and agreement are now unlocked.`, handled: true, outcome: "confirmed" };
    case "already_confirmed":
      return { reply: `Stand ${app.standNumber} is already confirmed as paid. Nothing was changed.`, handled: true, outcome: "already_confirmed" };
    case "mismatch":
      return { reply: `Not confirmed: ${formatUsd(command.amountCents)} is not the amount due for stand ${app.standNumber} (${formatUsd(outcome.amountDueCents)}).`, handled: true, outcome: "mismatch" };
    default:
      return { reply: `Not confirmed: stand ${app.standNumber} could not be marked paid. Please check the staff page.`, handled: true, outcome: "failed" };
  }
}

/** Sends the Meta-approved review template to each listed confirmer. Without a template it sends nothing. */
export function createStaffNotifier(input: {
  credentials: TwilioCredentials | null;
  contentSid: string | null | undefined;
  fetchImpl?: typeof fetch;
  recipients?: string[];
}): NotifyStaff {
  return async (details) => {
    const contentSid = (input.contentSid ?? "").trim();
    if (!contentSid) {
      console.log("[stand-payment] template not configured");
      return;
    }
    if (!input.credentials) {
      console.log("[stand-payment] Twilio credentials not configured");
      return;
    }
    const send = input.fetchImpl ?? fetch;
    const { accountSid, authToken } = input.credentials;
    for (const phone of input.recipients ?? staffNotificationPhones()) {
      try {
        const res = await send(`https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`, {
          method: "POST",
          headers: {
            Authorization: `Basic ${btoa(`${accountSid}:${authToken}`)}`,
            "Content-Type": "application/x-www-form-urlencoded",
          },
          body: new URLSearchParams({
            To: `whatsapp:${phone}`,
            From: TWILIO_WHATSAPP_FROM,
            ContentSid: contentSid,
            ContentVariables: JSON.stringify({ "1": details.name, "2": details.standNumber, "3": details.amount, "4": details.method }),
          }).toString(),
        });
        if (!res.ok) console.error("[stand-payment] staff notification rejected", res.status);
        await res.text().catch(() => "");
      } catch (error) {
        console.error("[stand-payment] staff notification failed", error instanceof Error ? error.message : "unknown");
      }
    }
  };
}

/** Passes an unhandled incoming message on, re-signed for the target address. Never awaited by the reply. */
export async function forwardUnhandled(input: {
  targetUrl: string;
  params: Record<string, string>;
  authToken: string;
  sign: (authToken: string, url: string, params: Record<string, string>) => Promise<string>;
  fetchImpl?: typeof fetch;
}): Promise<number | null> {
  try {
    const res = await (input.fetchImpl ?? fetch)(input.targetUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "X-Twilio-Signature": await input.sign(input.authToken, input.targetUrl, input.params),
      },
      body: new URLSearchParams(input.params).toString(),
    });
    await res.text().catch(() => "");
    console.log("[stand-payment] forwarded unhandled message", res.status);
    return res.status;
  } catch (error) {
    console.error("[stand-payment] forward failed", error instanceof Error ? error.message : "unknown");
    return null;
  }
}
