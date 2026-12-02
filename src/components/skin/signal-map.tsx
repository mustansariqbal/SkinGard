import { useState } from "react";
import { Button } from "@/components/ui/button";
import { SIGNALS, band, bandLabel, type SignalKey } from "@/lib/skin/signals";
import { DEMO_SIGNALS } from "@/lib/skin/spectrum";
import { SpectralFace } from "./spectral-explorer";
import { ScoreRing } from "./ui";
import face from "@/assets/face-hero.jpg";
import { cn } from "@/lib/utils";

export function SignalMap({ signals = DEMO_SIGNALS, overall = 75, image = face, confidence = "Sample only" }: { signals?: Partial<Record<SignalKey,number>>; overall?: number; image?: string; confidence?: string }) {
  const [active, setActive] = useState<SignalKey>("hydration");
  const [intensity,setIntensity] = useState(45);
  const [compare,setCompare] = useState(false);
  const def = SIGNALS.find((s) => s.key === active) ?? SIGNALS[0];
  const score = signals[active];
  return <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <div><div className="relative mx-auto hidden size-[390px] lg:block"><div className="absolute inset-0 flex items-center justify-center"><ScoreRing score={overall} size={175} stroke={5} /></div>{SIGNALS.map((s,i) => {const angle=(i/12)*Math.PI*2-Math.PI/2;return <Button key={s.key} variant="ghost" onClick={() => setActive(s.key)} aria-pressed={active===s.key} className={cn("absolute h-12 w-28 -translate-x-1/2 -translate-y-1/2 flex-col gap-0 whitespace-normal text-[10px]",active===s.key && "bg-primary/10 text-primary")} style={{left:195+Math.cos(angle)*142,top:195+Math.sin(angle)*142}}>{s.short}<span className="font-mono">{signals[s.key] ?? "—"}</span></Button>;})}</div>
    <div className="grid grid-cols-1 gap-1 lg:grid-cols-2" aria-label="Twelve skin signals">{SIGNALS.map((s) => <Button key={s.key} variant="ghost" onClick={() => setActive(s.key)} aria-pressed={active===s.key} className={cn("h-11 justify-between whitespace-normal border-b border-border px-2 text-left text-xs",active===s.key && "bg-primary/5 text-primary")}><span>{s.label}</span><span className="ml-3 shrink-0 font-mono">{signals[s.key] ?? "Not captured"}</span></Button>)}</div></div>
    <div><div className="grid grid-cols-[140px_minmax(0,1fr)] gap-5 sm:grid-cols-[190px_minmax(0,1fr)]"><SpectralFace image={image} modeId={active} intensity={intensity} compare={compare?100:0} /><div className="min-w-0"><p className="label-mono text-muted-foreground">Selected signal</p><h3 className="mt-2 text-lg font-medium">{def.label}</h3><p className="mt-3 text-3xl font-medium">{score ?? "—"}<span className="text-xs text-muted-foreground"> / 100</span></p><p className="mt-2 text-xs text-muted-foreground">{score===undefined ? "Not captured in this scan" : bandLabel(score)}</p><p className="mt-3 text-xs text-muted-foreground">Image confidence: {confidence}</p><p className="mt-2 text-xs text-muted-foreground">Mode: {active === "spots" ? "Specialist concept" : "Illustrative appearance map"}</p></div></div>
    <p className="mt-5 text-sm text-muted-foreground">{def.explanation}</p><p className="mt-3 text-sm">{def.goal}</p><p className="mt-3 text-xs text-primary">{def.ingredientFamilies.join(" · ")}</p><label className="mt-5 block text-xs text-muted-foreground">Overlay intensity · {intensity}%<input aria-label="Signal overlay intensity" type="range" min="0" max="100" value={intensity} onChange={(e)=>setIntensity(Number(e.target.value))} className="mt-2 w-full accent-primary" /></label><Button variant="outline" size="sm" className="mt-3" onClick={()=>setCompare(!compare)} aria-pressed={compare}>Compare standard image</Button><details className="mt-5 border-t border-border pt-4 text-sm"><summary className="cursor-pointer text-primary">How this was assessed</summary><p className="mt-3 text-xs leading-relaxed text-muted-foreground">{score===undefined ? "This signal was not captured; no value has been inferred." : `Demonstration result. ${def.observations[band(score)]}`} The shown face regions are illustrative, not detected findings. {def.howAssessed} Lighting, angle, camera quality and cosmetics can change appearance.</p></details></div>
  </div>;
}