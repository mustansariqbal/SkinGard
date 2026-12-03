import { CmsText } from "@/components/cms/published-content";
import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, ScanFace, BarChart3, Sparkles, Check, Moon, Sun, Signal, Wifi, BatteryFull } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScoreRing, SignalBar, ProductImage } from "./ui";
import portrait from "@/assets/face-hero.jpg";
import { PRODUCTS, BRAND_MAP } from "@/lib/skin/catalog";
import { SIGNALS } from "@/lib/skin/signals";
import { DEMO_SIGNALS } from "@/lib/skin/spectrum";
import { cn } from "@/lib/utils";

const SCREENS = ["Scan", "Score", "Routine"];

function Phone({ title, children, active }: { title: string; children: ReactNode; active: number }) {
  return <div aria-label={`${title} mobile app screen`} className="mx-auto flex h-[590px] w-[286px] shrink-0 flex-col overflow-hidden rounded-lg border-2 border-input bg-background">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center px-5 pb-3 pt-4 text-[10px]"><span className="font-semibold">9:41</span><div className="flex items-center gap-1"><Signal className="size-3" /><Wifi className="size-3" /><BatteryFull className="size-4" /></div></div>
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center border-b border-border px-5 py-3"><span className="text-sm font-semibold">Skin<span className="text-primary">Grad</span></span><span className="text-[9px] text-muted-foreground">DEMO</span></div>
    <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    <div className="grid grid-cols-3 border-t border-border py-3">{[ScanFace, BarChart3, Sparkles].map((Icon, i) => <div key={i} className={cn("flex flex-col items-center gap-1 text-[9px]", active === i ? "text-primary" : "text-muted-foreground")}><Icon className="size-4" /><span>{SCREENS[i]}</span></div>)}</div>
  </div>;
}

