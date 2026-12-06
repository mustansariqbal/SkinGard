import { z } from "zod";
import { rgbMetricSchema, visionProvider, visionSignalKey } from "./vision-schema";

export const facialRegions = ["Forehead", "Left cheek", "Right cheek"] as const;
const coordinate = z.number().min(0).max(1);
const photoSkinType = z.enum(["Oily", "Combination"]).nullable();
const score = z.number().int().min(0).max(100);
const captureEvidence = z.object({
  skinType: photoSkinType.default(null),
  texture: score,
  tone: score,
});
export const appearanceEvidenceSchema = z.object({
  version: z.literal(1),
  captures: z.number().int().min(1).max(3).optional(),
  texture: z.string().max(240),
  tone: z.string().max(240),
  skinType: photoSkinType.optional(),
  skinTypeReason: z.string().max(240).optional(),
  photos: z.array(captureEvidence).min(1).max(3).optional(),
  vision: visionProvider.optional(),
  visionSignals: z.array(visionSignalKey).max(12).optional(),
  rgb: rgbMetricSchema.optional(),
  markers: z
    .array(
      z.object({
        region: z.enum(facialRegions),
        signal: z.enum(["texture", "tone"]),
        x: coordinate,
        y: coordinate,
        rx: coordinate,
        ry: coordinate,
      }),
    )
    .max(6),
});
export type AppearanceEvidence = z.infer<typeof appearanceEvidenceSchema>;

export function describeCaptureEvidence(photo: z.infer<typeof captureEvidence>, index: number) {
  return `Photo ${index + 1}: ${photo.skinType ? `${photo.skinType}-looking sheen` : "No clear sheen pattern"} · texture ${photo.texture}/100 · tone ${photo.tone}/100`;
}

export function isMeasuredAnalysis(provider?: string) {
  return provider === "on-device" || provider === "api";
}

export function readAppearanceEvidence(quality: unknown) {
  const evidence =
    quality && typeof quality === "object"
      ? (quality as Record<string, unknown>)["evidence"]
      : undefined;
  return appearanceEvidenceSchema.safeParse(evidence).data;
}
