export const KUMVURA_HOW_TO_VIDEO_SRC = "/videos/kumvura-estate-stand-purchase-how-to.mp4";

/** LMS-style training module: Kumvura Estate — How to Purchase a Stand (~2:49, narrated). */
export function KumvuraHowToVideo() {
  return (
    <details className="lc-glass lc-fade-up mt-8 group p-4 sm:p-6" data-testid="kumvura-how-to-video">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--lc-gold-top)]">
        <span>
          <span className="block text-xs uppercase tracking-[0.18em] text-[var(--lc-gold-top)]">HOW TO RESERVE YOUR STAND</span>
          <span className="font-display text-xl sm:text-2xl text-[var(--lc-cream)]">Watch how to purchase a stand</span>
        </span>
        <span className="lc-btn-gold shrink-0 rounded-full px-4 py-2 text-sm font-medium" aria-hidden="true">
          <span className="group-open:hidden">▶ Watch</span>
          <span className="hidden group-open:inline">Hide</span>
        </span>
      </summary>
      <div className="mt-4 overflow-hidden rounded-lg bg-black aspect-video">
        <video
          controls
          playsInline
          preload="none"
          poster="/videos/kumvura-estate-stand-purchase-how-to-poster.jpg"
          className="h-full w-full"
          aria-label="Kumvura Estate — How to Purchase a Stand, narrated training video"
        >
          <source src={KUMVURA_HOW_TO_VIDEO_SRC} type="video/mp4" />
          Your browser can't play this video. <a href={KUMVURA_HOW_TO_VIDEO_SRC}>Download it</a>.
        </video>
      </div>
      <ol className="mt-5 grid gap-3 border-t border-border/60 pt-5 sm:grid-cols-2" aria-label="How to purchase a stand">
        {[
          "Pick a stand on the map",
          "Get your quote",
          "Enter your details",
          "Sign the digital offer",
          "Pay — or pay as a bill through Zikimall (Warwickshire)",
        ].map((step, index) => (
          <li key={step} className={`flex items-start gap-3 rounded-md border border-border/60 bg-secondary/30 p-3 text-sm leading-6 text-[var(--lc-cream)] ${index === 4 ? "sm:col-span-2" : ""}`}>
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground" aria-hidden="true">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
    </details>
  );
}
