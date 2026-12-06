import { useState } from "react";
import { Moon, Sun, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { BRAND_MAP, INGREDIENT_MAP, PRODUCTS } from "@/lib/skin/catalog";
import { rankInciProducts, splitInci, type InciProduct } from "@/lib/skin/inci";
import { SIGNALS, type SignalKey } from "@/lib/skin/signals";

type Period = "am" | "pm";
type Entry = {
  id: string;
  name: string;
  category: string;
  ingredients: string[];
  routine: Period | "both";
  concerns: SignalKey[];
};

const periods = { am: "Morning routine", pm: "Evening routine" } as const;
const slots = ["am", "pm"] as const;
const trackedActives = new Set(["retinal", "salicylic acid", "lactic acid", "pha", "azelaic acid", "vitamin c"]);

const sampleEntries: Entry[] = PRODUCTS.map((product) => ({
  ...product,
  name: `${BRAND_MAP[product.brand]} ${product.name}`,
  ingredients: product.ingredients.map((id) => INGREDIENT_MAP[id].name),
  concerns: [...new Set(product.ingredients.flatMap((id) => INGREDIENT_MAP[id].supports))],
}));

const allConcerns = Object.fromEntries(SIGNALS.map(({ key }) => [key, 1]));
function publishedEntries(catalogue: readonly InciProduct[]): Entry[] {
  const coverage = new Map(rankInciProducts(catalogue, allConcerns, undefined).map(({ product, reasons }) =>
    [product.id, [...new Set(reasons.flatMap(({ matches }) => matches))]],
  ));
  return catalogue.map((product) => ({
    id: product.id,
    name: `${product.brand} ${product.name}`,
    category: product.kind,
    ingredients: splitInci(product.inci),
    routine: product.routine_slot ?? "both",
    concerns: coverage.get(product.id) ?? [],
  }));
}

export function RoutineBuilder({ catalogue }: { catalogue?: readonly InciProduct[] }) {
  const [period, setPeriod] = useState<Period>("am");
  const [routines, setRoutines] = useState<Record<Period, string[]>>({ am: [], pm: [] });
  const [concern, setConcern] = useState("");
  const [ingredient, setIngredient] = useState("");
  const entries = catalogue ? publishedEntries(catalogue) : sampleEntries;
  const available = entries.filter((entry) => entry.routine === "both" || entry.routine === period);
  const filtered = available.filter((entry) =>
    (!concern || entry.concerns.some((key) => key === concern)) &&
    entry.ingredients.some((name) => name.toLowerCase().includes(ingredient.trim().toLowerCase())),
  );

  const add = (id: string) => {
    if (!available.some((entry) => entry.id === id)) return;
    setRoutines((value) => value[period].includes(id) ? value : { ...value, [period]: [...value[period], id] });
  };

  const selected = (slot: Period) => routines[slot].flatMap((id) => entries.find((entry) => entry.id === id) ?? []);
  const activeIngredients = selected(period).flatMap(({ ingredients }) => ingredients.filter((name) => trackedActives.has(name.toLowerCase())));
  const repeats = [...new Set(activeIngredients.filter((name, index) => activeIngredients.indexOf(name) !== index))];
  const summary = slots.flatMap((slot) => {
    const items = selected(slot);
    return items.length ? [[periods[slot], ...items.map(({ name, category }) => `- ${name} (${category})`)].join("\n")] : [];
  }).join("\n\n");

  async function copy() {
    try {
      await navigator.clipboard.writeText(summary);
      toast.success("Routine copied");
    } catch {
      toast.error("Could not access the clipboard. You can download the routine instead.");
    }
  }

  return (
    <section className="mt-8 space-y-4 rounded-xl border bg-card p-4 sm:p-6" aria-label="Routine builder">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl">Build your routine</h2>
          <p className="mt-1 text-sm text-muted-foreground">{catalogue ? "Published ingredient catalogue" : "Sample catalogue"} · Your selections stay on this page until you export them.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {slots.map((slot) => <Button key={slot} size="sm" variant={slot === period ? "default" : "outline"} aria-pressed={slot === period} onClick={() => setPeriod(slot)}>
            {slot === "am" ? <Sun /> : <Moon />}{periods[slot]}
          </Button>)}
        </div>
      </div>
      <div onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); add(event.dataTransfer.getData("text/plain")); }} className="min-h-20 rounded-md border border-dashed p-3" aria-label={periods[period]}>
        {selected(period).length === 0 ? <p className="text-sm text-muted-foreground">Add a product to this routine.</p> :
          <ul className="grid gap-2 sm:grid-cols-2">
            {selected(period).map(({ id, name }) => <li key={id} className="flex items-center justify-between gap-2 rounded border px-2 text-sm">
              <span>{name}</span>
              <Button variant="ghost" size="icon" aria-label={`Remove ${name}`} onClick={() => setRoutines((value) => ({ ...value, [period]: value[period].filter((item) => item !== id) }))}><X /></Button>
            </li>)}
          </ul>
        }
      </div>
      {activeIngredients.length > 1 && <p role="status" className="text-sm text-warn">
        {repeats.length ? `Repeated actives in this routine · ${repeats.join(", ")}` : "Several active ingredients selected."}
      </p>}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">Filter routine by concern
          <select value={concern} onChange={(event) => setConcern(event.target.value)} className="rounded border bg-background p-2">
            <option value="">All concerns</option>
            {SIGNALS.filter(({ key }) => entries.some((entry) => entry.concerns.includes(key))).map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm">Filter routine by ingredient
          <input type="search" value={ingredient} onChange={(event) => setIngredient(event.target.value)} className="rounded border bg-background p-2" />
        </label>
      </div>
      <div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto">
        {filtered.length ? filtered.map(({ id, name }) => <Button key={id} size="sm" variant="outline" draggable onDragStart={(event) => event.dataTransfer.setData("text/plain", id)} disabled={routines[period].includes(id)} onClick={() => add(id)} className="h-auto min-h-9 max-w-full whitespace-normal py-2 text-left text-xs">+ {name}</Button>) :
          <p className="text-sm text-muted-foreground">No products match the filters for this time of day.</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" disabled={!summary} onClick={() => void copy()}>Copy routine summary</Button>
        {summary && <Button asChild variant="outline"><a download="skingrad-routine.txt" href={`data:text/plain;charset=utf-8,${encodeURIComponent(summary)}`}>Download routine</a></Button>}
      </div>
    </section>
  );
}
