export type SignalKey =
  | "hydration"
  | "texture"
  | "tone"
  | "radiance"
  | "pores"
  | "fineLines"
  | "redness"
  | "blemish"
  | "pigmentation"
  | "spots"
  | "oilBalance"
  | "clarity";

export interface SignalDefinition {
  key: SignalKey;
  label: string;
  short: string;
  explanation: string;
  goal: string;
  ingredientFamilies: string[];
  howAssessed: string;
  observations: { high: string; mid: string; low: string };
}

export const SIGNALS: SignalDefinition[] = [
  {
    key: "hydration",
    label: "Visible hydration",
    short: "Hydration",
    explanation: "How plump, supple and dewy your skin looks on the surface.",
    goal: "Support a comfortable, bouncy-looking moisture balance.",
    ingredientFamilies: ["Humectants", "Barrier lipids"],
    howAssessed:
      "Looks at surface light reflection, the appearance of fine dry lines and overall suppleness in the cheek and forehead areas.",
    observations: {
      high: "Even, soft reflection across cheeks and forehead.",
      mid: "Mostly supple, with a few areas that look slightly matte.",
      low: "Some areas look tight or matte, especially on the cheeks.",
    },
  },
  {
    key: "texture",
    label: "Surface texture",
    short: "Texture",
    explanation: "How smooth and refined the skin surface appears.",
    goal: "Encourage a smoother, more refined-looking surface.",
    ingredientFamilies: ["Gentle exfoliants", "Retinoids"],
    howAssessed:
      "Reviews micro-shadows and surface variation in evenly lit regions of the face.",
    observations: {
      high: "Surface looks smooth with minimal micro-shadowing.",
      mid: "Mostly smooth, with some uneven-looking areas.",
      low: "Visible surface unevenness across several zones.",
    },
  },
  {
    key: "tone",
    label: "Tone evenness",
    short: "Tone",
    explanation: "How uniform your skin colour looks across the face.",
    goal: "Support a more even-looking complexion.",
    ingredientFamilies: ["Brightening actives", "Antioxidants"],
    howAssessed:
      "Compares colour consistency between zones, looking for areas that appear darker or lighter than surrounding skin.",
    observations: {
      high: "Colour looks consistent from zone to zone.",
      mid: "A few areas appear slightly deeper in tone.",
      low: "Several areas look noticeably uneven in tone.",
    },
  },
  {
    key: "radiance",
    label: "Radiance",
    short: "Radiance",
    explanation: "The healthy-looking glow and luminosity of your skin.",
    goal: "Boost a fresh, luminous-looking glow.",
    ingredientFamilies: ["Antioxidants", "Gentle exfoliants"],
    howAssessed:
      "Estimates how evenly light reflects from high points of the face such as cheekbones and forehead.",
    observations: {
      high: "Bright, even glow on high points.",
      mid: "Moderate glow, slightly dull in places.",
      low: "Skin looks a little dull overall.",
    },
  },
  {
    key: "pores",
    label: "Visible pores",
    short: "Pores",
    explanation: "How noticeable pores look, mainly around the nose and cheeks.",
    goal: "Help pores look more refined.",
    ingredientFamilies: ["Niacinamide", "Gentle exfoliants"],
    howAssessed:
      "Looks at small circular shadow patterns in the T-zone and inner cheeks. Higher scores mean pores look less noticeable.",
    observations: {
      high: "Pores look refined across the T-zone.",
      mid: "Some pores visible around the nose.",
      low: "Pores look more noticeable on nose and cheeks.",
    },
  },
  {
    key: "fineLines",
    label: "Fine-line appearance",
    short: "Fine lines",
    explanation: "How visible fine lines look around eyes and forehead.",
    goal: "Support a smoother, firmer-looking appearance.",
    ingredientFamilies: ["Retinoids", "Peptides"],
    howAssessed:
      "Reviews thin linear shadows around eyes, forehead and smile area. Higher scores mean lines look softer.",
    observations: {
      high: "Lines look soft and minimal.",
      mid: "Some fine lines visible around the eyes.",
      low: "Fine lines are more visible around eyes and forehead.",
    },
  },
  {
    key: "redness",
    label: "Visible redness appearance",
    short: "Redness",
    explanation: "How calm and even your skin looks in terms of pinkness.",
    goal: "Support a calmer, more balanced-looking complexion.",
    ingredientFamilies: ["Soothing botanicals", "Barrier lipids"],
    howAssessed:
      "Estimates areas with a pink or red cast relative to your overall tone. Higher scores mean skin looks calmer.",
    observations: {
      high: "Skin looks calm and balanced.",
      mid: "Mild pinkness around nose and cheeks.",
      low: "Noticeable pinkness in several areas.",
    },
  },
  {
    key: "blemish",
    label: "Blemish-prone appearance",
    short: "Clarity",
    explanation: "How clear your skin looks from visible spots and congestion.",
    goal: "Support a clearer-looking complexion.",
    ingredientFamilies: ["Clarifying acids", "Niacinamide"],
    howAssessed:
      "Looks for small raised or darker spots and congested-looking areas. Higher scores mean skin looks clearer.",
    observations: {
      high: "Skin looks clear overall.",
      mid: "A few small spots visible.",
      low: "Several areas look congested.",
    },
  },
  {"key": "pigmentation", "label": "Visible pigmentation", "short": "Pigmentation", "explanation": "Visible variation in pigment appearance across the face.", "goal": "Support an even-looking complexion.", "ingredientFamilies": ["Brightening actives", "Sun protection"], "howAssessed": "Demonstration data only. No spectral or subsurface measurements are made by the prototype. Compatible hardware and a validated provider are required.", "observations": {"high": "The sample shows a relatively uniform appearance.", "mid": "The sample shows some visible variation.", "low": "The sample highlights areas you may wish to support."}},
  {"key": "spots", "label": "Underlying spot appearance", "short": "Spot appearance", "explanation": "A specialist imaging concept, not a pigment-depth measurement from a selfie.", "goal": "Support consistent sun protection and gentle tone-focused care.", "ingredientFamilies": ["Sun protection", "Antioxidants"], "howAssessed": "Demonstration data only. No spectral or subsurface measurements are made by the prototype. Compatible hardware and a validated provider are required.", "observations": {"high": "The sample shows a relatively uniform appearance.", "mid": "The sample shows some visible variation.", "low": "The sample highlights areas you may wish to support."}},
  {"key": "oilBalance", "label": "Oil-balance appearance", "short": "Oil balance", "explanation": "The appearance of surface shine and matte areas.", "goal": "Support a comfortable-looking surface balance.", "ingredientFamilies": ["Niacinamide", "Humectants"], "howAssessed": "Demonstration data only. No spectral or subsurface measurements are made by the prototype. Compatible hardware and a validated provider are required.", "observations": {"high": "The sample shows a relatively uniform appearance.", "mid": "The sample shows some visible variation.", "low": "The sample highlights areas you may wish to support."}},
  {"key": "clarity", "label": "Overall skin clarity", "short": "Overall clarity", "explanation": "An overall impression of visible surface uniformity.", "goal": "Support a clear, balanced-looking complexion.", "ingredientFamilies": ["Soothing botanicals", "Gentle exfoliants"], "howAssessed": "Demonstration data only. No spectral or subsurface measurements are made by the prototype. Compatible hardware and a validated provider are required.", "observations": {"high": "The sample shows a relatively uniform appearance.", "mid": "The sample shows some visible variation.", "low": "The sample highlights areas you may wish to support."}},
];

export const SIGNAL_MAP = Object.fromEntries(SIGNALS.map((s) => [s.key, s])) as Record<
  SignalKey,
  SignalDefinition
>;

export function band(score: number): "high" | "mid" | "low" {
  if (score >= 75) return "high";
  if (score >= 55) return "mid";
  return "low";
}

export function bandLabel(score: number) {
  const b = band(score);
  return b === "high" ? "Looking great" : b === "mid" ? "Balanced" : "Area to support";
}
