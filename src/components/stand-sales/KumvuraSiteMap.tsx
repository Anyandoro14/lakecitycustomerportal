import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { formatMoney } from "@/lib/stand-sales/money";
import {
  MAP_NORTH_UP,
  MAP_STANDS,
  MAP_TITLE,
  canStartOffer,
  findInventory,
  sectionTitle,
  keyLegend,
  legendPaint,
  mapViewBox,
  northArrowMetre,
  polygonPoints,
  promotionQuote,
  screenY,
  sectionCaptions,
  visibleLabel,
  type InventoryStand,
  type MapStand,
} from "@/lib/stand-sales/kumvura-map";
import { PRICING, VAT_NOTE } from "../../../supabase/functions/_shared/stand-pricing.ts";

const TITLE_GREEN = "#1b4332";
const INK = "#1a1a1a";
const RULE = "#d4a24a";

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
  const captions = sectionCaptions();
  const north = northArrowMetre();
  const row = picked ? findInventory(picked, inventory) : null;
  const quote = row ? promotionQuote(row.sizeSqm) : null;
  const offerReady = picked ? canStartOffer(picked, row) : false;

  return (
    <section className="bg-white px-4 py-6 text-[#1a1a1a] sm:px-6" data-testid="kumvura-site-map">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="font-display text-3xl leading-tight sm:text-4xl" style={{ color: TITLE_GREEN }}>
          {MAP_TITLE}
        </h1>
        <ul className="flex gap-5 text-sm" data-testid="map-key">
          {keyLegend().map((item) => (
            <li key={item.status} className="flex items-center gap-2">
              <span className="inline-block h-3.5 w-3.5" style={{ background: item.fill }} aria-hidden="true" />
              {item.label}
            </li>
          ))}
        </ul>
      </header>
      <div className="mt-3 border-t" style={{ borderColor: RULE }} />
      {inventoryError && (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-sm" data-testid="stands-error">
          <p>{inventoryError}</p>
          {onRetry && (
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              Try again
            </Button>
          )}
        </div>
      )}
      <svg viewBox={mapViewBox()} className="mt-4 h-auto w-full" role="group" aria-label={MAP_TITLE}>
        <g transform={MAP_NORTH_UP}>
          {MAP_STANDS.map((stand) => {
            const paint = legendPaint(stand.status);
            const church = stand.status === "church";
            return (
              <polygon
                key={church ? "church" : stand.stand}
                data-testid={church ? "plot-church" : `plot-${stand.stand}`}
                points={polygonPoints(stand.polygon)}
                fill={paint.fill}
                stroke={paint.edge}
                strokeWidth={1.4}
                strokeLinejoin="miter"
                className={stand.selectable ? "cursor-pointer" : "cursor-default"}
                role="button"
                tabIndex={stand.selectable || church ? 0 : -1}
                aria-label={church ? "Church" : `Stand ${stand.stand}, ${paint.label}`}
                onClick={() => setPicked(stand)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setPicked(stand);
                  }
                }}
              />
            );
          })}
        </g>
        {MAP_STANDS.map((stand) => {
          const church = stand.status === "church";
          const paint = legendPaint(stand.status);
          const [cx, cy] = centroid(stand.polygon);
          return (
            <text
              key={church ? "church-label" : `label-${stand.stand}`}
              x={cx}
              y={screenY(cy)}
              textAnchor="middle"
              dominantBaseline="central"
              fill={paint.text ?? "#ffffff"}
              fontSize={church ? 15 : labelSize(stand.polygon)}
              fontWeight={church ? 700 : 500}
              fontFamily="Inter, Helvetica, Arial, sans-serif"
              pointerEvents="none"
            >
              {visibleLabel(stand)}
            </text>
          );
        })}
        {captions.map((caption) => (
          <text
            key={caption.id}
            data-testid={caption.id}
            x={caption.x}
            y={screenY(caption.y)}
            textAnchor={caption.anchor}
            fill={INK}
            fontSize={caption.size}
            fontStyle="italic"
            fontFamily="Georgia, 'Playfair Display', serif"
          >
            {caption.text}
          </text>
        ))}
        <g transform={`translate(${north.x} ${screenY(north.y)})`} aria-hidden="true" data-testid="north-arrow">
          <line x1="0" y1="34" x2="0" y2="8" stroke={INK} strokeWidth="1.6" />
          <polygon points="0,0 -5.5,11 5.5,11" fill={INK} />
          <text x="0" y="50" textAnchor="middle" fill={INK} fontSize="14" fontFamily="Georgia, serif">
            N
          </text>
        </g>
      </svg>
      <Dialog open={picked !== null} onOpenChange={(open) => { if (!open) setPicked(null); }}>
        <DialogContent className="bg-white text-[#1a1a1a]" data-testid="stand-popup">
          {picked && <StandQuickLook stand={picked} inventory={inventory} inventoryError={inventoryError} quote={quote} offerReady={offerReady} />}
        </DialogContent>
      </Dialog>
    </section>
  );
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
  if (stand.status === "church") {
    return (
      <>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Church</DialogTitle>
          <DialogDescription>This block is not for sale.</DialogDescription>
        </DialogHeader>
      </>
    );
  }
  if (stand.status !== "available" || !stand.selectable) {
    return (
      <>
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Not available</DialogTitle>
          <DialogDescription>Stand {stand.stand} is not part of this promotion. An offer cannot be started.</DialogDescription>
        </DialogHeader>
      </>
    );
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle className="font-display text-2xl">Stand {stand.stand}</DialogTitle>
        <DialogDescription>
          {sectionTitle(stand.stand) ?? `Section ${stand.display_section}`} · USD {PRICING.pricePerSqmUsd} per m², {VAT_NOTE}
        </DialogDescription>
      </DialogHeader>
      {inventory === null && !inventoryError && <p data-testid="quote-pending">Checking this stand…</p>}
      {inventoryError && <p>The promotion list did not load, so an offer cannot be started from the map.</p>}
      {inventory !== null && !offerReady && (
        <p data-testid="offer-blocked">This stand is not open for an offer.</p>
      )}
      {quote && offerReady && (
        <div className="space-y-3 text-sm" data-testid="offer-quote">
          <p>
            {formatArea(stand, inventory)} · {formatMoney(quote.priceCents)} {VAT_NOTE}
          </p>
          <div>
            <p className="font-medium">To create the offer</p>
            <dl className="mt-1 space-y-1">
              <Row label="Down payment" cents={quote.downCents} />
              <Row label="Legal fee" cents={quote.legalFeeCents} />
              <Row label="Due now" cents={quote.dueNowCents} />
            </dl>
          </div>
          <div>
            <p className="font-medium">Balance over {quote.termMonths} months</p>
            <dl className="mt-1 space-y-1">
              <Row label="Balance" cents={quote.balanceCents} />
              <Row label="Monthly instalment" cents={quote.monthlyCents} />
              {quote.finalMonthlyCents !== quote.monthlyCents && <Row label="Last instalment" cents={quote.finalMonthlyCents} />}
            </dl>
          </div>
          <Button asChild>
            <Link to={`/stands/${stand.stand}`} data-testid="create-offer">
              See my offer
            </Link>
          </Button>
        </div>
      )}
    </>
  );
}

function Row({ label, cents }: { label: string; cents: number }) {
  return (
    <div className="flex justify-between gap-4">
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

function labelSize(polygon: [number, number][]) {
  const xs = polygon.map((point) => point[0]);
  const ys = polygon.map((point) => point[1]);
  const span = Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  return Math.max(7, Math.min(13, span * 0.32));
}
