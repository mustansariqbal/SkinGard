import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Moon, Play, RotateCcw, Sun } from "lucide-react";
import faceHero from "@/assets/face-hero.jpg";
import skin1 from "@/assets/skin-macro-1.jpg";
import skin2 from "@/assets/skin-portrait-2.jpg";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { SIGNALS, bandLabel, type SignalKey } from "@/lib/skin/signals";
import { computeOverall } from "@/lib/skin/analysis";
import { BRAND_MAP, INGREDIENT_MAP, matchProducts } from "@/lib/skin/catalog";
import { Corners, ProductImage, ScoreRing, SignalBar } from "./ui";

const SAMPLES: { img: string; label: string; signals: Record<SignalKey, number> }[] = [
  { img: faceHero, label: "Sample A", signals: { pigmentation: 70, spots: 73, oilBalance: 75, clarity: 76, hydration: 78, texture: 71, tone: 69, radiance: 84, pores: 74, fineLines: 88, redness: 82, blemish: 79 } },
  { img: skin1, label: "Sample B", signals: { pigmentation: 70, spots: 73, oilBalance: 75, clarity: 76, hydration: 62, texture: 58, tone: 66, radiance: 64, pores: 54, fineLines: 76, redness: 80, blemish: 63 } },
  { img: skin2, label: "Sample C", signals: { pigmentation: 70, spots: 73, oilBalance: 75, clarity: 76, hydration: 66, texture: 70, tone: 72, radiance: 75, pores: 77, fineLines: 58, redness: 74, blemish: 86 } },
];
const TABS = ["Skin Scan", "SkinGrad Results", "Product Recommendations"] as const;

