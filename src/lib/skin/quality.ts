import { decomposeRGB, captureConfidence } from "@/lib/skinVision";
import type { AppearanceEvidence } from "./appearance-evidence";
import { assessFaceAngle, assessFacePosition, faceBounds, type FaceBounds } from "./face-capture";

export type CheckStatus = "pass" | "warn" | "fail" | "unverified";

export interface QualityReport {
  lighting: { status: CheckStatus; value: number; note: string };
  focus: { status: CheckStatus; value: number; note: string };
  position: { status: CheckStatus; note: string; faces: number | null };
  angle: { status: CheckStatus; note: string };
  overall: "good" | "fair" | "poor";
  evidence?: AppearanceEvidence;
  rgbQuality?: { confidence: "High" | "Medium" | "Demo"; imbalance: number; glareCoverage: number };
  report_photo_shared?: boolean;
  blocking:
    | null
    | "no-face"
    | "multiple-faces"
    | "too-dark"
    | "overexposed"
    | "blurred"
    | "low-resolution"
    | "framing"
    | "angle";
}

export function captureDisposition(quality: QualityReport, attempt: number, limit: number) {
  const faceVerified = quality.position.status === "pass" && quality.angle.status === "pass";
  if (quality.blocking || !faceVerified) return attempt < limit ? "retry" : "restart";
  return quality.overall === "good" || attempt >= limit ? "accept" : "retry";
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

/** Checks the submitted photo locally. Only check summaries are used in reports. */
export async function assessQuality(dataUrl: string): Promise<QualityReport> {
  const img = await loadImage(dataUrl);
  let faces: number | null = null;
  let bounds: FaceBounds | undefined;
  let angle = assessFaceAngle(undefined);
  const minimumResolution = Math.min(img.width, img.height) >= 480;

  if (minimumResolution) {
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([
        import("./face-landmarker").then(({ detectFaceLandmarks }) => detectFaceLandmarks(img)),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(
            () => reject(new Error("Timed out loading the face checker")),
            25_000,
          );
        }),
      ]);
      faces = result.faceLandmarks.length;
      if (faces === 1) {
        bounds = faceBounds(result.faceLandmarks[0], img.width, img.height);
        if (bounds) angle = assessFaceAngle(result.facialTransformationMatrixes[0]);
      }
    } catch {
      // A missing model or unsupported runtime must never be recorded as a passed check.
    } finally {
      clearTimeout(timeout);
    }
  }

  const position = assessFacePosition(faces, bounds, img.width, img.height);
  const crop =
    position.status === "pass" && bounds
      ? bounds
      : { x: 0, y: 0, width: img.width, height: img.height };
  const scale = Math.min(1, 320 / Math.max(crop.width, crop.height));
  const w = Math.max(1, Math.round(crop.width * scale));
  const h = Math.max(1, Math.round(crop.height * scale));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Image quality checks require a canvas.");
  ctx.drawImage(img, crop.x, crop.y, crop.width, crop.height, 0, 0, w, h);
  const metrics = decomposeRGB(ctx.getImageData(0, 0, w, h));
  const { brightness, dark, clipped, sharpness: sharp, imbalance, glareCoverage } = metrics;

  const lighting =
    dark > 0.65
      ? { status: "fail" as const, note: "Too dark — face a window or soft light." }
      : clipped > 0.55
        ? {
            status: "fail" as const,
            note: "Highlights are clipped. Move out of direct light and retake.",
          }
        : brightness < 70
          ? { status: "warn" as const, note: "A little dim. Brighter, even light helps." }
          : brightness > 220
            ? { status: "warn" as const, note: "Very bright — avoid direct overhead light." }
            : imbalance > 0.14
              ? { status: "warn" as const, note: "Uneven light across the face. Use soft light from the front." }
              : glareCoverage > 0.06
                ? { status: "warn" as const, note: "Strong glare visible. Turn off the flash and move away from direct light." }
                : { status: "pass" as const, note: "No strong exposure problem detected." };
  const focus =
    sharp < 4
      ? { status: "fail" as const, note: "Image looks blurry. Hold steady and retake." }
      : sharp < 8
        ? { status: "warn" as const, note: "Slightly soft focus." }
        : { status: "pass" as const, note: "Sharp and in focus." };

  const blocking: QualityReport["blocking"] = !minimumResolution
    ? "low-resolution"
    : faces === 0
      ? "no-face"
      : faces !== null && faces > 1
        ? "multiple-faces"
        : position.status === "fail"
          ? "framing"
          : lighting.status === "fail"
            ? clipped > 0.55
              ? "overexposed"
              : "too-dark"
            : focus.status === "fail"
              ? "blurred"
              : angle.status === "fail"
                ? "angle"
                : null;

  const passed = [lighting, focus, position, angle].every(({ status }) => status === "pass");
  const overall = blocking ? "poor" : passed ? "good" : "fair";

  return {
    lighting: { ...lighting, value: Math.round((brightness / 255) * 100) },
    focus: { ...focus, value: Math.min(100, Math.round(sharp * 7)) },
    position,
    angle,
    overall,
    rgbQuality: {
      confidence: captureConfidence(metrics, !blocking && position.status === "pass" && angle.status === "pass"),
      imbalance,
      glareCoverage,
    },
    blocking,
  };
}

/** Demo quality report used for sample scans. */
export function demoQuality(): QualityReport {
  return {
    lighting: { status: "pass", value: 62, note: "No strong exposure problem detected." },
    focus: { status: "pass", value: 88, note: "Sharp and in focus." },
    position: { status: "pass", note: "One face, well centred.", faces: 1 },
    angle: { status: "pass", note: "Front-facing." },
    overall: "good",
    blocking: null,
  };
}
