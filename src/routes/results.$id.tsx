import { CmsSections, CmsText } from "@/components/cms/published-content";
import { cmsRoute } from "@/lib/cms/route";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowRight, ChevronDown, Moon, RefreshCw, ShieldCheck, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/skin/site-chrome";
import { Disclaimer, ProductImage, ScoreRing, SignalBar } from "@/components/skin/ui";
import { SIGNALS, band, bandLabel } from "@/lib/skin/signals";
import { BRAND_MAP, INGREDIENT_MAP, matchProducts } from "@/lib/skin/catalog";
import { useScan } from "@/lib/skin/history";
import { SignalMap } from "@/components/skin/signal-map";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/results/$id")({
  ...cmsRoute("/results/$id", "Your SkinGrad results", "Your SkinGrad Score and cosmetic skin-signal breakdown.", "Your SkinGrad results", "SkinGrad Score, skin signals and ingredient matches."),
  component: ResultsPage,
});

function ResultsPage() {
  const { id } = Route.useParams();
  const { scan, loading, error } = useScan(id);
  const [open, setOpen] = useState<string | null>(null);
  const [routine, setRoutine] = useState<"am" | "pm">("am");

  if (loading) return <Shell><p className="py-32 text-center text-muted-foreground"><CmsText field="loading-your-results">Loading your results…</CmsText></p></Shell>;
  if (!scan)
    return (
      <Shell>
        <div className="py-32 text-center">
          <h1 className="font-serif text-4xl">{error ? "Scan history unavailable" : "Scan not found"}</h1>
          <p className="mt-2 text-muted-foreground">{error ? "Refresh this page to try loading your saved scan again." : "It may have been deleted, or saved on another device."}</p>
          <Button asChild variant="scan" className="mt-6"><Link to="/scan">Start a new scan</Link></Button>
        </div>
      </Shell>
    );

  const { result } = scan;
  const available = SIGNALS.filter((s) => result.signals[s.key] !== undefined);
  const sorted = [...available].sort((a, b) => (result.signals[a.key] ?? 0) - (result.signals[b.key] ?? 0));
  const support = sorted.slice(0, 3);
  const matches = matchProducts(result.signals).filter((m) => m.product.routine === routine || m.product.routine === "both").slice(0, 4);
  const conf = { high: ["High", "text-signal"], medium: ["Medium", "text-warn"], low: ["Low", "text-destructive"] }[result.confidence];

  return (
    <Shell>
      <section className="border-b border-border">
        <div className="mx-auto grid max-w-7xl gap-10 px-5 py-12 lg:grid-cols-[auto_1fr_auto] lg:items-center lg:px-8">
          <ScoreRing score={result.overall} size={220} />
          <div className="max-w-xl">
            <div className="label-mono text-primary">{bandLabel(result.overall)}</div>
            <h1 className="mt-2 font-serif text-5xl"><CmsText field="your-skingrad-score">Your SkinGrad Score</CmsText></h1>
            <p className="mt-3 text-muted-foreground">
              <CmsText field="a-single-view-of-how-your">A single view of how your skin looks today, combining the captured demonstration cosmetic signals. It's a snapshot, not a verdict — lighting, camera and skincare on the day can all shift it.</CmsText>
            </p>
            <Button asChild variant="scan" className="mt-5"><Link to="/recommendations" search={{ scan: scan.id }}>See ingredient recommendations <ArrowRight /></Link></Button>
            <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-3 text-sm">
              <div><dt className="label-mono text-muted-foreground">Date</dt><dd>{new Date(scan.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</dd></div>
              <div><dt className="label-mono text-muted-foreground">Image confidence</dt><dd className={conf[1]}>{conf[0]}</dd></div>
              <div><dt className="label-mono text-muted-foreground">Analysis</dt><dd>{result.provider === "simulated" ? "Demonstration" : "AI"}</dd></div>
            </dl>
          </div>
          {scan.thumbnail && <img src={scan.thumbnail} alt="Your scan" className="hidden size-32 rounded-md border border-border object-cover lg:block" />}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-serif text-4xl"><CmsText field="skin-signal-breakdown">Skin-signal breakdown</CmsText></h2>
          <div className="text-sm text-muted-foreground">Areas to support: {support.map((s) => s.short).join(", ")}</div>
        </div>
        <p className="mb-4 text-xs text-muted-foreground"><CmsText field="demonstration-data-illustrative-overlays-are-not">Demonstration data. Illustrative overlays are not detected findings.</CmsText></p><SignalMap signals={result.signals} overall={result.overall} image={scan.thumbnail || undefined} confidence={result.confidence} />
        <ul className="mt-8 divide-y divide-border border-y border-border">
          {available.map((s) => {
            const v = result.signals[s.key] ?? 0;
            const isOpen = open === s.key;
            return (
              <li key={s.key}>
                <button onClick={() => setOpen(isOpen ? null : s.key)} aria-expanded={isOpen} className="grid w-full grid-cols-[1fr_auto] items-center gap-4 py-5 text-left sm:grid-cols-[220px_1fr_auto_auto]">
                  <span className="font-medium">{s.label}</span>
                  <SignalBar value={v} className="hidden sm:block" />
                  <span className={cn("label-mono hidden sm:inline", band(v) === "low" ? "text-warn" : "text-muted-foreground")}>{bandLabel(v)}</span>
                  <span className="flex items-center gap-3 font-mono text-lg tabular-nums">{v}<ChevronDown className={cn("size-4 transition", isOpen && "rotate-180")} /></span>
                </button>
                {isOpen && (
                  <div className="grid animate-rise gap-6 pb-6 sm:grid-cols-2 lg:grid-cols-4">
                    <Info k="What it means" v={s.explanation} />
                    <Info k="Sample interpretation" v={s.observations[band(v)]} />
                    <Info k="Skincare goal" v={s.goal} />
                    <div>
                      <div className="label-mono mb-2 text-muted-foreground">Ingredient families</div>
                      <div className="flex flex-wrap gap-2">{s.ingredientFamilies.map((f) => <span key={f} className="rounded-sm border border-primary/30 px-2 py-0.5 text-xs text-primary">{f}</span>)}</div>
                    </div>
                    <details className="text-sm sm:col-span-2 lg:col-span-4">
                      <summary className="cursor-pointer text-muted-foreground hover:text-foreground">How this was assessed</summary>
                      <p className="mt-2 max-w-2xl text-muted-foreground">{s.howAssessed} <CmsText field="the-prototype-uses-demonstration-data-not">The prototype uses demonstration data, not detected findings.</CmsText></p>
                    </details>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <Disclaimer className="mt-6 max-w-3xl" />
      </section>

      <section className="border-t border-border bg-card">
        <div className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-4xl"><CmsText field="your-matched-routine">Your matched routine</CmsText></h2>
              <p className="mt-1 text-sm text-muted-foreground"><CmsText field="products-ranked-by-ingredients-that-support">Products ranked by ingredients that support your areas to support.</CmsText></p>
            </div>
            <div className="flex rounded-md border border-border p-1">
              {(["am", "pm"] as const).map((r) => (
                <button key={r} onClick={() => setRoutine(r)} aria-pressed={routine === r} className={cn("flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-sm", routine === r ? "bg-secondary" : "text-muted-foreground")}>
                  {r === "am" ? <Sun className="size-4" /> : <Moon className="size-4" />} {r === "am" ? "Morning" : "Evening"}
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {matches.map(({ product, match, reasons }) => (
              <div key={product.id} className="space-y-3">
                <div className="relative">
                  <ProductImage product={product} />
                  <span className="absolute left-2 top-2 rounded-sm bg-background/80 px-1.5 py-0.5 font-mono text-[11px] text-signal">{match}% match</span>
                  {product.sponsored && <span className="absolute right-2 top-2 rounded-sm bg-warn px-1.5 py-0.5 text-[10px] font-semibold text-background">Sponsored</span>}
                </div>
                <div className="label-mono text-muted-foreground">{BRAND_MAP[product.brand]} · {product.category}</div>
                <div className="font-medium">{product.name}</div>
                <div className="text-xs text-muted-foreground">{product.ingredients.map((i) => INGREDIENT_MAP[i].name).join(" · ")}</div>
                {reasons.length > 0 && <div className="text-xs text-primary">Supports {reasons.slice(0, 2).map((r) => SIGNALS.find((x) => x.key === r)!.short.toLowerCase()).join(" & ")}</div>}
                <div className="font-mono text-sm">£{product.price}</div>
              </div>
            ))}
          </div>
          <div className="mt-10 flex flex-wrap gap-3">
            <Button asChild variant="scan"><Link to="/products">See all matches <ArrowRight /></Link></Button>
            <Button asChild variant="outline"><Link to="/progress"><ShieldCheck /> My scans & progress</Link></Button>
            <Button asChild variant="ghost"><Link to="/scan"><RefreshCw /> Rescan</Link></Button>
          </div>
        </div>
      </section>
    </Shell>
  );
}

function Info({ k, v }: { k: string; v: string }) {
  return <div><div className="label-mono mb-2 text-muted-foreground">{k}</div><p className="text-sm">{v}</p></div>;
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen"><SiteHeader /><main>{children}<CmsSections /></main><SiteFooter /></div>;
}
