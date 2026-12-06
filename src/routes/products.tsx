import { isMeasuredAnalysis } from "@/lib/skin/appearance-evidence";
import { CmsSections, CmsText } from "@/components/cms/published-content";
import { cmsRoute } from "@/lib/cms/route";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Bookmark, BookmarkCheck, ExternalLink, GitCompare, Moon, ScanFace, SlidersHorizontal, Sun, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/skin/site-chrome";
import { PartnerProducts } from "@/components/skin/partner-products";
import { RoutineBuilder } from "@/components/skin/routine-builder";
import { ProductImage } from "@/components/skin/ui";
import { BRAND_MAP, INGREDIENTS, INGREDIENT_MAP, matchProducts, type Category, type Product, type SkinPref } from "@/lib/skin/catalog";
import { SIGNALS, type SignalKey } from "@/lib/skin/signals";
import { useHistory, logProductEvent } from "@/lib/skin/history";
import { useProductFavourites } from "@/lib/skin/account-products";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/products")({
  ...cmsRoute("/products", "Product matching — SkinGrad", "A cross-brand skincare catalogue ranked by the ingredients that support your SkinGrad results.", "Product matching — SkinGrad", "Cross-brand skincare matched by ingredient to your skin results."),
  component: ProductsPage,
});

const CATS: Category[] = ["Cleanser", "Toner", "Serum", "Moisturiser", "Sunscreen", "Eye care"];
const PREFS: SkinPref[] = ["Dry", "Oily", "Combination", "Sensitive", "Normal"];
const supportedConcerns = SIGNALS.filter(({ key }) =>
  INGREDIENTS.some(({ supports }) => supports.includes(key)),
);

