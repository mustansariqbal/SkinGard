import { createFileRoute } from "@tanstack/react-router";

function isPublishableKey(key: string) {
  if (/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) return true;
  const claims = key.split(".")[1];
  if (!claims) return false;
  try {
    return JSON.parse(atob(claims.replace(/-/g, "+").replace(/_/g, "/")))?.role === "anon";
  } catch {
    return false;
  }
}

export const Route = createFileRoute("/api/mobile-config")({
  server: {
    handlers: {
      GET: () => {
        const url = import.meta.env["VITE_SUPABASE_URL"] ?? process.env["SUPABASE_URL"];
        const key =
          import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ??
          process.env["SUPABASE_PUBLISHABLE_KEY"];
        const headers = { "Cache-Control": "no-store" };
        if (!url || !key || !url.startsWith("https://") || !isPublishableKey(key)) {
          return Response.json(
            { error: "Mobile sign-in is unavailable." },
            { status: 503, headers },
          );
        }
        return Response.json({ url, publishableKey: key }, { headers });
      },
    },
  },
});
