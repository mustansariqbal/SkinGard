import { decomposeRGB, estimateRGBSignals, rgbMetrics } from "@/lib/skinVision";
import { detectFaceLandmarks } from "./face-landmarker";
import { assessFaceAngle, assessFacePosition, faceBounds } from "./face-capture";
import { computeOverall, type AnalysisInput, type AnalysisResult } from "./analysis";
import { facialRegions, type AppearanceEvidence } from "./appearance-evidence";

const oval = [
  10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148,
  176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109,
];
type Sample = {
  region: (typeof facialRegions)[number];
  x: number;
  y: number;
  rx: number;
  ry: number;
};

export function scoreContrast(value: number, scale: number) {
  return Math.round(100 * Math.exp(-scale * value));
}

function samplePatch(data: Uint8ClampedArray, width: number, height: number, patch: Sample) {
  const contrast: number[] = [];
  const luminances: number[] = [];
  const reds: number[] = [];
  const blues: number[] = [];
  const luma = (i: number) => 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
  const stride = width * 4;
  for (
    let y = Math.max(2, Math.floor(patch.y - patch.ry));
    y < Math.min(height - 2, patch.y + patch.ry);
    y++
  ) {
    for (
      let x = Math.max(2, Math.floor(patch.x - patch.rx));
      x < Math.min(width - 2, patch.x + patch.rx);
      x++
    ) {
      if (((x - patch.x) / patch.rx) ** 2 + ((y - patch.y) / patch.ry) ** 2 > 1) continue;
      const i = 4 * (x + y * width);
      if ([i, i - 8, i + 8, i - 2 * stride, i + 2 * stride].some((j) => data[j + 3] < 250))
        continue;
      const value = luma(i);
      if (value < 26 || value > 244) continue;
      contrast.push(
        Math.abs(
          value - (luma(i - 8) + luma(i + 8) + luma(i - 2 * stride) + luma(i + 2 * stride)) / 4,
        ) /
          (value + 18),
      );
      luminances.push(value);
      const sum = data[i] + data[i + 1] + data[i + 2];
      reds.push(data[i] / sum);
      blues.push(data[i + 2] / sum);
    }
  }
  if (contrast.length < 80)
    throw new Error("Too little evenly lit facial skin was visible. Retake in soft light.");
  const q = (values: number[], rank: number) => values[Math.floor((values.length - 1) * rank)];
  for (const series of [contrast, reds, blues, luminances]) series.sort((a, b) => a - b);
  return {
    region: patch,
    contrast: q(contrast, 0.8),
    sheen: (q(luminances, 0.95) - q(luminances, 0.55)) / (q(luminances, 0.55) + 25),
    colourSpread: Math.hypot(q(reds, 0.85) - q(reds, 0.15), q(blues, 0.85) - q(blues, 0.15)),
  };
}

