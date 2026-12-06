import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PRODUCTS, INGREDIENT_MAP } from "@/lib/skin/catalog";
import { X, Sun, Moon } from "lucide-react";
import { toast } from "sonner";

export function RoutineBuilder() {
  const [period, setPeriod] = useState<"am" | "pm">("am");
  const [routines, setRoutines] = useState<{ am: string[]; pm: string[] }>({ am: [], pm: [] });
  const add = (id: string) => {
    const product = PRODUCTS.find((p) => p.id === id);
    if (!product || (product.routine !== "both" && product.routine !== period)) return;
    setRoutines((r) => ({ ...r, [period]: r[period].includes(id) ? r[period] : [...r[period], id] }));
  };
  const selected = PRODUCTS.filter((p) => routines[period].includes(p.id));
  const actives = selected.flatMap((p) => p.ingredients.filter((id) => ["retinal", "bha", "lactic", "pha", "azelaic", "vitc"].includes(id)));
  const duplicates = [...new Set(actives.filter((a, i) => actives.indexOf(a) !== i))];
  const copyRoutine = async () => {
    const summary = (["am", "pm"] as const).flatMap((slot) => {
      const products = PRODUCTS.filter((product) => routines[slot].includes(product.id));
      if (!products.length) return [];
      const heading = slot === "am" ? "Morning routine" : "Evening routine";
      return [[heading, ...products.map(({ name, category }) => `- ${name} (${category})`)].join("\n")];
    }).join("\n\n");
    try {
      await navigator.clipboard.writeText(summary);
      toast.success("Routine copied");
    } catch {
      toast.error("Could not copy the routine. Check your browser clipboard permissions and try again.");
    }
  };
  return <section className="mt-8 border-y border-border py-6">
    <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-xl font-medium">Build your routine</h2><p className="mt-1 text-xs text-muted-foreground">Add products or drag them into your routine. Session-only preview.</p></div><div className="flex gap-2">{(["am", "pm"] as const).map((p) => <Button key={p} size="sm" variant={p === period ? "default" : "outline"} aria-pressed={p === period} onClick={() => setPeriod(p)}>{p === "am" ? <Sun /> : <Moon />}{p === "am" ? "Morning routine" : "Evening routine"}</Button>)}</div></div>
    <div onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); add(e.dataTransfer.getData("text/plain")); }} className="mt-4 min-h-20 border border-dashed border-input p-4" aria-label="Routine drop area">
      {selected.length === 0 ? <p className="text-sm text-muted-foreground">Your {period === "am" ? "morning" : "evening"} routine starts here.</p> : <ul className="grid gap-3 sm:grid-cols-2">{selected.map((p) => <li key={p.id} className="flex items-center justify-between gap-2 text-sm"><span>{p.name}</span><Button variant="ghost" size="icon" aria-label={`Remove ${p.name} from routine`} onClick={() => setRoutines((r) => ({ ...r, [period]: r[period].filter((id) => id !== p.id) }))}><X /></Button></li>)}</ul>}
    </div>
    {actives.length > 1 && <p role="status" className="mt-3 text-xs text-warn">{duplicates.length > 0 ? `Repeated actives: ${duplicates.map((id) => INGREDIENT_MAP[id].name).join(", ")}.` : "Several active ingredients selected."} Consider a simpler routine and introduce products gradually. This is a general caution, not an interaction assessment.</p>}
    <div className="mt-4 flex max-h-36 flex-wrap gap-2 overflow-y-auto">{PRODUCTS.filter((p) => p.routine === period || p.routine === "both").map((p) => <Button key={p.id} size="sm" variant="outline" draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", p.id)} disabled={routines[period].includes(p.id)} onClick={() => add(p.id)} className="h-auto min-h-9 whitespace-normal py-2 text-xs">+ {p.name}</Button>)}</div>
    <Button type="button" variant="outline" className="mt-4" disabled={!routines.am.length && !routines.pm.length} onClick={copyRoutine}>Copy routine summary</Button>
  </section>;
}
