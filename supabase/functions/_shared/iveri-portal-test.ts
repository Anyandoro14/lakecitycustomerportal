// iVeri TEST-only USD 1.00 card run for the acquirer's final test cards.
// Fail-closed: only the hard-coded application below, and only while its email is on the
// reserved test domain. This path never marks a sale paid and never sends anything.
// Never log the application id secret, the shared secret or a card number.

export const PORTAL_CARD_TEST_APPLICATION_IDS = new Set(["ddf73f1c-01fc-4532-952d-f0be81315c1a"]);
export const PORTAL_CARD_TEST_EMAIL_DOMAIN = "standledger-test.invalid";
export const PORTAL_CARD_TEST_AMOUNT_CENTS = 100;
export const PORTAL_CARD_TEST_CURRENCY = "USD";
export const PORTAL_CARD_TEST_DEFAULT_ORIGIN = "https://lakecity.standledger.io";

const PREVIEW_ORIGIN = /^https:\/\/[a-z0-9-]+--390f55c7-fa80-4e15-ad44-2a1d88871df8\.lovable\.app$/;
const PROJECT_ORIGIN = /^https:\/\/390f55c7-fa80-4e15-ad44-2a1d88871df8\.lovableproject\.com$/;

export function isPortalCardTestApplication(app: { id?: unknown; email?: unknown } | null | undefined): boolean {
  if (!app || typeof app.id !== "string" || typeof app.email !== "string") return false;
  if (!PORTAL_CARD_TEST_APPLICATION_IDS.has(app.id)) return false;
  return app.email.trim().toLowerCase().endsWith(`@${PORTAL_CARD_TEST_EMAIL_DOMAIN}`);
}

/** First 6 and last 4 digits kept; anything shorter than 10 digits is fully hidden. */
export function maskPan(raw: unknown): string {
  const digits = String(raw ?? "").replace(/\D/g, "");
  if (digits.length < 10) return "******";
  return `${digits.slice(0, 6)}${"*".repeat(digits.length - 10)}${digits.slice(-4)}`;
}

export function safeReturnOrigin(raw: unknown): string {
  const value = typeof raw === "string" ? raw : "";
  if (value === PORTAL_CARD_TEST_DEFAULT_ORIGIN || PREVIEW_ORIGIN.test(value) || PROJECT_ORIGIN.test(value)) return value;
  return PORTAL_CARD_TEST_DEFAULT_ORIGIN;
}

export function portalCardTestDescription(standNumber: string): string {
  return `LakeCity iVeri TEST - stand ${standNumber} - USD 1.00 (no real money)`;
}

export type PortalTestVerdict = "approved_test" | "declined_test" | "trylater_test" | "error_test";

export interface PortalTestRun {
  reference: string;
  applicationId: string;
  standNumber: string;
  amountCents: number;
  currency: string;
  environment: string;
  nonce: string;
  returnOrigin: string | null;
  createdAt: string | null;
  returnKind: string | null;
  postedStatus: string | null;
  postedDescription: string | null;
  postedAuthCode: string | null;
  postedMerchantReference: string | null;
  postedTrace: string | null;
  postedTransactionIndex: string | null;
  postedBankReference: string | null;
  postedTransactionDate: string | null;
  postedMaskedPan: string | null;
  nonceMatched: boolean | null;
  returnedAt: string | null;
  aiStatus: string | null;
  aiDescription: string | null;
  aiAuthCode: string | null;
  aiMerchantReference: string | null;
  aiTransactionIndex: string | null;
  aiBankReference: string | null;
  aiTransactionDate: string | null;
  aiAmountCents: number | null;
  aiCurrency: string | null;
  aiCheckedAt: string | null;
  verdict: string | null;
}

export type PortalTestReturnUpdate = Pick<
  PortalTestRun,
  | "returnKind" | "postedStatus" | "postedDescription" | "postedAuthCode" | "postedMerchantReference" | "postedTrace"
  | "postedTransactionIndex" | "postedBankReference" | "postedTransactionDate" | "postedMaskedPan" | "nonceMatched"
  | "returnedAt" | "aiStatus" | "aiDescription" | "aiAuthCode" | "aiMerchantReference" | "aiTransactionIndex"
  | "aiBankReference" | "aiTransactionDate" | "aiAmountCents" | "aiCurrency" | "aiCheckedAt" | "verdict"
> & { aiFields: Record<string, string> | null };

export interface PortalTestRunStore {
  insert(run: { reference: string; applicationId: string; standNumber: string; nonce: string; returnOrigin: string }): Promise<void>;
  get(reference: string): Promise<PortalTestRun | null>;
  recordReturn(reference: string, update: PortalTestReturnUpdate): Promise<void>;
}

/** What the buyer's browser may see. No nonce and no raw gateway fields. */
export function safeRunView(run: PortalTestRun) {
  const { nonce: _nonce, applicationId: _applicationId, returnOrigin: _returnOrigin, ...safe } = run;
  return safe;
}

