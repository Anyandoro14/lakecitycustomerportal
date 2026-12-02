import type { StandQuote } from "@/lib/stand-sales/api";
import { priceTermRows } from "../../../supabase/functions/_shared/stand-pricing.ts";

export function PriceBreakdown(props: { quote: StandQuote; testId?: string }) {
  const rows = priceTermRows(props.quote);
  return (
    <table className="w-full text-sm" data-testid={props.testId ?? "price-breakdown"}>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label} className="border-b last:border-0">
            <th className="py-2 pr-4 text-left font-medium">{row.label}</th>
            <td className="py-2 text-right">{row.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function confirmationLabel(quote: StandQuote): string {
  const rows = priceTermRows(quote);
  const figures = rows.map((row) => `${row.label} ${row.value}`).join("; ");
  return `I confirm these reservation details and the price terms: ${figures}.`;
}
