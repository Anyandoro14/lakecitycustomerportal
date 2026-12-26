import { ArrowRight, Compass, Film, MapPin, ShieldCheck, Trees } from "lucide-react";
import { Link } from "react-router-dom";
import { AmbientVideo } from "@/components/stand-sales/AmbientVideo";
import { Button } from "@/components/ui/button";


interface RenderCard {
  id: string;
  src: string;
  title: string;
  badge: string;
  caption: string;
  alt: string;
}

const SAT400M_RENDERS: readonly RenderCard[] = [
  {
    id: "full-estate",
    src: "/media/master-map/sat400m-full-estate-aerial.jpg",
    title: "Full Estate Aerial on Real Satellite",
    badge: "~400 m Green Belt",
    caption:
      "The complete LakeCity master plan placed on real Esri World Imagery of Lake Chivero. A ~400 m natural wooded green belt separates every home from the shoreline.",
    alt: "Aerial render of the LakeCity estate on real satellite imagery showing the ~400 m wooded green belt between the estate and Lake Chivero",
  },
  {
    id: "golf-valley",
    src: "/media/lakeview-map/lakeview-section-b-golf-lake-perspective.jpg",
    title: "Section B, 6-Hole Golf Valley & Lake Chivero",
    badge: "Featured Perspective",
    caption:
      "Elevated perspective across LakeView Park Section B, the 6-hole Par 22 golf valley, and the ~400 m natural wooded green belt bordering Lake Chivero.",
    alt: "LakeView Park Section B perspective overlooking the 6-hole golf course valley, wooded shoreline green belt, and Lake Chivero",
  },
  {
    id: "shoreline-verification",
    src: "/media/master-map/sat400m-shoreline-buffer-verification.jpg",
    title: "Shoreline Buffer Verification",
    badge: "Verified Setback",
    caption:
      "Measured distance verification along the Lake Chivero frontage confirming the natural wooded park setback protecting views, ecology, and privacy.",
    alt: "Satellite verification showing measured ~400 m wooded shoreline buffer distances between LakeCity and Lake Chivero",
  },
];

const VISION_RENDERS: readonly RenderCard[] = [
  {
    id: "architecture-pavilion",
    src: "/media/master-map/vision-architecture-pavilion.jpg",
    title: "Minimalistic Modern — Living in Nature",
    badge: "Architectural Vision",
    caption:
      "Low-slung glass, natural stone, and timber pavilions set lightly into the Msasa woodland on generous 1,200–1,469 m² low-density plots.",
    alt: "Minimalistic Modern residential pavilion surrounded by natural Msasa trees and landscaped stone paths at LakeCity",
  },
  {
    id: "golf-course-plan",
    src: "/media/master-map/vision-golf-course-plan.jpg",
    title: "6-Hole Par 22 Golf Course Draft Vision",
    badge: "Golf Valley",
    caption:
      "Locked 6-hole valley concept routing fairways, twin water features, and walking trails directly below the Section A & B ridge.",
    alt: "Architectural plan of the 6-hole Par 22 golf course winding through the LakeView valley",
  },
  {
    id: "clubhouse",
    src: "/media/master-map/vision-clubhouse.jpg",
    title: "Valley Clubhouse & Residents' Terrace",
    badge: "Estate Lifestyle",
    caption:
      "Planned residents' pavilion overlooking the fairways and indigenous bushland for sunset dining, social gatherings, and trail access.",
    alt: "Modern LakeCity clubhouse terrace overlooking the golf valley at golden hour",
  },
];