const clip = (value: string | null | undefined, max = 200): string | null => {
  const text = (value ?? "").trim();
  return text ? text.slice(0, max) : null;
};

/** Reads posted names case-insensitively (iVeri echoes them in UPPERCASE). */
export function lowerCaseFields(entries: Iterable<[string, string]>): Map<string, string> {
  const map = new Map<string, string>();
  for (const [name, value] of entries) {
    const key = name.trim().toLowerCase();
    if (key && !map.has(key)) map.set(key, value);
  }
  return map;
}

/** Keeps only the listed posted fields. Everything else iVeri posts is dropped. */
export function pickPostedFields(fields: Map<string, string>, nonce: string) {
  const get = (name: string) => clip(fields.get(name.toLowerCase()));
  const pan = fields.get("ecom_payment_card_number");
  const postedNonce = fields.get("lc_nonce");
  return {
    postedStatus: get("LITE_PAYMENT_CARD_STATUS"),
    postedDescription: get("LITE_RESULT_DESCRIPTION"),
    postedAuthCode: get("LITE_ORDER_AUTHORISATIONCODE"),
    postedMerchantReference: get("MERCHANTREFERENCE"),
    postedTrace: get("LITE_MERCHANT_TRACE"),
    postedTransactionIndex: get("LITE_TRANSACTIONINDEX"),
    postedBankReference: get("LITE_BANKREFERENCE"),
    postedTransactionDate: get("LITE_TRANSACTIONDATE"),
    postedMaskedPan: pan == null || pan.trim() === "" ? null : maskPan(pan),
    nonceMatched: postedNonce == null ? null : postedNonce.trim() === nonce,
  };
}

function decode(value: string): string {
  return value.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").trim();
}

/** `<input name value>` pairs from an AuthoriseInfo page. */
export function parseInputPairs(html: string): Map<string, string> {
  const pairs: Array<[string, string]> = [];
  for (const tag of html.match(/<input\b[^>]*>/gi) ?? []) {
    const name = /\bname\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    const value = /\bvalue\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(tag);
    if (name) pairs.push([decode(name[1] ?? name[2] ?? ""), decode(value ? value[1] ?? value[2] ?? "" : "")]);
  }
  return lowerCaseFields(pairs);
}

const DROPPED_KEY = /applicationid|token|secret|password|cvv|cvc|expdate|expiry|pin\b/i;
const CARD_NUMBER_KEY = /card_?number|cardnumber|(^|_)pan$/i;

/** AuthoriseInfo fields for the record: application id removed, card numbers masked. */
export function safeAuthoriseInfoFields(fields: Map<string, string>): Record<string, string> {
  const out: Record<string, string> = {};
  let count = 0;
  for (const [key, value] of fields) {
    if (DROPPED_KEY.test(key)) continue;
    if (count++ >= 60) break;
    out[key.slice(0, 80)] = CARD_NUMBER_KEY.test(key) ? maskPan(value) : value.slice(0, 300);
  }
  return out;
}

export function authoriseInfoSummary(fields: Map<string, string>) {
  const get = (name: string) => clip(fields.get(name.toLowerCase()));
  const amount = get("Lite_Order_Amount");
  return {
    aiStatus: get("Lite_Payment_Card_Status"),
    aiDescription: get("Lite_Result_Description"),
    aiAuthCode: get("Lite_Order_AuthorisationCode"),
    aiMerchantReference: get("MerchantReference") ?? get("Ecom_ConsumerOrderID"),
    aiTransactionIndex: get("Lite_TransactionIndex"),
    aiBankReference: get("Lite_BankReference"),
    aiTransactionDate: get("Lite_TransactionDate"),
    aiAmountCents: amount && /^\d{1,9}$/.test(amount) ? Number(amount) : null,
    aiCurrency: get("Lite_Currency_AlphaCode")?.toUpperCase() ?? null,
  };
}

/** Approved only when the bank's own answer says status 0, 100 cents, USD and our reference. */
export function portalTestVerdict(input: {
  kind: string;
  reference: string;
  postedStatus: string | null;
  aiStatus: string | null;
  aiAmountCents: number | null;
  aiCurrency: string | null;
  aiMerchantReference: string | null;
}): PortalTestVerdict {
  if (input.aiStatus === "0") {
    const exact =
      input.aiAmountCents === PORTAL_CARD_TEST_AMOUNT_CENTS &&
      input.aiCurrency === PORTAL_CARD_TEST_CURRENCY &&
      input.aiMerchantReference === input.reference;
    return exact ? "approved_test" : "error_test";
  }
  const status = input.aiStatus ?? input.postedStatus;
  if (input.kind === "trylater" || status === "9") return "trylater_test";
  if (input.kind === "error") return "error_test";
  if (input.aiStatus === null && input.kind === "success") return "error_test";
  return "declined_test";
}
