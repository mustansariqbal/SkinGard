import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeSkinPhoto } from "./skinAnalyzer";
import { visionSignalScores } from "./skin/vision-schema";
import { SIGNALS } from "./skin/signals";

const portrait = "data:image/jpeg;base64,/9j/abcd";
const responseText = JSON.stringify({
  grades: SIGNALS.map(({ key }) => ({ signal: key, score: key === "pores" ? 64 : null })),
});
const metrics = {
  confidence: "High",
  brightness: 0.5,
  glareCoverage: 0.01,
  imbalance: 0.02,
  sharpness: 14,
  zones: [{ zone: "Nose", redness: 0, pigment: 0, texture: 0.05, shine: 0.1 }],
} as const;
const capture = { ...metrics, zones: [...metrics.zones] };

afterEach(() => vi.unstubAllGlobals());

describe("optional vision grading", () => {
  it("omits unmeasurable grades and rejects invalid or duplicate grades", () => {
    expect(visionSignalScores(JSON.parse(responseText))).toEqual({ pores: 64 });
    const valid = JSON.parse(responseText).grades;
    expect(() => visionSignalScores({ grades: [{ signal: "hydration", score: 101 }, ...valid.slice(1)] })).toThrow();
    expect(() => visionSignalScores({ grades: [{ signal: "tone", score: 1 }, { signal: "tone", score: 80 }] })).toThrow();
  });

  it("validates OpenAI Responses output against the cosmetic grading schema", async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({
      output: [{ content: [{ type: "output_text", text: responseText }] }],
    }));
    vi.stubGlobal("fetch", fetch);
    await expect(analyzeSkinPhoto(portrait, capture, { provider: "OpenAI", key: "mock", model: "mock" })).resolves.toEqual({ pores: 64 });
    const [url, init] = fetch.mock.calls[0];
    expect(url).toBe("https://api.openai.com/v1/responses");
    expect(JSON.parse(init.body)).toMatchObject({ store: false, text: { format: { strict: true } } });
    expect(JSON.parse(init.body).input[0].content[0].text).toContain('"glareCoverage":0.01');
  });

  it("validates Gemini output and handles provider failures", async () => {
    const fetch = vi.fn().mockResolvedValueOnce(Response.json({
      candidates: [{ content: { parts: [{ text: responseText }] } }],
    })).mockResolvedValueOnce(new Response(null, { status: 429 }));
    vi.stubGlobal("fetch", fetch);
    const config = { provider: "Gemini", key: "mock", model: "mock" } as const;
    await expect(analyzeSkinPhoto(portrait, capture, config)).resolves.toEqual({ pores: 64 });
    await expect(analyzeSkinPhoto(portrait, capture, config)).rejects.toThrow("Vision provider unavailable");
  });
});
