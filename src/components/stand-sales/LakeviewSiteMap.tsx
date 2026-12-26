import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Minus, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EstateSwitcher } from "@/components/stand-sales/EstateSwitcher";
import { KumvuraHowToVideo } from "@/components/stand-sales/KumvuraHowToVideo";
import { formatMoney } from "@/lib/stand-sales/money";
import {
  LAKEVIEW_MAP_TITLE,
  LAKEVIEW_NORTH_UP,
  LAKEVIEW_ORIENTATION,
  LAKEVIEW_POLYGON_COVERAGE,
  LAKEVIEW_RELEASE_STANDS,
  canStartLakeviewOffer,
  countLakeviewAvailable,
  findLakeviewInventory,
  lakeviewPolygonPoints,
  lakeviewPolylinePath,
  lakeviewQuoteFor,
  lakeviewScreenY,
  lakeviewViewBox,
  lakeviewVisualStatus,
  type LakeviewInventoryStand,
  type LakeviewMapStand,
  type LakeviewSectionFocus,
} from "@/lib/stand-sales/lakeview-map";
import { LAKEVIEW_PRICING, VAT_NOTE } from "../../../supabase/functions/_shared/stand-pricing.ts";

// Paint tokens matched 1:1 with KumvuraSiteMap.tsx
const MAP_PAINT = {
  available: { fill: "#2fa866", edge: "#9be3bd", width: 1.5, opacity: 1 },
  premium: { fill: "#c98b2c", edge: "#f5d48f", width: 1.8, opacity: 1 },
  not_available: { fill: "#c24a44", edge: "#f08a85", width: 1.2, opacity: 0.78 },
} as const;
const SELECTED = { fill: "#dda23c", edge: "#faf8f5" };
const CREAM = "#faf8f5";
const HALO = "#07261c";
const MIN_RENDERED_PX = 8.5;
const LAKE_FILL = "rgba(72, 132, 175, 0.16)";
const LAKE_EDGE = "rgba(120, 168, 205, 0.36)";
const PARK_FILL = "rgba(72, 118, 82, 0.14)";
const GOLF_FILL = "rgba(62, 148, 88, 0.18)";
const GOLF_EDGE = "rgba(136, 208, 152, 0.38)";
const POND_FILL = "rgba(72, 132, 175, 0.28)";
const STREAM_STROKE = "rgba(104, 168, 208, 0.42)";
const CONTEXT_PARCEL_FILL = "rgba(194, 74, 68, 0.22)";
const CONTEXT_PARCEL_EDGE = "rgba(240, 138, 133, 0.32)";
const ROAD_EDGE = "rgba(196, 178, 148, 0.45)";
const CONTOUR_STROKE = "rgba(182, 168, 140, 0.18)";
const CONTEXT_LABEL = "rgba(235, 226, 210, 0.84)";
const CONTEXT_LABEL_MUTED = "rgba(205, 196, 180, 0.58)";
const TEXTURE_OPACITY = 0.32;
const SAT_MOSAIC = {
  href: "/media/lakeview-map/sat-context.webp",
  minX: -53.4,
  maxX: 2490.6,
  minY: 1136.8,
  maxY: 2631.2,
} as const;


function fillBounds(polygon: readonly (readonly [number, number])[]) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const [x, y] of polygon) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  return { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY };
}

function polygonCenter(polygon: readonly (readonly [number, number])[]): [number, number] {
  let sx = 0;
  let sy = 0;
  for (const [x, y] of polygon) {
    sx += x;
    sy += y;
  }
  return [sx / polygon.length, sy / polygon.length];
}

