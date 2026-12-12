import { KumvuraHowToVideo } from "./KumvuraHowToVideo";
import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatMoney } from "@/lib/stand-sales/money";
import {
  MAP_NORTH_UP,
  MAP_ORIENTATION,
  MAP_STANDS,
  MAP_TITLE,
  canStartOffer,
  countInventoryAvailable,
  findInventory,
  legendPaint,
  offerBlockMessage,
  orientationLabels,
  polygonPoints,
  standVisualStatus,
  polylinePath,
  promotionQuote,
  screenY,
  visibleLabel,
  type InventoryStand,
  type MapStand,
} from "@/lib/stand-sales/kumvura-map";
import { trackStandSelected } from "@/lib/telemetry";
import { PRICING, VAT_NOTE } from "../../../supabase/functions/_shared/stand-pricing.ts";

const MAP_PAINT = {
  available: { fill: "#2fa866", edge: "#9be3bd", width: 1.4, opacity: 1 },
  not_available: { fill: "#c24a44", edge: "#f08a85", width: 1.2, opacity: 0.78 },
  church: { fill: "#000000", edge: "#faf8f5", width: 2.4, opacity: 1 },
} as const;
const SELECTED = { fill: "#dda23c", edge: "#faf8f5" };
const CREAM = "#faf8f5";
const HALO = "#07261c";
const MIN_RENDERED_PX = 9;
const LAKE_FILL = "rgba(72, 132, 175, 0.12)";
const LAKE_EDGE = "rgba(120, 168, 205, 0.28)";
const PARK_FILL = "rgba(72, 118, 82, 0.1)";
const ROAD_RESERVE_FILL = "rgba(76, 140, 82, 0.18)";
const ROAD_FILL = "rgba(160, 145, 120, 0.18)";
const ROAD_EDGE = "rgba(196, 178, 148, 0.45)";
const CONTOUR_STROKE = "rgba(182, 168, 140, 0.22)";
const CONTEXT_LABEL = "rgba(220, 210, 195, 0.72)";
const CONTEXT_LABEL_MUTED = "rgba(200, 192, 178, 0.48)";
const TEXTURE_OPACITY = 0.32;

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

// View window in metres (Y north). Lake (left) → national park → stands; Oatlands along the top.
const VIEW = { minX: -330, maxX: 1415.4 + 24, minY: 930, maxY: 1525 };
const VIEW_BOX = `${VIEW.minX} ${screenY(VIEW.maxY)} ${VIEW.maxX - VIEW.minX} ${VIEW.maxY - VIEW.minY}`;
const VIEW_W = VIEW.maxX - VIEW.minX;

