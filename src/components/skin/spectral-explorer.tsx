import { CmsText } from "@/components/cms/published-content";
import { useEffect, useMemo, useRef, useState } from "react";
import { buildLens, decomposeRGB, type LensMode } from "@/lib/skinVision";
import { Eye, Info, Layers, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SPECTRUM_MODES } from "@/lib/skin/spectrum";
import portrait from "@/assets/face-hero.jpg";
import { cn } from "@/lib/utils";

const lensModes: Record<string, LensMode> = {
  standard: "standard", cross: "cross", parallel: "texture", uv: "uv", wood: "wood",
  redness: "redness", pigmentation: "pigmentation", spots: "pigmentation", tone: "pigmentation",
  oilBalance: "shine", hydration: "shine", radiance: "shine", blemish: "pigmentation",
};

type CanvasLayers = { source: HTMLCanvasElement; pixels: ImageData; decomposition: ReturnType<typeof decomposeRGB> };

export function SpectralFace({ image, modeId, intensity = 55, compare = 0, onCompare }:
  { image: string; modeId: string; intensity?: number; compare?: number; onCompare?: (value: number) => void }) {
  const [layers, setLayers] = useState<CanvasLayers>();
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let cancelled = false;
    setLayers(undefined);
    const input = new Image();
    input.src = image;
    void input.decode().then(() => {
      if (cancelled) return;
      const source = document.createElement("canvas");
      const scale = Math.min(1, 440 / Math.max(input.width, input.height));
      source.width = Math.max(1, Math.round(input.width * scale));
      source.height = Math.max(1, Math.round(input.height * scale));
      const context = source.getContext("2d", { willReadFrequently: true });
      if (!context) return;
      context.drawImage(input, 0, 0, source.width, source.height);
      const pixels = context.getImageData(0, 0, source.width, source.height);
      setLayers({ source, pixels, decomposition: decomposeRGB(pixels) });
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [image]);

  const mode = lensModes[modeId] ?? "texture";
  const overlay = useMemo(() => {
    if (!layers || mode === "standard") return;
    const { width, height } = layers.pixels;
    const filtered = document.createElement("canvas");
    filtered.width = width;
    filtered.height = height;
    const context = filtered.getContext("2d");
    if (!context) return;
    const frame = context.createImageData(width, height);
    frame.data.set(buildLens(layers.pixels, layers.decomposition, mode));
    context.putImageData(frame, 0, 0);
    return filtered;
  }, [layers, mode]);

  useEffect(() => {
    if (!layers || !canvas.current) return;
    const target = canvas.current;
    const context = target.getContext("2d");
    if (!context) return;
    const { width, height } = layers.source;
    target.width = width;
    target.height = height;
    context.drawImage(layers.source, 0, 0);
    if (!overlay || compare >= 100) return;
    const split = width * compare / 100;
    context.save();
    context.beginPath();
    context.rect(split, 0, width - split, height);
    context.clip();
    context.globalAlpha = intensity / 100;
    context.drawImage(overlay, 0, 0);
    context.restore();
    if (compare > 0) {
      context.fillStyle = "#fff";
      context.fillRect(split, 0, Math.max(1, width / 230), height);
    }
  }, [layers, overlay, compare, intensity]);

  return (
    <div className="relative overflow-hidden rounded-lg bg-secondary">
      {layers ? <canvas ref={canvas} className="block max-h-[520px] w-full object-contain" role="img"
        aria-label={mode === "standard" ? "Standard-light skin photo" : "RGB photo with simulated imaging view"} /> :
        <img src={image} alt="Standard-light skin photo" className="block max-h-[520px] w-full object-contain" />}
      {onCompare && mode !== "standard" && <label className="absolute inset-x-3 bottom-3 grid rounded-md bg-background/90 px-3 py-2 text-xs text-foreground shadow">
        Before and after split · {compare}%
        <input type="range" step="1" min="0" max="100" value={compare} onChange={(event) => onCompare(Number(event.target.value))}
          aria-label="Compare with standard light" className="w-full accent-primary" />
      </label>}
    </div>
  );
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
