import { cn } from "@/lib/utils";

export const PORTAL_HOW_TO_VIDEO_SRC = "/videos/portal-howto.mp4";
export const PORTAL_HOW_TO_POSTER_SRC = "/videos/portal-howto-poster.jpg";

const LABEL = "Watch: how to use the Customer Portal";

/** Quiet collapsible player for the Customer Portal how-to. Closed, it is one text row. */
export function PortalHowToVideo({
  tone = "portal",
  align = "start",
  className,
}: {
  tone?: "wizard" | "portal";
  align?: "start" | "center";
  className?: string;
}) {
  const wizard = tone === "wizard";
  return (
    <details className={cn("group", align === "center" && "text-center", className)} data-testid="portal-how-to-video">
      <summary
        className={cn(
          "block cursor-pointer list-none rounded text-sm leading-5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 [&::-webkit-details-marker]:hidden",
          wizard
            ? "text-[var(--lc-gold-top)] focus-visible:outline-[var(--lc-gold-top)]"
            : "text-primary focus-visible:outline-ring",
        )}
      >
        <span className="underline decoration-transparent underline-offset-4 group-hover:decoration-current">{LABEL}</span>
        <span className="group-open:hidden whitespace-nowrap font-medium" aria-hidden="true"> ▶ Watch</span>
        <span className="hidden group-open:inline whitespace-nowrap font-medium" aria-hidden="true"> Hide</span>
      </summary>
      <div className="mt-3 aspect-video overflow-hidden rounded-lg bg-black text-left">
        <video
          controls
          playsInline
          preload="none"
          poster={PORTAL_HOW_TO_POSTER_SRC}
          className="h-full w-full"
          aria-label="How to use the Customer Portal"
        >
          <source src={PORTAL_HOW_TO_VIDEO_SRC} type="video/mp4" />
          Your browser can't play this video. <a href={PORTAL_HOW_TO_VIDEO_SRC}>Download it</a>.
        </video>
      </div>
    </details>
  );
}
