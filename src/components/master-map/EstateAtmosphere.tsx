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
    title: "Hero flyover",
    caption: "Golden-hour glide over the Lake Chivero shoreline toward the estate.",
    src: MEDIA + "/hero-flyover.mp4",
    poster: MEDIA + "/hero-flyover-poster.jpg",
    duration: "10 s",
  },
  {
    id: "lakefront",
    title: "Lakefront",
    caption: "Slow dusk pan along the tranquil shoreline.",
    src: MEDIA + "/ambient-lakefront.mp4",
    poster: MEDIA + "/ambient-lakefront-poster.jpg",
    duration: "8 s",
  },
  {
    id: "woodland",
    title: "Woodland & flora",
    caption: "Miombo canopy, msasa colour and granite kopjes.",
    src: MEDIA + "/ambient-woodland.mp4",
    poster: MEDIA + "/ambient-woodland-poster.jpg",
    duration: "8 s",
  },
  {
    id: "dusk",
    title: "Dusk luxury",
    caption: "Twilight sweep past granite boulders and a lit estate avenue.",
    src: MEDIA + "/ambient-dusk-estate.mp4",
    poster: MEDIA + "/ambient-dusk-estate-poster.jpg",
    duration: "8 s",
  },
];

const ESTATE_STILLS = [
  { src: MEDIA + "/still-lakefront-dusk.jpg", alt: "Lake Chivero shoreline at dusk with granite rocks" },
  { src: MEDIA + "/still-granite-kopje.jpg", alt: "Sculptural granite kopje among miombo trees" },
  { src: MEDIA + "/still-estate-avenue.jpg", alt: "Lit estate avenue at twilight" },
  { src: MEDIA + "/still-lake-aerial-estate.jpg", alt: "Aerial dusk view of a wooded estate beside a lake" },
  { src: MEDIA + "/still-emerald-gold-texture.jpg", alt: "Deep emerald and burnished gold texture" },
];

/** Collapsible "Estate Film & Atmosphere" strip. Sits below the map so it never covers it. */
export function EstateAtmosphere() {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState(ESTATE_CLIPS[0].id);
  const active = ESTATE_CLIPS.find((c) => c.id === activeId) ?? ESTATE_CLIPS[0];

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
            <span className="mt-1 block font-display text-xl text-[var(--lc-cream)]">Flyover and ambient films of the estate setting</span>
          </span>
        </span>
        <ChevronDown className={"h-5 w-5 shrink-0 text-[var(--lc-soft)] transition-transform " + (open ? "rotate-180" : "")} aria-hidden="true" />
      </button>

      {open && (
        <div id="estate-atmosphere-panel" className="border-t border-[rgba(250,248,245,0.08)] px-5 pb-5 pt-4" data-testid="estate-atmosphere-panel">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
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
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5" aria-label="Estate atmosphere stills">
            {ESTATE_STILLS.map((s) => (
              <li key={s.src} className="overflow-hidden rounded-md border border-[rgba(250,248,245,0.08)]">
                <img src={s.src} alt={s.alt} className="aspect-video h-auto w-full object-cover" loading="lazy" />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-[var(--lc-muted)]">
            Illustrative atmosphere films and stills. They are not survey imagery and do not show individual stands.
          </p>
        </div>
      )}
    </section>
  );
}

export default EstateAtmosphere;