function ProductsPage() {
  const { scans, userId, authLoading } = useHistory();
  const latest = scans.find((scan) => isMeasuredAnalysis(scan.result.provider));
  const { saved, busy: favouritesBusy, failed: favouritesFailed, toggle: toggleFavourite } = useProductFavourites(userId, authLoading, "catalogue");
  const [routine, setRoutine] = useState<"all" | "am" | "pm">("all");
  const [cat, setCat] = useState<Category | "">("");
  const [pref, setPref] = useState<SkinPref | "">("");
  const [ing, setIng] = useState("");
  const [concern, setConcern] = useState<SignalKey | "">("");
  const [maxPrice, setMaxPrice] = useState(60);
  const [ff, setFf] = useState(false);
  const [vegan, setVegan] = useState(false);
  const [cf, setCf] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [compare, setCompare] = useState<string[]>([]);
  const [showFilters, setShowFilters] = useState(false);

  const list = useMemo(() => {
    return matchProducts(latest?.result.signals ?? null).filter(({ product: p }) =>
      (routine === "all" || p.routine === routine || p.routine === "both") &&
      (!concern || p.ingredients.some((id) => INGREDIENT_MAP[id]?.supports.includes(concern))) &&
      (!cat || p.category === cat) && (!pref || p.prefs.includes(pref)) && (!ing || p.ingredients.includes(ing)) &&
      p.price <= maxPrice && (!ff || p.fragranceFree) && (!vegan || p.vegan) && (!cf || p.crueltyFree) && (!savedOnly || saved.includes(p.id)),
    );
  }, [latest, routine, cat, pref, ing, concern, maxPrice, ff, vegan, cf, savedOnly, saved]);

  const toggleCompare = (id: string) => {
    setCompare((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= 3 ? c : [...c, id]));
    logProductEvent(id, "compare");
  };
  const clear = () => { setCat(""); setPref(""); setIng(""); setConcern(""); setMaxPrice(60); setFf(false); setVegan(false); setCf(false); setSavedOnly(false); setRoutine("all"); };

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-5 py-12 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="label-mono text-primary">Product matching</div>
            <h1 className="mt-2 font-serif text-5xl"><CmsText field="cross-brand-ingredient-first">Cross-brand, ingredient-first.</CmsText></h1>
            <p className="mt-3 max-w-xl text-muted-foreground">
              {latest ? `Ranked for your latest scan (score ${latest.result.overall}). Match % reflects how well each product's key ingredients support your areas to support.` : "Scan your skin to rank these products for your results. Until then, browse the full catalogue."}
            </p>
          </div>
          {!latest && <Button asChild variant="scan"><Link to="/scan"><ScanFace /> Scan my skin</Link></Button>}
        </div>

        {favouritesFailed && <p role="alert" className="mt-4 text-sm text-destructive">Account favourites could not sync. Try again after refreshing.</p>}
        <Button asChild variant="outline" className="mt-6"><Link to="/recommendations">Match products by full ingredient list</Link></Button>
        <PartnerProducts />
        <RoutineBuilder />
        <div className="mt-8 flex flex-wrap items-center gap-3 border-y border-border py-4">
          <div className="flex rounded-md border border-border p-1">
            {(["all", "am", "pm"] as const).map((r) => (
              <button key={r} onClick={() => setRoutine(r)} aria-pressed={routine === r} className={cn("flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-sm", routine === r ? "bg-secondary" : "text-muted-foreground")}>
                {r === "am" && <Sun className="size-4" />}{r === "pm" && <Moon className="size-4" />}{r === "all" ? "All" : r === "am" ? "Morning" : "Evening"}
              </button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={() => setShowFilters(!showFilters)} aria-expanded={showFilters}><SlidersHorizontal /> Filters</Button>
          <Button variant={savedOnly ? "secondary" : "ghost"} size="sm" onClick={() => setSavedOnly(!savedOnly)} aria-pressed={savedOnly}><BookmarkCheck /> Saved ({saved.length})</Button>
          <span className="ml-auto text-sm text-muted-foreground">{list.length} products</span>
        </div>

        {showFilters && (
          <div className="grid animate-rise gap-5 border-b border-border py-5 sm:grid-cols-2 lg:grid-cols-5">
            <Sel label="Product type" value={cat} onChange={(v) => setCat(v as Category)} options={CATS} />
            <Sel label="Skin preference" value={pref} onChange={(v) => setPref(v as SkinPref)} options={PREFS} />
            <Sel label="Ingredient" value={ing} onChange={setIng} options={INGREDIENTS.map((i) => i.id)} labels={Object.fromEntries(INGREDIENTS.map((i) => [i.id, i.name]))} />
            <Sel
              label="Skin concern"
              value={concern}
              onChange={(value) => setConcern(supportedConcerns.find(({ key }) => key === value)?.key ?? "")}
              options={supportedConcerns.map(({ key }) => key)}
              labels={Object.fromEntries(supportedConcerns.map(({ key, label }) => [key, label]))}
            />
            <div>
              <label htmlFor="price" className="label-mono mb-2 block text-muted-foreground">Max price · £{maxPrice}</label>
              <input id="price" type="range" min={10} max={60} value={maxPrice} onChange={(e) => setMaxPrice(+e.target.value)} className="w-full accent-[var(--primary)]" />
            </div>
            <fieldset className="space-y-1.5 text-sm">
              <legend className="label-mono mb-2 text-muted-foreground">Values</legend>
              {([["Fragrance-free", ff, setFf], ["Vegan", vegan, setVegan], ["Cruelty-free", cf, setCf]] as const).map(([l, v, set]) => (
                <label key={l} className="flex items-center gap-2"><input type="checkbox" checked={v} onChange={(e) => set(e.target.checked)} className="accent-[var(--primary)]" /> {l}</label>
              ))}
            </fieldset>
          </div>
        )}

        {list.length === 0 ? (
          <div className="py-24 text-center">
            <h2 className="font-serif text-3xl">{savedOnly ? "No saved products yet" : "No products match these filters"}</h2>
            <p className="mt-2 text-muted-foreground">{savedOnly ? "Tap the bookmark on any product to save it here." : "Try widening your filters."}</p>
            <Button variant="outline" className="mt-6" onClick={clear}>Clear filters</Button>
          </div>
        ) : (
          <div className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {list.map(({ product: p, match, reasons }) => (
              <ProductCard key={p.id} p={p} match={latest ? match : null} reasons={reasons} saved={saved.includes(p.id)} saveDisabled={favouritesBusy} onSave={() => { toggleFavourite(p.id); if (!saved.includes(p.id)) logProductEvent(p.id, "save"); }} comparing={compare.includes(p.id)} onCompare={() => toggleCompare(p.id)} />
            ))}
          </div>
        )}
        <p className="mt-12 max-w-3xl text-xs text-muted-foreground">
          <CmsText field="recommendations-are-ranked-by-ingredient-fit">Recommendations are ranked by ingredient fit only. Products marked “Sponsored” are paid placements and are always labelled. Prices are indicative.</CmsText>
        </p>
      <CmsSections /></main>

      {compare.length > 0 && <CompareBar ids={compare} onRemove={(id) => setCompare((c) => c.filter((x) => x !== id))} />}
      <SiteFooter />
    </div>
  );
}

function ProductCard({ p, match, reasons, saved, saveDisabled, onSave, comparing, onCompare }: { p: Product; match: number | null; reasons: string[]; saved: boolean; saveDisabled: boolean; onSave: () => void; comparing: boolean; onCompare: () => void }) {
  return (
    <article draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", p.id)} className="flex flex-col gap-3">
      <div className="relative">
        <ProductImage product={p} />
        {match !== null && <span className="absolute left-2 top-2 rounded-sm bg-background/80 px-1.5 py-0.5 font-mono text-[11px] text-signal">{match}% match</span>}
        {p.sponsored && <span className="absolute right-2 top-2 rounded-sm bg-warn px-1.5 py-0.5 text-[10px] font-semibold text-background">Sponsored</span>}
      </div>
      <div className="label-mono text-muted-foreground">{BRAND_MAP[p.brand]} · {p.category} · {p.routine === "both" ? "AM/PM" : p.routine.toUpperCase()}</div>
      <h3 className="font-medium leading-snug">{p.name}</h3>
      <div className="text-xs text-muted-foreground">{p.ingredients.map((i) => INGREDIENT_MAP[i].name).join(" · ")}</div>
      {reasons.length > 0 && match !== null && (
        <p className="text-xs text-primary"><CmsText field="why-it-matches-supports">Why it matches: supports</CmsText> {reasons.slice(0, 3).map((r) => SIGNALS.find((x) => x.key === r)!.short.toLowerCase()).join(", ")}</p>
      )}
      <div className="flex flex-wrap gap-1.5 text-[11px] text-muted-foreground">
        {p.prefs.slice(0, 3).map((x) => <span key={x} className="rounded-sm border border-border px-1.5 py-0.5">{x}</span>)}
        {p.fragranceFree && <span className="rounded-sm border border-border px-1.5 py-0.5">Fragrance-free</span>}
        {p.vegan && <span className="rounded-sm border border-border px-1.5 py-0.5">Vegan</span>}
      </div>
      <div className="mt-auto flex items-center justify-between pt-2">
        <span className="font-mono">£{p.price}</span>
        <div className="flex gap-1">
          <Button variant="ghost" size="icon" aria-label={saved ? "Unsave" : "Save"} aria-pressed={saved} disabled={saveDisabled} onClick={onSave}>
            {saved ? <BookmarkCheck className="text-primary" /> : <Bookmark />}
          </Button>
          <Button variant="ghost" size="icon" aria-label="Compare" aria-pressed={comparing} onClick={onCompare}><GitCompare className={cn(comparing && "text-primary")} /></Button>
          <Button variant="ghost" size="icon" aria-label="View product" onClick={() => logProductEvent(p.id, "click")}><ExternalLink /></Button>
        </div>
      </div>
    </article>
  );
}

function CompareBar({ ids, onRemove }: { ids: string[]; onRemove: (id: string) => void }) {
  const items = ids.map((id) => matchProducts(null).find((m) => m.product.id === id)!.product);
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 backdrop-blur">
      <div className="mx-auto max-w-7xl overflow-x-auto px-5 py-4 lg:px-8">
        <div className="label-mono mb-3 text-muted-foreground">Compare ({ids.length}/3)</div>
        <table className="w-full min-w-[560px] text-sm">
          <tbody>
            <tr>{items.map((p) => <td key={p.id} className="pr-6 align-top"><div className="flex items-start justify-between gap-2"><span className="font-medium">{p.name}</span><button aria-label={`Remove ${p.name}`} onClick={() => onRemove(p.id)}><X className="size-4 text-muted-foreground" /></button></div></td>)}</tr>
            <tr className="text-muted-foreground">{items.map((p) => <td key={p.id} className="pr-6 pt-1">{BRAND_MAP[p.brand]} · £{p.price}</td>)}</tr>
            <tr className="text-xs text-muted-foreground">{items.map((p) => <td key={p.id} className="pr-6 pt-1">{p.ingredients.map((i) => INGREDIENT_MAP[i].name).join(", ")}</td>)}</tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Sel({ label, value, onChange, options, labels }: { label: string; value: string; onChange: (v: string) => void; options: string[]; labels?: Record<string, string> }) {
  const id = label.replace(/\s/g, "-").toLowerCase();
  return (
    <div>
      <label htmlFor={id} className="label-mono mb-2 block text-muted-foreground">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm">
        <option value="" className="bg-popover">Any</option>
        {options.map((o) => <option key={o} value={o} className="bg-popover">{labels?.[o] ?? o}</option>)}
      </select>
    </div>
  );
}
