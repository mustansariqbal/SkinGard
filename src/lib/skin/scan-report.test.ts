import { describe, expect, it } from "vitest";
import { makeScanReport } from "./scan-report";

const saved = {
  id: "fixture",
  date: "2026-12-01T12:00:00Z",
  provider: "on-device",
  confidence: "medium",
  overall: 62,
  signals: { redness: 44, pigmentation: 61, spots: 53, tone: 84 },
  quality: {
    evidence: {
      version: 1,
      tone: "Visible tone",
      texture: "Visible texture",
      markers: [],
      rgb: {
        confidence: "High",
        brightness: 0.5,
        sharpness: 13,
        imbalance: 0.02,
        glareCoverage: 0,
        zones: [
          { zone: "Forehead", redness: 0.02, pigment: 0.16, texture: 0.1, shine: 0.01 },
          { zone: "Chin", redness: 0.15, pigment: 0.12, texture: 0.1, shine: 0.01 },
        ],
      },
    },
  },
} as const;

describe("visible colour findings", () => {
  it("shows each actual score and names the area with the strongest saved contrast", () => {
    const report = makeScanReport(saved, undefined, []);
    expect(report.colourFindings).toMatchObject([
      { key: "redness", score: 44, region: "chin" },
      { key: "pigmentation", score: 61, region: "forehead" },
      { key: "spots", score: 53 },
    ]);
    expect(report.sunburnAdvice?.url).toBe("https://www.nhs.uk/conditions/sunburn/");
  });

  it("leaves example or missing signals out of the findings", () => {
    expect(
      makeScanReport({ ...saved, provider: "simulated" }, undefined, []).colourFindings,
    ).toEqual([]);
    expect(
      makeScanReport({ ...saved, signals: { tone: 84 } }, undefined, []).colourFindings,
    ).toEqual([]);
  });
});
