import { describe, expect, it } from "vitest";
import { buildLens, captureConfidence, decomposeRGB, estimateRGBSignals, imageQuality, rgbMetrics, type SkinFrame } from "./skinVision";
import { rgbMetricSchema } from "./skin/vision-schema";

function fixture(pixel: (x: number, y: number) => number[]): SkinFrame {
  const width = 100;
  const height = 100;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) data.set([...pixel(x, y), 255], (y * width + x) * 4);
  }
  return { data, width, height };
}

describe("RGB cosmetic appearance estimates", () => {
  it("separates highlights, relative redness and darker contrast in distinct zones", () => {
    const frame = fixture((x, y) => {
      if (x >= 46 && x <= 54 && y >= 46 && y <= 52) return [242, 238, 232];
      if (x >= 23 && x <= 27 && y >= 54 && y <= 60) return [180, 80, 75];
      if (x >= 72 && x <= 79 && y >= 54 && y <= 60) return [95, 66, 51];
      return [155, 116, 88];
    });
    const result = decomposeRGB(frame);
    expect(result.zones).toHaveLength(5);
    expect(result.glare[49 * 100 + 50]).toBeGreaterThan(0.6);
    expect(result.diffuse[(49 * 100 + 50) * 4]).toBeLessThan(242);
    expect(result.redness[57 * 100 + 25]).toBeGreaterThan(result.redness[49 * 100 + 50]);
    expect(result.pigment[57 * 100 + 75]).toBeGreaterThan(0.4);
    expect(Object.keys(estimateRGBSignals(result))).toHaveLength(12);
    expect(Object.values(estimateRGBSignals(result)).every((score) => score >= 0 && score <= 100)).toBe(true);
    expect(rgbMetricSchema.safeParse(rgbMetrics(result)).success).toBe(true);
    expect(buildLens(frame, result, "standard")).toEqual(frame.data);
    expect(buildLens(frame, result, "wood")).not.toEqual(buildLens(frame, result, "uv"));
    expect(buildLens(frame, result, "redness")).not.toEqual(buildLens(frame, result, "pigmentation"));
  });

  it("marks unverified uploads as Demo and reports sharpness and uneven lighting", () => {
    const blurred = fixture(() => [110, 92, 75]);
    const uneven = fixture((x, y) => [x < 50 ? 75 : 195, x < 50 ? 61 : 145, y % 2 ? 72 : 88]);
    const metrics = decomposeRGB(uneven);
    expect(imageQuality(blurred).sharpness).toBeCloseTo(0);
    expect(metrics.sharpness).toBeGreaterThan(4);
    expect(metrics.imbalance).toBeGreaterThan(0.14);
    expect(captureConfidence(metrics, false)).toBe("Demo");
    expect(captureConfidence(metrics, true)).toBe("Medium");
  });
});
