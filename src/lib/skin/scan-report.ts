import { readAppearanceEvidence, isMeasuredAnalysis } from "./appearance-evidence";
import type { SkinPref } from "./catalog";
import { inciPriorities, rankInciProducts, type InciProduct } from "./inci";
import { z } from "zod";
import { SIGNALS, band, bandLabel, type SignalKey } from "./signals";
import { rgbGradeNotes } from "../skinVision";

export type ScanReportInput = {
  id: string;
  date: string;
  provider: string;
  confidence: string;
  overall: number;
  signals: Partial<Record<SignalKey, number>>;
  quality?: unknown;
};

export const specialCaptureModes = [
  "Parallel-polarised light",
  "Cross-polarised light",
  "UV light",
  "Wood’s light",
] as const;

const captureChecks = [
  ["lighting", "Lighting"],
  ["focus", "Focus"],
  ["position", "Face positioning"],
  ["angle", "Image angle"],
] as const;

const captureCheck = z.object({
  status: z.enum(["pass", "warn", "fail", "unverified"]),
  note: z.string().max(240),
});

function readCaptureChecks(quality: unknown) {
  if (!quality || typeof quality !== "object") return [];
  const values = quality as Record<string, unknown>;
  return captureChecks.flatMap(([key, label]) => {
    const check = captureCheck.safeParse(values[key]);
    return check.success ? [{ label, ...check.data }] : [];
  });
}

export function personalScanSignals(scan?: Pick<ScanReportInput, "provider" | "signals">) {
  return scan && isMeasuredAnalysis(scan.provider) ? scan.signals : undefined;
}

export function makeScanReport(
  scan: ScanReportInput,
  skinType: SkinPref | undefined,
  catalogue: readonly InciProduct[],
) {
  const sample = !isMeasuredAnalysis(scan.provider);
  const onDevice = scan.provider === "on-device";
  const evidence = onDevice ? readAppearanceEvidence(scan.quality) : undefined;
  const matchedSkinType = onDevice ? (evidence?.skinType ?? undefined) : skinType;
  const signals = SIGNALS.map(({ key, label, observations, ingredientFamilies }) => {
    const value = scan.signals?.[key];
    const score =
      typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100
        ? value
        : undefined;
    return {
      key,
      label,
      explanation:
        score === undefined
          ? "This scan does not contain a score for this signal."
          : sample
            ? `Example: ${observations[band(score)]}`
            : ((key === "texture" || key === "tone" ? evidence?.[key] : undefined) ??
              (evidence?.vision && (!evidence.visionSignals || evidence.visionSignals.includes(key))
                ? `${evidence.vision} photo estimate. ${rgbGradeNotes[key]}`
                : evidence?.rgb ? `RGB appearance estimate. ${rgbGradeNotes[key]}` : "Based on the recorded photo score.")),
      supportiveIngredients: score === undefined ? [] : ingredientFamilies,
      score,
      grade: score === undefined ? "Unmeasured" : bandLabel(score),
    };
  });
  const priorities = reportPriorities(scan, matchedSkinType);
  const products = rankInciProducts(catalogue, priorities, matchedSkinType).slice(0, 6);
  const focus = signals
    .filter(({ score }) => score !== undefined && score < 80)
    .sort((first, second) => first.score! - second.score!)
    .slice(0, 2)
    .map(({ label }) => label.toLowerCase())
    .join(" and ");

  return {
    ...scan,
    sample,
    onDevice,
    evidence,
    summary: sample ? undefined : focus
      ? `Start with ${focus} when exploring ingredients. Capture light and camera angle can change how these signals look, so compare with a scan taken in similar conditions.`
      : "The available photo scores show few visible areas to prioritise. Keep the lighting and camera angle similar when comparing future scans.",
    overallExplanation: sample
      ? "This score combines the example signal grades."
      : onDevice
        ? `This index combines ${evidence?.rgb ? "visible RGB appearance" : "texture and tone"} estimates from ${evidence?.captures ?? 1} ${evidence?.captures === 1 || !evidence?.captures ? "photo" : "photos"}${evidence?.vision ? ` with additional visible estimates from ${evidence.vision} on the final photo` : ""} on an internal 0–100 scale.`
        : "This score combines the available graded signals.",
    signals,
    products,
    skinType: matchedSkinType,
    dateLabel: new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Europe/London",
    }).format(new Date(scan.date)),
    assessment: sample
      ? "Demonstration report. Example scores do not measure your skin."
      : onDevice
        ? evidence?.rgb
          ? "SkinGrad RGB analysis (beta). Scores are estimates of visible cosmetic appearance. Light, camera, glare and makeup affect the results."
          : "SkinGrad photo analysis (beta). Estimates visible texture and tone in this photo. Lighting and camera conditions can affect the results."
        : "Cosmetic assessment of visible appearance. Image conditions can affect the results.",
    productBasis: sample
      ? "Suggestions use your selected skin type and published ingredient lists. Example scores are excluded."
      : onDevice
        ? "Suggestions use the visible signals, any skin-type estimate from the photo, and published ingredient lists."
        : "Suggestions use this scan’s graded signals and published ingredient lists.",
    checks: readCaptureChecks(scan.quality),
  };
}

export function reportPriorities(
  scan: Pick<ScanReportInput, "provider" | "signals"> | undefined,
  skinType: SkinPref | undefined,
) {
  const priorities = inciPriorities(personalScanSignals(scan), skinType);
  if (scan?.provider === "on-device") {
    // Published ingredients can support a visible signal even when the photo shows little variation.
    for (const signal of ["texture", "tone"] as const) {
      if (typeof scan.signals[signal] === "number")
        priorities[signal] = Math.max(0.2, priorities[signal] ?? 0);
    }
  }
  return priorities;
}

export type ScanReport = ReturnType<typeof makeScanReport>;
