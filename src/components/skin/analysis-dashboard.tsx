import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { SPECTRUM_MODES } from "@/lib/skin/spectrum";
import { SIGNALS, bandLabel, type SignalKey } from "@/lib/skin/signals";
import type { ScanReport } from "@/lib/skin/scan-report";
import { ReportPhoto } from "./report-photo";
import { SpectralFace } from "./spectral-explorer";
import { ScoreRing } from "./ui";

const signalMode: Partial<Record<SignalKey, string>> = {
  blemish: "spots",
  clarity: "standard",
};

export function AnalysisDashboard({
  image,
  report,
  sample = false,
}: {
  image: string;
  report: ScanReport;
  sample?: boolean;
}) {
  const [active, setActive] = useState<SignalKey>("texture");
  const [highlight, setHighlight] = useState<"texture" | "tone" | "all">("all");
  const [lens, setLens] = useState("standard");
  const [opacity, setOpacity] = useState(55);
  const [compare, setCompare] = useState(0);
  const signal = report.signals.find(({ key }) => key === active)!;
  const definition = SIGNALS.find(({ key }) => key === active)!;
  const mode = SPECTRUM_MODES.find(({ id }) => id === lens) ?? SPECTRUM_MODES[0];
  const products = report.products.filter(({ reasons }) =>
    reasons.some(({ matches }) => matches.includes(active)),
  );
  function selectSignal(key: SignalKey) {
    setActive(key);
    const captured =
      !sample &&
      (key === "texture" || key === "tone") &&
      report.evidence?.markers.some((marker) => marker.signal === key);
    setHighlight(captured ? key : "all");
    setLens(captured ? "standard" : (signalMode[key] ?? key));
  }

  return (
    <section
      className="grid gap-6 rounded-xl border bg-card p-4 sm:p-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]"
      aria-label="Interactive analysis"
    >
      <div className="space-y-4 lg:order-2">
        <label className="grid gap-2 text-sm font-medium">
          Imaging view
          <select
            className="rounded-md border bg-background p-2"
            value={lens}
            onChange={(event) => setLens(event.target.value)}
          >
            {SPECTRUM_MODES.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <div className="mx-auto max-w-sm">
          {lens === "standard" && !sample ? (
            <ReportPhoto
              key={highlight}
              photo={image}
              evidence={report.evidence}
              interactive
              initialSignal={highlight}
            />
          ) : (
            <SpectralFace
              image={image}
              modeId={lens}
              intensity={opacity}
              compare={compare}
              onCompare={setCompare}
            />
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {lens === "standard"
            ? "Standard-light reference."
            : "Simulated view using visible RGB colour and contrast."}{" "}
          {mode.description}
          {mode.specialist && " Genuine capture requires dedicated hardware."}
        </p>
        {lens !== "standard" && (
          <div className="grid gap-3 text-sm">
            <label>
              Overlay opacity · {opacity}%
              <input
                className="block w-full accent-primary"
                type="range"
                min="0"
                max="100"
                value={opacity}
                onChange={(event) => setOpacity(Number(event.target.value))}
              />
            </label>
          </div>
        )}
      </div>
      <div className="min-w-0 lg:order-1">
        <h2 className="font-serif text-3xl">Explore the skin signals</h2>
        <div
          className="relative mx-auto my-3 hidden aspect-square w-full max-w-80 lg:block"
          aria-label="Signal score wheel"
        >
          <div className="absolute inset-0 grid place-items-center">
            <ScoreRing score={report.overall} size={132} />
          </div>
          {report.signals.map(({ key, score }, index) => {
            const angle = (index * Math.PI) / 6 - Math.PI / 2;
            const left = (50 + 39 * Math.cos(angle)).toFixed(3);
            const top = (50 + 42 * Math.sin(angle)).toFixed(3);
            return (
              <button
                type="button"
                key={key}
                onClick={() => selectSignal(key)}
                aria-pressed={active === key}
                style={{ left: `${left}%`, top: `${top}%` }}
                className="absolute w-[4.25rem] -translate-x-1/2 -translate-y-1/2 rounded px-1 py-1 text-center text-[10px] leading-tight aria-pressed:bg-secondary aria-pressed:text-primary"
              >
                {SIGNALS[index]?.short}
                <span className="block tabular-nums">{score ?? "—"}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {report.signals.map(({ key, label, score, grade }) => (
            <Button
              key={key}
              type="button"
              size="sm"
              variant={active === key ? "secondary" : "outline"}
              aria-pressed={active === key}
              className="h-auto min-h-11 justify-between gap-2 whitespace-normal px-2 text-left"
              onClick={() => selectSignal(key)}
            >
              <span>{label}</span>
              <span className="shrink-0 text-right text-xs">
                {score ?? "—"}
                <span className="block text-[10px] font-normal text-muted-foreground">{grade}</span>
              </span>
            </Button>
          ))}
        </div>
        <div className="mt-4 space-y-2 rounded-lg border p-4">
          <h3 className="font-medium">
            {signal.label} ·{" "}
            {signal.score === undefined
              ? "Unmeasured"
              : `${signal.score}/100 · ${bandLabel(signal.score)}`}
          </h3>
          <p className="text-sm text-muted-foreground">{signal.explanation}</p>
          <details className="text-sm">
            <summary className="cursor-pointer font-medium">How this was assessed</summary>
            <p className="mt-1 text-muted-foreground">{definition.howAssessed}</p>
          </details>
          <p className="text-sm">
            Ingredient families · {definition.ingredientFamilies.join(", ")}
          </p>
          {products.length > 0 && (
            <ul className="text-sm">
              {products.map(({ product }) => (
                <li key={product.id}>
                  {product.brand} {product.name}
                </li>
              ))}
            </ul>
          )}
          {!sample && report.id !== "local-preview" && (
            <Link
              to="/recommendations"
              search={{ scan: report.id }}
              className="text-sm text-primary underline"
            >
              Explore ingredient matches
            </Link>
          )}
        </div>
      </div>
    </section>
  );
}
