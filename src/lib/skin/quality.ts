export type CheckStatus = "pass" | "warn" | "fail" | "unverified";

export interface QualityReport {
  lighting: { status: CheckStatus; value: number; note: string };
  focus: { status: CheckStatus; value: number; note: string };
  position: { status: CheckStatus; note: string; faces: number | null };
  angle: { status: CheckStatus; note: string };
  overall: "good" | "fair" | "poor";
  blocking:
    | null
    | "no-face"
    | "multiple-faces"
    | "too-dark"
    | "overexposed"
    | "blurred"
    | "low-resolution"
    | "framing";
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
  let faces: number | null = null;
  let framingPoor = false;
  let crop = { x: 0, y: 0, width: img.width, height: img.height };
  const FD = (globalThis as unknown as { FaceDetector?: FaceDetectorCtor }).FaceDetector;
  if (FD) {
    try {
      const found = await new FD({ fastMode: true }).detect(img);
      faces = found.length;
      if (found.length === 1) {
        const { x, y, width, height } = found[0].boundingBox;
        const clipped =
          x < -img.width * 0.02 ||
          y < -img.height * 0.02 ||
          x + width > img.width * 1.02 ||
          y + height > img.height * 1.02;
        framingPoor =
          clipped ||
          width < img.width * 0.22 ||
          height < img.height * 0.28 ||
          Math.abs((x + width / 2) / img.width - 0.5) > 0.2 ||
          Math.abs((y + height / 2) / img.height - 0.5) > 0.23;
        if (!framingPoor) {
          const left = Math.max(0, x);
          const top = Math.max(0, y);
          crop = {
            x: left,
            y: top,
            width: Math.min(img.width, x + width) - left,
            height: Math.min(img.height, y + height) - top,
          };
        }
      }
    } catch {
      faces = null;
    }
  }
  const scale = Math.min(1, 320 / Math.max(crop.width, crop.height));
  const w = Math.max(1, Math.round(crop.width * scale));
  const h = Math.max(1, Math.round(crop.height * scale));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Image quality checks require a canvas.");
  ctx.drawImage(img, crop.x, crop.y, crop.width, crop.height, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const lum = new Float32Array(w * h);
  let total = 0;
  let dark = 0;
  let clipped = 0;
  for (let i = 0; i < w * h; i++) {
    const l = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2];
    lum[i] = l;
    total += l;
    if (l <= 24) dark++;
    if (l >= 248) clipped++;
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
    dark / lum.length > 0.65
      ? { status: "fail" as const, note: "Too dark — face a window or soft light." }
      : clipped / lum.length > 0.55
        ? {
            status: "fail" as const,
            note: "Highlights are clipped. Move out of direct light and retake.",
          }
        : brightness < 70
          ? { status: "warn" as const, note: "A little dim. Brighter, even light helps." }
          : brightness > 220
            ? { status: "warn" as const, note: "Very bright — avoid direct overhead light." }
            : { status: "pass" as const, note: "No strong exposure problem detected." };
  const focus =
    sharp < 4
      ? { status: "fail" as const, note: "Image looks blurry. Hold steady and retake." }
      : sharp < 8
        ? { status: "warn" as const, note: "Slightly soft focus." }
        : { status: "pass" as const, note: "Sharp and in focus." };

  const position =
    faces === null
      ? {
          status: "unverified" as const,
          note: "Automatic face detection is unavailable in this browser.",
          faces,
        }
      : faces === 0
        ? { status: "fail" as const, note: "No face detected.", faces }
        : faces > 1
          ? { status: "fail" as const, note: "More than one face detected.", faces }
          : framingPoor
            ? { status: "fail" as const, note: "Move closer and centre your full face.", faces }
            : { status: "pass" as const, note: "One face detected near the centre.", faces };

  const blocking: QualityReport["blocking"] =
    Math.min(img.width, img.height) < 480
      ? "low-resolution"
      : faces === 0
        ? "no-face"
        : faces !== null && faces > 1
          ? "multiple-faces"
          : framingPoor
            ? "framing"
            : lighting.status === "fail"
              ? clipped / lum.length > 0.55
                ? "overexposed"
                : "too-dark"
              : focus.status === "fail"
                ? "blurred"
                : null;

  // A frontal angle cannot be verified from a bounding box alone.
  const overall = blocking ? "poor" : "fair";

  return {
    lighting: { ...lighting, value: Math.round((brightness / 255) * 100) },
    focus: { ...focus, value: Math.min(100, Math.round(sharp * 7)) },
    position,
    angle: {
      status: "unverified",
      note: "Angle is unverified. Look straight ahead and keep the camera at eye level.",
    },
    overall,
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
