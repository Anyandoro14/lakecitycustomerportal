import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { standSalesApi, type ApplicationView } from "@/lib/stand-sales/api";
import {
  downloadOfferLetter,
  isTestRecord,
  offerLetterInputFrom,
  previewOfferLetterInput,
} from "@/lib/stand-sales/offer-letter/from-application";

/**
 * "Download your Offer to Purchase (PDF)": the locked Offer to Purchase letter, filled from the buyer's offer and
 * the stand's inventory row. Shown once the offer step is done. The PDF is made in the browser; nothing is emailed.
 */
export function OfferLetterDownload(props: { application?: ApplicationView | null; preview?: boolean; standNumber: string }) {
  const { application, preview, standNumber } = props;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasOffer = Boolean(application?.offer);
  const testRecord = application ? isTestRecord([application.fullName, application.email]) : false;
  if (!preview && (!application || !hasOffer || testRecord)) return null;

  async function download() {
    setBusy(true);
    setError(null);
    try {
      if (preview || !application) {
        await downloadOfferLetter(previewOfferLetterInput(standNumber));
        return;
      }
      const { stands } = await standSalesApi.listStands();
      const stand = stands.find((row) => row.standNumber === application.standNumber) ?? null;
      const ready = offerLetterInputFrom(application, stand);
      if ("reason" in ready) {
        setError(ready.reason === "no-stand" ? "We couldn't load this stand's details. Please try again." : "Your Offer to Purchase isn't ready yet.");
        return;
      }
      if ("input" in ready) await downloadOfferLetter(ready.input);
    } catch {
      setError("We couldn't make the PDF. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="text-left" data-testid="offer-letter-download">
      <Button type="button" variant="outline" className="lc-btn-outline h-auto min-h-11 w-full whitespace-normal px-4 py-2 sm:w-auto" onClick={() => void download()} disabled={busy}>
        {busy ? <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin" aria-hidden /> : <FileDown className="mr-2 h-4 w-4 shrink-0" aria-hidden />}
        Download your Offer to Purchase (PDF)
      </Button>
      <p className="mt-2 text-xs text-[var(--lc-soft)]">Your offer with the stand, price and payment terms. Fill in the blank lines, sign it and keep a copy.</p>
      {error && <p className="mt-2 text-sm text-[var(--lc-cream)]" role="alert">{error}</p>}
    </div>
  );
}
