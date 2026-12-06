import { describe, expect, it } from "vitest";
import { SIGNALS } from "./signals";
import { computeOverall, simulatedProvider } from "./analysis";
import { matchProducts } from "./catalog";
import { DEMO_SIGNALS } from "./spectrum";
import type { QualityReport } from "./quality";

describe("Spectrum demonstration compatibility", () => {
  it("defines exactly twelve unique signals", () => {
    expect(SIGNALS).toHaveLength(12);
    expect(new Set(SIGNALS.map((s) => s.key)).size).toBe(12);
  });
  it("does not fabricate missing historical scores", () => {
    expect(computeOverall({ hydration: 70, texture: 70 })).toBe(70);
    expect(computeOverall({})).toBe(0);
    expect(computeOverall(DEMO_SIGNALS)).toBeGreaterThan(0);
  });
  it("keeps matching finite for historical scans", () => {
    expect(matchProducts({ hydration: 70 }).every((m) => Number.isFinite(m.match))).toBe(true);
  });
  it("generates twelve bounded, explicitly simulated scores", async () => {
    const result = await simulatedProvider.analyze({ imageDataUrl: "demo-image", quality: { overall: "good" } as QualityReport });
    const alternate = await simulatedProvider.analyze({ imageDataUrl: "different-photo", quality: { overall: "fair" } as QualityReport });
    expect(result.signals).toEqual(alternate.signals);
    expect(result.provider).toBe("simulated");
    expect(Object.keys(result.signals)).toHaveLength(12);
    expect(Object.values(result.signals).every((n) => n >= 0 && n <= 100)).toBe(true);
  });
});