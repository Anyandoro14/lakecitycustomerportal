import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronLeft, ChevronRight, Expand, Film, X } from "lucide-react";
import { AmbientVideo } from "@/components/stand-sales/AmbientVideo";

const MEDIA = "/media/master-map";

interface EstateClip {
  id: string;
  title: string;
  caption: string;
  src: string;
  poster: string;
  duration: string;
  /** Full film: native controls so the viewer can play, pause, seek and use full screen. */
  controls?: boolean;
}

/**
 * Estate Cinema playlist. The full V5 film leads, followed by the four V5 drone chapters.
 * The player, picker and captions below read only from this list.
 */
const ESTATE_CINEMA_CLIPS: EstateClip[] = [
  {
    id: "film-v5",
    title: "LakeCity Drone Film · Full V5",
    caption:
      "The full 90-second V5 drone film of the fully built-out LakeCity vision: the whole estate on Lake Chivero, LakeView Park and the 6-hole golf valley, KuMvura Estate, and the ~400 m wooded shoreline green belt.",
    src: MEDIA + "/lakecity-film-v5.mp4",
    poster: MEDIA + "/lakecity-film-v5-poster.jpg",
    duration: "90 s",
    controls: true,
  },
  {
    id: "v5-01",
    title: "Full City Aerial",
    caption: "High aerial pull-back revealing the whole built-out LakeCity estate between the wooded shoreline green belt and Lake Chivero.",
    src: MEDIA + "/v5-01-full-city-aerial.mp4",
    poster: MEDIA + "/v5-01-full-city-aerial-poster.jpg",
    duration: "8 s",
  },
  {
    id: "v5-02",
    title: "Golf Valley & Section A Ridge",
    caption: "Glide over the Section A ridge villas and the 6-hole golf valley, with the wooded shoreline and lake beyond.",
    src: MEDIA + "/v5-02-golf-valley-sweep.mp4",
    poster: MEDIA + "/v5-02-golf-valley-sweep-poster.jpg",
    duration: "9 s",
  },
  {
    id: "v5-03",
    title: "Descent over 400 m Green Belt",
    caption: "High-altitude descent over Lake Chivero and the ~400 m natural wooded green belt, with the estate set back from the water.",
    src: MEDIA + "/v5-03-descent-lakeview-kumvura.mp4",
    poster: MEDIA + "/v5-03-descent-lakeview-kumvura-poster.jpg",
    duration: "10 s",
  },
  {
    id: "v5-04",
    title: "Ridge-to-City Parallax",
    caption: "Ridge-to-city pull-back reveal across the built-out estate, the shoreline green belt and Lake Chivero.",
    src: MEDIA + "/v5-04-ridge-to-city-parallax.mp4",
    poster: MEDIA + "/v5-04-ridge-to-city-parallax-poster.jpg",
    duration: "9 s",
  },
];

interface VisionRender {
  id: string;
  src: string;
  title: string;
  caption: string;
  alt: string;
}

const SAT400M_RENDERS: VisionRender[] = [
  {
    id: "full-estate",
    src: "sat400m-full-estate-aerial.jpg",
    title: "Full estate aerial on real satellite",
    caption:
      "The whole LakeCity estate fully built out, placed on real Esri World Imagery (zoom 17) of Lake Chivero. The natural wooded shoreline green belt, about 403 m median along the main lakeside frontage, separates the estate from the water.",
    alt: "Aerial render of the fully built-out LakeCity estate on real satellite imagery, with a wide wooded green belt between the estate and Lake Chivero",
  },
  {
    id: "golf-valley",
    src: "sat400m-lakeview-golf-valley.jpg",
    title: "Section A ridge & golf valley",
    caption:
      "3D perspective from the Section A ridge across the 6-hole golf valley and LakeView Park, grounded on the real satellite shoreline. The true ~400 m wooded green belt runs along the lake on the right, with no homes on the water's edge.",
    alt: "3D render from the Section A ridge across the golf valley toward Lake Chivero, with the wooded shoreline green belt on the right",
  },
  {
    id: "verification",
    src: "sat400m-shoreline-buffer-verification.jpg",
    title: "Satellite distance check",
    caption:
      "Top-down Esri satellite view with the estate boundary, section footprints and measured lines to the satellite water's edge. Along the closest lakeside stretches the wooded buffer measures about 282–547 m, with a median of about 403 m.",
    alt: "Top-down satellite map showing the LakeCity estate boundary, Lake Chivero shoreline and measured distances across the wooded shoreline buffer",
  },
];