export function InteractivePreview() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Skin Scan");
  const [sample, setSample] = useState(0);
  const [scanning, setScanning] = useState(false);
  const [pct, setPct] = useState(0);
  const [active, setActive] = useState<SignalKey>("hydration");
  const [routine, setRoutine] = useState<"am" | "pm">("am");
  const s = SAMPLES[sample];
  const overall = computeOverall(s.signals);

  useEffect(() => {
    if (!scanning) return;
    setPct(0);
    const id = setInterval(() => {
      setPct((p) => {
        if (p >= 100) {
          clearInterval(id);
          setScanning(false);
          setTimeout(() => setTab("SkinGrad Results"), 400);
          return 100;
        }
        return p + 4;
      });
    }, 60);
    return () => clearInterval(id);
  }, [scanning]);

  const matches = useMemo(
    () => matchProducts(s.signals).filter((m) => m.product.routine === routine || m.product.routine === "both").slice(0, 4),
    [s, routine],
  );
  const def = SIGNALS.find((x) => x.key === active)!;

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <div role="tablist" aria-label="App preview" className="flex overflow-x-auto border-b border-border">
        {TABS.map((t, i) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              "relative flex shrink-0 items-center gap-2 px-5 py-4 text-sm transition-colors",
              tab === t ? "text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            <span className="font-mono text-[11px] text-primary">0{i + 1}</span> {t}
            {tab === t && <span className="absolute inset-x-0 bottom-0 h-px bg-gradient-signal" />}
          </button>
        ))}
        <div className="ml-auto hidden items-center pr-5 sm:flex">
          <span className="label-mono text-muted-foreground">Interactive preview · sample data</span>
        </div>
      </div>

      <div className="min-h-[520px] p-5 lg:p-8">
        {tab === "Skin Scan" && (
          <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,380px)_1fr]">
            <div className="relative mx-auto aspect-[3/4] w-full max-w-[380px] overflow-hidden rounded-md border border-border">
              <img src={s.img} alt={`${s.label} skin photo`} className="h-full w-full object-cover" loading="lazy" />
              <svg viewBox="0 0 100 133" className="absolute inset-0 h-full w-full" aria-hidden>
                <ellipse cx="50" cy="60" rx="30" ry="42" fill="none" stroke="var(--primary)" strokeWidth="0.5" strokeDasharray="2 2" />
              </svg>
              {scanning && <div className="scan-beam animate-scan absolute inset-x-0 h-0.5" />}
              <Corners className="m-3" />
              {(scanning || pct === 100) && (
                <div className="absolute inset-x-3 bottom-3 rounded-md border border-border bg-background/80 p-3 backdrop-blur">
                  <div className="label-mono mb-2 flex justify-between text-primary">
                    <span>{pct < 30 ? "Checking image quality" : pct < 65 ? "Reviewing visible signals" : pct < 100 ? "Calculating score" : "Complete"}</span>
                    <span>{pct}%</span>
                  </div>
                  <SignalBar value={pct} />
                </div>
              )}
            </div>
            <div className="space-y-6">
              <div>
                <h3 className="font-serif text-3xl">Try a guided scan</h3>
                <p className="mt-2 max-w-md text-sm text-muted-foreground">
                  Pick a sample photo and run the scan. In the app, your camera guides you with an oval frame, lighting and distance prompts.
                </p>
              </div>
              <div className="flex gap-3">
                {SAMPLES.map((x, i) => (
                  <button
                    key={x.label}
                    onClick={() => { setSample(i); setPct(0); }}
                    aria-pressed={sample === i}
                    aria-label={x.label}
                    className={cn("size-16 overflow-hidden rounded-md border-2 transition", sample === i ? "border-primary" : "border-transparent opacity-60 hover:opacity-100")}
                  >
                    <img src={x.img} alt="" className="h-full w-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
              <ul className="grid max-w-md grid-cols-2 gap-3 text-sm">
                {["Lighting", "Focus", "Face position", "Angle"].map((c) => (
                  <li key={c} className="flex items-center justify-between border-b border-border py-2">
                    <span className="text-muted-foreground">{c}</span>
                    <span className="font-mono text-xs text-signal">GOOD</span>
                  </li>
                ))}
              </ul>
              <div className="flex gap-3">
                <Button variant="scan" onClick={() => setScanning(true)} disabled={scanning}>
                  {pct === 100 ? <RotateCcw /> : <Play />} {pct === 100 ? "Scan again" : "Run sample scan"}
                </Button>
                <Button asChild variant="outline">
                  <Link to="/scan">Use my camera <ArrowRight /></Link>
                </Button>
              </div>
            </div>
          </div>
        )}

        {tab === "SkinGrad Results" && (
          <div className="grid gap-8 lg:grid-cols-[260px_1fr_1fr]">
            <div className="flex flex-col items-center gap-4 text-center lg:items-start lg:text-left">
              <ScoreRing score={overall} size={200} />
              <div>
                <div className="label-mono text-primary">{bandLabel(overall)}</div>
                <p className="mt-1 text-sm text-muted-foreground">An overall view of how your skin looks today, combining eight cosmetic signals.</p>
              </div>
            </div>
            <ul className="space-y-1" aria-label="Skin signals">
              {SIGNALS.map((sig) => (
                <li key={sig.key}>
                  <button
                    onClick={() => setActive(sig.key)}
                    className={cn("w-full rounded-md px-3 py-2.5 text-left transition", active === sig.key ? "bg-secondary" : "hover:bg-secondary/50")}
                  >
                    <div className="mb-1.5 flex justify-between text-sm">
                      <span>{sig.label}</span>
                      <span className="font-mono tabular-nums">{s.signals[sig.key]}</span>
                    </div>
                    <SignalBar value={s.signals[sig.key]} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="space-y-5 border-t border-border pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
              <div>
                <div className="label-mono text-muted-foreground">{bandLabel(s.signals[active])}</div>
                <h4 className="mt-1 font-serif text-3xl">{def.label}</h4>
                <p className="mt-2 text-sm text-muted-foreground">{def.explanation}</p>
              </div>
              <Detail k="What the AI observed" v={def.observations[s.signals[active] >= 75 ? "high" : s.signals[active] >= 55 ? "mid" : "low"]} />
              <Detail k="Skincare goal" v={def.goal} />
              <div>
                <div className="label-mono mb-2 text-muted-foreground">Ingredient families</div>
                <div className="flex flex-wrap gap-2">
                  {def.ingredientFamilies.map((f) => (
                    <span key={f} className="rounded-sm border border-primary/30 px-2 py-1 text-xs text-primary">{f}</span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {tab === "Product Recommendations" && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-serif text-3xl">Matched by ingredient, across brands</h3>
                <p className="mt-1 text-sm text-muted-foreground">Ranked by how well key ingredients support this sample's areas to support.</p>
              </div>
              <div className="flex rounded-md border border-border p-1">
                {(["am", "pm"] as const).map((r) => (
                  <button key={r} onClick={() => setRoutine(r)} aria-pressed={routine === r} className={cn("flex items-center gap-1.5 rounded-sm px-3 py-1.5 text-sm", routine === r ? "bg-secondary text-foreground" : "text-muted-foreground")}>
                    {r === "am" ? <Sun className="size-4" /> : <Moon className="size-4" />} {r === "am" ? "Morning" : "Evening"}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
              {matches.map(({ product, match, reasons }) => (
                <div key={product.id} className="flex flex-col gap-3 bg-card p-4">
                  <div className="relative">
                    <ProductImage product={product} />
                    <span className="absolute left-2 top-2 rounded-sm bg-background/80 px-1.5 py-0.5 font-mono text-[11px] text-signal">{match}% match</span>
                    {product.sponsored && <span className="absolute right-2 top-2 rounded-sm bg-warn px-1.5 py-0.5 text-[10px] font-semibold text-background">Sponsored</span>}
                  </div>
                  <div>
                    <div className="label-mono text-muted-foreground">{BRAND_MAP[product.brand]} · {product.category}</div>
                    <div className="mt-1 font-medium leading-snug">{product.name}</div>
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {product.ingredients.map((i) => INGREDIENT_MAP[i].name).join(" · ")}
                  </div>
                  {reasons.length > 0 && (
                    <div className="text-xs text-primary">Supports {reasons.slice(0, 2).map((r) => SIGNALS.find((x) => x.key === r)!.short.toLowerCase()).join(" & ")}</div>
                  )}
                  <div className="mt-auto font-mono text-sm">£{product.price}</div>
                </div>
              ))}
            </div>
            <Button asChild variant="outline"><Link to="/products">Explore the full catalogue <ArrowRight /></Link></Button>
          </div>
        )}
      </div>
    </div>
  );
}

function Detail({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="label-mono mb-1 text-muted-foreground">{k}</div>
      <p className="text-sm">{v}</p>
    </div>
  );
}
