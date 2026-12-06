import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { isCloudConfigured } from "@/integrations/supabase/availability";
import { Button } from "@/components/ui/button";
import { AnalysisDashboard } from "@/components/skin/analysis-dashboard";
import { RoutineBuilder } from "@/components/skin/routine-builder";
import { SiteFooter, SiteHeader } from "@/components/skin/site-chrome";
import { Disclaimer, ScoreRing } from "@/components/skin/ui";
import portrait from "@/assets/face-hero.jpg";
import secondPortrait from "@/assets/skin-portrait-2.jpg";
import { computeOverall, getAnalysisProvider } from "@/lib/skin/analysis";
import { assessQuality } from "@/lib/skin/quality";
import { makeScanReport } from "@/lib/skin/scan-report";
import { DEMO_SIGNALS } from "@/lib/skin/spectrum";
import { matchProducts } from "@/lib/skin/catalog";
import { scanStore, type StoredScan } from "@/lib/skin/store";

export const Route = createFileRoute("/demo")({
  head: () => ({ meta: [{ title: "Try a sample skin scan — SkinGrad" }] }),
  component: DemoPage,
});

const sampleReport = makeScanReport({
  id: "sample",
  date: "2026-01-01T00:00:00Z",
  provider: "simulated",
  confidence: "sample",
  overall: computeOverall(DEMO_SIGNALS),
  signals: DEMO_SIGNALS,
}, undefined, []);

function DemoPage() {
  const [image, setImage] = useState(portrait);
  const [report, setReport] = useState(sampleReport);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [localScan, setLocalScan] = useState<StoredScan | null>(null);
  const navigate = useNavigate();
  const standalone = !isCloudConfigured();

  function selectSample(photo: string) {
    setImage(photo);
    setReport(sampleReport);
    setError("");
    setLocalScan(null);
  }

  async function analyzePhoto(file: File) {
    setError("");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 15 * 1024 * 1024) {
      setError("Choose a JPG, PNG or WebP image under 15 MB.");
      return;
    }
    setBusy(true);
    const url = URL.createObjectURL(file);
    try {
      const source = new Image();
      source.src = url;
      await source.decode();
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 1280 / Math.max(source.width, source.height));
      canvas.width = Math.max(1, Math.round(source.width * scale));
      canvas.height = Math.max(1, Math.round(source.height * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Photo preview unavailable");
      context.drawImage(source, 0, 0, canvas.width, canvas.height);
      const preview = canvas.toDataURL("image/jpeg", 0.92);
      setImage(preview);
      setLocalScan(null);
      setReport(sampleReport);
      const quality = await assessQuality(preview);
      if (quality.blocking || quality.position.status !== "pass" || quality.angle.status !== "pass") {
        setError("Demo confidence. Lens previews are available. For a personal estimate, use soft, even light, avoid glare, and centre one bare, front-facing face.");
        return;
      }
      const { photo, evidence, ...result } = await getAnalysisProvider().analyze({ imageDataUrl: preview, quality });
      if (!photo || !evidence) throw new Error("No usable face photo");
      setImage(photo);
      const captureQuality = { ...quality, evidence };
      setLocalScan(standalone ? { id: crypto.randomUUID(), createdAt: result.analyzedAt, thumbnail: photo, result, quality: captureQuality } : null);
      setReport(makeScanReport({ ...result, date: result.analyzedAt, id: "local-preview", quality: captureQuality }, undefined, []));
    } catch {
      setError("Could not analyse this photo on your device. Try another photo or a sample portrait.");
    } finally {
      URL.revokeObjectURL(url);
      setBusy(false);
    }
  }

  const suggested = matchProducts(report.sample ? DEMO_SIGNALS : Object.fromEntries(
    report.signals.flatMap(({ key, score }) => score === undefined ? [] : [[key, score]]),
  )).slice(0, 3);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl space-y-8 px-5 py-12 lg:px-8">
        <header className="max-w-3xl">
          <h1 className="font-serif text-4xl sm:text-6xl">Try a skin scan</h1>
          <p className="mt-3 text-muted-foreground">Explore a sample report or preview a photo on this device. {standalone ? "Choose whether to keep personal reports in this browser." : "Personal previews are temporary and stay out of your account history."}</p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <Button variant="outline" onClick={() => selectSample(portrait)} disabled={busy}>Sample portrait 1</Button>
            <Button variant="outline" onClick={() => selectSample(secondPortrait)} disabled={busy}>Sample portrait 2</Button>
            <label className="grid gap-1 text-sm font-medium">
              Preview a front-facing photo
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(event) => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = "";
                if (file) void analyzePhoto(file);
              }} className="max-w-full rounded-md border p-2 text-sm" />
            </label>
          </div>
          {busy && <p className="mt-2 text-sm" role="status">Checking lighting, focus and face position…</p>}
          {error && <p className="mt-2 text-sm text-destructive" role="alert">{error}</p>}
        </header>
        <section className="flex flex-wrap items-center gap-5" aria-label="Skin score">
          <ScoreRing score={report.overall} size={122} />
          <div>
            <h2 className="font-serif text-2xl">{report.sample ? "Sample skin score" : "Temporary photo estimate"}</h2>
            <p className="mt-1 text-sm font-medium">Confidence · {report.evidence?.rgb?.confidence ?? "Demo"}</p>
            <p className="mt-1 text-sm text-muted-foreground">{report.assessment}</p>
            {localScan && <Button className="mt-3" variant="outline" onClick={() => {
              try {
                scanStore.add(localScan);
                void navigate({ to: "/results/$id", params: { id: localScan.id } });
              } catch {
                setError("Could not save to browser storage.");
              }
            }}>Save report on this device</Button>}
          </div>
        </section>
        <AnalysisDashboard key={image} image={image} report={report} sample={report.sample} />
        <section>
          <h2 className="font-serif text-2xl">Sample catalogue matches</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-3">
            {suggested.map(({ product, reasons }) => <li key={product.id} className="rounded-lg border bg-card p-4"><p>{product.name}</p><p className="text-sm text-muted-foreground">{reasons.length ? reasons.map((reason) => report.signals.find(({ key }) => key === reason)?.label).join(", ") : product.category}</p></li>)}
          </ul>
        </section>
        <RoutineBuilder />
        <Disclaimer />
        <Button asChild variant="scan"><Link to={standalone ? "/progress" : "/scan"}>{standalone ? "My scans" : "Start an account scan"}</Link></Button>
      </main>
      <SiteFooter />
    </>
  );
}