function polygonSize(polygon: readonly (readonly [number, number])[]): [number, number] {
  const b = fillBounds(polygon);
  return [b.w, b.h];
}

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
  const [focus, setFocus] = useState<LakeviewSectionFocus>("all");
  const [zoom, setZoom] = useState(1);
  const [renderedWidth, setRenderedWidth] = useState(880);
  const svgRef = useRef<SVGSVGElement>(null);

  const { viewBox, width: viewWidth } = useMemo(() => lakeviewViewBox(focus), [focus]);
  const plottedReleaseStands = useMemo(
    () => LAKEVIEW_RELEASE_STANDS.filter((s) => s.polygon.length >= 3),
    [],
  );

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => setRenderedWidth(entry.contentRect.width));
    ro.observe(svg);
    return () => ro.disconnect();
  }, []);

  const pxPerUnit = viewWidth > 0 ? renderedWidth / viewWidth : 1;
  const availableCount = countLakeviewAvailable(inventory);
  const totalCount = inventory?.length ?? LAKEVIEW_RELEASE_STANDS.length;
  const showTotal = availableCount !== null && totalCount >= availableCount;
  const finalFew = availableCount !== null && availableCount >= 2 && availableCount <= 5;
  const availabilityText = availableCount === null
    ? "CHECKING AVAILABILITY"
    : availableCount === 0
      ? "FULLY ALLOCATED"
      : availableCount === 1
        ? "FINAL STAND"
        : finalFew
          ? "STANDS"
          : "STANDS REMAINING";
  const availabilityAccessibleText = `LakeView Park | LIMITED RELEASE — ${finalFew ? "FINAL " : ""}${availableCount !== null && availableCount >= 2 ? `${availableCount}${!finalFew && showTotal ? ` OF ${totalCount}` : ""} ` : ""}${availabilityText}`;

  const pickedRow = picked ? findLakeviewInventory(picked, inventory) : null;
  const pickedQuote = picked ? lakeviewQuoteFor(picked, pickedRow) : null;
  const offerReady = picked ? canStartLakeviewOffer(picked, pickedRow) : false;

  const legend = [
    { status: "available", label: "Available ($45/m²)", ...MAP_PAINT.available },
    { status: "premium", label: "Premium ($50/m²)", ...MAP_PAINT.premium },
    { status: "not_available", label: "Not available", ...MAP_PAINT.not_available },
  ];

  const lakeBounds = fillBounds(LAKEVIEW_ORIENTATION.lake_fill);
  const parkBounds = fillBounds(LAKEVIEW_ORIENTATION.park_fill);

  return (
    <section className="lc-fade-up" data-testid="lakeview-site-map">
      <div><EstateSwitcher active="lakeview" /></div>
      <span
        className="lc-availability-label"
        data-testid="lakeview-available-badge"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        aria-label={availabilityAccessibleText}
      >
        <span className="lc-availability-label__estate font-display">LakeView Park</span>
        <span className="lc-availability-label__separator" aria-hidden="true" />
        <span className="lc-availability-label__status">
          {"LIMITED RELEASE — "}
          {finalFew && "FINAL "}
          {availableCount !== null && availableCount >= 2 && (
            <>
              <span className="lc-availability-label__count">{availableCount}</span>
              {!finalFew && showTotal && ` OF ${totalCount}`}
              {" "}
            </>
          )}
          <span>{availabilityText}</span>
        </span>
      </span>
      <h1 className="mt-4 max-w-3xl font-display text-4xl leading-[1.08] text-[var(--lc-cream)] sm:text-6xl">
        LakeView Park release
      </h1>
      <div className="mt-4 h-0.5 w-24 bg-[var(--lc-gold)]" aria-hidden="true" />
      <KumvuraHowToVideo />

      <div className="lc-glass lc-fade-up lc-stagger-1 mt-8 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-xl sm:text-2xl">Select an available stand</h2>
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
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Map focus">
            {([
              ["all", "Overview · Lake & Golf"],
              ["B", "Section B · Ridge"],
              ["A", "Section A · Golf Estate"],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setFocus(key);
                  setZoom(1);
                }}
                aria-pressed={focus === key}
                className={
                  focus === key
                    ? "rounded-full border border-[var(--lc-gold)] bg-[rgba(221,162,60,0.18)] px-3 py-1.5 text-xs font-medium text-[var(--lc-cream)]"
                    : "rounded-full border border-[rgba(250,248,245,0.2)] px-3 py-1.5 text-xs text-[var(--lc-soft)] hover:border-[rgba(250,248,245,0.4)] hover:text-[var(--lc-cream)]"
                }
              >
                {label}
              </button>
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

        <div className="mt-2 overflow-auto rounded-xl" style={{ touchAction: "pan-x pan-y pinch-zoom" }}>
          <svg
            ref={svgRef}
            viewBox={viewBox}
            className="block h-auto min-w-full"
            style={{ width: `${zoom * 100}%` }}
            role="group"
            aria-label={LAKEVIEW_MAP_TITLE}
          >
            <defs>
              <clipPath id="lakeview-lake-clip">
                <polygon points={lakeviewPolygonPoints(LAKEVIEW_ORIENTATION.lake_fill)} />
              </clipPath>
              <clipPath id="lakeview-park-clip">
                <polygon points={lakeviewPolygonPoints(LAKEVIEW_ORIENTATION.park_fill)} />
              </clipPath>
            </defs>

            {/* Geo-aligned north-up zoom-18 satellite mosaic underlay (upright SVG screen coords, 0.32 opacity) */}
            <image
              href={SAT_MOSAIC.href}
              x={SAT_MOSAIC.minX}
              y={lakeviewScreenY(SAT_MOSAIC.maxY)}
              width={SAT_MOSAIC.maxX - SAT_MOSAIC.minX}
              height={SAT_MOSAIC.maxY - SAT_MOSAIC.minY}
              preserveAspectRatio="none"
              opacity={TEXTURE_OPACITY}
              data-testid="lakeview-sat-underlay"
              aria-hidden="true"
            />

            <g transform={LAKEVIEW_NORTH_UP} data-testid="lakeview-map-orientation" aria-hidden="true">
              {/* Textured Lake Chivero & ~400 m Wooded Green Belt NW context */}
              {LAKEVIEW_ORIENTATION.textures?.park ? (
                <image
                  href={LAKEVIEW_ORIENTATION.textures.park}
                  x={parkBounds.minX}
                  y={parkBounds.minY}
                  width={parkBounds.w}
                  height={parkBounds.h}
                  preserveAspectRatio="xMidYMid slice"
                  opacity={TEXTURE_OPACITY}
                  clipPath="url(#lakeview-park-clip)"
                />
              ) : null}
              {LAKEVIEW_ORIENTATION.textures?.lake ? (
                <image
                  href={LAKEVIEW_ORIENTATION.textures.lake}
                  x={lakeBounds.minX}
                  y={lakeBounds.minY}
                  width={lakeBounds.w}
                  height={lakeBounds.h}
                  preserveAspectRatio="xMidYMid slice"
                  opacity={TEXTURE_OPACITY}
                  clipPath="url(#lakeview-lake-clip)"
                />
              ) : null}
              <polygon points={lakeviewPolygonPoints(LAKEVIEW_ORIENTATION.park_fill)} fill={PARK_FILL} stroke="none" />
              <polygon points={lakeviewPolygonPoints(LAKEVIEW_ORIENTATION.lake_fill)} fill={LAKE_FILL} stroke="none" />
              {LAKEVIEW_ORIENTATION.lake_shore.map((segment, index) => (
                <line
                  key={`lv-shore-${index}`}
                  x1={segment[0][0]}
                  y1={segment[0][1]}
                  x2={segment[1][0]}
                  y2={segment[1][1]}
                  stroke={LAKE_EDGE}
                  strokeWidth={1.6}
                />
              ))}

              {/* 6-Hole Golf Course valley fairway, ponds, routing & creeks */}
              <polygon
                points={lakeviewPolygonPoints(LAKEVIEW_ORIENTATION.golf_fairway_fill)}
                fill={GOLF_FILL}
                stroke={GOLF_EDGE}
                strokeWidth={1.5}
                strokeDasharray="8 6"
              />
              {LAKEVIEW_ORIENTATION.golf_ponds.map((pond, index) => (
                <polygon
                  key={`lv-pond-${index}`}
                  points={lakeviewPolygonPoints(pond)}
                  fill={POND_FILL}
                  stroke={LAKE_EDGE}
                  strokeWidth={1.1}
                />
              ))}
              <path
                d={lakeviewPolylinePath(LAKEVIEW_ORIENTATION.golf_routing)}
                fill="none"
                stroke="rgba(221, 162, 60, 0.35)"
                strokeWidth={1.5}
                strokeDasharray="6 6"
              />
              {LAKEVIEW_ORIENTATION.streams.map((stream, index) => (
                <path
                  key={`lv-stream-${index}`}
                  d={lakeviewPolylinePath(stream)}
                  fill="none"
                  stroke={STREAM_STROKE}
                  strokeWidth={2}
                  strokeLinecap="round"
                />
              ))}

              {/* 1 m elevation contours */}
              {LAKEVIEW_ORIENTATION.contours.map((contour, index) => (
                <path
                  key={`lv-contour-${index}`}
                  d={lakeviewPolylinePath(contour)}
                  fill="none"
                  stroke={CONTOUR_STROKE}
                  strokeWidth={0.9}
                  strokeDasharray="4 6"
                />
              ))}

              {/* Estate roads */}
              {LAKEVIEW_ORIENTATION.roads.map((road, index) => (
                <path
                  key={`lv-road-${index}`}
                  d={lakeviewPolylinePath(road)}
                  fill="none"
                  stroke={ROAD_EDGE}
                  strokeWidth={2.2}
                  strokeLinecap="round"
                />
              ))}

              {/* Neighbouring Section A & B context parcels (real estate layout, muted) */}
              {LAKEVIEW_ORIENTATION.context_parcels.map((poly, index) => (
                <polygon
                  key={`lv-ctx-${index}`}
                  points={lakeviewPolygonPoints(poly)}
                  fill={CONTEXT_PARCEL_FILL}
                  stroke={CONTEXT_PARCEL_EDGE}
                  strokeWidth={0.9}
                />
              ))}
            </g>

            {/* Selectable LakeView release stands (Sections A & B) */}
            <g transform={LAKEVIEW_NORTH_UP}>
              {plottedReleaseStands.map((stand) => {
                const status = lakeviewVisualStatus(stand, inventory);
                const paint = MAP_PAINT[status];
                const isSelected = picked?.stand === stand.stand;
                const isHovered = hovered === stand.stand;
                const fill = isSelected ? SELECTED.fill : paint.fill;
                const stroke = isSelected || isHovered ? SELECTED.edge : paint.edge;
                const strokeWidth = isSelected ? 2.8 : isHovered ? 2.4 : paint.width;
                const [cx, cy] = polygonCenter(stand.polygon);
                const [pw, ph] = polygonSize(stand.polygon);
                const fontSize = Math.max(9.5, Math.min(15, Math.min(pw, ph) * 0.42));
                const showLabel = fontSize * pxPerUnit >= MIN_RENDERED_PX * 0.72;
                const statusLabel = status === "premium"
                  ? "Premium available ($50/m²)"
                  : status === "available"
                    ? "Available ($45/m²)"
                    : "Not available";

                return (
                  <g
                    key={stand.stand}
                    role="button"
                    tabIndex={0}
                    aria-label={`Stand ${stand.stand}, Section ${stand.section}, ${statusLabel}`}
                    data-testid={`lakeview-stand-${stand.stand}`}
                    data-status={status}
                    className="cursor-pointer outline-none"
                    onClick={() => setPicked(stand)}
                    onMouseEnter={() => setHovered(stand.stand)}
                    onMouseLeave={() => setHovered((h) => (h === stand.stand ? null : h))}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setPicked(stand);
                      }
                    }}
                  >
                    <polygon
                      points={lakeviewPolygonPoints(stand.polygon)}
                      fill={fill}
                      fillOpacity={paint.opacity}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeLinejoin="round"
                    />
                    {showLabel && (
                      <text
                        x={cx}
                        y={-cy}
                        transform="scale(1,-1)"
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={fontSize}
                        fontWeight={700}
                        fill={CREAM}
                        stroke={HALO}
                        strokeWidth={fontSize * 0.24}
                        paintOrder="stroke"
                        className="pointer-events-none select-none font-body"
                      >
                        {stand.label}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>

            {/* Upright orientation labels & NW Lake Chivero / North compass */}
            <g aria-hidden="true" className="pointer-events-none select-none">
              {LAKEVIEW_ORIENTATION.labels.map((item) => {
                const isPrimary = item.id === "lake" || item.id === "golf";
                const sx = item.at[0];
                const sy = lakeviewScreenY(item.at[1]);
                return (
                  <g key={item.id}>
                    <text
                      x={sx}
                      y={sy}
                      textAnchor="middle"
                      fontSize={isPrimary ? 16 : 12.5}
                      fontFamily="Georgia, serif"
                      fontStyle="italic"
                      fontWeight={isPrimary ? 700 : 600}
                      letterSpacing={isPrimary ? 1.6 : 1.0}
                      fill={isPrimary ? CONTEXT_LABEL : CONTEXT_LABEL_MUTED}
                      stroke={HALO}
                      strokeWidth={3.5}
                      paintOrder="stroke"
                    >
                      {item.text}
                    </text>
                    {item.subtext ? (
                      <text
                        x={sx}
                        y={sy + 18}
                        textAnchor="middle"
                        fontSize={11}
                        fontWeight={500}
                        fill={CONTEXT_LABEL_MUTED}
                        stroke={HALO}
                        strokeWidth={2.5}
                        paintOrder="stroke"
                      >
                        {item.subtext}
                      </text>
                    ) : null}
                  </g>
                );
              })}

              {/* Subtle North compass indicator (top-right inside overview) */}
              <g transform={`translate(${LAKEVIEW_ORIENTATION.window.maxX - 58}, ${lakeviewScreenY(LAKEVIEW_ORIENTATION.window.maxY - 52)})`}>
                <circle cx={0} cy={0} r={22} fill="rgba(7,38,28,0.72)" stroke="rgba(221,162,60,0.45)" strokeWidth={1.2} />
                <path d="M0,-13 L4.5,4 L0,0.5 L-4.5,4 Z" fill={CREAM} />
                <text x={0} y={14} textAnchor="middle" fontSize={9.5} fontWeight={700} fill={CREAM}>N</text>
              </g>
            </g>
          </svg>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--lc-muted)]">
          {LAKEVIEW_POLYGON_COVERAGE.pending.length > 0 && (
            <p data-testid="lakeview-golf-estate-note">
              Also available in Section A · Golf Estate ($50/m²):{" "}
              {LAKEVIEW_POLYGON_COVERAGE.pending.map((sn, idx) => (
                <span key={sn}>
                  {idx > 0 ? " · " : ""}
                  <Link
                    to={`/stands/${sn}`}
                    className="text-[var(--lc-gold-top)] underline-offset-4 hover:underline"
                  >
                    Stand {sn}
                  </Link>
                </span>
              ))}
            </p>
          )}
          <Link
            to="/low-density"
            className="inline-flex items-center gap-1 text-[var(--lc-gold-top)] underline-offset-4 hover:underline"
          >
            LakeCity Low Density vision
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Stand offer popup — 1:1 with KumvuraSiteMap.tsx */}
      <Dialog open={picked !== null} onOpenChange={(open) => { if (!open) setPicked(null); }}>
        <DialogContent
          className="border-[rgba(221,162,60,0.35)] bg-[#0b3326] text-[var(--lc-cream)] sm:max-w-md"
          data-testid="lakeview-stand-popup"
        >
          {picked && (
            <LakeviewStandPopup
              stand={picked}
              row={pickedRow}
              quote={pickedQuote}
              offerReady={offerReady}
              inventoryLoaded={inventory !== null}
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function LakeviewStandPopup({
  stand,
  row,
  quote,
  offerReady,
  inventoryLoaded,
}: {
  stand: LakeviewMapStand;
  row: LakeviewInventoryStand | null;
  quote: ReturnType<typeof lakeviewQuoteFor>;
  offerReady: boolean;
  inventoryLoaded: boolean;
}) {
  const isAvailable = offerReady && (!inventoryLoaded || !row || row.available);
  const tierLabel = stand.tier === "premium" ? "Premium ($50/m²)" : "Regular ($45/m²)";
  const sizeSqm = row?.sizeSqm ?? stand.area_sqm;

  return (
    <>
      <DialogHeader>
        <DialogTitle className="font-display text-2xl text-[var(--lc-cream)]">
          Stand {stand.stand}
        </DialogTitle>
        <DialogDescription className="text-sm text-[var(--lc-soft)]">
          Section {stand.section} · {stand.land_use ?? "Residential LakeView"} · {tierLabel}
        </DialogDescription>
      </DialogHeader>

      <div className="mt-2 space-y-4">
        {!isAvailable ? (
          <p className="rounded-xl border border-[rgba(250,248,245,0.16)] bg-[rgba(250,248,245,0.04)] p-4 text-sm text-[var(--lc-soft)]">
            This stand is currently not available. Please select another green or gold stand on the map.
          </p>
        ) : quote ? (
          <div className="space-y-4">
            <div>
              <p className="text-sm text-[var(--lc-soft)]">
                {sizeSqm ? `${sizeSqm.toLocaleString()} m² · ` : ""}
                Cash price <span className="font-semibold text-[var(--lc-cream)]">{formatMoney(quote.priceCents)}</span>{" "}
                <span className="text-xs text-[var(--lc-muted)]">({VAT_NOTE})</span>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[var(--lc-gold)] bg-[rgba(221,162,60,0.08)] p-3">
                <p className="text-xs text-[var(--lc-soft)]">Due now</p>
                <p className="font-display text-2xl font-semibold text-[var(--lc-gold-top)]">
                  {formatMoney(quote.dueNowCents)}
                </p>
              </div>
              <div className="rounded-xl border border-[rgba(250,248,245,0.18)] bg-[var(--lc-raised)] p-3">
                <p className="text-xs text-[var(--lc-soft)]">Monthly instalment</p>
                <p className="font-display text-2xl font-semibold text-[var(--lc-cream)]">
                  {formatMoney(quote.monthlyCents)}
                </p>
              </div>
            </div>
            <dl>
              <Row label="Down payment (2 × $2,500 over 60 days)" cents={quote.depositCents} />
              <Row label="Legal fee (Agreement of Sale)" cents={quote.legalFeeCents} />
              <Row
                label={`Balance over ${quote.termMonths} months (${LAKEVIEW_PRICING.interestRatePercent}% p.a.)`}
                cents={quote.balanceCents}
              />
            </dl>
            <p className="text-xs text-[var(--lc-muted)]">
              10% p.a. reducing-balance interest begins in Period 1; penalty-free early settlement.
            </p>
            <Button asChild className="lc-btn-gold h-12 w-full text-base">
              <Link to={`/stands/${stand.stand}`} data-testid="create-offer">
                See my offer
              </Link>
            </Button>
          </div>
        ) : (
          <Button type="button" disabled className="lc-btn-gold h-12 w-full">
            See my offer
          </Button>
        )}
      </div>
    </>
  );
}

function Row({ label, cents }: { label: string; cents: number }) {
  return (
    <div className="lc-row">
      <dt>{label}</dt>
      <dd>{formatMoney(cents)}</dd>
    </div>
  );
}
