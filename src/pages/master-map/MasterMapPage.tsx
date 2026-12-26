import { useEffect, useState } from "react";
import LakeCityMasterMap from "@/components/master-map/LakeCityMasterMap";
import { fetchRuntimeMapboxToken, publicMapboxToken, readMapboxToken } from "@/lib/master-map/stands";
import EstateAtmosphere from "@/components/master-map/EstateAtmosphere";

/** Preview route: LakeCity Master Map. Public, zero buyer PII, no prices or offers. */
export default function MasterMapPage() {
  // Build-time token first (local .env.local). Otherwise load the public token at runtime.
  const buildToken = publicMapboxToken(readMapboxToken());
  const [token, setToken] = useState(buildToken);
  const [tokenLoading, setTokenLoading] = useState(buildToken.length === 0);

  useEffect(() => {
    if (buildToken) return;
    let cancelled = false;
    fetchRuntimeMapboxToken()
      .then((runtimeToken) => {
        if (!cancelled) setToken(runtimeToken);
      })
      .finally(() => {
        if (!cancelled) setTokenLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [buildToken]);

  useEffect(() => {
    // Keep the area below the page dark instead of the portal's light body background.
    const body = document.body;
    const previousBg = body.style.backgroundColor;
    body.style.backgroundColor = "#07261c";
    const previous = document.title;
    document.title = "LakeCity Master Map (Preview)";
    return () => {
      document.title = previous;
      body.style.backgroundColor = previousBg;
    };
  }, []);

  return (
    <div className="lc-wizard relative isolate min-h-screen overflow-hidden bg-[var(--lc-page)] font-body">
      <main className="mx-auto w-full max-w-[1600px] px-4 py-8 sm:px-6 lg:py-10">
        <p className="lc-eyebrow">LakeCity · Estate master map · Preview</p>
        <h1 className="mt-3 max-w-3xl font-display text-4xl leading-[1.08] text-[var(--lc-cream)] sm:text-5xl">
          The whole LakeCity estate, <span className="text-[var(--lc-gold-top)]">stand by stand</span>
        </h1>
        <div className="mt-4 h-0.5 w-24 bg-[var(--lc-gold)]" aria-hidden="true" />
        <p className="mt-4 max-w-2xl text-sm text-[var(--lc-soft)] sm:text-base">
          Search an exact stand number to see its phase, area, straight-line distances to Lake Chivero and Harare CBD,
          and whether it is available.
        </p>
        <div className="mt-8">
          <LakeCityMasterMap token={token} tokenLoading={tokenLoading} />
        </div>
        <EstateAtmosphere />
        <p className="mt-4 text-xs text-[var(--lc-muted)]">
          Preview build. Availability is indicative and confirmed by LakeCity before any offer. Lake shoreline © OpenStreetMap contributors.
        </p>
      </main>
    </div>
  );
}
