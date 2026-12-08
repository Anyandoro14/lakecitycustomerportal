import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import logo from "@/assets/logo-wordmark-sea-green.svg";
import spineRoad from "@/assets/stand-sales/luxe/hero-real-spine-road-aerial.jpg";
import standGrid from "@/assets/stand-sales/luxe/real-green-season-stand-grid.jpg";
import "./luxe.css";

// Portal setup stays reachable at /stands/:standNumber/portal but is not a required step.
const STEPS = ["Stand", "Reserve", "Pay", "Welcome", "Agreement"];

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

const SPINE_CAPTION = "LakeCity aerial, February 2026";
const GRID_CAPTION = "LakeCity stand grid, aerial, February 2026";

function aerialFor(backdrop: WizardBackdrop): { src: string; alt: string } | null {
  if (backdrop.kind === "video" && backdrop.name === "step1-hero-alex") return { src: spineRoad, alt: SPINE_CAPTION };
  if (backdrop.kind === "video" && backdrop.name === "step4-welcome-lake-view") return null;
  if (backdrop.kind === "image" && backdrop.name.startsWith("step2")) return null;
  if (backdrop.kind === "image" && backdrop.name.startsWith("step5")) return { src: standGrid, alt: GRID_CAPTION };
  return null;
}

function AerialBand({ backdrop }: { backdrop: WizardBackdrop }) {
  const aerial = aerialFor(backdrop);
  if (!aerial) return null;
  return (
    <figure className="container pt-6">
      <img src={aerial.src} alt={aerial.alt} className="h-56 w-full rounded-2xl object-cover sm:h-[22rem]" />
      <figcaption className="mt-2 text-xs tracking-[0.14em] text-[#3b544d]" aria-hidden="true">{aerial.alt}</figcaption>
    </figure>
  );
}

function Stepper({ step }: { step: number }) {
  const pct = (step / (STEPS.length - 1)) * 100;
  return (
    <nav aria-label="Progress" className="container pt-6">
      <div className="relative">
        <div className="absolute left-2 right-2 top-2 h-px bg-[#ddd4c6]" aria-hidden="true" />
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
                    current ? "border-2 border-[#0d3d32] bg-[#f6f1e8] shadow-[0_0_0_5px_rgba(13,61,50,0.12)]" : "",
                    !done && !current ? "border-[#c9bfb0] bg-[#f6f1e8]" : "",
                  ].join(" ")}
                >
                  {done && <Check className="h-2.5 w-2.5 text-[var(--lc-page)]" strokeWidth={3} aria-hidden="true" />}
                </span>
                <span className={`mt-2 text-[11px] tracking-[0.12em] ${done || current ? "text-[#0d3d32]" : "text-[#5c6f68]"}`}>
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className={`font-display text-xs sm:text-sm ${current ? "font-semibold text-[#0d3d32]" : "text-[#3b544d]"}`}>{label}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}

export function WizardFrame({ step, children, backdrop, agreement = false }: { step?: number; children: ReactNode; backdrop?: WizardBackdrop; agreement?: boolean }) {
  if (agreement) return (
    <div className="lc-agreement stand-sales-luxe min-h-screen bg-[#f6f1e8] text-foreground font-body">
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
    <div className="lc-wizard stand-sales-luxe relative isolate min-h-screen overflow-hidden font-body">
      <header className="border-b border-[#e4d9c8] bg-[#f6f1e8]/95">
        <div className="container flex items-center justify-between gap-4 py-4">
          <Link to="/stands" className="flex min-w-0 items-center gap-3">
            <img src={logo} alt="LakeCity" className="h-7 w-auto shrink-0 sm:h-8" />
            <span className="hidden font-body text-[0.68rem] tracking-[0.16em] text-[#3b544d] sm:inline">Stand sales</span>
          </Link>
          {!agreement && <p className="max-w-[9.5rem] shrink-0 text-right text-[0.7rem] leading-snug text-[#3b544d] sm:max-w-none sm:text-sm">
            USD <span className="font-semibold text-[#0d3d32]">2,250</span> due at the start
          </p>}
        </div>
      </header>
      {stepped && <Stepper step={step} />}
      {stepped && <div className="container pt-4">
        <p className="text-xs text-[#3b544d]">Step {step + 1} of {STEPS.length}: {STEPS[step]}</p>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(((step + 1) / STEPS.length) * 100)}
          aria-label={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}
          className="mt-2 h-px overflow-hidden bg-[#ddd4c6]"
        >
          <div className="h-full bg-[#dda23c]" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
      </div>}
      {backdrop && <AerialBand backdrop={backdrop} />}
      <main className="container pb-16 pt-8">{children}</main>
    </div>
  );
}
