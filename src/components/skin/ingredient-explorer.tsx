import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Droplets, Layers, Sparkles, Focus, CircleDot, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BRAND_MAP, INGREDIENTS, PRODUCTS } from "@/lib/skin/catalog";
import { type SignalKey } from "@/lib/skin/signals";
import { ProductImage } from "./ui";
import { cn } from "@/lib/utils";

const CONCERNS: { key: SignalKey; label: string; score: number; icon: typeof Droplets; detail: string }[] = [
  { key: "hydration", label: "Hydration", score: 62, icon: Droplets, detail: "Support a softer, more hydrated appearance with moisture-binding ingredients and barrier lipids." },
  { key: "redness", label: "Visible redness", score: 74, icon: Heart, detail: "Prioritise gentle, fragrance-free care and ingredients that support a comfortable-looking complexion." },
  { key: "texture", label: "Texture", score: 71, icon: Layers, detail: "Gentle exfoliating ingredients can support a smoother-looking surface. Introduce new actives gradually." },
  { key: "tone", label: "Uneven tone", score: 69, icon: Sparkles, detail: "Brightening ingredients and daily sun protection support a more even-looking complexion." },
  { key: "pores", label: "Pore appearance", score: 77, icon: Focus, detail: "Clarifying ingredients support a refined-looking surface without stripping away essential moisture." },
  { key: "blemish", label: "Blemish appearance", score: 79, icon: CircleDot, detail: "Look for gentle clarifying ingredients that support clearer-looking skin, rather than harsh combinations." },
];

export function IngredientExplorer() {
  const [active, setActive] = useState(CONCERNS[0]);
  const [ingredientId, setIngredientId] = useState("ha");
  const ingredients = INGREDIENTS.filter((i) => i.supports.includes(active.key));
  const ingredient = ingredients.find((i) => i.id === ingredientId) ?? ingredients[0];
  const products = PRODUCTS.filter((p) => ingredient && p.ingredients.includes(ingredient.id)).slice(0, 3);
  return (
    <div className="mt-12 grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
      <div>
        <div className="flex items-end justify-between border-b border-border pb-6">
          <div><p className="label-mono text-muted-foreground">Sample SkinGrad Score</p><p className="mt-2 text-6xl font-medium">76<span className="ml-2 text-lg text-muted-foreground">/ 100</span></p></div>
          <span className="text-sm text-muted-foreground">Visible signals · simulated</span>
        </div>
        <div role="tablist" aria-label="Skin concerns" className="mt-3 grid grid-cols-2 gap-2">
          {CONCERNS.map((c) => <Button key={c.key} role="tab" aria-selected={active.key === c.key} variant="ghost" onClick={() => { setActive(c); setIngredientId(""); }} className={cn("h-20 justify-start gap-3 rounded-md border px-3 text-left", active.key === c.key ? "border-primary bg-primary/5 text-primary" : "border-border text-foreground")}><c.icon className="size-5" /><span className="min-w-0 whitespace-normal text-xs sm:text-sm">{c.label}<span className="mt-1 block font-mono text-muted-foreground">{c.score} / 100</span></span></Button>)}
        </div>
        <p className="mt-6 text-sm leading-relaxed text-muted-foreground">{active.detail}</p>
      </div>
      <div role="tabpanel" aria-label={`${active.label} ingredient matches`} className="min-w-0 lg:border-l lg:border-border lg:pl-10">
        <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="text-primary">01 SIGNAL</span><ArrowRight className="size-3" /><span>02 INGREDIENT</span><ArrowRight className="size-3" /><span>03 PRODUCT</span></div>
        <h3 className="mt-5 text-2xl font-medium">Ingredients with a purpose.</h3>
        <div className="mt-4 flex flex-wrap gap-2" aria-label="Supporting ingredients">{ingredients.map((i) => <Button key={i.id} variant={ingredient?.id === i.id ? "default" : "outline"} size="sm" onClick={() => setIngredientId(i.id)}>{i.name}</Button>)}</div>
        <div className="my-6 flex items-center justify-between border-y border-border py-4"><div><p className="font-medium">{ingredient?.name}</p><p className="mt-1 text-xs text-muted-foreground">{ingredient?.family} · supports {active.label.toLowerCase()}</p></div><Sparkles className="size-5 text-primary" /></div>
        <div className="grid grid-cols-3 gap-3">{products.map((p) => <div key={p.id} className="min-w-0"><ProductImage product={p} /><p className="mt-3 text-[10px] uppercase text-muted-foreground">{BRAND_MAP[p.brand]}</p><p className="mt-1 text-xs font-medium leading-relaxed">{p.name}</p>{p.sponsored && <p className="mt-1 text-[10px] text-muted-foreground">Sponsored</p>}</div>)}</div>
        <Button asChild variant="link" className="mt-5 px-0"><Link to="/products">Explore product catalogue <ArrowRight /></Link></Button>
      </div>
    </div>
  );
}