// Public runtime config for /master-map.
// Returns only the public Mapbox token (pk.*) stored as the MAPBOX_PUBLIC_TOKEN secret.
// A secret token (sk.*) or any other value is never returned.
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
};

/** Only a public pk.* token may leave this function. */
export function publicMapboxToken(raw: string | undefined | null): string {
  const token = (raw ?? "").trim();
  return token.startsWith("pk.") ? token : "";
}

serve((req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
  const mapboxToken = publicMapboxToken(Deno.env.get("MAPBOX_PUBLIC_TOKEN"));
  return new Response(JSON.stringify({ mapboxToken }), {
    status: 200,
    headers: {
      ...corsHeaders,
      "Content-Type": "application/json",
      "Cache-Control": "public, max-age=300",
    },
  });
});
