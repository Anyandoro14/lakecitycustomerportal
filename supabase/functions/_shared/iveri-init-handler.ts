// Decides what iveri-init answers. Card pay is closed for every customer: the start, check and
// simulate actions always refuse. Only the three test-* actions can reach the iVeri TEST gateway,
// and only for the allowlisted test application (see iveri-portal-test.ts).
import { buildLiteForm, iveriConfigFromEnv, newMerchantReference, newNonce } from "./iveri.ts";
import {
  PORTAL_CARD_TEST_AMOUNT_CENTS,
  PORTAL_CARD_TEST_CURRENCY,
  type PortalTestRunStore,
  isPortalCardTestApplication,
  portalCardTestDescription,
  safeReturnOrigin,
  safeRunView,
} from "./iveri-portal-test.ts";

export interface IveriInitDeps {
  env: (key: string) => string | undefined;
  /** Throws (403) when the application link is not valid. */
  requireBuyer(applicationId: string, accessToken: string): Promise<{ id: string; email: string; standNumber: string }>;
  runs: PortalTestRunStore;
  /** Public URL of the iveri-portal-test-return function. */
  testReturnUrl: string;
}

export interface IveriInitReply {
  status: number;
  body: Record<string, unknown>;
}

export const IVERI_OFF_REPLY: IveriInitReply = {
  status: 503,
  body: { error: "Card payments are not available yet. Please try again later or contact LakeCity Accounts.", code: "iveri_off" },
};

const NOT_ALLOWED: IveriInitReply = { status: 403, body: { error: "The card test is not available for this application.", code: "card_test_not_allowed" } };
const TEST_ACTIONS = new Set(["test-status", "test-start", "test-result"]);

export async function handleIveriInit(body: Record<string, unknown>, deps: () => IveriInitDeps | Promise<IveriInitDeps>): Promise<IveriInitReply> {
  const action = typeof body.action === "string" ? body.action : "";
  if (!TEST_ACTIONS.has(action)) return IVERI_OFF_REPLY;

  const d = await deps();
  const app = await d.requireBuyer(String(body.applicationId ?? ""), String(body.accessToken ?? ""));
  const config = iveriConfigFromEnv(d.env);
  const allowed = !("disabled" in config) && isPortalCardTestApplication(app);

  if (action === "test-status") {
    if (!allowed) return { status: 200, body: { enabled: false } };
    return { status: 200, body: { enabled: true, amountCents: PORTAL_CARD_TEST_AMOUNT_CENTS, currency: PORTAL_CARD_TEST_CURRENCY, environment: "test" } };
  }
  if (!allowed || "disabled" in config) return NOT_ALLOWED;

  if (action === "test-start") {
    const reference = newMerchantReference(app.standNumber);
    const nonce = newNonce();
    await d.runs.insert({ reference, applicationId: app.id, standNumber: app.standNumber, nonce, returnOrigin: safeReturnOrigin(body.returnOrigin) });
    const form = await buildLiteForm({
      config,
      amountCents: PORTAL_CARD_TEST_AMOUNT_CENTS,
      testAmountCents: PORTAL_CARD_TEST_AMOUNT_CENTS,
      email: app.email,
      reference,
      nonce,
      description: portalCardTestDescription(app.standNumber),
      returnUrl: d.testReturnUrl,
    });
    return { status: 200, body: { reference, action: form.action, fields: form.fields, amountCents: PORTAL_CARD_TEST_AMOUNT_CENTS, environment: "test" } };
  }

  const run = await d.runs.get(String(body.reference ?? "").slice(0, 20));
  if (!run || run.applicationId !== app.id) return { status: 404, body: { error: "We couldn't find this test run.", code: "not_found" } };
  return { status: 200, body: { run: safeRunView(run) } };
}
