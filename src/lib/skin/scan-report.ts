import type { SkinPref } from "./catalog";
import { inciPriorities, rankInciProducts, type InciProduct } from "./inci";
import { z } from "zod";
import { SIGNALS, band, bandLabel, type SignalKey } from "./signals";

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
  return scan?.provider === "api" ? scan.signals : undefined;
}

export function makeScanReport(
  scan: ScanReportInput,
  skinType: SkinPref | undefined,
  catalogue: readonly InciProduct[],
) {
  const sample = scan.provider !== "api";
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
            : `${bandLabel(score)} based on the recorded score. No observation was supplied by the analysis provider.`,
      supportiveIngredients: score === undefined ? [] : ingredientFamilies,
      score,
      grade: score === undefined ? "Unmeasured" : bandLabel(score),
    };
  });
  const products = rankInciProducts(
    catalogue,
    inciPriorities(personalScanSignals(scan), skinType),
    skinType,
  ).slice(0, 6);

  return {
    ...scan,
    sample,
    overallExplanation: sample
      ? "This score combines the example signal grades."
      : "This score combines the available graded signals.",
    signals,
    products,
    skinType,
    dateLabel: new Intl.DateTimeFormat("en-GB", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Europe/London",
    }).format(new Date(scan.date)),
    assessment: sample
      ? "Demonstration report. Example scores do not measure your skin."
      : "Cosmetic assessment of visible appearance. Image conditions can affect the results.",
    productBasis: sample
      ? "Suggestions use your selected skin type and published ingredient lists. Example scores are excluded."
      : "Suggestions use this scan’s measured signals, your selected skin type and published ingredient lists.",
    checks: readCaptureChecks(scan.quality),
  };
}

export type ScanReport = ReturnType<typeof makeScanReport>;
