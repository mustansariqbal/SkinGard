/** Analysis providers are selected separately from the demonstration shown in the CRM. */
import { SIGNALS, type SignalKey } from "./signals";
import type { AppearanceEvidence } from "./appearance-evidence";
import type { QualityReport } from "./quality";
import { DEMO_SIGNALS } from "./spectrum";

export interface AnalysisInput {
  imageDataUrl: string;
  quality: QualityReport;
}

export interface AnalysisResult {
  overall: number;
  signals: Partial<Record<SignalKey, number>>;
  confidence: "high" | "medium" | "low";
  provider: "simulated" | "api" | "on-device";
  analyzedAt: string;
  photo?: string;
  evidence?: AppearanceEvidence;
}

export interface AnalysisProvider {
  name: "simulated" | "api" | "on-device";
  analyze(input: AnalysisInput): Promise<AnalysisResult>;
}

/** Weighting used to compute the overall SkinGrad Score from signals. */
export const SIGNAL_WEIGHTS: Record<SignalKey, number> = {
  hydration: 1.2,
  texture: 1.1,
  tone: 1,
  radiance: 1,
  pores: 0.9,
  fineLines: 0.9,
  redness: 1,
  blemish: 1,
  pigmentation: 1,
  spots: 1,
  oilBalance: 1,
  clarity: 1,
};

export function computeOverall(signals: Partial<Record<SignalKey, number>>): number {
  let sum = 0;
  let w = 0;
  for (const s of SIGNALS) {
    const score = signals[s.key];
    if (score === undefined || !Number.isFinite(score)) continue;
    sum += score * SIGNAL_WEIGHTS[s.key];
    w += SIGNAL_WEIGHTS[s.key];
  }
  return w ? Math.round(sum / w) : 0;
}

export const simulatedProvider: AnalysisProvider = {
  name: "simulated",
  async analyze({ quality }) {
    if (quality.blocking) throw new Error("Retake the photo before opening the demo report.");
    return {
      overall: computeOverall(DEMO_SIGNALS),
      signals: { ...DEMO_SIGNALS },
      confidence: "low",
      provider: "simulated",
      analyzedAt: new Date().toISOString(),
    };
  },
};

export function getAnalysisProvider(): AnalysisProvider {
  return {
    name: "on-device",
    async analyze(input) {
      const { analyseVisibleFace } = await import("./visible-appearance");
      return analyseVisibleFace(input);
    },
  };
}
