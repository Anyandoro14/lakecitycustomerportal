import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";
import { VitePWA } from "vite-plugin-pwa";
import { mcpPlugin } from "@lovable.dev/mcp-js/stacks/supabase/vite";

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  const supabaseUrl =
    env.VITE_SUPABASE_URL?.trim() ||
    env.SUPABASE_URL?.trim() ||
    "https://gumkxjeahojrcaqnosyz.supabase.co";

  const supabasePublishableKey =
    env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    env.VITE_SUPABASE_ANON_KEY?.trim() ||
    env.SUPABASE_PUBLISHABLE_KEY?.trim() ||
    env.SUPABASE_ANON_KEY?.trim() ||
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd1bWt4amVhaG9qcmNhcW5vc3l6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM0MzY3MTQsImV4cCI6MjA3OTAxMjcxNH0.spro1gfxCP6JKUETHrXzjGUMC7D7ge0CQ0HXP7VLrOs";

  const posthogKey =
    env.VITE_POSTHOG_KEY?.trim() ||
    process.env.VITE_POSTHOG_KEY?.trim() ||
    "phc_m8FYuJ4gCyt24pFqApkKiEv9bQYMqxkqvhVLs7KhVjs6";

  const defaultTenantSlug = env.VITE_DEFAULT_TENANT_SLUG?.trim() || "lakecity";

  return {
    server: {
      host: "::",
      port: 8080,
      // Dev previews via Cloudflare quick tunnel (Host header is *.trycloudflare.com).
      allowedHosts: true,
    },
    define: {
      "import.meta.env.VITE_SUPABASE_URL": JSON.stringify(supabaseUrl),
      "import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY": JSON.stringify(supabasePublishableKey),
      "import.meta.env.VITE_DEFAULT_TENANT_SLUG": JSON.stringify(defaultTenantSlug),
      "import.meta.env.VITE_POSTHOG_KEY": JSON.stringify(posthogKey),
    },
    plugins: [
      react(),
      mode === "development" && componentTagger(),
      mcpPlugin(),
      VitePWA({
        registerType: "autoUpdate",
        injectRegister: "script-defer", // Defer SW registration to avoid render-blocking
        includeAssets: ["favicon.ico", "lakecity-logo.svg", "icons/*.png"],
        manifest: false, // Using our custom manifest.json
        selfDestroying: true,
        workbox: {
          skipWaiting: true,
          clientsClaim: true,
          cleanupOutdatedCaches: true,
          navigateFallbackDenylist: [/^\/~oauth/],
          globPatterns: ["**/*.{js,css,html,ico,png,svg,woff,woff2}"],
        },
      }),
    ].filter(Boolean),
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
  };
});
