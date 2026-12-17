import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { EMPTY_TERMS_ACCEPTANCE, allTermsAccepted, type OfferTermsAcceptance } from "../../../supabase/functions/_shared/offer-terms.ts";
import { OfferStepForm } from "@/components/stand-sales/OfferStepForm";
import { offerPayload, type OfferStepValue } from "@/lib/stand-sales/offer-payload";
import { AmbientVideo } from "@/components/stand-sales/AmbientVideo";
import { WIZARD_BACKDROPS, WizardFrame } from "@/components/stand-sales/WizardFrame";
import { textFieldGuard } from "@/lib/stand-sales/field-guard";
import { ID_UPLOAD_FAILED, stripLocationMetadata } from "@/lib/stand-sales/id-file";
import { StandSalesApiError, standSalesApi, type StandCard } from "@/lib/stand-sales/api";
import { PURCHASER_FIELD_HINTS } from "../../../supabase/functions/_shared/sold-purchaser-gate.ts";
import { sectionTitle } from "@/lib/stand-sales/kumvura-map";
import { formatMoney } from "@/lib/stand-sales/money";
import { PriceBreakdown } from "@/components/stand-sales/PriceBreakdown";
import { readStandSession, saveStandSession } from "@/lib/stand-sales/session";
import { DRAFT_DELAY_MS, draftFromResume, emptyAddress, emptyPerson, readWizardDraft, writeWizardDraft, type WizardDraft } from "@/lib/stand-sales/wizard-draft";
import { readCachedStand } from "@/lib/stand-sales/stands-cache";
import { supabase } from "@/integrations/supabase/client";
import {
  markTestTrafficFromEmail,
  trackContactStepCompleted,
  trackContactStepViewed,
  trackDraftSaved,
  trackIdUploadFailed,
  trackIdUploadStarted,
  trackIdUploadSucceeded,
  trackOfferStepViewed,
  trackOfferSubmitted,
  trackStandDetailViewed,
  useTrackOnce,
  type IdUploadFailureReason,
} from "@/lib/telemetry";

