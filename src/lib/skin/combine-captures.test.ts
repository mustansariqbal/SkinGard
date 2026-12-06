import { describe, expect, it } from "vitest";
import type { AnalysisResult } from "./analysis";
import type { AppearanceEvidence } from "./appearance-evidence";
import { combineCaptures } from "./combine-captures";

function capture(skinType: AppearanceEvidence["skinType"], texture = 70): AnalysisResult {
  return {
    overall: 75,
    signals: { texture, tone: 80 },
    confidence: "low",
    provider: "on-device",
    analyzedAt: "2026-12-06T12:00:00Z",
    evidence: { version: 1, texture: "Visible texture", tone: "Visible tone", markers: [], skinType },
  };
}

describe("combineCaptures", () => {
  it("averages the photo grades and uses the final preview when two photos agree", () => {
    const final = { ...capture("Combination", 90), photo: "final preview" };
    const report = combineCaptures([capture(null, 50), capture("Combination", 70), final], final);

    expect(report.evidence).toMatchObject({ captures: 3, skinType: "Combination" });
    expect(report.signals.texture).toBe(70);
    expect(report.photo).toBe("final preview");
  });

  it("leaves the type uncertain when clear photo estimates disagree", () => {
    const oily = capture("Oily");
    const combination = capture("Combination");

    expect(combineCaptures([oily, oily, combination], combination).evidence.skinType).toBeNull();
    expect(() => combineCaptures([oily, oily, oily, oily], oily)).toThrow();
  });
});
