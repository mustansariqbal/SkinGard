import type { SignalKey } from "./skin/signals";

export const rgbZones = ["Forehead", "Left cheek", "Right cheek", "Nose", "Chin"] as const;
export type RGBZone = (typeof rgbZones)[number];
export type LensMode = "standard" | "cross" | "texture" | "uv" | "wood" | "redness" | "pigmentation" | "shine";
export type SkinFrame = { data: Uint8ClampedArray; width: number; height: number };
type ZoneMetrics = { zone: RGBZone; redness: number; pigment: number; texture: number; shine: number };
export type RGBZonePosition = { x: number; y: number; rx: number; ry: number };

const zonePositions: readonly RGBZonePosition[] = [
  { x: 0.50, y: 0.22, rx: 0.29, ry: 0.13 },
  { x: 0.25, y: 0.57, rx: 0.18, ry: 0.13 },
  { x: 0.75, y: 0.57, rx: 0.18, ry: 0.13 },
  { x: 0.50, y: 0.49, rx: 0.12, ry: 0.12 },
  { x: 0.50, y: 0.82, rx: 0.17, ry: 0.09 },
];

const unit = (value: number) => Math.min(1, Math.max(0, value));
const rounded = (value: number) => Math.round(value * 1000) / 1000;
const luminance = (r: number, g: number, b: number) => (0.2126 * r + 0.7152 * g + 0.0722 * b);

function inZone(u: number, v: number, region: RGBZonePosition) {
  return ((u - region.x) / region.rx) ** 2 + ((v - region.y) / region.ry) ** 2 <= 1;
}

/** Linear-time box blur used at two scales to separate broad lighting and detail. */
function meanFilter(values: Float32Array, width: number, height: number, radius: number) {
  const integral = new Float64Array((width + 1) * (height + 1));
  const stride = width + 1;
  for (let y = 1; y <= height; y++) {
    let sum = 0;
    for (let x = 1; x <= width; x++) {
      sum += values[(y - 1) * width + x - 1];
      integral[y * stride + x] = integral[(y - 1) * stride + x] + sum;
    }
  }
  const filtered = new Float32Array(values.length);
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius), bottom = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - radius), right = Math.min(width, x + radius + 1);
      const total = integral[bottom * stride + right] - integral[top * stride + right]
        - integral[bottom * stride + left] + integral[top * stride + left];
      filtered[y * width + x] = total / ((right - left) * (bottom - top));
    }
  }
  return filtered;
}

export function imageQuality(frame: SkinFrame) {
  const { data, width, height } = frame;
  const length = width * height;
  const luma = new Float32Array(length);
  const sums = [0, 0];
  const counts = [0, 0];
  let shadow = 0, clipped = 0, sharpness = 0, edges = 0;
  for (let i = 0; i < length; i++) {
    const value = luma[i] = luminance(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
    if (data[i * 4 + 3] < 250) continue;
    const side = i % width < width / 2 ? 0 : 1;
    sums[side] += value;
    counts[side]++;
    if (value <= 24) shadow++;
    if (value >= 248) clipped++;
  }
  const present = (index: number) => data[index * 4 + 3] >= 250;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (!(present(i) && present(i - 1) && present(i + 1) && present(i - width) && present(i + width))) continue;
      const edge = 4 * luma[i] - luma[i - 1] - luma[i + 1] - luma[i - width] - luma[i + width];
      sharpness += edge * edge;
      edges++;
    }
  }
  const total = Math.max(1, counts[0] + counts[1]);
  return {
    luma,
    brightness: (sums[0] + sums[1]) / total,
    dark: shadow / total,
    clipped: clipped / total,
    sharpness: Math.sqrt(sharpness / Math.max(1, edges)),
    imbalance: Math.abs(sums[0] / Math.max(1, counts[0]) - sums[1] / Math.max(1, counts[1])) / 255,
  };
}

