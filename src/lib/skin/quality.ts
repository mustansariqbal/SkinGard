export type CheckStatus = "pass" | "warn" | "fail" | "unverified";

export interface QualityReport {
  lighting: { status: CheckStatus; value: number; note: string };
  focus: { status: CheckStatus; value: number; note: string };
  position: { status: CheckStatus; note: string; faces: number | null };
  angle: { status: CheckStatus; note: string };
  overall: "good" | "fair" | "poor";
  blocking: null | "no-face" | "multiple-faces" | "too-dark";
}

type FaceDetectorCtor = new (opts?: object) => {
  detect: (src: CanvasImageSource) => Promise<{ boundingBox: DOMRectReadOnly }[]>;
};

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

/**
 * Real brightness and sharpness checks from pixels. Face position uses the
 * browser FaceDetector when available; otherwise it is reported as unverified
 * (ready for a computer-vision API).
 */
export async function assessQuality(dataUrl: string): Promise<QualityReport> {
  const img = await loadImage(dataUrl);
  const scale = 160 / Math.max(img.width, img.height);
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Image quality checks require a canvas.");
  ctx.drawImage(img, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const lum = new Float32Array(w * h);
  let total = 0;
  for (let i = 0; i < w * h; i++) {
    const l = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2];
    lum[i] = l;
    total += l;
  }
  const brightness = total / (w * h);
  let lap = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const v = 4 * lum[i] - lum[i - 1] - lum[i + 1] - lum[i - w] - lum[i + w];
      lap += v * v;
      n++;
    }
  }
  const sharp = n > 0 ? Math.sqrt(lap / n) : 0;

  const lighting =
    brightness < 45
      ? { status: "fail" as const, note: "Too dark — face a window or soft light." }
      : brightness < 80
        ? { status: "warn" as const, note: "A little dim. Brighter, even light helps." }
        : brightness > 220
          ? { status: "warn" as const, note: "Very bright — avoid direct overhead light." }
          : { status: "pass" as const, note: "Even, well-lit image." };
  const focus =
    sharp < 4
      ? { status: "fail" as const, note: "Image looks blurry. Hold steady and retake." }
      : sharp < 8
        ? { status: "warn" as const, note: "Slightly soft focus." }
        : { status: "pass" as const, note: "Sharp and in focus." };

  let faces: number | null = null;
  const FD = (globalThis as unknown as { FaceDetector?: FaceDetectorCtor }).FaceDetector;
  if (FD) {
    try {
      const found = await new FD({ fastMode: true }).detect(img);
      faces = found.length;
    } catch {
      faces = null;
    }
  }
  const position =
    faces === null
      ? { status: "unverified" as const, note: "Demo mode — positioning not automatically verified.", faces }
      : faces === 0
        ? { status: "fail" as const, note: "No face detected.", faces }
        : faces > 1
          ? { status: "fail" as const, note: "More than one face detected.", faces }
          : { status: "pass" as const, note: "One face detected.", faces };

  const blocking =
    faces === 0 ? "no-face" : faces !== null && faces > 1 ? "multiple-faces" : lighting.status === "fail" ? "too-dark" : null;

  const statuses = [lighting.status, focus.status, position.status];
  const overall = statuses.includes("fail") ? "poor" : statuses.includes("warn") ? "fair" : "good";

  return {
    lighting: { ...lighting, value: Math.round((brightness / 255) * 100) },
    focus: { ...focus, value: Math.min(100, Math.round(sharp * 7)) },
    position,
    angle: { status: "unverified", note: "Demo mode — angle will be checked once a vision API is connected." },
    overall,
    blocking,
  };
}

/** Demo quality report used for sample scans. */
export function demoQuality(): QualityReport {
  return {
    lighting: { status: "pass", value: 62, note: "Even, well-lit image." },
    focus: { status: "pass", value: 88, note: "Sharp and in focus." },
    position: { status: "pass", note: "One face, well centred.", faces: 1 },
    angle: { status: "pass", note: "Front-facing." },
    overall: "good",
    blocking: null,
  };
}