export default function StandDetailPage() {
  const { standNumber = "" } = useParams();
  const navigate = useNavigate();
  const saved = readWizardDraft(standNumber);
  // A list fetched in the last minute shows the stand at once; the server answer below replaces it.
  const [stand, setStand] = useState<StandCard | null>(() => readCachedStand(standNumber));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(() => readCachedStand(standNumber) === null);
  /** Set once the sold-stand check has changed the stand locally, so a late refresh cannot undo it. */
  const standOverridden = useRef(false);
  const [step, setStep] = useState<"contact" | "offer">(saved?.step ?? "contact");
  const [fullName, setFullName] = useState(saved?.fullName ?? "");
  const [email, setEmail] = useState(saved?.email ?? "");
  const [phone, setPhone] = useState(saved?.phone ?? "");
  const [peopleCount, setPeopleCount] = useState(saved?.peopleCount ?? 1);
  const [people, setPeople] = useState(saved?.people?.length ? saved.people : [emptyPerson(saved?.fullName ?? "")]);
  const [address, setAddress] = useState(saved?.address ?? emptyAddress());
  const [signature, setSignature] = useState(saved?.signature ?? "");
  const [terms, setTerms] = useState<OfferTermsAcceptance>(saved?.terms ?? EMPTY_TERMS_ACCEPTANCE);
  const [sourceOfFunds, setSourceOfFunds] = useState(saved?.sourceOfFunds ?? "");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [savedHint, setSavedHint] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [surname, setSurname] = useState("");
  const [resumeId, setResumeId] = useState("");
  const [resumeAddress, setResumeAddress] = useState("");
  const sold = stand?.status?.trim().toLowerCase() === "sold";
  useTrackOnce(standNumber ? `detail:${standNumber}` : "", () => trackStandDetailViewed(standNumber));
  const inWizard = Boolean(standNumber && stand?.available && !sold);
  useTrackOnce(inWizard && step === "contact" ? `contact:${standNumber}` : "", () => trackContactStepViewed(standNumber));
  useTrackOnce(inWizard && step === "offer" ? `offer:${standNumber}` : "", () => trackOfferStepViewed(standNumber));
  const draftSavedFor = useRef("");
  // Test traffic: the address is checked here and dropped. Only a boolean reaches telemetry.
  useEffect(() => {
    markTestTrafficFromEmail(email);
  }, [email]);

  useEffect(() => {
    let cancelled = false;
    const cached = readCachedStand(standNumber);
    standOverridden.current = false;
    setStand(cached);
    setError(null);
    setLoading(cached === null);
    standSalesApi.listStands().then((res) => {
      if (cancelled) return;
      // The server answer always wins, so a stand it reports as taken stops being offered.
      if (!standOverridden.current) setStand(res.stands.find((item) => item.standNumber === standNumber) ?? null);
      setLoading(false);
    }).catch((err) => {
      if (!cancelled) {
        if (!cached) setError(err instanceof Error ? err.message : "Could not load this stand.");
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
      if (res.application.stage === "paid") return;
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
      if (server.terms) setTerms({ legalFee: server.terms.legalFee === true, conditions: server.terms.conditions === true, dataProtection: server.terms.dataProtection === true });
      if (typeof server.sourceOfFunds === "string") setSourceOfFunds(server.sourceOfFunds);
      if (server.step) setStep(server.step);
    }).catch(() => undefined);
  }, [standNumber, stand?.available]);

  useEffect(() => {
    if (!stand?.available) return;
    const handle = window.setTimeout(() => {
      const draft: WizardDraft = {
        fullName, email, phone, step, peopleCount, people, address, accepted: allTermsAccepted(terms), terms, sourceOfFunds, signature, savedAt: new Date().toISOString(),
      };
      writeWizardDraft(standNumber, draft);
      setSavedHint(true);
      // Once per step per page view, and only once the visitor has typed something.
      const draftKey = `${standNumber}:${step}`;
      if ((fullName || email || phone) && draftSavedFor.current !== draftKey) {
        draftSavedFor.current = draftKey;
        trackDraftSaved(standNumber, step);
      }
      const session = readStandSession();
      if (session && session.standNumber === standNumber) {
        standSalesApi.saveDraft(session.applicationId, session.accessToken, draft, { fullName, email, phone }).catch(() => undefined);
      }
    }, DRAFT_DELAY_MS);
    return () => window.clearTimeout(handle);
  }, [standNumber, stand?.available, fullName, email, phone, step, peopleCount, people, address, terms, sourceOfFunds, signature]);

  const offerValue: OfferStepValue = { purchaserName: fullName, peopleCount, people, address, terms, sourceOfFunds, signature, installmentMonths: stand?.quote?.termMonths };
  const section = sectionTitle(standNumber);

  async function saveContact(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFormError(null);
    try {
      if (sold) {
        const result = await standSalesApi.resumeSold({ standNumber, firstName, surname, idNumber: resumeId, phone, email, address: resumeAddress });
        if (result.kind === "agreement") {
          navigate(`/stands/${standNumber}/agreement`, { state: { purchaser: result.purchaser } });
        }
        else {
          standOverridden.current = true;
          setStand((current) => current ? { ...current, available: true, status: "Available" } : current);
          setStep("contact");
        }
        return;
      }
      const existing = readStandSession();
      if (!existing || existing.standNumber !== standNumber) {
        const started = await standSalesApi.start({ standNumber, fullName, email, phone });
        saveStandSession({ applicationId: started.applicationId, accessToken: started.accessToken, standNumber: started.standNumber });
        // A returning buyer (same email and phone) gets their saved offer fields back.
        const restored = started.resumed ? draftFromResume({ draft: started.draft, offer: started.offer, contact: { fullName, email, phone } }) : null;
        if (restored) {
          setFullName(restored.fullName);
          setPeopleCount(restored.peopleCount);
          setPeople(restored.people);
          setAddress(restored.address);
          setSignature(restored.signature);
          setTerms(restored.terms ?? EMPTY_TERMS_ACCEPTANCE);
          setSourceOfFunds(restored.sourceOfFunds ?? "");
          writeWizardDraft(standNumber, restored);
        }
      }
      setStep("offer");
      trackContactStepCompleted(standNumber);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Could not start your application.");
    } finally {
      setBusy(false);
    }
  }

  async function pickFile(index: number, file: File) {
    const session = readStandSession();
    if (!session) {
      trackIdUploadFailed(standNumber, "no_session");
      setFormError("Save your details first.");
      return;
    }
    setBusy(true);
    setFormError(null);
    trackIdUploadStarted(standNumber);
    let failure: IdUploadFailureReason = "prepare_failed";
    try {
      const prepared = await standSalesApi.prepareIdUpload(session.applicationId, session.accessToken, {
        personIndex: index + 1,
        fileName: file.name,
        contentType: file.type || "application/octet-stream",
        byteSize: file.size,
      });
      failure = "upload_failed";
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
      trackIdUploadSucceeded(standNumber);
    } catch (err) {
      trackIdUploadFailed(standNumber, failure);
      // Only a message the server wrote for buyers is shown as it is; never a raw browser error.
      setFormError(err instanceof StandSalesApiError && err.code ? err.message : ID_UPLOAD_FAILED);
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
      trackOfferSubmitted(standNumber);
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
              <p className="text-sm">{stand.sizeSqm} m²{section ? ` · ${section}` : ` · Phase ${stand.phase}${stand.band ? ` · Range ${stand.band}` : ""}`}</p>
              {!sold && (stand.quote ? <PriceBreakdown quote={stand.quote} /> : <p className="!text-[var(--lc-cream)] font-display text-2xl">{formatMoney(stand.priceCents)} incl. 15.5% VAT</p>)}
              {!stand.available && !sold && <p className="!text-[var(--lc-gold-top)]">This stand is reserved.</p>}
            </CardContent>
          </Card>
          {(sold || (stand.available && step === "contact")) && (
            <form onSubmit={saveContact} className="lc-glass lc-fade-up lc-stagger-1 space-y-4 p-6 sm:p-8" data-testid="contact-form" autoComplete="off">
              <h2 className="font-display text-3xl">Your details</h2>
              {savedHint && <p className="text-sm text-[var(--lc-soft)]">Saved</p>}
              {sold ? <>
                <p className="text-sm text-[var(--lc-soft)]" data-testid="sold-resume-intro">This stand is sold. To open your Agreement of Sale, enter the purchaser details recorded for it.</p>
                <TextField id="purchaserFirstName" label="First name" value={firstName} onChange={setFirstName} help={PURCHASER_FIELD_HINTS.firstName} />
                <TextField id="purchaserSurname" label="Surname" value={surname} onChange={setSurname} help={PURCHASER_FIELD_HINTS.surname} />
                <TextField id="purchaserId" label="National ID or passport" value={resumeId} onChange={setResumeId} help={PURCHASER_FIELD_HINTS.idNumber} autoCapitalize="characters" />
                <TextField id="purchaserAddress" label="Address" value={resumeAddress} onChange={setResumeAddress} help={PURCHASER_FIELD_HINTS.address} />
              </> : <TextField id="contactFullName" label="Full name" value={fullName} onChange={setFullName} />}
              <TextField id="contactEmail" label="Email" value={email} onChange={setEmail} help={sold ? PURCHASER_FIELD_HINTS.email : undefined} inputMode="email" />
              <TextField id="contactPhone" label="Phone" value={phone} onChange={setPhone} help={sold ? PURCHASER_FIELD_HINTS.phone : undefined} inputMode="tel" />
              {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" className="lc-btn-outline h-12" asChild><Link to="/stands">Back</Link></Button>
                <Button type="submit" className="lc-btn-gold h-12 w-full sm:w-auto sm:px-8" disabled={busy}>{busy ? (sold ? "Checking…" : "Saving…") : (sold ? "Continue to Agreement of Sale" : "Continue to the offer")}</Button>
              </div>
            </form>
          )}
          {!sold && stand.available && step === "offer" && (
            <OfferStepForm
              value={offerValue}
              saved={savedHint}
              busy={busy}
              formError={formError}
              stand={{ standNumber: stand.standNumber, sizeSqm: stand.sizeSqm, quote: stand.quote }}
              onChange={(next) => {
                setPeopleCount(next.peopleCount);
                setPeople(next.people);
                setAddress(next.address);
                setTerms(next.terms);
                setSourceOfFunds(next.sourceOfFunds);
                setSignature(next.signature);
              }}
              onBack={() => setStep("contact")}
              onPickFile={(index, file) => void pickFile(index, file)}
              onSubmit={() => void saveOffer()}
            />
          )}
        </div>
      )}
    </WizardFrame>
  );
}

function TextField(props: { id: string; label: string; value: string; onChange: (value: string) => void; help?: string; autoCapitalize?: string; inputMode?: "email" | "tel" }) {
  return (
    <div className="space-y-2">
      <Label htmlFor={props.id}>{props.label}</Label>
      <input className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm" {...textFieldGuard(props.id)} value={props.value} autoCapitalize={props.autoCapitalize} inputMode={props.inputMode} aria-describedby={props.help ? `${props.id}-help` : undefined} onChange={(event) => props.onChange(event.target.value)} required />
      {props.help && <p id={`${props.id}-help`} className="text-xs text-[var(--lc-soft)]" data-testid={`${props.id}-help`}>{props.help}</p>}
    </div>
  );
}
