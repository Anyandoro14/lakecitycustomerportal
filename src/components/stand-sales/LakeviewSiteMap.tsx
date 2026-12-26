import { useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EstateSwitcher } from "@/components/stand-sales/EstateSwitcher";
import { formatMoney } from "@/lib/stand-sales/money";
import {
  LAKEVIEW_MAP_STANDS,
  LAKEVIEW_MAP_TITLE,
  LAKEVIEW_POLYGON_COVERAGE,
  LAKEVIEW_RELEASE_STANDS,
  LAKEVIEW_NORTH_UP,
  canStartLakeviewOffer,
  countLakeviewAvailable,
  findLakeviewInventory,
  lakeviewPolygonPoints,
  lakeviewQuoteFor,
  lakeviewScreenY,
  lakeviewViewBox,
  lakeviewVisualStatus,
  type LakeviewInventoryStand,
  type LakeviewMapStand,
  type LakeviewSectionFocus,
} from "@/lib/stand-sales/lakeview-map";
import { LAKEVIEW_PRICING, VAT_NOTE } from "../../../supabase/functions/_shared/stand-pricing.ts";

const MAP_PAINT = {
  available: { fill: "#2fa866", edge: "#9be3bd", width: 1.5, opacity: 1 },
  premium: { fill: "#c98b2c", edge: "#f5d48f", width: 1.8, opacity: 1 },
  not_available: { fill: "#c24a44", edge: "#f08a85", width: 1.1, opacity: 0.58 },
} as const;

const SELECTED = { fill: "#f0c264", edge: "#faf8f5" };
const HALO = "#07261c";
const MIN_RENDERED_PX = 8.5;

const V5_VISUALS = {
  heroVideo: "/media/master-map/v5-02-golf-valley-sweep.mp4",
  heroPoster: "/media/master-map/v5-02-golf-valley-sweep-poster.jpg",
  cityVideo: "/media/master-map/v5-01-full-city-aerial.mp4",
  cityPoster: "/media/master-map/v5-01-full-city-aerial-poster.jpg",
  golfValleyStill: "/media/master-map/sat400m-lakeview-golf-valley.jpg",
  fullEstateStill: "/media/master-map/sat400m-full-estate-aerial.jpg",
} as const;

