import { useState } from "react";
import { ChevronDown, Film } from "lucide-react";
import { AmbientVideo } from "@/components/stand-sales/AmbientVideo";

const MEDIA = "/media/master-map";

interface EstateClip {
  id: string;
  title: string;
  caption: string;
  src: string;
  poster: string;
  duration: string;
}

const ESTATE_CLIPS: EstateClip[] = [
  {
    id: "hero",
    title: "Hero flyover · LakeView Park & Golf Course",
    caption: "Midday drone glide along the black asphalt road over LakeView Park (Sections A, B, O) and the 6-hole golf course, with the wooded shoreline buffer and Lake Chivero beyond.",
    src: MEDIA + "/hero-flyover.mp4",
    poster: MEDIA + "/hero-flyover-poster.jpg",
    duration: "10 s",
  },
  {
    id: "lakeview-golf",
    title: "LakeView Park A/B/O & Golf Course",
    caption: "Drone glide over the fairways, ponds, clubhouse and lifestyle club grounds of LakeView Park, with minimalist modern homes in the woodland.",
    src: MEDIA + "/ambient-lakeview-golf.mp4",
    poster: MEDIA + "/ambient-lakeview-golf-poster.jpg",
    duration: "8 s",
  },
  {
    id: "kumvura",
    title: "KuMvura Estate M/K/J",
    caption: "Drone glide over KuMvura Estate: pavilion and multi-storey modern homes among miombo woodland and granite boulders, toward the shoreline buffer and lake.",
    src: MEDIA + "/ambient-kumvura-estate.mp4",
    poster: MEDIA + "/ambient-kumvura-estate-poster.jpg",
    duration: "8 s",
  },
  {
    id: "shoreline-parks",
    title: "Shoreline & National Parks",
    caption: "High-altitude pull-out over the natural wooded shoreline buffer along Lake Chivero and the national park bushland and hills, with the estate set back inland.",
    src: MEDIA + "/ambient-shoreline-parks.mp4",
    poster: MEDIA + "/ambient-shoreline-parks-poster.jpg",
    duration: "8 s",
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

type Tab = "films" | "vision";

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
  const [activeId, setActiveId] = useState(ESTATE_CLIPS[0].id);
  const active = ESTATE_CLIPS.find((c) => c.id === activeId) ?? ESTATE_CLIPS[0];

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
            <button type="button" role="tab" aria-selected={tab === "vision"} className={tabClass("vision")} onClick={() => setTab("vision")} data-testid="estate-tab-vision">
              Potential Masterplan Vision
            </button>
          </div>

          {tab === "films" && (
            <div role="tabpanel" data-testid="estate-panel-films">
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
                <figure className="overflow-hidden rounded-lg border border-[rgba(232,181,86,0.25)] bg-black">
                  <AmbientVideo key={active.id} src={active.src} poster={active.poster} className="aspect-video h-auto w-full" />
                  <figcaption className="flex flex-wrap items-baseline justify-between gap-2 bg-[rgba(7,38,28,0.9)] px-4 py-2 text-sm">
                    <span className="font-semibold text-[var(--lc-cream)]">{active.title}</span>
                    <span className="text-[var(--lc-soft)]">{active.caption}</span>
                  </figcaption>
                </figure>
                <ul className="grid grid-cols-2 gap-3 lg:grid-cols-1" aria-label="Choose a film">
                  {ESTATE_CLIPS.map((clip) => (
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
                          <span className="block text-xs text-[var(--lc-muted)]">{clip.duration} · muted loop</span>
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
    </section>
  );
}

export default EstateAtmosphere;
