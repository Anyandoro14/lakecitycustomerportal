import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { OfferStepForm } from "@/components/stand-sales/OfferStepForm";
import { AgreementStep } from "@/components/stand-sales/AgreementStep";
import { offerPayload, type OfferStepValue } from "@/lib/stand-sales/offer-payload";
import { AmbientVideo } from "@/components/stand-sales/AmbientVideo";
import { WIZARD_BACKDROPS, WizardFrame } from "@/components/stand-sales/WizardFrame";
import { textFieldGuard } from "@/lib/stand-sales/field-guard";
import { stripLocationMetadata } from "@/lib/stand-sales/id-file";
import { standSalesApi, type AgreementPurchaser, type StandCard } from "@/lib/stand-sales/api";
import { sectionTitle } from "@/lib/stand-sales/kumvura-map";
import { formatMoney } from "@/lib/stand-sales/money";
import { readStandSession, saveStandSession } from "@/lib/stand-sales/session";
import { DRAFT_DELAY_MS, emptyAddress, emptyPerson, readWizardDraft, writeWizardDraft, type WizardDraft } from "@/lib/stand-sales/wizard-draft";
import { supabase } from "@/integrations/supabase/client";

export default function StandDetailPage() {
  const { standNumber = "" } = useParams();
  const navigate = useNavigate();
  const saved = readWizardDraft(standNumber);
  const [stand, setStand] = useState<StandCard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<"contact" | "offer">(saved?.step ?? "contact");
  const [fullName, setFullName] = useState(saved?.fullName ?? "");
  const [email, setEmail] = useState(saved?.email ?? "");
  const [phone, setPhone] = useState(saved?.phone ?? "");
  const [peopleCount, setPeopleCount] = useState(saved?.peopleCount ?? 1);
  const [people, setPeople] = useState(saved?.people?.length ? saved.people : [emptyPerson(saved?.fullName ?? "")]);
  const [address, setAddress] = useState(saved?.address ?? emptyAddress());
  const [signature, setSignature] = useState(saved?.signature ?? "");
  const [accepted, setAccepted] = useState(saved?.accepted ?? false);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedHint, setSavedHint] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [surname, setSurname] = useState("");
  const [resumeId, setResumeId] = useState("");
  const [resumeAddress, setResumeAddress] = useState("");
  const [agreementPurchaser, setAgreementPurchaser] = useState<AgreementPurchaser | null>(null);
  const [offerReady, setOfferReady] = useState(false);
  const sold = stand?.status?.trim().toLowerCase() === "sold";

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
    return () => { cancelled = true; };
  }, [standNumber]);

  useEffect(() => {
    if (!stand?.available) return;
    const session = readStandSession();
    if (!session || session.standNumber !== standNumber) return;
    standSalesApi.get(session.applicationId, session.accessToken).then((res) => {
      if (res.application.stage === "paid") {
        setOfferReady(false);
        return;
      }
      if (res.application.stage === "offer" && res.application.offer) {
        setOfferReady(true);
        setStep("offer");
      }
      const server = res.application.draft as Partial<WizardDraft> | null;
      if (!server?.savedAt) return;
      const local = readWizardDraft(standNumber);
      if (local && local.savedAt > server.savedAt) return;
      if (server.fullName) setFullName(server.fullName);
      if (server.email) setEmail(server.email);
      if (server.phone) setPhone(server.phone);
      if (server.peopleCount) setPeopleCount(server.peopleCount);
      if (server.people?.length) setPeople(server.people);
      if (server.address) setAddress(server.address);
      if (server.signature) setSignature(server.signature);
      if (typeof server.accepted === "boolean") setAccepted(server.accepted);
      if (server.step) setStep(server.step);
    }).catch(() => undefined);
  }, [standNumber, stand?.available]);

  useEffect(() => {
    if (!stand?.available) return;
    const handle = window.setTimeout(() => {
      const draft: WizardDraft = {
        fullName, email, phone, step, peopleCount, people, address, accepted, signature, savedAt: new Date().toISOString(),
      };
      writeWizardDraft(standNumber, draft);
      setSavedHint(true);
      const session = readStandSession();
      if (session && session.standNumber === standNumber) {
        standSalesApi.saveDraft(session.applicationId, session.accessToken, draft, { fullName, email, phone }).catch(() => undefined);
      }
    }, DRAFT_DELAY_MS);
    return () => window.clearTimeout(handle);
  }, [standNumber, stand?.available, fullName, email, phone, step, peopleCount, people, address, accepted, signature]);

  const offerValue: OfferStepValue = { purchaserName: fullName, peopleCount, people, address, accepted, signature };
  const section = sectionTitle(standNumber);

  async function saveContact(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      if (sold) {
        const result = await standSalesApi.resumeSold({ standNumber, firstName, surname, idNumber: resumeId, phone, email, address: resumeAddress });
        if (result.kind === "agreement") {
          setAgreementPurchaser(result.purchaser);
          navigate(`/stands/${standNumber}/agreement`, { state: { purchaser: result.purchaser } });
        }
        else {
          setStand((current) => current ? { ...current, available: true, status: "Available" } : current);
          setStep("contact");
        }
        return;
      }
      const existing = readStandSession();
      if (!existing || existing.standNumber !== standNumber) {
        const started = await standSalesApi.start({ standNumber, fullName, email, phone });
        saveStandSession(started);
      }
      setStep("offer");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not start your application.");
    } finally {
      setBusy(false);
    }
  }

  async function pickFile(index: number, file: File) {
    const session = readStandSession();
    if (!session) {
      setFormError("Save your details first.");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      const prepared = await standSalesApi.prepareIdUpload(session.applicationId, session.accessToken, {
        personIndex: index + 1,
        fileName: file.name,
        contentType: file.type || "application/octet-stream",
        byteSize: file.size,
      });
      const stripped = await stripLocationMetadata(file);
      const uploaded = supabase.storage.from("stand-offer-documents").uploadToSignedUrl(prepared.path, prepared.token, stripped);
      const result = await uploaded;
      if (result.error) throw new Error(result.error.message);
      const next = people.slice();
      next[index] = {
        ...next[index],
        idDocument: { storagePath: prepared.path, fileName: file.name, contentType: stripped.type || file.type, byteSize: stripped.size },
      };
      setPeople(next);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not upload that photo.");
    } finally {
      setBusy(false);
    }
  }

  async function saveOffer() {
    const session = readStandSession();
    if (!session || session.standNumber !== standNumber) {
      setFormError("Start with your contact details.");
      setStep("contact");
      return;
    }
    setBusy(true);
    setFormError(null);
    try {
      await standSalesApi.submitOffer(session.applicationId, session.accessToken, offerPayload(offerValue));
      navigate(`/stands/${standNumber}/pay`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not save the offer.");
    } finally {
      setBusy(false);
    }
  }

  if (agreementPurchaser) {
    return (
      <WizardFrame step={0} agreement backdrop={WIZARD_BACKDROPS.offer}>
        <AgreementStep purchaser={agreementPurchaser} />
      </WizardFrame>
    );
  }

  return (
    <WizardFrame step={step === "contact" ? 0 : 1} backdrop={WIZARD_BACKDROPS.offer}>
      <Link to="/stands" className="text-sm text-[var(--lc-soft)] hover:text-[var(--lc-cream)]">← All stands</Link>
      <Button asChild variant="outline" className="lc-btn-outline ml-4 mt-4 sm:mt-0">
        <Link to="/stands/0000/agreement">View sample agreement</Link>
      </Button>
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
              <p className="text-sm">{stand.sizeSqm} m²{section ? ` · ${section}` : ` · Phase ${stand.phase}${stand.band ? ` · Range ${stand.band}` : ""}`}</p>
              {!sold && <><p className="!text-[var(--lc-cream)] font-display text-2xl">{formatMoney(stand.priceCents)} incl. 15.5% VAT</p>
              <p className="lc-row !mt-4"><span>Down payment</span><span className="font-semibold text-[var(--lc-cream)]">$1,750.00</span></p>
              <p className="lc-row !mt-0"><span>Legal fee</span><span className="font-semibold text-[var(--lc-cream)]">$500.00</span></p>
              <p className="lc-row !mt-0 items-baseline"><span className="text-[var(--lc-cream)]">Due now</span><span className="font-display text-2xl text-[var(--lc-gold-top)]">$2,250.00</span></p>
              </>}
              {!stand.available && !sold && (
                <p className="!text-[var(--lc-gold-top)]" data-testid="stand-unavailable">This stand is not available.</p>
              )}
              {sold && (
                <p className="!text-[var(--lc-gold-top)]" data-testid="stand-sold">This stand is sold. Enter the purchaser details recorded on inventory to open your Agreement of Sale.</p>
              )}
            </CardContent>
          </Card>
          {(sold || (stand.available && step === "contact")) && (
            <form onSubmit={saveContact} className="lc-glass lc-fade-up lc-stagger-1 space-y-4 p-6 sm:p-8" data-testid="contact-form" autoComplete="off">
              <h2 className="font-display text-3xl">Your details</h2>
              {savedHint && !sold && <p className="text-sm text-[var(--lc-soft)]">Saved — you can close this page and return later. The stand stays open until payment is confirmed as Sold.</p>}
              {sold ? <>
                <TextField id="purchaserFirstName" label="First name" value={firstName} onChange={setFirstName} />
                <TextField id="purchaserSurname" label="Surname" value={surname} onChange={setSurname} />
                <TextField id="purchaserId" label="National ID or passport" value={resumeId} onChange={setResumeId} />
                <TextField id="purchaserAddress" label="Address" value={resumeAddress} onChange={setResumeAddress} />
              </> : <TextField id="contactFullName" label="Full name" value={fullName} onChange={setFullName} />}
              <TextField id="contactEmail" label="Email" value={email} onChange={setEmail} />
              <TextField id="contactPhone" label="Phone" value={phone} onChange={setPhone} />
              {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" className="lc-btn-outline h-12" asChild><Link to="/stands">Back</Link></Button>
                <Button type="submit" className="lc-btn-gold h-12 w-full sm:w-auto sm:px-8" disabled={busy}>{busy ? (sold ? "Checking…" : "Saving…") : (sold ? "Continue to Agreement of Sale" : "Continue to the offer")}</Button>
              </div>
            </form>
          )}
          {!sold && stand.available && step === "offer" && (
            <>
              {offerReady && (
                <div className="lc-glass lc-fade-up space-y-3 p-6 sm:p-8" data-testid="continue-to-pay">
                  <p className="text-sm text-[var(--lc-soft)]">Your offer is already saved. Payment confirmation can take a day or two — the stand stays available until it is marked Sold.</p>
                  <Button asChild className="lc-btn-gold h-12 px-8">
                    <Link to={`/stands/${standNumber}/pay`}>Continue to payment</Link>
                  </Button>
                </div>
              )}
              <OfferStepForm
                value={offerValue}
                saved={savedHint}
                busy={busy}
                formError={formError}
                onChange={(next) => {
                  setPeopleCount(next.peopleCount);
                  setPeople(next.people);
                  setAddress(next.address);
                  setAccepted(next.accepted);
                  setSignature(next.signature);
                }}
                onBack={() => setStep("contact")}
                onPickFile={(index, file) => void pickFile(index, file)}
                onSubmit={() => void saveOffer()}
              />
            </>
          )}
        </div>
      )}
    </WizardFrame>
  );
}

function TextField(props: { id: string; label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={props.id}>{props.label}</Label>
      <input className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" {...textFieldGuard(props.id)} value={props.value} onChange={(event) => props.onChange(event.target.value)} required />
    </div>
  );
}
