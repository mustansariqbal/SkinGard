/**
 * Skin analysis provider boundary.
 *
 * The app only talks to `getAnalysisProvider()`. Today it returns a simulated
 * provider. To connect a real skin analysis API, implement `AnalysisProvider`
 * (e.g. calling a server function) and return it here — no UI changes needed.
 */
import { SIGNALS, type SignalKey } from "./signals";
import type { QualityReport } from "./quality";

export interface AnalysisInput {
  imageDataUrl: string;
  quality: QualityReport;
}

export interface AnalysisResult {
  overall: number;
  signals: Partial<Record<SignalKey, number>>;
  confidence: "high" | "medium" | "low";
  provider: "simulated" | "api";
  analyzedAt: string;
}

export interface AnalysisProvider {
  name: "simulated" | "api";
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

export function clampScore(n: number) {
  return Math.max(0, Math.min(100, Math.round(n)));
}

/** Deterministic seeded PRNG so the same photo yields the same demo result. */
function seeded(seed: number) {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string) {
  let h = 2166136261;
  const step = Math.max(1, Math.floor(s.length / 4000));
  for (let i = 0; i < s.length; i += step) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export const simulatedProvider: AnalysisProvider = {
  name: "simulated",
  async analyze({ imageDataUrl, quality }) {
    await new Promise((r) => setTimeout(r, 400));
    const rand = seeded(hashString(imageDataUrl));
    const signals = {} as Record<SignalKey, number>;
    for (const s of SIGNALS) signals[s.key] = clampScore(48 + rand() * 46);
    const confidence =
      quality.overall === "good" ? "high" : quality.overall === "fair" ? "medium" : "low";
    return {
      overall: computeOverall(signals),
      signals,
      confidence,
      provider: "simulated",
      analyzedAt: new Date().toISOString(),
    };
  },
};

export function getAnalysisProvider(): AnalysisProvider {
  return simulatedProvider;
}
