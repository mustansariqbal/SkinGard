import { isCloudConfigured } from "@/integrations/supabase/availability";
import { supabase } from "@/integrations/supabase/client";
import { SITE_ORIGIN } from "@/lib/skin/site-origins";
import { PAGE_KEYS, PAGES, pageSchema } from "./model";

export async function renderSitemap() {
  const excluded = new Set<string>();
  if (isCloudConfigured()) {
    try {
      const { data, error } = await supabase
        .from("cms_documents")
        .select("key, data")
        .eq("stage", "published")
        .neq("key", "settings")
        .abortSignal(AbortSignal.timeout(2500));
      if (error && error.code !== "PGRST205") throw error;
      for (const row of data ?? []) {
        const parsed = pageSchema.safeParse(row.data);
        if (parsed.success && parsed.data.noIndex) excluded.add(row.key);
      }
    } catch {
      return new Response("Sitemap temporarily unavailable.", {
        status: 503,
        headers: { "Retry-After": "60" },
      });
    }
  }
  const urls = PAGE_KEYS.filter((key) => PAGES[key].indexable && !excluded.has(key))
    .map((key) => `<url><loc>${SITE_ORIGIN}${key}</loc></url>`)
    .join("\n");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
    {
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "public, max-age=60",
      },
    },
  );
}