export function decomposeRGB(frame: SkinFrame, positions = zonePositions) {
  const { width, height, data } = frame;
  const length = width * height;
  const quality = imageQuality(frame);
  const coarse = meanFilter(quality.luma, width, height, Math.max(3, Math.round(width * 0.07)));
  const diffuse = new Uint8ClampedArray(data);
  const glare = new Float32Array(length);
  const redChroma = new Float32Array(length);
  const lumaDiffuse = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    const offset = i * 4;
    const r = data[offset], g = data[offset + 1], b = data[offset + 2];
    const saturation = (Math.max(r, g, b) - Math.min(r, g, b)) / Math.max(1, r, g, b);
    const neutralPeak = unit((quality.luma[i] - 150) / 90) * unit((0.34 - saturation) / 0.27);
    const localPeak = unit((quality.luma[i] - coarse[i] - 7) / 45) * unit((0.42 - saturation) / 0.36);
    glare[i] = Math.max(neutralPeak, localPeak);
    const subtraction = Math.min(r, g, b, glare[i] * 56);
    diffuse[offset] -= subtraction;
    diffuse[offset + 1] -= subtraction;
    diffuse[offset + 2] -= subtraction;
    lumaDiffuse[i] = luminance(diffuse[offset], diffuse[offset + 1], diffuse[offset + 2]);
    redChroma[i] = (diffuse[offset] - diffuse[offset + 1]) /
      Math.max(40, diffuse[offset] + diffuse[offset + 1] + diffuse[offset + 2]);
  }
  const localColour = meanFilter(redChroma, width, height, Math.max(2, Math.round(width * 0.075)));
  const localDiffuse = meanFilter(lumaDiffuse, width, height, Math.max(2, Math.round(width * 0.055)));
  const microDiffuse = meanFilter(lumaDiffuse, width, height, 2);
  const redness = new Float32Array(length);
  const pigment = new Float32Array(length);
  const texture = new Float32Array(length);
  const zoneSums = rgbZones.map(() => ({ redness: 0, pigment: 0, texture: 0, shine: 0, count: 0 }));
  const faceMask = new Uint8Array(length);
  let glarePixels = 0, zonePixels = 0;
  for (let i = 0; i < length; i++) {
    if (data[i * 4 + 3] < 250 || quality.luma[i] < 24) continue;
    const x = ((i % width) + 0.5) / width, y = (Math.floor(i / width) + 0.5) / height;
    const zone = positions.findIndex((position) => inZone(x, y, position));
    if (zone === -1) continue;
    faceMask[i] = 1;
    const reliability = 1 - glare[i];
    redness[i] = unit((redChroma[i] - localColour[i] - 0.004) * 21) * reliability;
    pigment[i] = unit((localDiffuse[i] - lumaDiffuse[i] - 2) / (localDiffuse[i] * 0.23 + 5)) * reliability;
    texture[i] = unit(Math.abs(lumaDiffuse[i] - microDiffuse[i]) / (10 + 0.08 * microDiffuse[i])) * reliability;
    const sums = zoneSums[zone];
    sums.redness += redness[i];
    sums.pigment += pigment[i];
    sums.texture += texture[i];
    sums.shine += glare[i];
    sums.count++;
    zonePixels++;
    if (glare[i] >= 0.36) glarePixels++;
  }

  const zones = zoneSums.flatMap(({ count, redness, pigment, texture, shine }, index): ZoneMetrics[] =>
    count >= 20 ? [{ zone: rgbZones[index], redness: rounded(redness / count), pigment: rounded(pigment / count), texture: rounded(texture / count), shine: rounded(shine / count) }] : [],
  );
  const glareCoverage = glarePixels / Math.max(1, zonePixels);
  return {
    ...quality,
    diffuse, lumaDiffuse, localDiffuse, faceMask, glare, redness, pigment, texture,
    glareCoverage,
    zones,
  };
}

export type RGBDecomposition = ReturnType<typeof decomposeRGB>;

export function captureConfidence(data: Pick<RGBDecomposition, "brightness" | "sharpness" | "dark" | "clipped" | "imbalance" | "glareCoverage">, faceVerified: boolean): "High" | "Medium" | "Demo" {
  if (!faceVerified || data.sharpness < 4 || data.dark > 0.6 || data.clipped > 0.5) return "Demo";
  if (data.imbalance > 0.14 || data.glareCoverage > 0.06 || data.sharpness < 8 || data.brightness < 62 || data.brightness > 222) return "Medium";
  return "High";
}

