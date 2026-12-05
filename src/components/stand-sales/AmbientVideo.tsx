import { useEffect, useRef, useState } from "react";

/** Muted, looping ambient clip. Starts only when visible; poster only for reduced motion, data saver, or errors. */
export function AmbientVideo({ src, poster, className = "" }: { src: string; poster: string; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [stillOnly, setStillOnly] = useState(() => {
    if (typeof window === "undefined") return true;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    return Boolean(reduced || saveData);
  });

  useEffect(() => {
    const video = ref.current;
    if (!video || stillOnly || typeof IntersectionObserver === "undefined") return;
    let visible = false;
    const sync = () => {
      if (visible && !document.hidden) {
        if (video.preload !== "auto") video.preload = "auto";
        video.play().catch(() => undefined);
      } else video.pause();
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }, { threshold: 0.1 });
    io.observe(video);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, [stillOnly]);

  if (stillOnly) return <img src={poster} alt="" aria-hidden="true" className={`object-cover ${className}`} />;
  return (
    <video
      ref={ref}
      className={`object-cover ${className}`}
      src={src}
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      tabIndex={-1}
      disablePictureInPicture
      onError={() => setStillOnly(true)}
    />
  );
}
