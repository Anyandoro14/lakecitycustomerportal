import type { ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";
import { resolveStandEstate, type StandEstate } from "../../../supabase/functions/_shared/stand-pricing.ts";
import { Check } from "lucide-react";
import { AmbientVideo } from "./AmbientVideo";

// Portal setup stays reachable at /stands/:standNumber/portal but is not a required step.
const STEPS = ["Stand", "Reserve", "Pay", "Welcome", "Agreement"];
const MEDIA = "/media/wizard";

export type WizardBackdrop =
  | { kind: "video"; name: string; scrim: "hero" | number }
  | { kind: "image"; name: string; scrim: number; blur?: boolean };

export const WIZARD_BACKDROPS = {
  stands: { kind: "video", name: "step1-hero-alex", scrim: "hero" },
  offer: { kind: "image", name: "step2-offer-roads-runway-poster.jpg", scrim: 0.9, blur: true },
  pay: { kind: "image", name: "step3-pay-ambient-dark.jpg", scrim: 0.55 },
  welcome: { kind: "video", name: "step4-welcome-lake-view", scrim: 0.7 },
  portal: { kind: "image", name: "step5-portal-green-season.jpg", scrim: 0.8 },
} satisfies Record<string, WizardBackdrop>;

function scrimStyle(scrim: "hero" | number) {
  if (scrim === "hero") return { background: "linear-gradient(180deg, rgba(7,38,28,.30), rgba(7,38,28,.55) 45%, #07261c 92%)" };
  return { background: `linear-gradient(180deg, rgba(7,38,28,${scrim}), rgba(7,38,28,${Math.min(1, scrim + 0.08)}) 70%, #07261c)` };
}

function Backdrop({ backdrop }: { backdrop: WizardBackdrop }) {
  const hero = backdrop.kind === "video" && backdrop.scrim === "hero";
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden ${hero ? "h-[640px]" : "h-full"}`}>
      {backdrop.kind === "video" ? (
        <AmbientVideo src={`${MEDIA}/${backdrop.name}.mp4`} poster={`${MEDIA}/${backdrop.name}-poster.jpg`} className="h-full w-full" />
      ) : (
        <img src={`${MEDIA}/${backdrop.name}`} alt="" className={`h-full w-full object-cover ${backdrop.blur ? "scale-110 blur-xl" : ""}`} />
      )}
      <div className="absolute inset-0" style={scrimStyle(backdrop.scrim)} />
    </div>
  );
}

function Stepper({ step }: { step: number }) {
  const pct = (step / (STEPS.length - 1)) * 100;
  return (
    <nav aria-label="Progress" className="container pt-6">
      <div className="relative">
        <div className="absolute left-2 right-2 top-2 h-px bg-[rgba(250,248,245,0.22)]" aria-hidden="true" />
        <div
          className="lc-stepper-fill absolute left-2 top-2 h-px bg-[var(--lc-gold)] transition-[width] duration-700 ease-out"
          style={{ width: `calc((100% - 1rem) * ${pct / 100})` }}
          aria-hidden="true"
        />
        <ol className="relative grid grid-cols-5">
          {STEPS.map((label, index) => {
            const done = index < step;
            const current = index === step;
            return (
              <li key={label} aria-current={current ? "step" : undefined} className="flex flex-col items-start">
                <span
                  className={[
                    "flex h-4 w-4 items-center justify-center rounded-full border",
                    done ? "border-[var(--lc-gold)] bg-[var(--lc-gold)]" : "",
                    current ? "border-2 border-[var(--lc-gold-top)] bg-[var(--lc-page)] shadow-[0_0_0_5px_rgba(232,181,86,0.22)]" : "",
                    !done && !current ? "border-[var(--lc-input)] bg-[var(--lc-page)]" : "",
                  ].join(" ")}
                >
                  {done && <Check className="h-2.5 w-2.5 text-[var(--lc-page)]" strokeWidth={3} aria-hidden="true" />}
                </span>
                <span className={`mt-2 text-[11px] tracking-[0.12em] ${done || current ? "text-[var(--lc-gold-top)]" : "text-[var(--lc-muted)]"}`}>
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className={`text-xs sm:text-sm ${current ? "font-semibold text-[var(--lc-cream)]" : "text-[var(--lc-soft)]"}`}>{label}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}

function detectWizardEstate(pathname: string, explicit?: StandEstate): StandEstate {
  if (explicit) return explicit;
  const normalized = pathname.replace(/\/+$/, "");
  if (normalized === "/stands/lakeview" || normalized.startsWith("/stands/lakeview/")) {
    return "lakeview";
  }
  const standMatch = /^\/stands\/(\d{4})(?:\/|$)/.exec(normalized);
  if (standMatch) {
    return resolveStandEstate({ standNumber: standMatch[1] });
  }
  return "kumvura";
}

export function WizardFrame({ step, children, backdrop, agreement = false, estate }: { step?: number; children: ReactNode; backdrop?: WizardBackdrop; agreement?: boolean; estate?: StandEstate }) {
  const { pathname } = useLocation();
  const activeEstate = detectWizardEstate(pathname, estate);
  const dueAtStart = activeEstate === "lakeview" ? "5,500" : "2,250";
  const standsHome = activeEstate === "lakeview" ? "/stands/lakeview" : "/stands";
  if (agreement) return (
    <div className="lc-agreement min-h-screen bg-background text-foreground font-body">
      <header className="border-b border-border bg-card">
        <div className="container flex flex-wrap items-center justify-between gap-4 py-4">
          <Link to="/stands" className="font-display text-xl">LakeCity</Link>
          <Link to="/stands" className="text-sm underline underline-offset-4">← Back to stands</Link>
        </div>
      </header>
      <main className="container pb-16 pt-8">
        {step !== undefined && <ol aria-label="Progress" className="mx-auto mb-6 flex max-w-4xl flex-wrap gap-x-4 gap-y-1 text-xs">
          {STEPS.map((label, index) => <li key={label} aria-current={index === step ? "step" : undefined} className={index === step ? "font-semibold" : "text-muted-foreground"}>{String(index + 1).padStart(2, "0")} {label}</li>)}
        </ol>}
        {children}
      </main>
    </div>
  );
  const stepped = step !== undefined;
  return (
    <div className="lc-wizard relative isolate min-h-screen overflow-hidden bg-[var(--lc-page)] font-body">
      {backdrop && <Backdrop backdrop={backdrop} />}
      <header className="border-b border-[rgba(221,162,60,0.35)] bg-[rgba(7,38,28,0.55)] backdrop-blur-md">
        <div className="container flex items-center justify-between py-4">
          <Link to={standsHome} className="flex items-center gap-3">
            <img src="/logo-wordmark-white.png" alt="LakeCity" className="h-7 sm:h-8" />
            <span className="font-display text-lg text-[var(--lc-soft)]">Stand sales</span>
          </Link>
          {!agreement && <p className="hidden text-sm text-[var(--lc-cream)] sm:block">
            USD <span className="font-semibold text-[var(--lc-gold-top)]" data-testid="wizard-due-amount">{dueAtStart}</span> due at the start
          </p>}
        </div>
      </header>
      {stepped && <Stepper step={step} />}
      {stepped && <div className="container pt-4">
        <p className="text-xs text-[var(--lc-soft)]">Step {step + 1} of {STEPS.length}: {STEPS[step]}</p>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(((step + 1) / STEPS.length) * 100)}
          aria-label={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}
          className="mt-2 h-1 overflow-hidden rounded-full bg-[rgba(250,248,245,0.15)]"
        >
          <div className="h-full bg-[var(--lc-gold)]" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
      </div>}
      <main className="container pb-16 pt-8">{children}</main>
    </div>
  );
}
