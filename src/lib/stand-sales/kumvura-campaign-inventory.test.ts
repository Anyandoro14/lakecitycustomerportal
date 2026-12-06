import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { PROMOTION_STANDS } from "./kumvura-map";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../");
const expandMigration = path.join(
  repoRoot,
  "supabase/migrations/20261205220000_kumvura_campaign_inventory_expand.sql",
);

function standNumbersFromInList(sql: string): number[] {
  const match = sql.match(/stand_number in \(\s*([\s\S]*?)\s*\);/);
  if (!match) throw new Error("campaign stand_number IN list not found");
  return [...match[1].matchAll(/'(\d+)'/g)].map((item) => Number(item[1])).sort((a, b) => a - b);
}

describe("Kumvura campaign inventory migration", () => {
  it("lists every locked promotion stand, including 3087, 3088, and 3507", () => {
    const sql = readFileSync(expandMigration, "utf8");
    const listed = standNumbersFromInList(sql);
    const promotion = [...PROMOTION_STANDS].sort((a, b) => a - b);
    expect(listed).toEqual(promotion);
    expect(listed).toContain(3087);
    expect(listed).toContain(3088);
    expect(listed).toContain(3507);
  });
});