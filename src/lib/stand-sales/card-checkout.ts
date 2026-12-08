import { formatUsd } from "../../../supabase/functions/_shared/stand-pricing.ts";

/** Public checkout link only. No Stripe secret and no server call. */
export function cardCheckoutHandoff(baseUrl: string | undefined, input: { reference: string; amountCents: number }): { ok: true; href: string } | { ok: false } {
  const base = baseUrl?.trim();
  if (!base) return { ok: false };
  let url: URL;
  try {
    url = new URL(base);
  } catch {
    return { ok: false };
  }
  url.searchParams.set("client_reference_id", input.reference);
  url.searchParams.set("amount", (input.amountCents / 100).toFixed(2));
  return { ok: true, href: url.toString() };
}

export function cardAmountLabel(amountCents: number) {
  return formatUsd(amountCents);
}

/** Digits for a biller amount field. Display stays on cardAmountLabel. */
export function amountDigits(amountCents: number) {
  return (amountCents / 100).toFixed(2);
}