const GOLF_HOLES = [
  { hole: 1, par: 4, metres: 342 },
  { hole: 2, par: 4, metres: 292 },
  { hole: 3, par: 3, metres: 112 },
  { hole: 4, par: 4, metres: 328 },
  { hole: 5, par: 3, metres: 111 },
  { hole: 6, par: 4, metres: 348 },
];

const GOLF_FEATURES = [
  "Club House, Parking and Workshop",
  "Putting Green, Chipping Green and Driving Range",
  "Two central ponds linked by a winding stream with bridges",
  "Tree-lined fairways and white sand bunkers",
];

const ARCHITECTURE_POINTS = [
  "Sleek horizontal white roof planes",
  "Weathered vertical timber and boulder-inspired textured plaster",
  "Floor-to-ceiling clear glazing",
  "Nestled into indigenous miombo woodland and granite boulder formations",
  "Set back behind a natural wooded shoreline buffer next to Lake Chivero Recreational Park",
];

const LIFESTYLE_POINTS = [
  "Gym",
  "Tennis courts",
  "Indoor soccer",
  "Padel / paddle ball",
  "Swimming pool",
  "Squash",
  "Bowls lawn",
  "Sports clubhouses",
];

type Tab = "films" | "satellite" | "vision";

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="mt-3 space-y-1.5 text-sm text-[var(--lc-soft)]">
      {items.map((item) => (
        <li key={item} className="flex gap-2">
          <span className="mt-2 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--lc-gold)]" aria-hidden="true" />
          {item}
        </li>
      ))}
    </ul>
  );
}

function VisionImage({ src, alt, className }: { src: string; alt: string; className?: string }) {
  return (
    <img
      src={MEDIA + "/" + src}
      alt={alt}
      loading="lazy"
      className={"h-auto w-full rounded-md border border-[rgba(250,248,245,0.08)] object-cover " + (className ?? "")}
    />
  );
}

