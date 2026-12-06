import type { LensMode } from "../skinVision";
import type { ScanReport } from "./scan-report";
import { bandLabel, type SignalKey } from "./signals";

const dimensions: { label: string; keys: SignalKey[]; colour: "teal" | "coral" | "gold" }[] = [
  { label: "Redness & comfort", keys: ["redness", "hydration"], colour: "coral" },
  { label: "Surface & texture", keys: ["texture", "radiance"], colour: "teal" },
  { label: "Tone & spots", keys: ["tone", "pigmentation", "spots"], colour: "gold" },
  { label: "Blemish appearance", keys: ["blemish", "clarity"], colour: "coral" },
  { label: "Pores & oil", keys: ["pores", "oilBalance"], colour: "teal" },
  { label: "Fine lines & bounce", keys: ["fineLines"], colour: "teal" },
];

export const reportLenses: { key: LensMode; label: string; caption: string }[] = [
  { key: "standard", label: "Standard light", caption: "Captured photo" },
  { key: "cross", label: "Cross-polarised", caption: "Simulated RGB view" },
  { key: "texture", label: "Surface texture", caption: "Simulated RGB view" },
  { key: "uv", label: "UV style", caption: "Simulated RGB view" },
  { key: "wood", label: "Wood's light style", caption: "Simulated RGB view" },
];

export function reportOverview(report: ScanReport) {
  const scored = report.signals
    .flatMap((signal) => (signal.score === undefined ? [] : [{ ...signal, score: signal.score }]))
    .sort((a, b) => a.score - b.score);
  return {
    strongest: scored.at(-1)?.label,
    focus: scored[0]?.label,
    measured: scored.length,
    confidence: report.evidence?.rgb?.confidence ?? report.confidence,
    dimensions: dimensions.map(({ label, keys, colour }) => {
      const signals = scored.filter(({ key }) => keys.includes(key));
      const score = signals.length
        ? Math.round(signals.reduce((sum, item) => sum + item.score, 0) / signals.length)
        : undefined;
      return { label, colour, score, grade: score === undefined ? "Unmeasured" : bandLabel(score) };
    }),
  };
}