export async function analyseVisibleFace({
  imageDataUrl,
  quality,
}: AnalysisInput): Promise<AnalysisResult> {
  if (quality.blocking || quality.position.status !== "pass" || quality.angle.status !== "pass") {
    throw new Error("Retake a centred, front-facing photo before analysis.");
  }
  const image = new Image();
  image.src = imageDataUrl;
  await image.decode();
  const result = await detectFaceLandmarks(image);
  const landmarks = result.faceLandmarks[0];
  const bounds = landmarks && faceBounds(landmarks, image.width, image.height);
  if (
    !bounds ||
    assessFacePosition(result.faceLandmarks.length, bounds, image.width, image.height).status !==
      "pass" ||
    assessFaceAngle(result.facialTransformationMatrixes[0]).status !== "pass"
  ) {
    throw new Error("A single front-facing face is required.");
  }

  const scale = 320 / Math.max(bounds.width, bounds.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(bounds.width * scale);
  canvas.height = Math.ceil(bounds.height * scale);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Photo analysis needs a canvas.");
  const point = (index: number) => ({
    x: (landmarks[index].x * image.width - bounds.x) * scale,
    y: (landmarks[index].y * image.height - bounds.y) * scale,
  });
  ctx.beginPath();
  for (const [i, index] of oval.entries()) {
    const { x, y } = point(index);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.save();
  ctx.clip();
  ctx.drawImage(
    image,
    bounds.x,
    bounds.y,
    bounds.width,
    bounds.height,
    0,
    0,
    bounds.width * scale,
    bounds.height * scale,
  );
  ctx.restore();

  const top = point(10),
    bridge = point(168);
  const centre = (indices: number[]) =>
    indices
      .map(point)
      .reduce((out, p) => ({ x: out.x + p.x / indices.length, y: out.y + p.y / indices.length }), {
        x: 0,
        y: 0,
      });
  const centers = [
    { x: top.x + (bridge.x - top.x) * 0.45, y: top.y + (bridge.y - top.y) * 0.45 },
    centre([50, 101, 118, 187]),
    centre([280, 330, 347, 411]),
  ];
  const { width, height } = canvas;
  const frame = ctx.getImageData(0, 0, width, height);
  const rgb = decomposeRGB(frame, [...centers, centre([1, 4, 5]), centre([175, 199, 200])].map((center, index) => ({
    x: center.x / width,
    y: center.y / height,
    rx: [0.22, 0.14, 0.14, 0.10, 0.15][index],
    ry: [0.10, 0.10, 0.10, 0.09, 0.075][index],
  })));
  const data = rgb.diffuse;
  const stats = centers.map((p, i) =>
    samplePatch(data, width, height, {
      ...p,
      region: facialRegions[i],
      rx: width * (i === 0 ? 0.15 : 0.095),
      ry: height * (i === 0 ? 0.076 : 0.08),
    }),
  );
  const strongestTexture = stats.reduce((best, s) => (s.contrast > best.contrast ? s : best));
  const strongestTone = stats.reduce((best, s) => (s.colourSpread > best.colourSpread ? s : best));
  const signals = {
    ...estimateRGBSignals(rgb),
    texture: scoreContrast(stats.reduce((sum, s) => sum + s.contrast, 0) / stats.length, 7),
    tone: scoreContrast(stats.reduce((sum, s) => sum + s.colourSpread, 0) / stats.length, 8),
  };
  const name = (sample: Sample) => sample.region.toLowerCase();
  const marker = (sample: Sample, signal: "texture" | "tone") => ({
    region: sample.region,
    signal,
    x: sample.x / width,
    y: sample.y / height,
    rx: sample.rx / width,
    ry: sample.ry / height,
  });
  const [forehead, leftCheek, rightCheek] = stats;
  const cheekSheen = (leftCheek.sheen + rightCheek.sheen) / 2;
  const glareAmbiguous =
    quality.lighting.status !== "pass" || Math.abs(leftCheek.sheen - rightCheek.sheen) > 0.14;
  const skinType = glareAmbiguous
    ? null
    : forehead.sheen >= 0.3 && Math.min(leftCheek.sheen, rightCheek.sheen) >= 0.25
      ? "Oily"
      : forehead.sheen >= 0.26 && forehead.sheen - cheekSheen >= 0.12
        ? "Combination"
        : null;
  const evidence: AppearanceEvidence = {
    version: 1,
    rgb: rgbMetrics(rgb),
    skinType,
    skinTypeReason:
      skinType === "Oily"
        ? "A higher sheen was visible on the forehead and both cheeks."
        : skinType === "Combination"
          ? "The forehead showed noticeably more sheen than the cheeks."
          : "The photo did not show a clear skin-type pattern. A single image cannot establish dryness or sensitivity.",

    texture: `Based on fine changes in brightness in three facial areas. The ${name(strongestTexture.region)} showed the most visible surface contrast.`,
    tone: `Based on local colour variation in three facial areas. The ${name(strongestTone.region)} showed the most variation in this photo.`,
    markers: [marker(strongestTexture.region, "texture"), marker(strongestTone.region, "tone")],
  };
  ctx.globalCompositeOperation = "destination-over";
  ctx.fillStyle = "#f1f3f2";
  ctx.fillRect(0, 0, width, height);
  return {
    overall: computeOverall(signals),
    signals,
    confidence: quality.rgbQuality?.confidence === "High" ? "high" : "medium",
    provider: "on-device",
    analyzedAt: new Date().toISOString(),
    photo: canvas.toDataURL("image/jpeg", 0.88),
    evidence,
  };
}
