import { CmsSections, CmsText } from "@/components/cms/published-content";
import { cmsRoute } from "@/lib/cms/route";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ScanFace } from "lucide-react";
import { useState } from "react";
import { SiteFooter, SiteHeader } from "@/components/skin/site-chrome";
import { Button } from "@/components/ui/button";
import { isCloudConfigured } from "@/integrations/supabase/availability";
import type { SkinPref } from "@/lib/skin/catalog";
import { useHistory } from "@/lib/skin/history";
import { inciPriorities, inciSourceUrl, rankInciProducts, SKIN_TYPES } from "@/lib/skin/inci";
import { inciCatalogueKey, readInciCatalogue } from "@/lib/skin/inci-catalogue";
import { SIGNALS } from "@/lib/skin/signals";

export const Route = createFileRoute("/recommendations")({
  validateSearch: (search: Record<string, unknown>): { scan?: string } => {
    const scan = search["scan"];
    return typeof scan === "string" &&
      /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(scan)
      ? { scan }
      : {};
  },
  ...cmsRoute("/recommendations",
      "Ingredient recommendations — SkinGrad",
      "Match published product ingredient lists to your skin type and SkinGrad scan signals."),
  component: RecommendationsPage,
});

function RecommendationsPage() {
  const { scan: scanId } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { scans, loading, error } = useHistory();
  const [skinType, setSkinType] = useState<SkinPref>();
  const cloudConfigured = isCloudConfigured();
  const catalogue = useQuery({
    queryKey: [...inciCatalogueKey, "published"],
    queryFn: () => readInciCatalogue(true),
    enabled: cloudConfigured,
  });
  const scan = scanId ? scans.find(({ id }) => id === scanId) : scans[0];
  const priorities = inciPriorities(scan?.result.signals, skinType);
  const matches = rankInciProducts(catalogue.data ?? [], priorities, skinType);
  const hasPriorities = Object.keys(priorities).length > 0;

  return (
    <>
      <SiteHeader />
      <main className="mx-auto min-h-[65vh] max-w-6xl px-5 py-14 lg:px-8">
        <p className="label-mono text-primary"><CmsText field="ingredient-led-skincare">Ingredient-led skincare</CmsText></p>
        <h1 className="mt-3 font-serif text-5xl sm:text-6xl"><CmsText field="product-recommendations">Product recommendations</CmsText></h1>
        <p className="mt-4 max-w-2xl text-muted-foreground">
          <CmsText field="see-which-ingredients-on-each-product">See which ingredients on each product label align with your skin type and the signals you
          want to support.</CmsText>
        </p>

        <section
          aria-label="Recommendation inputs"
          className="mt-8 grid items-start gap-5 rounded-lg border border-border bg-card p-5 sm:grid-cols-2"
        >
          <label className="grid gap-2 text-sm font-medium">
            Skin type or preference
            <select
              value={skinType ?? ""}
              onChange={(event) => {
                setSkinType(SKIN_TYPES.find((type) => type === event.target.value));
              }}
              className="h-10 rounded-md border border-input bg-background px-3"
            >
              <option value="">Choose if you know it</option>
              {SKIN_TYPES.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </label>
          <div>
            {scans.length > 0 ? (
              <label className="grid gap-2 text-sm font-medium">
                Scan to use
                <select
                  value={scanId ?? ""}
                  onChange={(event) => {
                    void navigate({
                      search: { scan: event.target.value || undefined },
                      replace: true,
                    });
                  }}
                  className="h-10 min-w-0 rounded-md border border-input bg-background px-3"
                >
                  <option value="">Latest scan</option>
                  {scanId && !scan && <option value={scanId}>Selected scan unavailable</option>}
                  {scans.map(({ id, createdAt, result }) => (
                    <option key={id} value={id}>
                      {new Date(createdAt).toLocaleString(undefined, {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}{" "}
                      · {result.overall}/100
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <Button asChild variant="outline">
                <Link to="/scan">
                  <ScanFace /> Start a scan
                </Link>
              </Button>
            )}
            <p className="mt-2 text-sm text-muted-foreground" aria-live="polite">
              {loading
                ? "Checking scan history…"
                : error && !scan
                  ? "Account scan history is unavailable."
                  : scan
                    ? scan.result.provider === "simulated"
                      ? "Using demonstration scan scores."
                      : "Using your selected scan's available signals."
                    : scanId
                      ? "This scan is unavailable on this device or account."
                      : "Choose a skin type to get matches without a scan."}
            </p>
          </div>
        </section>

        <section aria-labelledby="recommendation-results" className="mt-10">
          <h2 id="recommendation-results" className="font-serif text-3xl">
            <CmsText field="your-matches">Your matches</CmsText>
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
            <CmsText field="matches-reflect-known-cosmetic-roles-in">Matches reflect known cosmetic roles in the published INCI lists. Formulation,
            concentration and individual tolerance affect results. Check the packaging for your
            market.</CmsText>
          </p>
          {catalogue.isPending && cloudConfigured ? (
            <p role="status" className="mt-7 text-muted-foreground">
              <CmsText field="loading-the-ingredient-catalogue">Loading the ingredient catalogue…</CmsText>
            </p>
          ) : !cloudConfigured || catalogue.isError ? (
            <p role="status" className="mt-7 text-muted-foreground">
              <CmsText field="the-ingredient-catalogue-is-unavailable-right">The ingredient catalogue is unavailable right now.</CmsText>
            </p>
          ) : !hasPriorities ? (
            <p className="mt-7 text-muted-foreground">
              <CmsText field="choose-a-skin-type-or-use">Choose a skin type or use a scan with signals to support.</CmsText>
            </p>
          ) : matches.length === 0 ? (
            <p className="mt-7 text-muted-foreground">
              <CmsText field="the-published-catalogue-has-no-ingredient">The published catalogue has no ingredient matches for these priorities yet.</CmsText>
            </p>
          ) : (
            <ul className="mt-6 grid items-start gap-4 lg:grid-cols-2">
              {matches.map(({ product, reasons, fragrance }) => {
                const source = inciSourceUrl(product.source_url);
                return (
                  <li
                    key={product.id}
                    className="rounded-lg border border-border bg-card p-5 sm:p-6"
                  >
                    <p className="label-mono text-primary">
                      {product.brand} · {product.kind}
                    </p>
                    <h3 className="mt-2 font-serif text-3xl">{product.name}</h3>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {product.format === "rinse-off" ? "Rinse-off" : "Leave-on"} · {product.market}
                    </p>
                    <ul className="mt-5 divide-y divide-border border-y border-border">
                      {reasons.map(({ label, role, matches: signals }) => (
                        <li key={label} className="py-3 text-sm">
                          <div className="flex flex-wrap justify-between gap-x-3 gap-y-1">
                            <strong>{label}</strong>
                            <span className="text-primary">
                              {signals
                                .map((key) => SIGNALS.find((signal) => signal.key === key)?.short)
                                .join(" · ")}
                            </span>
                          </div>
                          <p className="mt-1 text-muted-foreground">{role}</p>
                        </li>
                      ))}
                    </ul>
                    {fragrance && (
                      <p className="mt-4 text-sm text-warn">
                        <CmsText field="the-label-lists-fragrance-consider-your">The label lists fragrance. Consider your own sensitivities.</CmsText>
                      </p>
                    )}
                    <details className="mt-5 text-sm">
                      <summary className="cursor-pointer font-medium">Full ingredient list</summary>
                      <p className="mt-2 break-words text-muted-foreground">{product.inci}</p>
                    </details>
                    {source && (
                      <a
                        href={source}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"
                      >
                        Ingredient label source{" "}
                        <ArrowUpRight className="size-4" aria-hidden="true" />
                      </a>
                    )}
                    <p className="mt-1 text-xs text-muted-foreground">
                      <CmsText field="label-reviewed">Label reviewed</CmsText>{" "}
                      {new Date(`${product.reviewed_on}T00:00:00Z`).toLocaleDateString(undefined, {
                        dateStyle: "medium",
                        timeZone: "UTC",
                      })}
                    </p>
                  </li>
                );
              })}
            </ul>
          )}
          <a
            href="https://single-market-economy.ec.europa.eu/sectors/cosmetics/cosmetic-ingredient-database_en"
            className="mt-7 inline-block text-sm text-primary underline underline-offset-4"
          >
            European Commission cosmetic ingredient reference
          </a>
        </section>
      <CmsSections /></main>
      <SiteFooter />
    </>
  );
}