export function MobileAppScreens() {
  const [screen, setScreen] = useState(0);
  const [scanned, setScanned] = useState(false);
  const [evening, setEvening] = useState(false);
  const product = PRODUCTS.find((p) => p.id === (evening ? "p6" : "p1")) ?? PRODUCTS[0];
  return <section id="app" className="scroll-mt-24 border-b border-border bg-card">
    <div className="mx-auto max-w-7xl px-5 py-20 lg:px-8">
      <div className="grid gap-6 md:grid-cols-2 md:items-end"><div><p className="label-mono text-primary"><CmsText field="the-skingrad-experience">The SkinGrad experience</CmsText></p><h2 className="mt-4 text-4xl font-medium leading-tight sm:text-5xl"><CmsText field="a-clearer-picture">A clearer picture.</CmsText><br /><span className="text-muted-foreground">In the palm of your hand.</span></h2></div><div className="md:justify-self-end"><p className="max-w-sm text-sm leading-relaxed text-muted-foreground"><CmsText field="from-your-first-photo-to-your">From your first photo to your daily routine. Skin insight that stays with you.</CmsText></p><Button asChild variant="link" className="mt-3 px-0"><Link to="/scan"><CmsText field="start-your-own-scan">Start your own scan</CmsText> <ArrowRight /></Link></Button></div></div>
      <div className="mt-8 flex justify-center gap-2 lg:hidden" role="tablist" aria-label="Mobile app screens">{SCREENS.map((s,i) => <Button key={s} role="tab" aria-selected={screen === i} variant={screen === i ? "default" : "outline"} size="sm" onClick={() => setScreen(i)}>{s}</Button>)}</div>
      <div className="mt-10 grid gap-10 lg:grid-cols-3 lg:gap-6">
        <div className={cn(screen !== 0 && "hidden lg:block")}>
          <Phone title="Scan" active={0}><div className="p-4"><p className="text-lg font-medium"><CmsText field="your-skin-in-focus">Your skin, in focus.</CmsText></p><p className="mt-1 text-[10px] text-muted-foreground"><CmsText field="a-moment-for-you">A moment for you.</CmsText></p><div className="relative mt-4 h-[280px] overflow-hidden rounded-md"><img src={portrait} alt="Sample portrait in the SkinGrad camera" width={1024} height={1280} loading="lazy" className="h-full w-full object-cover" /><svg viewBox="0 0 240 280" className="absolute inset-0 h-full w-full" aria-hidden="true"><ellipse cx="120" cy="130" rx="76" ry="104" fill="none" stroke="var(--primary)" strokeWidth="1" strokeDasharray="4 4" /></svg><div className="scan-beam animate-scan absolute inset-x-0 h-px" /><div className="absolute bottom-3 left-3 flex items-center gap-1 rounded-sm bg-background/90 px-2 py-1 text-[9px] text-primary"><Check className="size-3" /> Sample image ready</div></div><Button onClick={() => { setScanned(true); setScreen(1); }} className="mt-4 w-full" size="sm"><ScanFace />{scanned ? "Scan sample again" : "Scan sample"}</Button><p className="mt-2 text-center text-[9px] text-muted-foreground"><CmsText field="simulated-cosmetic-analysis">Simulated cosmetic analysis</CmsText></p></div></Phone>
          <p className="mt-5 text-center text-xs text-muted-foreground"><span className="mr-2 font-mono text-primary">01</span> <CmsText field="capture-your-starting-point">Capture your starting point</CmsText></p>
        </div>
        <div className={cn(screen !== 1 && "hidden lg:block")}>
          <Phone title="Score" active={1}><div className="p-4"><div className="grid grid-cols-[minmax(0,1fr)_auto] items-center"><p className="text-lg font-medium"><CmsText field="your-skin-today">Your skin today.</CmsText></p><span className="text-[9px] text-primary">{scanned ? "COMPLETE" : "SAMPLE"}</span></div><div className="my-2 flex justify-center"><ScoreRing score={76} size={115} stroke={6} /></div><p className="text-center text-[10px] text-muted-foreground"><CmsText field="a-snapshot-not-a-standard">A snapshot, not a standard.</CmsText></p><div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2">{SIGNALS.map((s) => [s.short, DEMO_SIGNALS[s.key]]).map(([label,value]) => <div key={label}><div className="mb-1 flex justify-between text-[10px]"><span>{label}</span><span className="font-mono text-primary">{value}</span></div><SignalBar value={Number(value)} className="h-1" /></div>)}</div><Button onClick={() => setScreen(2)} size="sm" className="mt-5 w-full">Find my ingredients <ArrowRight /></Button></div></Phone>
          <p className="mt-5 text-center text-xs text-muted-foreground"><span className="mr-2 font-mono text-primary">02</span> <CmsText field="understand-your-visible-signals">Understand your visible signals</CmsText></p>
        </div>
        <div className={cn(screen !== 2 && "hidden lg:block")}>
          <Phone title="Routine" active={2}><div className="p-4"><p className="text-lg font-medium"><CmsText field="care-that-connects">Care that connects.</CmsText></p><p className="mt-1 text-[10px] text-muted-foreground"><CmsText field="ingredient-led-across-brands">Ingredient-led · Across brands</CmsText></p><div className="mt-4 grid grid-cols-2 gap-1 rounded-md bg-secondary p-1"><Button size="sm" variant={evening ? "ghost" : "default"} className="text-[10px]" onClick={() => setEvening(false)} aria-pressed={!evening}><Sun />Morning</Button><Button size="sm" variant={evening ? "default" : "ghost"} className="text-[10px]" onClick={() => setEvening(true)} aria-pressed={evening}><Moon />Evening</Button></div><ProductImage product={product} className="mt-4 h-[160px]" /><p className="mt-3 text-[9px] uppercase text-muted-foreground">{BRAND_MAP[product.brand]}</p><p className="mt-1 text-sm font-medium">{product.name}</p><p className="mt-2 text-[10px] leading-relaxed text-primary">{evening ? "Retinal + peptides · supports texture and fine-line appearance" : "Hyaluronic acid + glycerin · supports hydration"}</p><Button asChild variant="outline" size="sm" className="mt-4 w-full"><Link to="/products"><CmsText field="view-catalogue">View catalogue</CmsText> <ArrowRight /></Link></Button></div></Phone>
          <p className="mt-5 text-center text-xs text-muted-foreground"><span className="mr-2 font-mono text-primary">03</span> <CmsText field="build-an-ingredient-led-routine">Build an ingredient-led routine</CmsText></p>
        </div>
      </div>
      <div className="mt-6 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center lg:hidden"><Button variant="ghost" size="icon" aria-label="Previous app screen" onClick={() => setScreen((screen+2)%3)}><ArrowLeft /></Button><p className="min-w-0 text-center font-mono text-xs text-muted-foreground">0{screen+1} / 03</p><Button variant="ghost" size="icon" aria-label="Next app screen" onClick={() => setScreen((screen+1)%3)}><ArrowRight /></Button></div>
    </div>
  </section>;
}