export const rgbGradeNotes: Record<SignalKey, string> = {
  texture: "Fine-scale brightness variation within sampled skin areas.",
  tone: "Diffuse colour variation after reducing highlights.",
  redness: "Local red-to-green contrast after reducing glare.",
  pigmentation: "Diffuse dark contrast against surrounding pixels.",
  spots: "Local dark marks visible at the surface.",
  pores: "Fine-scale contrast used as a roughness proxy.",
  oilBalance: "Concentration of bright, low-colour highlights across facial zones.",
  radiance: "Balance between diffuse light and bright highlights.",
  fineLines: "Fine-scale edge contrast used as a line appearance proxy.",
  hydration: "Surface smoothness and sheen used as appearance proxies.",
  blemish: "A combination of local colour and surface contrast.",
  clarity: "A combination of visible colour and surface uniformity.",
};

export function estimateRGBSignals(rgb: RGBDecomposition): Partial<Record<SignalKey, number>> {
  if (rgb.zones.length < 3) return {};
  const average = (key: keyof Omit<ZoneMetrics, "zone">) =>
    rgb.zones.reduce((sum, zone) => sum + zone[key], 0) / rgb.zones.length;
  const texture = average("texture"), pigment = average("pigment"), redness = average("redness"), shine = average("shine");
  const score = (variation: number) => Math.round(100 * Math.exp(-variation));
  return {
    hydration: score(2.6 * texture + 0.8 * Math.abs(shine - 0.035)),
    texture: score(5 * texture),
    tone: score(4 * pigment + 2.5 * redness),
    radiance: score(2.8 * pigment + 2.2 * shine),
    pores: score(6 * texture),
    fineLines: score(3.5 * texture),
    redness: score(8 * redness),
    blemish: score(3 * redness + 3 * pigment + 1.4 * texture),
    pigmentation: score(6 * pigment),
    spots: score(9 * pigment),
    oilBalance: score(7 * shine),
    clarity: score(3 * texture + 3 * pigment + 2.5 * redness),
  };
}

export function buildLens(frame: SkinFrame, rgb: RGBDecomposition, mode: LensMode) {
  const pixels = new Uint8ClampedArray(frame.data);
  if (mode === "standard") return pixels;
  for (let i = 0; i < rgb.lumaDiffuse.length; i++) {
    const start = i * 4;
    const [r, g, b] = [rgb.diffuse[start], rgb.diffuse[start + 1], rgb.diffuse[start + 2]];
    const light = rgb.lumaDiffuse[i], detail = light - rgb.localDiffuse[i];
    const pigment = rgb.pigment[i], redness = rgb.redness[i], texture = rgb.texture[i];
    const masked = rgb.faceMask[i] !== 0;
    let channels: number[];
    switch (mode) {
      case "cross":
        channels = [r, g, b].map((value) => value + detail * 0.4);
        break;
      case "texture": {
        const grey = light + detail * 0.5 + Math.sign(detail) * texture * 110;
        channels = [grey * 0.91, grey * 1.03, grey * 1.06];
        break;
      }
      case "uv":
      case "wood": {
        const tint = mode === "uv" ? [0.91, 0.77, 1.17] : [0.70, 1.0, 1.17];
        const grey = light * 0.67 + detail * 0.6 - pigment * 75;
        channels = tint.map((value) => grey * value + 16);
        break;
      }
      default: {
        const intensity = masked ? mode === "redness" ? redness : mode === "pigmentation" ? pigment : rgb.glare[i] : 0;
        const tint = mode === "redness" ? [250, 60, 70] : mode === "pigmentation" ? [223, 154, 45] : [66, 210, 190];
        channels = tint.map((value, channel) => pixels[start + channel] * (1 - intensity) + value * intensity);
      }
    }
    for (let channel = 0; channel < 3; channel++) pixels[start + channel] = channels[channel];
  }
  return pixels;
}

export function rgbMetrics(rgb: RGBDecomposition) {
  return {
    confidence: captureConfidence(rgb, rgb.zones.length >= 3),
    sharpness: rounded(rgb.sharpness),
    brightness: rounded(rgb.brightness / 255),
    imbalance: rounded(rgb.imbalance),
    glareCoverage: rounded(rgb.glareCoverage),
    zones: rgb.zones,
  };
}

export type RGBMetrics = ReturnType<typeof rgbMetrics>;