export function KumvuraSiteMap({
  inventory,
  inventoryError,
  onRetry,
}: {
  inventory: readonly InventoryStand[] | null;
  inventoryError?: string | null;
  onRetry?: () => void;
}) {
  const [picked, setPicked] = useState<MapStand | null>(null);
  const pickStand = (stand: MapStand) => {
    setPicked(stand);
    // stand_number is the only property. The church plot is not a stand for sale.
    if (stand.status !== "church") trackStandSelected(String(stand.stand));
  };
  const [hovered, setHovered] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const [renderedWidth, setRenderedWidth] = useState(880);
  const svgRef = useRef<SVGSVGElement>(null);
  const row = picked ? findInventory(picked, inventory) : null;
  const quote = row ? promotionQuote(row.sizeSqm) : null;
  const offerReady = picked ? canStartOffer(picked, row) : false;
  const [titleLead, titleTail] = splitTitle(MAP_TITLE);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([entry]) => setRenderedWidth(entry.contentRect.width));
    ro.observe(svg);
    return () => ro.disconnect();
  }, []);
  const pxPerUnit = renderedWidth / VIEW_W;
  const availableCount = countInventoryAvailable(inventory);
  const totalCount = inventory?.length;
  const showTotal = availableCount !== null && totalCount !== undefined && totalCount >= availableCount;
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
  const availabilityAccessibleText = `Kumvura | LIMITED RELEASE — ${finalFew ? "FINAL " : ""}${availableCount !== null && availableCount >= 2 ? `${availableCount}${!finalFew && showTotal ? ` OF ${totalCount}` : ""} ` : ""}${availabilityText}`;
  const legend = [
    { status: "available", label: "Available", ...MAP_PAINT.available },
    { status: "not_available", label: "Not available", ...MAP_PAINT.not_available },
    { status: "church", label: "Church", ...MAP_PAINT.church },
  ];

  return (
    <section className="lc-fade-up" data-testid="kumvura-site-map">
      <span
        className="lc-availability-label"
        data-testid="kumvura-available-badge"
        role="status"
        aria-live="polite"
        aria-atomic="true"
        aria-label={availabilityAccessibleText}
      >
        <span className="lc-availability-label__estate font-display">Kumvura</span>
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
        {titleLead}
        {titleTail && <> <span className="text-[var(--lc-gold-top)]">{titleTail}</span></>}
      </h1>
      <div className="mt-4 h-0.5 w-24 bg-[var(--lc-gold)]" aria-hidden="true" />
      <KumvuraHowToVideo />
      <div className="lc-glass lc-fade-up lc-stagger-1 mt-8 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="font-display text-xl sm:text-2xl">Select an available stand</h2>
          <ul className="flex flex-wrap gap-4 text-sm text-[var(--lc-soft)]" data-testid="map-key">
            {legend.map((item) => (
              <li key={item.status} className="flex items-center gap-2">
                <span className="inline-block h-3.5 w-3.5 rounded-[3px]" style={{ background: item.fill, opacity: item.opacity, outline: `1.5px solid ${item.edge}`, outlineOffset: -1.5 }} aria-hidden="true" />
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
        <div className="mt-4 flex items-center justify-end gap-2">
          <Button type="button" variant="outline" size="icon" className="lc-btn-outline h-9 w-9" aria-label="Zoom out" disabled={zoom <= 1} onClick={() => setZoom((z) => Math.max(1, z - 0.5))}>
            <Minus className="h-4 w-4" />
          </Button>
          <Button type="button" variant="outline" size="icon" className="lc-btn-outline h-9 w-9" aria-label="Zoom in" disabled={zoom >= 3} onClick={() => setZoom((z) => Math.min(3, z + 0.5))}>
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <div className="mt-2 overflow-auto rounded-xl" style={{ touchAction: "pan-x pan-y pinch-zoom" }}>
          <svg
            ref={svgRef}
            viewBox={VIEW_BOX}
            className="block h-auto min-w-[340px]"
            style={{ width: `${zoom * 100}%` }}
            role="group"
            aria-label={MAP_TITLE}
          >
            <defs>
              <clipPath id="kumvura-lake-clip">
                <polygon points={polygonPoints(MAP_ORIENTATION.lake_fill)} />
              </clipPath>
              <clipPath id="kumvura-park-clip">
                <polygon points={polygonPoints(MAP_ORIENTATION.park_fill)} />
              </clipPath>
              {MAP_ORIENTATION.road_west_clip != null ? (
                <clipPath id="kumvura-road-east-clip">
                  <polygon
                    points={polygonPoints([
                      [MAP_ORIENTATION.road_west_clip, VIEW.minY],
                      [VIEW.maxX + 40, VIEW.minY],
                      [VIEW.maxX + 40, VIEW.maxY],
                      [MAP_ORIENTATION.road_west_clip, VIEW.maxY],
                    ])}
                  />
                </clipPath>
              ) : null}
            </defs>
            <g transform={MAP_NORTH_UP} data-testid="map-orientation" aria-hidden="true">
              {(() => {
                const lake = fillBounds(MAP_ORIENTATION.lake_fill);
                const park = fillBounds(MAP_ORIENTATION.park_fill);
                return (
                  <>
                    {MAP_ORIENTATION.textures?.park ? (
                      <image
                        href={MAP_ORIENTATION.textures.park}
                        x={park.minX}
                        y={park.minY}
                        width={park.w}
                        height={park.h}
                        preserveAspectRatio="xMidYMid slice"
                        opacity={TEXTURE_OPACITY}
                        clipPath="url(#kumvura-park-clip)"
                      />
                    ) : null}
                    {MAP_ORIENTATION.textures?.lake ? (
                      <image
                        href={MAP_ORIENTATION.textures.lake}
                        x={lake.minX}
                        y={lake.minY}
                        width={lake.w}
                        height={lake.h}
                        preserveAspectRatio="xMidYMid slice"
                        opacity={TEXTURE_OPACITY}
                        clipPath="url(#kumvura-lake-clip)"
                      />
                    ) : null}
                  </>
                );
              })()}
              <polygon points={polygonPoints(MAP_ORIENTATION.park_fill)} fill={PARK_FILL} stroke="none" />
              <polygon points={polygonPoints(MAP_ORIENTATION.lake_fill)} fill={LAKE_FILL} stroke="none" />
              {(MAP_ORIENTATION.terrain_contours ?? []).map((segment, index) => (
                <line
                  key={`contour-${index}`}
                  x1={segment[0][0]}
                  y1={segment[0][1]}
                  x2={segment[1][0]}
                  y2={segment[1][1]}
                  stroke={CONTOUR_STROKE}
                  strokeWidth={0.9}
                  strokeDasharray="5 7"
                />
              ))}
              {MAP_ORIENTATION.lake_shore.map((segment, index) => (
                <line
                  key={`lake-shore-${index}`}
                  x1={segment[0][0]}
                  y1={segment[0][1]}
                  x2={segment[1][0]}
                  y2={segment[1][1]}
                  stroke={LAKE_EDGE}
                  strokeWidth={1}
                />
              ))}
              <g clipPath={MAP_ORIENTATION.road_west_clip != null ? "url(#kumvura-road-east-clip)" : undefined}>
                {MAP_ORIENTATION.road_reserve_fill ? (
                  <polygon
                    data-testid="orientation-road-reserve"
                    points={polygonPoints(MAP_ORIENTATION.road_reserve_fill)}
                    fill={ROAD_RESERVE_FILL}
                    stroke="none"
                  />
                ) : null}
                {MAP_ORIENTATION.oatlands_road.map((chain, index) => (
                  <path
                    key={`oatlands-soft-${index}`}
                    d={polylinePath(chain)}
                    fill="none"
                    stroke={ROAD_FILL}
                    strokeWidth={10}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
                {MAP_ORIENTATION.oatlands_road.map((chain, index) => (
                  <path
                    key={`oatlands-${index}`}
                    data-testid={index === 0 ? "orientation-oatlands" : undefined}
                    d={polylinePath(chain)}
                    fill="none"
                    stroke={ROAD_EDGE}
                    strokeWidth={4}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ))}
              </g>
            </g>
            <g transform={MAP_NORTH_UP}>
              {MAP_STANDS.map((stand) => {
                const church = stand.status === "church";
                const visualStatus = standVisualStatus(stand, inventory);
                const paint = MAP_PAINT[visualStatus];
                const selected = !church && picked?.stand === stand.stand;
                return (
                  <polygon
                    key={church ? "church" : stand.stand}
                    data-testid={church ? "plot-church" : `plot-${stand.stand}`}
                    points={polygonPoints(stand.polygon)}
                    fill={selected ? SELECTED.fill : paint.fill}
                    fillOpacity={selected ? 1 : paint.opacity}
                    stroke={selected ? SELECTED.edge : paint.edge}
                    strokeWidth={paint.width}
                    strokeLinejoin="miter"
                    className={stand.selectable ? "cursor-pointer outline-none focus-visible:[stroke:#e8b556] focus-visible:[stroke-width:3]" : "cursor-default outline-none"}
                    role="button"
                    tabIndex={stand.selectable || church ? 0 : -1}
                    aria-label={church ? "Church" : `Stand ${stand.stand}, ${legendPaint(visualStatus).label}`}
                    onMouseEnter={() => setHovered(stand.stand)}
                    onMouseLeave={() => setHovered((h) => (h === stand.stand ? null : h))}
                    onFocus={() => setHovered(stand.stand)}
                    onClick={() => pickStand(stand)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        pickStand(stand);
                      }
                    }}
                  />
                );
              })}
            </g>
            {MAP_STANDS.map((stand) => {
              const church = stand.status === "church";
              const [cx, cy] = centroid(stand.polygon);
              const size = church ? 15 : labelSize(stand);
              const reveal = hovered === stand.stand || picked?.stand === stand.stand;
              if (!church && size * pxPerUnit < MIN_RENDERED_PX && !reveal) return null;
              return (
                <text
                  key={church ? "church-label" : `label-${stand.stand}`}
                  x={cx}
                  y={screenY(cy)}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={church ? CREAM : "#ffffff"}
                  stroke={church ? undefined : HALO}
                  strokeWidth={church ? undefined : Math.max(1.6, size * 0.22)}
                  paintOrder="stroke"
                  fontSize={reveal && !church ? Math.max(size, MIN_RENDERED_PX / pxPerUnit) : size}
                  fontWeight={church ? 700 : 600}
                  fontFamily="Inter, Helvetica, Arial, sans-serif"
                  pointerEvents="none"
                >
                  {visibleLabel(stand)}
                </text>
              );
            })}
            {orientationLabels().map((label) => (
              <text
                key={label.id}
                data-testid={label.id}
                x={label.x}
                y={screenY(label.y)}
                textAnchor={label.anchor}
                fill={label.muted ? CONTEXT_LABEL_MUTED : CONTEXT_LABEL}
                fontSize={label.muted ? 10 : 12}
                fontStyle="italic"
                fontFamily="Georgia, 'Playfair Display', serif"
                pointerEvents="none"
              >
                {label.text}
              </text>
            ))}
            <g transform={`translate(${30} ${screenY(1000)})`} aria-hidden="true" data-testid="north-arrow">
              <line x1="0" y1="34" x2="0" y2="8" stroke={CREAM} strokeWidth="1.6" />
              <polygon points="0,0 -5.5,11 5.5,11" fill={CREAM} />
              <text x="0" y="50" textAnchor="middle" fill={CREAM} fontSize="14" fontFamily="Georgia, serif">
                N
              </text>
            </g>
          </svg>
        </div>
        <p className="mt-3 text-xs text-[var(--lc-muted)] sm:hidden">Pinch or use + to zoom. Tap a stand to see its number.</p>
      </div>
      <Dialog open={picked !== null} onOpenChange={(open) => { if (!open) setPicked(null); }}>
        <DialogContent
          className="lc-wizard gap-0 overflow-hidden border border-[rgba(250,248,245,0.14)] bg-[var(--lc-surface)] p-0 text-[var(--lc-cream)] sm:max-w-md sm:rounded-2xl max-sm:bottom-0 max-sm:top-auto max-sm:max-h-[85vh] max-sm:translate-y-0 max-sm:overflow-y-auto max-sm:rounded-b-none max-sm:rounded-t-3xl max-sm:pb-[env(safe-area-inset-bottom)] max-sm:data-[state=closed]:slide-out-to-bottom max-sm:data-[state=open]:slide-in-from-bottom [&>button]:text-[var(--lc-cream)] [&>button]:opacity-90"
          data-testid="stand-popup"
        >
          <div className="mx-auto mt-3 h-1.5 w-12 rounded-full bg-[rgba(250,248,245,0.3)] sm:hidden" aria-hidden="true" />
          {picked && <StandQuickLook stand={picked} inventory={inventory} inventoryError={inventoryError} quote={quote} offerReady={offerReady} />}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function splitTitle(title: string): [string, string] {
  const at = title.indexOf(" Stands");
  return at < 0 ? [title, ""] : [title.slice(0, at), title.slice(at + 1)];
}

function StandQuickLook({
  stand,
  inventory,
  inventoryError,
  quote,
  offerReady,
}: {
  stand: MapStand;
  inventory: readonly InventoryStand[] | null;
  inventoryError?: string | null;
  quote: ReturnType<typeof promotionQuote>;
  offerReady: boolean;
}) {
  const church = stand.status === "church";
  const unavailable = !church && (stand.status !== "available" || !stand.selectable);
  const section = church ? null : `Section ${stand.display_section}`;
  const blockedMessage = offerBlockMessage(stand, inventory, inventoryError);
  return (
    <>
      <div className="bg-[var(--lc-brand)] px-6 pb-5 pt-5 sm:pt-6">
        <DialogHeader className="space-y-2 text-left">
          {section && (
            <span className="w-fit rounded-full border border-[rgba(232,181,86,0.6)] px-2.5 py-0.5 text-xs font-semibold text-[var(--lc-gold-top)]">{section}</span>
          )}
          <DialogTitle className="font-display text-4xl font-semibold text-[var(--lc-cream)]">
            {church ? "Church" : unavailable ? "Not available" : `Stand ${stand.stand}`}
          </DialogTitle>
          <DialogDescription className="text-[var(--lc-soft)]">
            {church
              ? "This block is not for sale."
              : unavailable
                ? `Stand ${stand.stand} is not part of this release. An offer cannot be started.`
                : `${section} · USD ${PRICING.pricePerSqmUsd} per m², ${VAT_NOTE}`}
          </DialogDescription>
        </DialogHeader>
      </div>
      <div className="space-y-4 px-6 pb-6 pt-5">
        {(church || unavailable) && (
          <Button type="button" disabled className="lc-btn-gold h-12 w-full">See my offer</Button>
        )}
        {!church && !unavailable && (
          <>
            {inventory === null && !inventoryError && <p className="text-[var(--lc-soft)]" data-testid="quote-pending">Checking this stand…</p>}
            {inventoryError && <p className="text-[var(--lc-soft)]">The release list did not load, so an offer cannot be started from the map.</p>}
            {inventory !== null && !offerReady && blockedMessage && (
              <p className="text-[var(--lc-soft)]" data-testid="offer-blocked">
                {blockedMessage}
              </p>
            )}
            {quote && offerReady && (
              <div className="space-y-4 text-sm" data-testid="offer-quote">
                <div>
                  <p className="text-[var(--lc-soft)]">{formatArea(stand, inventory)} · total price</p>
                  <p className="font-display text-3xl font-semibold text-[var(--lc-cream)]">
                    {formatMoney(quote.priceCents)} <span className="font-body text-xs font-normal text-[var(--lc-muted)]">{VAT_NOTE}</span>
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[var(--lc-gold)] bg-[rgba(221,162,60,0.08)] p-3">
                    <p className="text-xs text-[var(--lc-soft)]">Due now</p>
                    <p className="font-display text-2xl font-semibold text-[var(--lc-gold-top)]">{formatMoney(quote.dueNowCents)}</p>
                  </div>
                  <div className="rounded-xl border border-[rgba(250,248,245,0.18)] bg-[var(--lc-raised)] p-3">
                    <p className="text-xs text-[var(--lc-soft)]">Monthly instalment</p>
                    <p className="font-display text-2xl font-semibold text-[var(--lc-cream)]">{formatMoney(quote.monthlyCents)}</p>
                  </div>
                </div>
                <dl>
                  <Row label="Down payment" cents={quote.downCents} />
                  <Row label="Legal fee" cents={quote.legalFeeCents} />
                  <Row label={`Balance over ${quote.termMonths} months`} cents={quote.balanceCents} />
                  {quote.finalMonthlyCents !== quote.monthlyCents && <Row label="Last instalment" cents={quote.finalMonthlyCents} />}
                </dl>
                <Button asChild className="lc-btn-gold h-12 w-full text-base">
                  <Link to={`/stands/${stand.stand}`} data-testid="create-offer">
                    See my offer
                  </Link>
                </Button>
              </div>
            )}
            {!(quote && offerReady) && <Button type="button" disabled className="lc-btn-gold h-12 w-full">See my offer</Button>}
          </>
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

function formatArea(stand: MapStand, inventory: readonly InventoryStand[] | null) {
  const size = findInventory(stand, inventory)?.sizeSqm;
  return size ? `${size} m²` : "";
}

function centroid(polygon: [number, number][]): [number, number] {
  const x = polygon.reduce((sum, point) => sum + point[0], 0) / polygon.length;
  const y = polygon.reduce((sum, point) => sum + point[1], 0) / polygon.length;
  return [x, y];
}

function labelSize(stand: MapStand) {
  const xs = stand.polygon.map((point) => point[0]);
  const ys = stand.polygon.map((point) => point[1]);
  const span = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  const factor = stand.display_section === "M" ? 0.26 : 0.32;
  return Math.max(6, Math.min(13, span * factor));
}