/** Collapsible "Estate Film & Atmosphere" strip. Sits below the map so it never covers it. */
export function EstateAtmosphere() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("films");
  const [activeId, setActiveId] = useState(ESTATE_CINEMA_CLIPS[0].id);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const stepLightbox = useCallback((delta: number) => {
    setLightbox((i) => (i == null ? i : (i + delta + SAT400M_RENDERS.length) % SAT400M_RENDERS.length));
  }, []);
  useEffect(() => {
    if (lightbox == null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
      if (e.key === "ArrowRight") stepLightbox(1);
      if (e.key === "ArrowLeft") stepLightbox(-1);
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [lightbox, stepLightbox]);
  const active = ESTATE_CINEMA_CLIPS.find((c) => c.id === activeId) ?? ESTATE_CINEMA_CLIPS[0];

  const tabClass = (t: Tab) =>
    "rounded-full border px-4 py-1.5 text-sm font-semibold " +
    (tab === t ? "border-[var(--lc-gold)] bg-[rgba(221,162,60,0.14)] text-[var(--lc-cream)]" : "border-[rgba(250,248,245,0.12)] text-[var(--lc-soft)]");

  return (
    <section className="lc-glass mt-6 overflow-hidden" data-testid="estate-atmosphere">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
        aria-expanded={open}
        aria-controls="estate-atmosphere-panel"
        onClick={() => setOpen((v) => !v)}
        data-testid="estate-atmosphere-toggle"
      >
        <span className="flex items-center gap-3">
          <Film className="h-5 w-5 text-[var(--lc-gold-top)]" aria-hidden="true" />
          <span>
            <span className="lc-eyebrow block">Estate Film &amp; Atmosphere</span>
            <span className="mt-1 block font-display text-xl text-[var(--lc-cream)]">Drone-style flyovers and the potential masterplan vision</span>
          </span>
        </span>
        <ChevronDown className={"h-5 w-5 shrink-0 text-[var(--lc-soft)] transition-transform " + (open ? "rotate-180" : "")} aria-hidden="true" />
      </button>

      {open && (
        <div id="estate-atmosphere-panel" className="border-t border-[rgba(250,248,245,0.08)] px-5 pb-5 pt-4" data-testid="estate-atmosphere-panel">
          <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Estate film and masterplan vision">
            <button type="button" role="tab" aria-selected={tab === "films"} className={tabClass("films")} onClick={() => setTab("films")} data-testid="estate-tab-films">
              Drone flyovers
            </button>
            <button type="button" role="tab" aria-selected={tab === "satellite"} className={tabClass("satellite")} onClick={() => setTab("satellite")} data-testid="estate-tab-satellite">
              Satellite Vision &amp; 400 m Green Belt
            </button>
            <button type="button" role="tab" aria-selected={tab === "vision"} className={tabClass("vision")} onClick={() => setTab("vision")} data-testid="estate-tab-vision">
              Potential Masterplan Vision
            </button>
          </div>

          {tab === "satellite" && (
            <div role="tabpanel" data-testid="estate-panel-satellite">
              <div className="mb-4 max-w-3xl">
                <p className="lc-eyebrow">Satellite-grounded vision · Lake Chivero, Zimbabwe</p>
                <h3 className="mt-1 font-display text-2xl text-[var(--lc-cream)]">A ~400 m natural wooded shoreline green belt</h3>
                <p className="mt-2 text-sm text-[var(--lc-soft)]">
                  These renders are grounded on real Esri World Imagery (zoom 17) satellite data of Lake Chivero, using the surveyed estate boundary.
                  Along the main lakeside frontage the wooded green belt between the estate and the water is about 400 m (median about 403 m). No homes
                  sit on the water&apos;s edge, and the estate is nestled next to Lake Chivero Recreational Park. Select any image to open it full screen.
                </p>
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {SAT400M_RENDERS.map((r, i) => (
                  <figure
                    key={r.id}
                    className={"overflow-hidden rounded-lg border border-[rgba(232,181,86,0.25)] bg-black " + (i === 0 ? "lg:col-span-2" : "")}
                    data-testid={"sat400m-card-" + r.id}
                  >
                    <button
                      type="button"
                      className="group relative block w-full"
                      onClick={() => setLightbox(i)}
                      aria-label={"Open " + r.title + " full screen"}
                      data-testid={"sat400m-open-" + r.id}
                    >
                      <img src={MEDIA + "/" + r.src} alt={r.alt} loading="lazy" className={"w-full object-cover " + (i === 0 ? "aspect-[16/9]" : "aspect-[16/9]")} />
                      <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-md bg-[rgba(7,38,28,0.85)] px-2 py-1 text-xs text-[var(--lc-cream)] opacity-90 group-hover:opacity-100">
                        <Expand className="h-3.5 w-3.5" aria-hidden="true" /> Expand
                      </span>
                    </button>
                    <figcaption className="bg-[rgba(7,38,28,0.9)] px-4 py-3 text-sm">
                      <span className="block font-semibold text-[var(--lc-cream)]">{r.title}</span>
                      <span className="mt-1 block text-[var(--lc-soft)]">{r.caption}</span>
                    </figcaption>
                  </figure>
                ))}
              </div>
              <p className="mt-3 text-xs text-[var(--lc-muted)]">
                Illustrative concept renders of a fully built-out estate vision. They are not survey imagery and do not show individual stands.
              </p>
            </div>
          )}

          {tab === "films" && (
            <div role="tabpanel" data-testid="estate-panel-films">
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
                <figure className="overflow-hidden rounded-lg border border-[rgba(232,181,86,0.25)] bg-black">
                  {active.controls ? (
                    <video
                      key={active.id}
                      src={active.src}
                      poster={active.poster}
                      controls
                      playsInline
                      preload="metadata"
                      className="aspect-video h-auto w-full bg-black"
                      aria-label={active.title}
                      data-testid="estate-film-v5-player"
                    />
                  ) : (
                    <AmbientVideo key={active.id} src={active.src} poster={active.poster} className="aspect-video h-auto w-full" />
                  )}
                  <figcaption className="flex flex-wrap items-baseline justify-between gap-2 bg-[rgba(7,38,28,0.9)] px-4 py-2 text-sm">
                    <span className="font-semibold text-[var(--lc-cream)]">{active.title}</span>
                    <span className="text-[var(--lc-soft)]">{active.caption}</span>
                  </figcaption>
                </figure>
                <ul className="grid grid-cols-2 gap-3 lg:grid-cols-1" aria-label="Choose a film">
                  {ESTATE_CINEMA_CLIPS.map((clip) => (
                    <li key={clip.id}>
                      <button
                        type="button"
                        onClick={() => setActiveId(clip.id)}
                        aria-pressed={clip.id === active.id}
                        className={
                          "flex w-full items-center gap-3 rounded-lg border p-2 text-left " +
                          (clip.id === active.id ? "border-[var(--lc-gold)] bg-[rgba(221,162,60,0.10)]" : "border-[rgba(250,248,245,0.10)]")
                        }
                        data-testid={"estate-clip-" + clip.id}
                      >
                        <img src={clip.poster} alt="" className="h-12 w-20 shrink-0 rounded object-cover" loading="lazy" />
                        <span>
                          <span className="block text-sm font-semibold text-[var(--lc-cream)]">{clip.title}</span>
                          <span className="block text-xs text-[var(--lc-muted)]">{clip.duration} · {clip.controls ? "full film with controls" : "muted loop"}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="mt-3 text-xs text-[var(--lc-muted)]">
                Illustrative drone-style concept films of a fully built-out estate vision, matched to real LakeCity drone footage. They are not survey
                imagery and do not show individual stands.
              </p>
            </div>
          )}

          {tab === "vision" && (
            <div role="tabpanel" className="space-y-6" data-testid="estate-panel-vision">
              <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" aria-labelledby="vision-golf-heading">
                <div>
                  <p className="lc-eyebrow">Potential Draft Design · LakeView Park</p>
                  <h3 id="vision-golf-heading" className="mt-1 font-display text-2xl text-[var(--lc-cream)]">Potential 6-Hole Golf Course Draft Design</h3>
                  <p className="mt-2 text-sm text-[var(--lc-soft)]">
                    6 holes · Par 22 · 1,533 m total. A potential draft design for LakeView Park, subject to change.
                  </p>
                  <div className="mt-3 overflow-hidden rounded-md border border-[rgba(250,248,245,0.10)]">
                    <table className="w-full text-left text-sm" data-testid="vision-golf-table">
                      <thead className="bg-[rgba(7,38,28,0.9)] text-xs uppercase tracking-wide text-[var(--lc-muted)]">
                        <tr>
                          <th scope="col" className="px-3 py-2">Hole</th>
                          <th scope="col" className="px-3 py-2">Par</th>
                          <th scope="col" className="px-3 py-2">Length</th>
                        </tr>
                      </thead>
                      <tbody className="text-[var(--lc-soft)]">
                        {GOLF_HOLES.map((h) => (
                          <tr key={h.hole} className="border-t border-[rgba(250,248,245,0.08)]">
                            <td className="px-3 py-1.5">Hole {h.hole}</td>
                            <td className="px-3 py-1.5">Par {h.par}</td>
                            <td className="px-3 py-1.5">{h.metres} m</td>
                          </tr>
                        ))}
                        <tr className="border-t border-[rgba(232,181,86,0.3)] font-semibold text-[var(--lc-cream)]">
                          <td className="px-3 py-1.5">Total</td>
                          <td className="px-3 py-1.5">Par 22</td>
                          <td className="px-3 py-1.5">1,533 m</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                  <Bullets items={GOLF_FEATURES} />
                </div>
                <figure>
                  <VisionImage src="vision-golf-course-plan.jpg" alt="Potential 6-hole golf course draft design plan for LakeView Park with ponds, stream, clubhouse and driving range" />
                  <figcaption className="mt-2 text-xs text-[var(--lc-muted)]">Potential draft design. Not a final layout.</figcaption>
                </figure>
              </section>

              <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]" aria-labelledby="vision-architecture-heading">
                <div>
                  <p className="lc-eyebrow">Architectural Language</p>
                  <h3 id="vision-architecture-heading" className="mt-1 font-display text-2xl text-[var(--lc-cream)]">Minimalistic Modern — Living in Nature</h3>
                  <Bullets items={ARCHITECTURE_POINTS} />
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <VisionImage src="vision-architecture-pavilion.jpg" alt="Single-storey minimalist modern pavilion home with a white roof plane among miombo trees" className="aspect-[4/3] sm:aspect-auto sm:h-full" />
                  <VisionImage src="vision-architecture-pavilion-deck.jpg" alt="Pavilion home with weathered vertical timber, clear glazing and a raised deck" className="aspect-[4/3] sm:aspect-auto sm:h-full" />
                  <VisionImage src="vision-architecture-boulder-home.jpg" alt="Modern home with a floating white roof plane set against granite boulders" className="aspect-[4/3] sm:aspect-auto sm:h-full" />
                </div>
              </section>

              <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]" aria-labelledby="vision-lifestyle-heading">
                <div>
                  <p className="lc-eyebrow">Lifestyle</p>
                  <h3 id="vision-lifestyle-heading" className="mt-1 font-display text-2xl text-[var(--lc-cream)]">Gym &amp; Lifestyle Club</h3>
                  <Bullets items={LIFESTYLE_POINTS} />
                  <div className="mt-4">
                    <VisionImage src="vision-clubhouse.jpg" alt="Clubhouse concept with a wide horizontal roof and stone walls on open lawn" />
                  </div>
                </div>
                <VisionImage src="vision-lifestyle-club.jpg" alt="Gym and lifestyle club references: gym, tennis, indoor soccer, padel, pool and squash" className="lg:max-h-[560px] lg:object-contain" />
              </section>

              <p className="text-xs text-[var(--lc-muted)]">
                Potential masterplan vision for LakeCity, Lake Chivero, Zimbabwe. Concepts are illustrative and subject to planning approval and change.
                Homes are set back from the lake behind a natural wooded shoreline buffer.
              </p>
            </div>
          )}
        </div>
      )}
      {lightbox != null && createPortal(
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[rgba(3,14,10,0.96)] p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={SAT400M_RENDERS[lightbox].title}
          onClick={() => setLightbox(null)}
          data-testid="sat400m-lightbox"
        >
          <div className="flex items-center justify-between gap-3 pb-3">
            <p className="font-display text-lg text-[var(--lc-cream)]">{SAT400M_RENDERS[lightbox].title}</p>
            <button
              type="button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[rgba(250,248,245,0.2)] text-[var(--lc-cream)]"
              onClick={() => setLightbox(null)}
              aria-label="Close full screen image"
              data-testid="sat400m-lightbox-close"
              autoFocus
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center" onClick={(e) => e.stopPropagation()}>
            <img
              src={MEDIA + "/" + SAT400M_RENDERS[lightbox].src}
              alt={SAT400M_RENDERS[lightbox].alt}
              className="max-h-full max-w-full rounded-md object-contain"
              data-testid="sat400m-lightbox-image"
            />
            <button
              type="button"
              className="absolute left-2 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-[rgba(7,38,28,0.85)] text-[var(--lc-cream)]"
              onClick={() => stepLightbox(-1)}
              aria-label="Previous image"
              data-testid="sat400m-lightbox-prev"
            >
              <ChevronLeft className="h-6 w-6" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="absolute right-2 top-1/2 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-[rgba(7,38,28,0.85)] text-[var(--lc-cream)]"
              onClick={() => stepLightbox(1)}
              aria-label="Next image"
              data-testid="sat400m-lightbox-next"
            >
              <ChevronRight className="h-6 w-6" aria-hidden="true" />
            </button>
          </div>
          <p className="mx-auto max-w-4xl pt-3 text-center text-sm text-[var(--lc-soft)]" onClick={(e) => e.stopPropagation()}>
            {SAT400M_RENDERS[lightbox].caption} ({lightbox + 1} / {SAT400M_RENDERS.length})
          </p>
        </div>,
        document.body,
      )}
    </section>
  );
}

export default EstateAtmosphere;