export function LakeviewSiteMap({
  inventory,
  inventoryError,
  onRetry,
}: {
  inventory: readonly LakeviewInventoryStand[] | null;
  inventoryError?: string | null;
  onRetry?: () => void;
}) {
  const [picked, setPicked] = useState<LakeviewMapStand | null>(null);
  const [hovered, setHovered] = useState<number | null>(null);
  const [focus, setFocus] = useState<LakeviewSectionFocus>("B");
  const [zoom, setZoom] = useState(1);
  const [renderedWidth, setRenderedWidth] = useState(880);
  const svgRef = useRef<SVGSVGElement>(null);

  const { viewBox, width: viewWidth } = useMemo(() => lakeviewViewBox(focus), [focus]);
  const visibleMapStands = useMemo(
    () =>
      LAKEVIEW_MAP_STANDS.filter(
        (s) => s.polygon.length >= 3 && (focus === "all" || s.section === focus),
      ),
    [focus],
  );
  const directoryStands = useMemo(
    () =>
      LAKEVIEW_RELEASE_STANDS.filter((s) => focus === "all" || s.section === focus),
    [focus],
  );

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => setRenderedWidth(entry.contentRect.width));
    ro.observe(svg);
    return () => ro.disconnect();
  }, []);

  const pxPerUnit = viewWidth > 0 ? renderedWidth / viewWidth : 1;
  const availableCount = countLakeviewAvailable(inventory) ?? LAKEVIEW_RELEASE_STANDS.length;
  const totalCount = LAKEVIEW_RELEASE_STANDS.length;
  const pickedRow = picked ? findLakeviewInventory(picked, inventory) : null;
  const pickedQuote = picked ? lakeviewQuoteFor(picked, pickedRow) : null;
  const offerReady = picked ? canStartLakeviewOffer(picked, pickedRow) : false;

  const legend = [
    { status: "available", label: "Available ($45/m²)", ...MAP_PAINT.available },
    { status: "premium", label: "Premium ($50/m²)", ...MAP_PAINT.premium },
    { status: "not_available", label: "Not available", ...MAP_PAINT.not_available },
  ];

  return (
    <section className="lc-fade-up" data-testid="lakeview-site-map">
      <EstateSwitcher active="lakeview" />
      <div>
        <span
          className="lc-availability-label"
          data-testid="lakeview-available-badge"
          role="status"
          aria-live="polite"
          aria-atomic="true"
        >
          <span className="lc-availability-label__estate font-display">LakeView Park</span>
          <span className="lc-availability-label__separator" aria-hidden="true" />
          <span className="lc-availability-label__status">
            {"SECTIONS A & B — "}
            <span className="lc-availability-label__count">{availableCount}</span>
            {` OF ${totalCount} STANDS AVAILABLE`}
          </span>
        </span>
      </div>

      <h1 className="mt-4 max-w-3xl font-display text-4xl leading-[1.08] text-[var(--lc-cream)] sm:text-6xl">
        LakeView Park <span className="text-[var(--lc-gold-top)]">Stands</span>
      </h1>
      <div className="mt-4 h-0.5 w-24 bg-[var(--lc-gold)]" aria-hidden="true" />
      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[var(--lc-soft)] sm:text-base">
        35 higher-tier stands in Sections A &amp; B overlooking the LakeView golf valley and ~400 m
        wooded Lake Chivero green belt — 6 Premium plots ($50/m²) and 29 Regular Section B plots ($45/m²).
        Deposit $5,000 · 10% p.a. reducing-balance over 49 equal monthly instalments · penalty-free early settlement.
      </p>

      {/* Interactive SVG Stand Map */}
      <div className="lc-glass lc-fade-up lc-stagger-1 mt-8 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-xl sm:text-2xl">Select an available LakeView stand</h2>
            <p className="mt-1 text-xs text-[var(--lc-muted)]">
              Primary focus on Section B · Click any green or gold stand to view its exact offer and payment plan.
            </p>
          </div>
          <ul className="flex flex-wrap gap-4 text-sm text-[var(--lc-soft)]" data-testid="lakeview-map-key">
            {legend.map((item) => (
              <li key={item.status} className="flex items-center gap-2">
                <span
                  className="inline-block h-3.5 w-3.5 rounded-[3px]"
                  style={{
                    background: item.fill,
                    opacity: item.opacity,
                    outline: `1.5px solid ${item.edge}`,
                    outlineOffset: -1.5,
                  }}
                  aria-hidden="true"
                />
                {item.label}
              </li>
            ))}
          </ul>
        </div>

        {inventoryError && (
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm" data-testid="stands-error">
            <p>{inventoryError}</p>
            {onRetry && (
              <Button type="button" variant="outline" size="sm" className="lc-btn-outline" onClick={onRetry}>
                Try again
              </Button>
            )}
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Section focus">
            {(
              [
                ["B", "Section B (32 · Primary)"],
                ["all", "All Sections (35)"],
                ["A", "Section A · Golf Estate (3)"],
              ] as const
            ).map(([key, label]) => (
              <Button
                key={key}
                type="button"
                size="sm"
                variant={focus === key ? "default" : "outline"}
                className={focus === key ? "lc-btn-gold h-8 text-xs" : "lc-btn-outline h-8 text-xs"}
                onClick={() => {
                  setFocus(key);
                  setZoom(1);
                }}
              >
                {label}
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="lc-btn-outline h-9 w-9"
              aria-label="Zoom out"
              disabled={zoom <= 1}
              onClick={() => setZoom((z) => Math.max(1, z - 0.5))}
            >
              <Minus className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="lc-btn-outline h-9 w-9"
              aria-label="Zoom in"
              disabled={zoom >= 3}
              onClick={() => setZoom((z) => Math.min(3, z + 0.5))}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
        </div>

        <div className="mt-3 overflow-auto rounded-xl border border-[rgba(250,248,245,0.08)] bg-[rgba(4,24,18,0.55)]" style={{ touchAction: "pan-x pan-y pinch-zoom" }}>
          <svg
            ref={svgRef}
            viewBox={viewBox}
            className="block h-auto min-w-[340px]"
            style={{ width: `${zoom * 100}%` }}
            role="group"
            aria-label={LAKEVIEW_MAP_TITLE}
          >
            <g transform={LAKEVIEW_NORTH_UP}>
              {visibleMapStands.map((stand) => {
                const visualStatus = lakeviewVisualStatus(stand, inventory);
                const paint = MAP_PAINT[visualStatus];
                const selected = picked?.stand === stand.stand;
                return (
                  <polygon
                    key={`lv-${stand.stand}`}
                    data-testid={stand.selectable ? `plot-${stand.stand}` : undefined}
                    points={lakeviewPolygonPoints(stand.polygon)}
                    fill={selected ? SELECTED.fill : paint.fill}
                    fillOpacity={selected ? 1 : paint.opacity}
                    stroke={selected ? SELECTED.edge : paint.edge}
                    strokeWidth={paint.width}
                    strokeLinejoin="miter"
                    className={
                      stand.selectable
                        ? "cursor-pointer outline-none focus-visible:[stroke:#f5d48f] focus-visible:[stroke-width:3]"
                        : "cursor-default outline-none"
                    }
                    role={stand.selectable ? "button" : undefined}
                    tabIndex={stand.selectable ? 0 : -1}
                    aria-label={stand.selectable ? `Stand ${stand.stand}, Section ${stand.section}` : undefined}
                    onMouseEnter={() => stand.selectable && setHovered(stand.stand)}
                    onMouseLeave={() => setHovered((h) => (h === stand.stand ? null : h))}
                    onFocus={() => stand.selectable && setHovered(stand.stand)}
                    onClick={() => stand.selectable && setPicked(stand)}
                    onKeyDown={(event) => {
                      if (stand.selectable && (event.key === "Enter" || event.key === " ")) {
                        event.preventDefault();
                        setPicked(stand);
                      }
                    }}
                  />
                );
              })}
            </g>
            {visibleMapStands
              .filter((s) => s.selectable)
              .map((stand) => {
                const [cx, cy] = centroid(stand.polygon);
                const size = labelSize(stand);
                const reveal = hovered === stand.stand || picked?.stand === stand.stand;
                if (size * pxPerUnit < MIN_RENDERED_PX && !reveal) return null;
                return (
                  <text
                    key={`lv-label-${stand.stand}`}
                    x={cx}
                    y={lakeviewScreenY(cy)}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#ffffff"
                    stroke={HALO}
                    strokeWidth={Math.max(1.6, size * 0.22)}
                    paintOrder="stroke"
                    fontSize={reveal ? Math.max(size, MIN_RENDERED_PX / Math.max(pxPerUnit, 0.2)) : size}
                    fontWeight={600}
                    fontFamily="Inter, Helvetica, Arial, sans-serif"
                    pointerEvents="none"
                  >
                    {stand.label}
                  </text>
                );
              })}
          </svg>
        </div>

        {LAKEVIEW_POLYGON_COVERAGE.pending.length > 0 && (
          <p className="mt-3 text-xs text-[var(--lc-muted)]">
            Showing {LAKEVIEW_POLYGON_COVERAGE.verified} of {LAKEVIEW_POLYGON_COVERAGE.total} stands plotted on the SVG map;
            all {LAKEVIEW_POLYGON_COVERAGE.total} Section A &amp; B stands are selectable below while the remaining{" "}
            {LAKEVIEW_POLYGON_COVERAGE.pending.length} survey polygons finalize.
          </p>
        )}
      </div>

      {/* All 35 LakeView Stands Directory (clickable directly into popup -> offer wizard) */}
      <div className="lc-glass lc-fade-up mt-6 p-4 sm:p-6" data-testid="lakeview-stand-directory">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-xl sm:text-2xl">
            LakeView Park Release ({directoryStands.length} stands)
          </h2>
          <p className="text-xs text-[var(--lc-soft)]">
            Upfront due now: {formatMoney(LAKEVIEW_PRICING.dueNowUsd * 100)} ($5,000 deposit + $500 legal fee)
          </p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {directoryStands.map((stand) => {
            const row = findLakeviewInventory(stand, inventory);
            const quote = lakeviewQuoteFor(stand, row);
            const status = lakeviewVisualStatus(stand, inventory);
            const isPremium = stand.tier === "premium";
            const isSold = status === "not_available";
            return (
              <button
                key={stand.stand}
                type="button"
                data-testid={`lakeview-card-${stand.stand}`}
                onClick={() => setPicked(stand)}
                className="group rounded-xl border border-[rgba(250,248,245,0.12)] bg-[rgba(7,38,28,0.52)] p-4 text-left transition hover:border-[var(--lc-gold)] hover:bg-[rgba(11,55,40,0.75)]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-xl text-[var(--lc-cream)]">Stand {stand.stand}</span>
                  <span
                    className={
                      isSold
                        ? "rounded-full bg-[#c24a44]/30 px-2.5 py-0.5 text-[11px] font-medium text-[#f5b7b4]"
                        : isPremium
                          ? "rounded-full bg-[#c98b2c]/30 px-2.5 py-0.5 text-[11px] font-semibold text-[#f5d48f]"
                          : "rounded-full bg-[#2fa866]/25 px-2.5 py-0.5 text-[11px] font-medium text-[#9be3bd]"
                    }
                  >
                    {isSold ? "Not available" : isPremium ? "Premium · $50/m²" : "Regular · $45/m²"}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[var(--lc-soft)]">
                  Section {stand.section} · {stand.land_use ?? "Residential"} · {stand.area_sqm ?? row?.sizeSqm ?? 1200} m²
                </p>
                {quote && (
                  <div className="mt-3 flex items-baseline justify-between border-t border-[rgba(250,248,245,0.08)] pt-2.5 text-sm">
                    <span className="font-semibold text-[var(--lc-cream)]">{formatMoney(quote.priceCents)}</span>
                    <span className="text-xs text-[var(--lc-gold-top)]">{formatMoney(quote.monthlyCents)}/mo × 49</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* V5 Render AI Aerial Film & Satellite Vision Showcase */}
      <div className="lc-glass lc-fade-up mt-6 p-4 sm:p-6" data-testid="lakeview-v5-visuals">
        <p className="lc-eyebrow">LakeView Park Vision</p>
        <h2 className="mt-1 font-display text-xl sm:text-2xl">Aerial Flyovers &amp; 400 m Green Belt Renders</h2>
        <p className="mt-1 text-xs text-[var(--lc-soft)]">
          Satellite-grounded V5 renders showing the Section A &amp; B ridge, 6-hole golf valley, and ~400 m wooded Lake Chivero shoreline buffer.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <figure className="overflow-hidden rounded-xl border border-[rgba(250,248,245,0.12)] bg-black/40">
            <video
              controls
              playsInline
              preload="metadata"
              poster={V5_VISUALS.heroPoster}
              className="aspect-video w-full object-cover"
            >
              <source src={V5_VISUALS.heroVideo} type="video/mp4" />
            </video>
            <figcaption className="px-3 py-2 text-xs text-[var(--lc-soft)]">
              Section A &amp; B Ridge &amp; 6-Hole Golf Valley Sweep
            </figcaption>
          </figure>
          <figure className="overflow-hidden rounded-xl border border-[rgba(250,248,245,0.12)] bg-black/40">
            <video
              controls
              playsInline
              preload="metadata"
              poster={V5_VISUALS.cityPoster}
              className="aspect-video w-full object-cover"
            >
              <source src={V5_VISUALS.cityVideo} type="video/mp4" />
            </video>
            <figcaption className="px-3 py-2 text-xs text-[var(--lc-soft)]">
              LakeCity Full-Estate Aerial Reveal
            </figcaption>
          </figure>
          <figure className="overflow-hidden rounded-xl border border-[rgba(250,248,245,0.12)] bg-black/30">
            <img
              src={V5_VISUALS.golfValleyStill}
              alt="LakeView Park Section A and B ridge overlooking the 6-hole golf valley and wooded Lake Chivero green belt"
              loading="lazy"
              className="aspect-video w-full object-cover"
            />
            <figcaption className="px-3 py-2 text-xs text-[var(--lc-soft)]">
              Section A Ridge &amp; LakeView Golf Valley (~400 m shoreline buffer)
            </figcaption>
          </figure>
          <figure className="overflow-hidden rounded-xl border border-[rgba(250,248,245,0.12)] bg-black/30">
            <img
              src={V5_VISUALS.fullEstateStill}
              alt="Full LakeCity satellite-grounded aerial vision beside Lake Chivero"
              loading="lazy"
              className="aspect-video w-full object-cover"
            />
            <figcaption className="px-3 py-2 text-xs text-[var(--lc-soft)]">
              Full LakeCity Estate &amp; National Parks Setting
            </figcaption>
          </figure>
        </div>
      </div>

      {/* Stand Quick-Look Popup -> Direct Offer CTA */}
      <Dialog open={picked !== null} onOpenChange={(open) => { if (!open) setPicked(null); }}>
        <DialogContent
          className="lc-wizard gap-0 overflow-hidden border border-[rgba(250,248,245,0.14)] bg-[var(--lc-surface)] p-0 text-[var(--lc-cream)] sm:max-w-md sm:rounded-2xl max-sm:bottom-0 max-sm:top-auto max-sm:max-h-[85vh] max-sm:translate-y-0 max-sm:overflow-y-auto max-sm:rounded-b-none max-sm:rounded-t-3xl [&>button]:text-[var(--lc-cream)] [&>button]:opacity-90"
          data-testid="lakeview-stand-popup"
        >
          <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-[rgba(250,248,245,0.3)] sm:hidden" aria-hidden="true" />
          {picked && (
            <div className="p-6">
              <DialogHeader className="text-left">
                <p className="lc-eyebrow">
                  LakeView Park · Section {picked.section} · {picked.tier === "premium" ? "Premium ($50/m²)" : "Regular ($45/m²)"}
                </p>
                <DialogTitle className="mt-1 font-display text-3xl text-[var(--lc-cream)]">
                  Stand {picked.stand}
                </DialogTitle>
                <DialogDescription className="text-sm text-[var(--lc-soft)]">
                  {picked.land_use ?? "Residential"} · {pickedRow?.sizeSqm ?? picked.area_sqm ?? 1200} m² · {VAT_NOTE}
                </DialogDescription>
              </DialogHeader>

              {pickedQuote && offerReady ? (
                <div className="mt-5 space-y-4">
                  <div className="grid grid-cols-2 gap-3 rounded-xl border border-[rgba(250,248,245,0.12)] bg-[rgba(7,38,28,0.55)] p-4">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-[var(--lc-muted)]">Stand price</p>
                      <p className="font-display text-2xl font-semibold text-[var(--lc-cream)]">
                        {formatMoney(pickedQuote.priceCents)}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs uppercase tracking-wider text-[var(--lc-muted)]">Due now</p>
                      <p className="font-display text-2xl font-semibold text-[var(--lc-gold-top)]">
                        {formatMoney(pickedQuote.dueNowCents)}
                      </p>
                    </div>
                  </div>
                  <dl className="space-y-1.5 text-sm">
                    <div className="lc-row">
                      <dt>Deposit (2 × $2,500 over 60 days)</dt>
                      <dd>{formatMoney(pickedQuote.depositCents)}</dd>
                    </div>
                    <div className="lc-row">
                      <dt>Agreement of Sale legal fee</dt>
                      <dd>{formatMoney(pickedQuote.legalFeeCents)}</dd>
                    </div>
                    <div className="lc-row">
                      <dt>Interest</dt>
                      <dd>10% p.a. reducing-balance</dd>
                    </div>
                    <div className="lc-row">
                      <dt>49 equal monthly instalments</dt>
                      <dd className="font-semibold text-[var(--lc-gold-top)]">{formatMoney(pickedQuote.monthlyCents)}/mo</dd>
                    </div>
                  </dl>
                  <p className="text-xs text-[var(--lc-muted)]">
                    51 periods total (Periods 0–50) · Penalty-free early settlement · Legal fee payable to Chigwanda Legal Practitioners.
                  </p>
                  <Button asChild className="lc-btn-gold h-12 w-full text-base">
                    <Link to={`/stands/${picked.stand}`} data-testid="create-offer">
                      See my offer
                    </Link>
                  </Button>
                </div>
              ) : (
                <div className="mt-5 space-y-4">
                  <p className="text-sm text-[var(--lc-soft)]">This stand is no longer open for an offer.</p>
                  <Button type="button" disabled className="lc-btn-gold h-12 w-full">
                    See my offer
                  </Button>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function centroid(polygon: [number, number][]): [number, number] {
  const x = polygon.reduce((sum, point) => sum + point[0], 0) / polygon.length;
  const y = polygon.reduce((sum, point) => sum + point[1], 0) / polygon.length;
  return [x, y];
}

function labelSize(stand: LakeviewMapStand) {
  const xs = stand.polygon.map((point) => point[0]);
  const ys = stand.polygon.map((point) => point[1]);
  const span = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  return Math.max(6, Math.min(13, span * 0.3));
}
