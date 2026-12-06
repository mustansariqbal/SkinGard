import { z } from "zod";
import { SIGNALS, type SignalKey } from "./signals";
import { rgbZones } from "../skinVision";

const keys = SIGNALS.map(({ key }) => key) as [SignalKey, ...SignalKey[]];
const visionGrade = z.object({
  signal: z.enum(keys),
  score: z.number().int().min(0).max(100).nullable(),
}).strict();

export const visionOutput = z.object({ grades: z.array(visionGrade).length(12) }).strict();
export const visionJsonSchema = {
  type: "object",
  required: ["grades"],
  additionalProperties: false,
  properties: {
    grades: {
      type: "array",
      minItems: 12,
      maxItems: 12,
      items: {
        type: "object",
        required: ["signal", "score"],
        additionalProperties: false,
        properties: {
          signal: { type: "string", enum: keys },
          score: { anyOf: [{ type: "integer", minimum: 0, maximum: 100 }, { type: "null" }] },
        },
      },
    },
  },
};
export const visionProvider = z.enum(["OpenAI", "Gemini"]);
export const visionSignalKey = z.enum(keys);
const fraction = z.number().min(0).max(1);
export const rgbMetricSchema = z.object({
  confidence: z.enum(["High", "Medium", "Demo"]),
  sharpness: z.number().min(0).max(1020),
  brightness: fraction,
  imbalance: fraction,
  glareCoverage: fraction,
  zones: z.array(z.object({
    zone: z.enum(rgbZones),
    redness: fraction,
    pigment: fraction,
    texture: fraction,
    shine: fraction,
  }).strict()).min(1).max(5),
}).strict();
export const visionResponse = z.object({
  provider: visionProvider,
  scores: z.record(z.enum(keys), z.number().int().min(0).max(100)),
});
export type VisionProvider = z.infer<typeof visionProvider>;
export const visionPayload = z.object({
  photo: z.string().max(350_000).regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/),
  consent: z.literal(true),
  provider: visionProvider,
  metrics: rgbMetricSchema,
}).strict();

export function visionSignalScores(raw: unknown) {
  const { grades } = visionOutput.parse(raw);
  if (new Set(grades.map(({ signal }) => signal)).size !== grades.length) {
    throw new Error("Duplicate vision grade");
  }
  return Object.fromEntries(grades.flatMap(({ signal, score }) =>
    score === null ? [] : [[signal, score]],
  )) as Partial<Record<SignalKey, number>>;
}
