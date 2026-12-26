import { useEffect } from "react";
import logoWordmark from "@/assets/logo-wordmark-sea-green.svg";

const PAGE_TITLE = "Site In Progress | LakeCity";

export default function SiteInProgressPage() {
  useEffect(() => {
    const previousTitle = document.title;
    const existingRobotsMeta = document.head.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const previousRobotsContent = existingRobotsMeta?.getAttribute("content");
    const robotsMeta = existingRobotsMeta ?? document.createElement("meta");

    document.title = PAGE_TITLE;
    if (!existingRobotsMeta) {
      robotsMeta.name = "robots";
      document.head.appendChild(robotsMeta);
    }
    robotsMeta.content = "noindex";

    return () => {
      document.title = previousTitle;
      if (!existingRobotsMeta) {
        robotsMeta.remove();
      } else if (previousRobotsContent == null) {
        robotsMeta.removeAttribute("content");
      } else {
        robotsMeta.setAttribute("content", previousRobotsContent);
      }
    };
  }, []);

  return (
    <main className="flex min-h-screen flex-col bg-white px-6 py-8 font-body text-foreground sm:px-10">
      <header className="mx-auto w-full max-w-6xl">
        <img src={logoWordmark} alt="LakeCity" className="h-9 w-auto sm:h-11" />
      </header>
      <div className="mx-auto flex w-full max-w-6xl flex-1 items-center py-16">
        <section className="w-full max-w-2xl" aria-labelledby="site-in-progress-title">
          <div className="h-1 w-20 bg-primary" aria-hidden="true" />
          <p className="mt-8 text-xs font-semibold uppercase tracking-[0.2em] text-primary">Kumvura stands portal</p>
          <h1 id="site-in-progress-title" className="mt-3 font-display text-4xl leading-tight text-foreground sm:text-5xl">
            Site In Progress
          </h1>
          <p className="mt-6 text-base leading-8 text-foreground/80 sm:text-lg">
            We're currently updating our Kumvura stands portal. Please check back shortly, or email{" "}
            <a href="mailto:accounts@lakecity.co.zw" className="font-medium text-primary underline decoration-primary/40 underline-offset-4">
              accounts@lakecity.co.zw
            </a>{" "}
            for assistance.
          </p>
        </section>
      </div>
    </main>
  );
}
