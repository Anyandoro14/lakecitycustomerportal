// Same path rules as src/lib/stand-sales/signing-path.ts.
// Edge functions cannot import the Vite app module. A unit test keeps the two copies equal.

export const SIGNING_PATHS = ["print_return", "in_person_lawyers", "country_required"] as const;

export type SigningPath = (typeof SIGNING_PATHS)[number];

export const SIGNING_PATH_LABEL: Record<SigningPath, string> = {
  print_return: "Print, sign and return",
  in_person_lawyers: "In person at the lawyers",
  country_required: "Country required",
};

const ZIMBABWE = new Set(["zimbabwe", "republic of zimbabwe", "zimbabwean", "zw", "zim"]);

/** Tokens that must not be treated as a country. */
const UNKNOWN_COUNTRY = new Set([
  "unknown",
  "n/a",
  "na",
  "n.a.",
  "tbc",
  "tba",
  "none",
  "null",
  "undefined",
  "-",
  "—",
  "not provided",
  "unspecified",
  "other",
]);

export function normalizeResidentialCountry(value: unknown): string {
  return String(value ?? "").trim().replace(/\s+/g, " ");
}

export function residentialCountryFromBuyer(offer: unknown): string {
  if (!offer || typeof offer !== "object" || Array.isArray(offer)) return "";
  return normalizeResidentialCountry((offer as Record<string, unknown>).residentialCountry);
}

export function signingPathForResidentialCountry(value: unknown): SigningPath {
  const country = normalizeResidentialCountry(value).toLowerCase();
  if (!country || UNKNOWN_COUNTRY.has(country) || country.length < 2) return "country_required";
  if (ZIMBABWE.has(country)) return "in_person_lawyers";
  return "print_return";
}
