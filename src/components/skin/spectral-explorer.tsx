import { CmsText } from "@/components/cms/published-content";
import { useState } from "react";
import { Eye, Info, Layers, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SPECTRUM_MODES } from "@/lib/skin/spectrum";
import portrait from "@/assets/face-hero.jpg";
import { cn } from "@/lib/utils";

export function SpectralFace({ image, modeId, intensity = 55, compare = 0 }: { image: string; modeId: string; intensity?: number; compare?: number }) {
  const mode = SPECTRUM_MODES.find((m) => m.id === modeId) ?? SPECTRUM_MODES[0];
  const eyes = modeId === "fineLines";
  return <div className={cn("relative aspect-[4/5] overflow-hidden bg-secondary", mode.color)}>
    <img src={image} alt="Standard-light skin image with illustrative analysis overlay" className="absolute inset-0 h-full w-full object-cover" />
    <div className="absolute inset-0 transition-opacity duration-200" style={{ opacity: modeId === "standard" ? 0 : intensity / 100 }}>
      <img src={image} alt="" className={cn("absolute inset-0 h-full w-full object-cover", modeId === "uv" ? "spectral-image-uv" : modeId === "pigmentation" || modeId === "spots" ? "spectral-image-gold" : "spectral-image-texture")} />
      <svg viewBox="0 0 100 125" className="spectral-overlay absolute inset-0 h-full w-full" aria-hidden="true">
        <ellipse cx="50" cy={eyes ? 25 : 72} rx={eyes ? 24 : 17} ry={eyes ? 5 : 13} fill="currentColor" opacity=".3" />
        <ellipse cx="29" cy={eyes ? 48 : 61} rx="10" ry={eyes ? 4 : 14} fill="currentColor" opacity=".4" />
        <ellipse cx="71" cy={eyes ? 48 : 61} rx="10" ry={eyes ? 4 : 14} fill="currentColor" opacity=".4" />
        {Array.from({length: 20},(_,i) => <circle key={i} cx={25+(i%5)*12} cy={48+Math.floor(i/5)*9} r={modeId === "pores" ? .8 : 1.4} fill="currentColor" opacity=".7" />)}
      </svg>
    </div>
    <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ clipPath: `inset(0 ${100-compare}% 0 0)` }} />
    {compare > 0 && compare < 100 && <div className="absolute inset-y-0 w-px bg-card" style={{ left: `${compare}%` }} />}
  </div>;
}

export function SpectralExplorer() {
  const [id, setId] = useState<string>("redness");
  const [hold, setHold] = useState(false);
  const [compare, setCompare] = useState(0);
  const [intensity, setIntensity] = useState(55);
  const [info, setInfo] = useState(false);
  const mode = SPECTRUM_MODES.find((m) => m.id === id) ?? SPECTRUM_MODES[0];
  return <section id="spectrum" className="scroll-mt-24 border-y border-border bg-card"><div className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
    <div className="grid gap-6 md:grid-cols-2"><div><p className="label-mono text-primary"><CmsText field="multispectral-perspectives">Multispectral perspectives</CmsText></p><h2 className="mt-3 text-3xl font-medium"><CmsText field="one-face-different-views">One face. Different views.</CmsText></h2></div><p className="max-w-lg text-sm leading-relaxed text-muted-foreground"><CmsText field="explore-the-imaging-workflow-inspired-by">Explore the imaging workflow inspired by AM-210. These layers are illustrative previews, not captured spectral measurements.</CmsText></p></div>
    <div className="mt-8 flex gap-2 overflow-x-auto pb-3" aria-label="Imaging modes">{SPECTRUM_MODES.map((m) => <Button key={m.id} variant="outline" size="sm" aria-pressed={id === m.id} onClick={() => { setId(m.id); setInfo(false); }} className={cn("shrink-0",m.color,id === m.id && "spectral-mode-active")}><span className="spectral-dot size-2 shrink-0 rounded-full" />{m.id === "standard" ? <Sun /> : <Layers />}{m.label}</Button>)}</div>
    <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"><div className="mx-auto w-full max-w-[420px]"><SpectralFace image={portrait} modeId={id} intensity={intensity} compare={hold ? 100 : compare} /></div>
      <div className="flex flex-col justify-center"><div className={cn("flex items-center gap-2",mode.color)}><span className="spectral-dot size-2 rounded-full" /><span className="label-mono text-muted-foreground">Illustrative layer · {mode.specialist ? "Specialist hardware required" : "Appearance view"}</span></div><h3 className="mt-4 text-2xl font-medium">{mode.label}</h3><p className="mt-3 min-h-14 text-sm leading-relaxed text-muted-foreground">{mode.description}</p>
        <Button variant="link" onClick={() => setInfo(!info)} aria-expanded={info} className="mt-2 justify-start px-0"><Info />What this view shows</Button>{info && <p className="mt-2 text-sm text-muted-foreground"><CmsText field="colour-and-pattern-overlays-indicate-example">Colour and pattern overlays indicate example regions only. Lighting, positioning, cosmetics and camera quality influence appearance. The prototype does not measure UV, fluorescence or subsurface characteristics.</CmsText></p>}
        <div className="mt-6 space-y-5 border-y border-border py-5"><label className="block text-xs text-muted-foreground">Overlay intensity · {intensity}%<input aria-label="Overlay intensity" type="range" min="0" max="100" value={intensity} onChange={(e) => setIntensity(Number(e.target.value))} className="mt-3 block w-full accent-primary" /></label><label className="block text-xs text-muted-foreground">Standard-light comparison · {compare}%<input aria-label="Standard-light comparison" type="range" min="0" max="100" value={compare} onChange={(e) => setCompare(Number(e.target.value))} className="mt-3 block w-full accent-primary" /></label></div>
        <Button variant="outline" className="mt-5" aria-pressed={hold} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); setHold(true); }} onPointerUp={() => setHold(false)} onPointerCancel={() => setHold(false)} onBlur={() => setHold(false)} onKeyDown={(e) => { if(e.key === " " || e.key === "Enter") {e.preventDefault();setHold(true);} }} onKeyUp={() => setHold(false)}><Eye />Hold to compare</Button>
        <p className="mt-4 text-xs text-muted-foreground"><CmsText field="demonstration-imagery-not-medical-advice">Demonstration imagery · not medical advice.</CmsText></p>
      </div></div>
  </div></section>;
}