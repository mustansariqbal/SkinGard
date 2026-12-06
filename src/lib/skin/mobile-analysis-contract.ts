import { z } from "zod";
import { appearanceEvidenceSchema } from "./appearance-evidence";
import { visionSignalKey } from "./vision-schema";

const position = z.enum(["pass", "warn", "fail", "unverified"]);
const qualityCheck = z.object({
  status: position,
  value: z.number().min(0).max(100),
  note: z.string().max(240),
});
const faceCheck = z.object({ status: position, note: z.string().max(240) });
const croppedJpeg = z
  .string()
  .max(500_000)
  .regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/);

export const nativeCaptureLimit = 3;
export const maximumNativeJpegLength = 6_000_000;
export const nativeAnalysisRequest = z
  .object({
    id: z.string().uuid(),
    attempt: z.number().int().min(1).max(nativeCaptureLimit),
    image: z
      .string()
      .max(maximumNativeJpegLength)
      .regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/),
  })
  .strict();
export const nativeQuality = z.object({
  lighting: qualityCheck,
  focus: qualityCheck,
  position: faceCheck.extend({ faces: z.number().int().nonnegative().nullable() }),
  angle: faceCheck,
  overall: z.enum(["good", "fair", "poor"]),
  blocking: z
    .enum([
      "no-face",
      "multiple-faces",
      "too-dark",
      "overexposed",
      "blurred",
      "low-resolution",
      "framing",
      "angle",
    ])
    .nullable(),
});

export const nativeAnalysisReply = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("ready"), version: z.literal(1) }),
  z.object({
    kind: z.literal("result"),
    id: z.string().uuid(),
    quality: nativeQuality,
    overall: z.number().int().min(0).max(100),
    signals: z.record(visionSignalKey, z.number().int().min(0).max(100)),
    confidence: z.enum(["high", "medium", "low"]),
    analyzedAt: z.string().datetime(),
    evidence: appearanceEvidenceSchema,
    photo: croppedJpeg,
  }),
  z.object({
    kind: z.literal("retake"),
    id: z.string().uuid(),
    quality: nativeQuality,
    restart: z.boolean(),
  }),
  z.object({ kind: z.literal("unavailable"), id: z.string().uuid() }),
]);

export type NativeAnalysisResult = Extract<z.infer<typeof nativeAnalysisReply>, { kind: "result" }>;
export type NativeAnalysisResponse = z.infer<typeof nativeAnalysisReply>;
