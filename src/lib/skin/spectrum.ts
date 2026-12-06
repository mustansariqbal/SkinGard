import type { SignalKey } from "./signals";

export const SPECTRUM_MODES = [
  { id: "standard", label: "Standard Light", color: "mode-teal", description: "A natural-light reference for visible skin appearance.", specialist: false },
  { id: "cross", label: "Cross-Polarized Light", color: "mode-teal", description: "Controlled polarised illumination explores colour patterns with compatible hardware.", specialist: true },
  { id: "parallel", label: "Parallel / Texture", color: "mode-teal", description: "A contrast preview inspired by parallel-polarised imaging.", specialist: true },
  { id: "uv", label: "UV Light", color: "mode-uv", description: "Specialist UV illumination visualises fluorescence patterns, not medical conditions.", specialist: true },
  { id: "wood", label: "Wood’s Light", color: "mode-wood", description: "A specialist view of pigment appearance, requiring dedicated illumination.", specialist: true },
  { id: "redness", label: "Visible Redness Map", color: "mode-coral", description: "Highlights illustrative cheek and nose colour patterns.", specialist: false },
  { id: "texture", label: "Surface Texture Map", color: "mode-teal", description: "Illustrates visible surface variation across cheeks and forehead.", specialist: false },
  { id: "pigmentation", label: "Pigmentation Map", color: "mode-gold", description: "Illustrates visible pigment variation relative to surrounding skin.", specialist: false },
  { id: "pores", label: "Pore Map", color: "mode-teal", description: "Focuses on pore appearance around the nose and inner cheeks.", specialist: false },
  { id: "fineLines", label: "Fine-Line Map", color: "mode-teal", description: "Focuses on fine-line appearance around the eyes and forehead.", specialist: false },
  { id: "tone", label: "Tone Evenness", color: "mode-gold", description: "Explores visible colour consistency between facial regions.", specialist: false },
  { id: "radiance", label: "Radiance", color: "mode-teal", description: "Explores the appearance of light reflection on the cheeks.", specialist: false },
  { id: "hydration", label: "Visible Hydration", color: "mode-teal", description: "Illustrates surface suppleness, not measured moisture content.", specialist: false },
  { id: "oilBalance", label: "Oil Balance", color: "mode-teal", description: "Illustrates surface shine and matte appearance.", specialist: false },
  { id: "blemish", label: "Blemish Appearance", color: "mode-coral", description: "Illustrates visible spots without identifying a medical condition.", specialist: false },
  { id: "clarity", label: "Overall Clarity", color: "mode-teal", description: "An overall impression of visible surface uniformity.", specialist: false },
  { id: "spots", label: "Spot Appearance", color: "mode-gold", description: "An illustrative specialist concept; no pigment depth is measured.", specialist: true },
] as const;

export const DEMO_SIGNALS: Record<SignalKey, number> = { hydration: 62, texture: 71, tone: 69, radiance: 84, pores: 77, fineLines: 80, redness: 74, blemish: 79, pigmentation: 70, spots: 73, oilBalance: 75, clarity: 76 };
