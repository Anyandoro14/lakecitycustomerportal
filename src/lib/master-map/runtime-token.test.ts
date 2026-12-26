import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { fetchRuntimeMapboxToken, publicMapboxToken, readMapboxToken } from "@/lib/master-map/stands";

const env = {
  VITE_SUPABASE_URL: "https://example.supabase.co/",
  VITE_SUPABASE_PUBLISHABLE_KEY: "anon-public",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("master map runtime Mapbox token", () => {
  it("keeps the build-time token reader for local development", () => {
    expect(readMapboxToken({ VITE_MAPBOX_TOKEN: " pk.local " })).toBe("pk.local");
  });

  it("accepts only public pk. tokens", () => {
    expect(publicMapboxToken(" pk.abc ")).toBe("pk.abc");
    expect(publicMapboxToken("sk.secret")).toBe("");
    expect(publicMapboxToken("")).toBe("");
    expect(publicMapboxToken(undefined)).toBe("");
    expect(publicMapboxToken(12)).toBe("");
  });

  it("loads a public token from master-map-config", async () => {
    const fetchImpl = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      expect(String(url)).toBe("https://example.supabase.co/functions/v1/master-map-config");
      expect(init?.method).toBe("GET");
      expect((init?.headers as Record<string, string>).apikey).toBe("anon-public");
      return jsonResponse({ mapboxToken: "pk.runtime" });
    });
    await expect(fetchRuntimeMapboxToken(env, fetchImpl as unknown as typeof fetch)).resolves.toBe("pk.runtime");
  });

  it("drops a secret token returned by the config function", async () => {
    const fetchImpl = vi.fn(async () => jsonResponse({ mapboxToken: "sk.do-not-use" }));
    await expect(fetchRuntimeMapboxToken(env, fetchImpl as unknown as typeof fetch)).resolves.toBe("");
  });

  it("returns empty when the config function fails or the Supabase URL is missing", async () => {
    const failed = vi.fn(async () => jsonResponse({ error: "no" }, 500));
    await expect(fetchRuntimeMapboxToken(env, failed as unknown as typeof fetch)).resolves.toBe("");
    const threw = vi.fn(async () => {
      throw new Error("offline");
    });
    await expect(fetchRuntimeMapboxToken(env, threw as unknown as typeof fetch)).resolves.toBe("");
    const unused = vi.fn();
    await expect(fetchRuntimeMapboxToken({}, unused as unknown as typeof fetch)).resolves.toBe("");
    expect(unused).not.toHaveBeenCalled();
  });

  it("guards the edge function so it only returns pk. tokens", () => {
    const src = readFileSync(path.resolve(__dirname, "../../../supabase/functions/master-map-config/index.ts"), "utf8");
    expect(src).toContain('Deno.env.get("MAPBOX_PUBLIC_TOKEN")');
    expect(src).toContain('token.startsWith("pk.")');
    expect(src).toContain("Cache-Control");
    expect(src).not.toMatch(/pk\.eyJ/);
    const config = readFileSync(path.resolve(__dirname, "../../../supabase/config.toml"), "utf8");
    expect(config).toMatch(/\[functions\.master-map-config\]\nverify_jwt = false/);
  });
});
