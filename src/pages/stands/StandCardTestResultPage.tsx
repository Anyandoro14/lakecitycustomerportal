import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { WIZARD_BACKDROPS, WizardFrame } from "@/components/stand-sales/WizardFrame";
import { standSalesApi } from "@/lib/stand-sales/api";
import { readStandSession } from "@/lib/stand-sales/session";

/** Evidence timestamps are shown in UTC exactly as stored, not in the viewer's timezone. */
function utc(value: string | null | undefined) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : `${date.toISOString().slice(0, 19).replace("T", " ")} UTC`;
}

export default function StandCardTestResultPage() {
  const { standNumber = "" } = useParams();
  const [search] = useSearchParams();
  const reference = (search.get("ref") ?? "").slice(0, 20);
  const session = readStandSession();
  const allowed = Boolean(session) && session?.standNumber === standNumber && Boolean(reference);

  const query = useQuery({
    queryKey: ["iveri-card-test-result", session?.applicationId, reference],
    enabled: allowed,
    retry: false,
    queryFn: () => standSalesApi.cardTestResult(session!.applicationId, session!.accessToken, reference),
  });
  const run = query.data?.run;

  const rows: Array<[string, string, string | null | undefined]> = run
    ? [
        ["Merchant reference", "test-ref", run.reference],
        ["Verdict", "test-verdict", run.verdict],
        ["Posted status", "test-posted-status", run.postedStatus],
        ["Posted description", "test-posted-description", run.postedDescription],
        ["Authorisation code", "test-auth-code", run.aiAuthCode ?? run.postedAuthCode],
        ["Transaction index", "test-transaction-index", run.aiTransactionIndex ?? run.postedTransactionIndex],
        ["Bank reference", "test-bank-reference", run.aiBankReference ?? run.postedBankReference],
        ["Card number (masked)", "test-masked-pan", run.postedMaskedPan],
        ["Returned (UTC)", "test-returned-utc", utc(run.returnedAt)],
        ["Bank check status", "test-ai-status", run.aiStatus],
        ["Bank check description", "test-ai-description", run.aiDescription],
        ["Bank checked (UTC)", "test-ai-checked-utc", utc(run.aiCheckedAt)],
      ]
    : [];

  return (
    <WizardFrame step={2} backdrop={WIZARD_BACKDROPS.pay}>
      <div className="mx-auto max-w-2xl space-y-5">
        <p role="status" data-testid="card-test-banner" className="rounded-xl border border-[var(--lc-gold)] bg-[rgba(221,162,60,0.12)] p-4 font-semibold text-[var(--lc-cream)]">
          iVeri TEST environment — no money moved
        </p>
        {allowed && query.isLoading && <Loader2 className="h-6 w-6 animate-spin text-[var(--lc-gold-top)]" aria-label="Loading test result" />}
        {(!allowed || query.isError || (query.isSuccess && !run)) && (
          <p data-testid="card-test-not-available" className="text-[var(--lc-soft)]">Not available</p>
        )}
        {run && (
          <section className="lc-glass p-6 sm:p-8" aria-labelledby="card-test-result">
            <h1 id="card-test-result" className="font-display text-3xl">Card test result</h1>
            <p className="mt-1 text-sm text-[var(--lc-soft)]">Stand {standNumber}. This test does not pay for the stand.</p>
            <table className="mt-5 w-full text-left text-sm">
              <tbody>
                {rows.map(([label, testId, value]) => (
                  <tr key={testId} className="border-t border-[rgba(250,248,245,0.12)]">
                    <th scope="row" className="w-1/2 py-2 pr-4 font-normal text-[var(--lc-soft)]">{label}</th>
                    <td className="break-all py-2 text-[var(--lc-cream)]" data-testid={testId}>{value || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}
        <Link className="inline-block text-sm text-[var(--lc-soft)] underline" to={`/stands/${standNumber}/pay`}>Back to payment</Link>
      </div>
    </WizardFrame>
  );
}
