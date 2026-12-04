import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AmbientVideo } from "@/components/stand-sales/AmbientVideo";
import { WIZARD_BACKDROPS, WizardFrame } from "@/components/stand-sales/WizardFrame";
import { standSalesApi, type StandCard } from "@/lib/stand-sales/api";
import { formatMoney } from "@/lib/stand-sales/money";
import { readStandSession, saveStandSession } from "@/lib/stand-sales/session";

export default function StandDetailPage() {
  const { standNumber = "" } = useParams();
  const navigate = useNavigate();
  const [stand, setStand] = useState<StandCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<"contact" | "offer">("contact");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [idNumber, setIdNumber] = useState("");
  const [address, setAddress] = useState("");
  const [nextOfKin, setNextOfKin] = useState("");
  const [signature, setSignature] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    standSalesApi.listStands().then((res) => {
      if (cancelled) return;
      setStand(res.stands.find((item) => item.standNumber === standNumber) ?? null);
      setLoading(false);
    }).catch((err) => {
      if (!cancelled) {
        setError(err instanceof Error ? err.message : "Could not load this stand.");
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [standNumber]);

  async function saveContact(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      const started = await standSalesApi.start({ standNumber, fullName, email, phone });
      saveStandSession(started);
      setStep("offer");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not start your application.");
    } finally {
      setBusy(false);
    }
  }

  async function saveOffer(event: React.FormEvent) {
    event.preventDefault();
    const session = readStandSession();
    if (!session || session.standNumber !== standNumber) {
      setFormError("Start with your contact details.");
      setStep("contact");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await standSalesApi.submitOffer(session.applicationId, session.accessToken, { idNumber, address, nextOfKin, signature, accepted });
      navigate(`/stands/${standNumber}/pay`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save the offer.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <WizardFrame step={step === "contact" ? 0 : 1} backdrop={WIZARD_BACKDROPS.offer}>
      <Link to="/stands" className="text-sm text-[var(--lc-soft)] hover:text-[var(--lc-cream)]">← All stands</Link>
      {loading && <Loader2 className="mt-8 h-6 w-6 animate-spin text-[var(--lc-gold-top)]" aria-label="Loading stand" />}
      {error && <p className="mt-8">{error}</p>}
      {!loading && !error && !stand && <p className="mt-8">Stand {standNumber} was not found.</p>}
      {stand && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,440px)_1fr] lg:items-start">
          <Card className="lc-glass lc-fade-up overflow-hidden" data-testid="stand-summary">
            <div className="relative h-[200px] overflow-hidden rounded-t-2xl">
              <AmbientVideo src="/media/wizard/step2-offer-roads-runway.mp4" poster="/media/wizard/step2-offer-roads-runway-poster.jpg" className="h-full w-full" />
              <div className="absolute inset-0 bg-gradient-to-b from-transparent to-[rgba(12,46,34,0.85)]" aria-hidden="true" />
            </div>
            <CardContent className="space-y-2 p-6 [&>p]:text-[var(--lc-soft)]">
              <p className="lc-eyebrow !text-[var(--lc-gold-top)]">Your stand</p>
              <h1 className="font-display text-4xl">Stand {stand.standNumber}</h1>
              <p className="text-sm">{stand.sizeSqm} m² · Phase {stand.phase} · Range {stand.band}</p>
              <p className="!text-[var(--lc-cream)] font-display text-2xl">{formatMoney(stand.priceCents)} incl. 15.5% VAT</p>
              <p className="lc-row !mt-4"><span>Down payment</span><span className="font-semibold text-[var(--lc-cream)]">$1,750.00</span></p>
              <p className="lc-row !mt-0"><span>Legal fee</span><span className="font-semibold text-[var(--lc-cream)]">$500.00</span></p>
              <p className="lc-row !mt-0 items-baseline"><span className="text-[var(--lc-cream)]">Due now</span><span className="font-display text-2xl text-[var(--lc-gold-top)]">$2,250.00</span></p>
              {!stand.available && <p className="!text-[var(--lc-gold-top)]">This stand is reserved.</p>}
            </CardContent>
          </Card>
          {stand.available && step === "contact" && (
            <form onSubmit={saveContact} className="lc-glass lc-fade-up lc-stagger-1 space-y-4 p-6 sm:p-8" data-testid="contact-form">
              <h2 className="font-display text-3xl">Your details</h2>
              <Field id="fullName" label="Full name" value={fullName} onChange={setFullName} />
              <Field id="email" label="Email" value={email} onChange={setEmail} type="email" />
              <Field id="phone" label="Phone" value={phone} onChange={setPhone} type="tel" />
              {formError && <p className="text-sm text-[#f3a29d]">{formError}</p>}
              <Button type="submit" className="lc-btn-gold h-12 w-full sm:w-auto sm:px-8" disabled={busy}>{busy ? "Saving…" : "Continue to the offer"}</Button>
            </form>
          )}
          {stand.available && step === "offer" && (
            <form onSubmit={saveOffer} className="lc-glass lc-fade-up lc-stagger-1 space-y-4 p-6 sm:p-8" data-testid="offer-form">
              <h2 className="font-display text-3xl">Digital offer</h2>
              <p className="text-sm text-[var(--lc-soft)]">Purchaser {fullName}. Email and phone stay as you entered them. Nothing is charged on this step.</p>
              <Field id="idNumber" label="ID or passport number" value={idNumber} onChange={setIdNumber} />
              <Field id="address" label="Address" value={address} onChange={setAddress} />
              <Field id="nextOfKin" label="Next of kin" value={nextOfKin} onChange={setNextOfKin} />
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} />
                I accept the conditions of the offer, including the USD 2,250 due now.
              </label>
              <Field id="signature" label="Type your full name to sign" value={signature} onChange={setSignature} />
              {formError && <p className="text-sm text-[#f3a29d]">{formError}</p>}
              <Button type="submit" className="lc-btn-gold h-12 w-full sm:w-auto sm:px-8" disabled={busy}>{busy ? "Saving…" : "Continue to payment"}</Button>
            </form>
          )}
        </div>
      )}
    </WizardFrame>
  );
}

function Field(props: { id: string; label: string; value: string; onChange: (value: string) => void; type?: string }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={props.id}>{props.label}</Label>
      <Input id={props.id} type={props.type ?? "text"} value={props.value} onChange={(event) => props.onChange(event.target.value)} required />
    </div>
  );
}
