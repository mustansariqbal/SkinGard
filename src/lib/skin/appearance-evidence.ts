import { z } from "zod";

export const facialRegions = ["Forehead", "Left cheek", "Right cheek"] as const;
const coordinate = z.number().min(0).max(1);
export const appearanceEvidenceSchema = z.object({
  version: z.literal(1),
  captures: z.number().int().min(1).max(3).optional(),
  texture: z.string().max(240),
  tone: z.string().max(240),
  skinType: z.enum(["Oily", "Combination"]).nullable().optional(),
  skinTypeReason: z.string().max(240).optional(),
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
