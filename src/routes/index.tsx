import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowDown, ArrowRight, ScanFace, ShieldCheck, Fingerprint } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/skin/site-chrome";
import { MobileAppScreens } from "@/components/skin/mobile-app-screens";
import { IngredientExplorer } from "@/components/skin/ingredient-explorer";
import intelligence from "@/assets/spectrum-hero.jpg";
import { SpectralExplorer } from "@/components/skin/spectral-explorer";
import { SignalMap } from "@/components/skin/signal-map";


export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "SkinGrad — AI skin intelligence, ingredient-led care" },
    { name: "description", content: "Explore your visible skin signals, discover your SkinGrad Score and connect your results to supportive skincare ingredients and products." },
    { property: "og:title", content: "SkinGrad — AI skin intelligence" },
    { property: "og:description", content: "From a guided skin scan to ingredient-led skincare. Discover SkinGrad." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Index,
});

const VIEWS = ["Natural", "Surface", "Tone"] as const;
function Index() {
  const [view, setView] = useState<(typeof VIEWS)[number]>("Natural");

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <section className="intelligence-hero relative isolate overflow-hidden">
          <img src={intelligence} alt="Natural skin portrait with clear visible texture" width={1600} height={1008} className={`hero-portrait hero-portrait-${view.toLowerCase()} absolute inset-0 h-full w-full object-cover transition duration-200`} />
          <div className="hero-shade absolute inset-0" />
          <div className="relative mx-auto max-w-7xl px-5 pb-8 pt-14 lg:px-8 lg:pt-20">
            <div className="max-w-xl animate-rise">
              <div className="label-mono flex items-center gap-2 text-muted-foreground"><span className="size-1.5 rounded-full bg-primary" /> A new perspective on your skin</div>
              <h1 className="mt-8 text-6xl font-medium leading-none sm:text-7xl lg:text-8xl">SkinGrad<span className="text-primary">.</span></h1>
              <p className="mt-6 text-3xl font-light leading-tight sm:text-4xl">See your skin differently.</p>
              <p className="mt-6 max-w-sm text-sm leading-relaxed text-muted-foreground">A guided multispectral scan reveals the visible signals shaping your skin’s appearance.</p>
              <Button asChild size="lg" className="mt-8"><Link to="/scan"><ScanFace /> Start My Skin Scan <ArrowRight /></Link></Button>
              <Button asChild variant="outline" size="lg" className="mt-3 sm:ml-3"><a href="#signals">Explore the 12 Signals</a></Button><p className="mt-4 text-xs text-muted-foreground">Prototype · Demonstration data · No account required</p>
            </div>
            <div className="hero-readout absolute right-8 top-16 hidden border-l border-primary/60 pl-4 text-sm lg:block"><p className="label-mono text-muted-foreground">Sample analysis</p><p className="mt-2 text-4xl">76<span className="text-base text-muted-foreground"> / 100</span></p><p className="mt-2 text-xs text-primary">SkinGrad Score</p></div>
            <div className="relative mt-14 flex flex-wrap items-center justify-between gap-5 border-t border-border pt-6 lg:mt-20">
              <a href="#score" className="flex items-center gap-3 text-xs text-muted-foreground"><ArrowDown className="size-4" /> From skin signals to skincare</a>
              <div className="flex items-center gap-2"><span className="mr-2 hidden text-xs text-muted-foreground sm:inline">Sample visualisation</span>{VIEWS.map((v) => <Button key={v} variant={v === view ? "secondary" : "ghost"} size="sm" aria-pressed={v === view} onClick={() => setView(v)}>{v}</Button>)}</div>
            </div>
          </div>
        </section>

        <section id="how" className="scroll-mt-20 border-b border-border">
          <div className="mx-auto grid max-w-7xl gap-8 px-5 py-10 md:grid-cols-3 lg:px-8">{[["01", "Scan your skin", "One guided photo. Your starting point."], ["02", "Understand your score", "Twelve demo signals. A clearer picture."], ["03", "Find your ingredients", "Purposeful skincare. Matched across brands."]].map(([n,t,d]) => <div key={n} className="flex gap-4"><span className="font-mono text-xs text-primary">{n}</span><div><h2 className="text-base font-medium">{t}</h2><p className="mt-2 text-xs text-muted-foreground">{d}</p></div></div>)}</div>
        </section>

        <SpectralExplorer />
        <section id="signals" className="scroll-mt-24"><div className="mx-auto max-w-7xl px-5 py-16 lg:px-8"><p className="label-mono text-primary">12 configured signals · demonstration data</p><h2 className="mt-3 text-3xl font-medium">Your skin, from every perspective.</h2><SignalMap /></div></section>
        <MobileAppScreens />

        <section id="score" className="scroll-mt-20">
          <div className="mx-auto max-w-7xl px-5 py-20 lg:px-8">
            <div className="flex flex-wrap items-end justify-between gap-6"><div><p className="label-mono text-primary">The connection that matters</p><h2 className="mt-4 text-4xl font-medium leading-tight sm:text-5xl">Your skin. Your signals.<br /><span className="text-muted-foreground">Your ingredients.</span></h2></div><p className="max-w-sm text-sm leading-relaxed text-muted-foreground">A score is only the beginning. Understand which ingredient families support each cosmetic concern — and where to find them.</p></div>
            <IngredientExplorer />
          </div>
        </section>

        <section id="privacy" className="scroll-mt-20">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-10 px-5 py-16 md:flex-row lg:px-8"><div><Fingerprint className="size-8 text-primary" /><h2 className="mt-4 text-3xl font-medium">Personal insight.<br />Personal control.</h2></div><div className="max-w-lg"><p className="text-sm leading-relaxed text-muted-foreground">Consent comes first. Your images and results belong to you. Anonymised insights are shared only with your explicit opt-in, and you can delete scans whenever you choose.</p><div className="mt-6 flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="size-4 text-primary" /> Cosmetic guidance. Not medical advice.</div><Button asChild variant="link" className="mt-4 px-0"><Link to="/progress">Manage my scans & data <ArrowRight /></Link></Button></div></div>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