export default function LowDensityPage() {
  return (
    <div className="lc-wizard relative isolate min-h-screen overflow-hidden bg-[var(--lc-page)] font-body text-[var(--lc-cream)]">
      {/* Authentic LakeCity drone hero backdrop (1:1 with KuMvura / LakeView stands) */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[var(--lc-page)]">
        <AmbientVideo
          src="/media/wizard/step1-hero-alex.mp4"
          poster="/media/wizard/step1-hero-alex-poster.jpg"
          className="h-full w-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(180deg, rgba(7,38,28,0.72) 0%, rgba(7,38,28,0.88) 58%, rgba(7,38,28,0.97) 100%)",
          }}
        />
      </div>

      {/* Top Navigation */}
      <header className="border-b border-[rgba(221,162,60,0.35)] bg-[rgba(7,38,28,0.65)] backdrop-blur-md">
        <div className="container flex flex-wrap items-center justify-between gap-4 py-4">
          <Link to="/stands/lakeview" className="flex items-center gap-3">
            <img src="/logo-wordmark-white.png" alt="LakeCity" className="h-7 sm:h-8" />
            <span className="font-display text-lg text-[var(--lc-soft)]">Low Density</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/master-map"
              className="hidden text-sm text-[var(--lc-soft)] transition hover:text-[var(--lc-cream)] sm:inline"
            >
              3D Master Map
            </Link>
            <Button asChild className="lc-btn-gold h-10 px-5 text-sm font-semibold">
              <Link to="/stands/lakeview" data-testid="low-density-header-cta">
                Pick your LakeView stand
                <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="container pb-20 pt-10 sm:pt-14">
        {/* Hero */}
        <section className="lc-fade-up max-w-4xl" data-testid="low-density-hero">
          <span className="lc-availability-label">
            <span className="lc-availability-label__estate font-display">LakeCity Low Density</span>
            <span className="lc-availability-label__separator" aria-hidden="true" />
            <span className="lc-availability-label__status">SECTIONS A &amp; B · LAKEVIEW PARK</span>
          </span>
          <h1 className="mt-5 font-display text-4xl leading-[1.06] text-[var(--lc-cream)] sm:text-6xl">
            Living in Nature,{" "}
            <span className="text-[var(--lc-gold-top)]">Overlooking the Golf Valley</span>
          </h1>
          <div className="mt-5 h-0.5 w-24 bg-[var(--lc-gold)]" aria-hidden="true" />
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-[var(--lc-soft)] sm:text-lg">
            35 low-density residential stands across Sections A &amp; B, set behind a ~400 m natural
            wooded green belt bordering Lake Chivero Recreational Park, with elevated views across our
            locked 6-hole Par 22 golf course valley vision and Minimalistic Modern architecture.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Button asChild className="lc-btn-gold h-12 px-7 text-base font-semibold">
              <Link to="/stands/lakeview" data-testid="low-density-hero-cta">
                Pick your LakeView stand
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild variant="outline" className="lc-btn-outline h-12 px-6 text-base">
              <Link to="/master-map">
                <Compass className="mr-2 h-4 w-4" aria-hidden="true" />
                Explore 3D Master Map
              </Link>
            </Button>
          </div>
        </section>

        {/* Key Facts Strip */}
        <section className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="LakeView Park highlights">
          {[
            { icon: MapPin, label: "Stand Sizes", value: "1,200 – 1,469 m²", note: "Low-density Sections A & B" },
            { icon: Trees, label: "Shoreline Buffer", value: "~400 m Green Belt", note: "Bordering Lake Chivero Park" },
            { icon: Compass, label: "Golf Valley Vision", value: "6-Hole Par 22", note: "Locked draft valley routing" },
            { icon: ShieldCheck, label: "Flexible Terms", value: "$5,000 Deposit", note: "49 monthly instalments · 10% p.a." },
          ].map(({ icon: Icon, label, value, note }) => (
            <div key={label} className="lc-glass p-5">
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[var(--lc-gold-top)]">
                <Icon className="h-4 w-4" aria-hidden="true" />
                <span>{label}</span>
              </div>
              <p className="mt-2 font-display text-2xl text-[var(--lc-cream)]">{value}</p>
              <p className="mt-1 text-xs text-[var(--lc-soft)]">{note}</p>
            </div>
          ))}
        </section>

        {/* 400 m Green Belt & Satellite-Grounded Renders */}
        <section className="mt-14" data-testid="low-density-sat-renders">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--lc-gold-top)]">
            Satellite-Grounded Perspective
          </p>
          <h2 className="mt-2 font-display text-3xl text-[var(--lc-cream)] sm:text-4xl">
            The ~400 m Wooded Green Belt &amp; Lake Chivero Setting
          </h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--lc-soft)]">
            Every LakeView stand is set back behind LakeCity&apos;s natural wooded shoreline buffer,
            preserving unobstructed lake-valley vistas and indigenous woodland along Lake Chivero.
          </p>

          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {SAT400M_RENDERS.map((render) => (
              <figure
                key={render.id}
                className="lc-glass overflow-hidden"
                data-testid={`low-density-render-${render.id}`}
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#061e16]">
                  <img
                    src={render.src}
                    alt={render.alt}
                    loading="eager"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-3 top-3 rounded-full border border-[rgba(221,162,60,0.45)] bg-[rgba(7,38,28,0.82)] px-3 py-1 text-[11px] font-medium text-[var(--lc-gold-top)] backdrop-blur-sm">
                    {render.badge}
                  </span>
                </div>
                <figcaption className="p-5">
                  <h3 className="font-display text-xl text-[var(--lc-cream)]">{render.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--lc-soft)]">{render.caption}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Minimalistic Modern Architecture & 6-Hole Golf Course Vision */}
        <section className="mt-14" data-testid="low-density-vision-renders">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--lc-gold-top)]">
            Minimalistic Modern — Living in Nature
          </p>
          <h2 className="mt-2 font-display text-3xl text-[var(--lc-cream)] sm:text-4xl">
            Architecture &amp; 6-Hole Golf Valley Vision
          </h2>
          <div className="mt-6 grid gap-6 md:grid-cols-3">
            {VISION_RENDERS.map((render) => (
              <figure key={render.id} className="lc-glass overflow-hidden">
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#061e16]">
                  <img
                    src={render.src}
                    alt={render.alt}
                    loading="eager"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-3 top-3 rounded-full border border-[rgba(250,248,245,0.25)] bg-[rgba(7,38,28,0.82)] px-3 py-1 text-[11px] font-medium text-[var(--lc-cream)] backdrop-blur-sm">
                    {render.badge}
                  </span>
                </div>
                <figcaption className="p-5">
                  <h3 className="font-display text-xl text-[var(--lc-cream)]">{render.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--lc-soft)]">{render.caption}</p>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>

        {/* Replacement Aerial Flyover Slot (ready for new QC-passed video render) */}
        <section className="mt-14" data-testid="low-density-flyover-slot">
          <div className="lc-glass flex flex-col items-start justify-between gap-6 p-6 sm:flex-row sm:items-center sm:p-8">
            <div className="max-w-2xl">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-[var(--lc-gold-top)]">
                <Film className="h-4 w-4" aria-hidden="true" />
                New Aerial Flyover Reel · In Production
              </p>
              <h2 className="mt-2 font-display text-2xl text-[var(--lc-cream)] sm:text-3xl">
                Updated Section B &amp; Golf Valley Flyover Coming Soon
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[var(--lc-soft)]">
                Our updated aerial flyover of LakeView Park and the 6-hole golf valley is currently in
                final production. In the meantime, explore the live interactive stand map or inspect
                every stand in 3D on the Master Map.
              </p>
            </div>
            <Button asChild className="lc-btn-gold h-12 shrink-0 px-7 text-base font-semibold">
              <Link to="/stands/lakeview" data-testid="low-density-bottom-cta">
                Pick your LakeView stand
                <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </section>
      </main>
    </div>
  );
}
