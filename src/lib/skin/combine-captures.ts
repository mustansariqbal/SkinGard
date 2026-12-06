import { SIGNALS } from "./signals";
import { computeOverall, type AnalysisResult } from "./analysis";
import type { AppearanceEvidence } from "./appearance-evidence";

export const maximumCaptures = 3;

export function combineCaptures(captures: readonly AnalysisResult[], reference: AnalysisResult) {
  if (!reference.evidence || captures.length < 1 || captures.length > maximumCaptures) {
    throw new Error("A usable reference photo is required.");
  }
  const votes = captures.map(({ evidence }) => evidence?.skinType ?? null);
  const clear = votes.filter((vote) => vote !== null);
  const conflicting = new Set(clear).size > 1;
  const agreed =
    clear[0] &&
    clear.length >= Math.min(2, captures.length) &&
    clear.every((vote) => vote === clear[0])
      ? clear[0]
      : null;
  const photos = captures.flatMap(({ evidence, signals }) =>
    signals.texture === undefined || signals.tone === undefined
      ? []
      : [{ skinType: evidence?.skinType ?? null, texture: signals.texture, tone: signals.tone }],
  );
  const signals: AnalysisResult["signals"] = {};
  for (const { key } of SIGNALS) {
    const values = captures.flatMap(({ signals }) =>
      signals[key] === undefined ? [] : [signals[key]],
    );
    if (values.length) signals[key] = Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  }
  const countNote =
    captures.length === 1
      ? ""
      : ` Grades combine ${captures.length} photos. Outlines refer to this preview.`;
  const evidence: AppearanceEvidence = {
    ...reference.evidence,
    skinType: agreed,
    skinTypeReason:
      captures.length === 1
        ? reference.evidence.skinTypeReason
        : agreed
          ? `${clear.length} of ${captures.length} photos showed a consistent ${agreed.toLowerCase()}-looking sheen pattern.`
          : conflicting
            ? "Photos showed different sheen patterns. They need to agree before SkinGrad can estimate a skin type."
            : `Only ${clear.length} of ${captures.length} photos showed a clear sheen pattern. At least two need to agree before SkinGrad can estimate a skin type.`,
    texture: reference.evidence.texture + countNote,
    tone: reference.evidence.tone + countNote,
    captures: captures.length,
    photos: photos.length === captures.length ? photos : undefined,
  };
  return { ...reference, signals, evidence, overall: computeOverall(signals) };
}
