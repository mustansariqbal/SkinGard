import { CmsText } from "@/components/cms/published-content";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ScoreRing } from "./ui";
import { cn } from "@/lib/utils";

const WORKSPACE = ["Consultations", "Client profiles", "Signal history", "Recommendations", "Report sharing", "Staff access", "Product catalogue"];
export function WhiteLabelPreview() {
  const [name, setName] = useState("Lumière Spa");
  const [color, setColor] = useState("#0B6B66");
  const [logo, setLogo] = useState<string | null>(null);
  const [tab, setTab] = useState("Consultations");
  const [screen, setScreen] = useState("Report");
  const [error, setError] = useState("");
  return <section className="border-t border-border bg-card"><div className="mx-auto max-w-7xl px-5 py-16 lg:px-8">
    <p className="label-mono text-primary"><CmsText field="interactive-white-label-demonstration">Interactive white-label demonstration</CmsText></p><h2 className="mt-3 text-3xl font-medium"><CmsText field="your-brand-a-more-personal-consultation">Your brand. A more personal consultation.</CmsText></h2>
    <div className="mt-8 grid gap-8 lg:grid-cols-[320px_minmax(0,1fr)]"><div className="space-y-5">
      <label className="block text-sm">Preview business name<input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className="mt-2 h-11 w-full rounded-md border border-input px-3" /></label>
      <label className="block text-sm">Primary colour<input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="mt-2 block h-11 w-full rounded-md border border-input" /></label>
      <label className="block text-sm">Business logo<input type="file" accept="image/png,image/jpeg,image/webp" className="mt-2 block w-full text-xs" onChange={(e) => { const file = e.target.files?.[0]; if (!file) return; if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 2*1024*1024) { setError("Choose a PNG, JPG or WebP under 2 MB."); return; } const reader = new FileReader(); reader.onload = () => { setLogo(String(reader.result)); setError(""); }; reader.readAsDataURL(file); }} /></label>{error && <p role="alert" className="text-xs text-destructive">{error}</p>}
      <p className="text-xs leading-relaxed text-muted-foreground"><CmsText field="changes-stay-in-this-preview-no">Changes stay in this preview. No client data or branding is stored.</CmsText></p>
    </div><div className="min-w-0 rounded-md border border-border">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-5"><div className="flex items-center gap-3">{logo && <img src={logo} alt="Uploaded business logo" className="size-9 object-contain" />}<span className="font-medium">{name || "Your business"}</span></div><span className="text-xs text-muted-foreground">Professional workspace · DEMO</span></div>
      <div className="flex gap-2 overflow-x-auto border-b border-border p-3">{WORKSPACE.map((t) => <Button key={t} size="sm" variant="ghost" className={cn("shrink-0", tab === t && "bg-secondary")} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</Button>)}</div>
      <div className="p-5"><h3 className="text-lg font-medium">{tab}</h3><p className="mt-2 text-xs text-muted-foreground">{({ "Consultations": "A guided consultation, from capture to ingredient-led recommendations.", "Client profiles": "Sample client: Alex · preferences: gentle, fragrance-free care.", "Signal history": "Sample visit history: 72 → 76. Comparable lighting required; changes are not clinical findings.", "Recommendations": "Hydration focus · humectants and barrier-supporting lipids.", "Report sharing": "Preview a branded cosmetic report. Sharing is not enabled in this demonstration.", "Staff access": "Example roles: owner, consultant, viewer. No live permissions are changed.", "Product catalogue": "A configurable cross-brand catalogue; this preview uses sample products." } as Record<string,string>)[tab]}</p>
        <div className="mt-5 flex gap-2">{["Report", "Consultation"].map((s) => <Button key={s} size="sm" variant={screen === s ? "default" : "outline"} aria-pressed={screen === s} onClick={() => setScreen(s)}>{s} preview</Button>)}</div>
        <div className="mt-5 border border-border p-5" style={{borderTop:`3px solid ${color}`}}><p className="text-xs font-semibold">{name || "Your business"} · {screen}</p><div className="mt-4 flex flex-wrap items-center gap-6"><ScoreRing score={76} size={130} /><div><p className="text-sm font-medium">{screen === "Report" ? "Alex’s cosmetic skin report" : "Your next consultation step"}</p><p className="mt-2 text-xs text-muted-foreground">{screen === "Report" ? "Hydration 62 · texture 71 · radiance 84" : "Review the visible signals together, then build a gentle routine."}</p><p className="mt-2 text-xs text-muted-foreground"><CmsText field="demonstration-data-cosmetic-guidance-not-medical">Demonstration data · cosmetic guidance, not medical advice.</CmsText></p></div></div></div>
      </div>
    </div></div>
  </div></section>;
}