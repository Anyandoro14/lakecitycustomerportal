// Due-now amount for the stand Pay step, in integer cents.
// One read site so PR #38 can switch this to the quote snapshot.
// TODO(PR #38): return quote.dueNowCents from the stand or application quote
// snapshot (quoteStand in stand-pricing.ts). Do not edit stand-pricing.ts here.

export interface DueNowSource {
  quote?: { dueNowCents?: number };
}

export function getDueNowCents(_standOrApplication?: DueNowSource | null): number {
  return 225000;
}
