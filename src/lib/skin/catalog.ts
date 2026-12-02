import type { SignalKey } from "./signals";

export interface Ingredient {
  id: string;
  name: string;
  family: string;
  supports: SignalKey[];
}

export const INGREDIENTS: Ingredient[] = [
  { id: "ha", name: "Hyaluronic acid", family: "Humectants", supports: ["hydration", "fineLines"] },
  { id: "glycerin", name: "Glycerin", family: "Humectants", supports: ["hydration"] },
  { id: "ceramides", name: "Ceramides", family: "Barrier lipids", supports: ["hydration", "redness"] },
  { id: "squalane", name: "Squalane", family: "Barrier lipids", supports: ["hydration", "radiance"] },
  { id: "niacinamide", name: "Niacinamide", family: "Niacinamide", supports: ["pores", "tone", "blemish", "redness"] },
  { id: "vitc", name: "Vitamin C", family: "Antioxidants", supports: ["radiance", "tone"] },
  { id: "vite", name: "Vitamin E", family: "Antioxidants", supports: ["radiance", "hydration"] },
  { id: "retinal", name: "Retinal", family: "Retinoids", supports: ["fineLines", "texture"] },
  { id: "bakuchiol", name: "Bakuchiol", family: "Retinoids", supports: ["fineLines", "texture"] },
  { id: "peptides", name: "Peptides", family: "Peptides", supports: ["fineLines"] },
  { id: "lactic", name: "Lactic acid", family: "Gentle exfoliants", supports: ["texture", "radiance", "pores"] },
  { id: "pha", name: "PHA", family: "Gentle exfoliants", supports: ["texture", "radiance"] },
  { id: "bha", name: "Salicylic acid", family: "Clarifying acids", supports: ["blemish", "pores"] },
  { id: "azelaic", name: "Azelaic acid", family: "Brightening actives", supports: ["tone", "blemish", "redness"] },
  { id: "tranexamic", name: "Tranexamic acid", family: "Brightening actives", supports: ["tone"] },
  { id: "cica", name: "Centella asiatica", family: "Soothing botanicals", supports: ["redness", "hydration"] },
  { id: "zinc", name: "Zinc oxide (mineral SPF)", family: "Sun protection", supports: ["tone", "redness", "fineLines"] },
];
export const INGREDIENT_MAP = Object.fromEntries(INGREDIENTS.map((i) => [i.id, i]));

export const BRANDS = [
  { id: "lumen", name: "Lumen Lab" },
  { id: "oura", name: "Oura Botanica" },
  { id: "kindred", name: "Kindred Skin" },
  { id: "nordic", name: "Nordic Dew" },
  { id: "salt", name: "Salt & Silk" },
] as const;
export const BRAND_MAP = Object.fromEntries(BRANDS.map((b) => [b.id, b.name]));

export type Category = "Cleanser" | "Toner" | "Serum" | "Moisturiser" | "Sunscreen" | "Eye care";
export type SkinPref = "Dry" | "Oily" | "Combination" | "Sensitive" | "Normal";

export interface Product {
  id: string;
  brand: string;
  name: string;
  category: Category;
  routine: "am" | "pm" | "both";
  ingredients: string[];
  prefs: SkinPref[];
  price: number;
  fragranceFree: boolean;
  vegan: boolean;
  crueltyFree: boolean;
  sponsored: boolean;
  /** Slot in the product photo strip (0 dropper, 1 jar, 2 tube, 3 slim tube, 4 bottle, 5 eye tube). */
  image: 0 | 1 | 2 | 3 | 4 | 5;
}

export const PRODUCTS: Product[] = [
  { id: "p1", brand: "lumen", name: "Deep Dew Hyaluronic Serum", category: "Serum", routine: "both", ingredients: ["ha", "glycerin", "vite"], prefs: ["Dry", "Normal", "Combination"], price: 28, fragranceFree: true, vegan: true, crueltyFree: true, sponsored: false, image: 0 },
  { id: "p2", brand: "oura", name: "Barrier Cloud Cream", category: "Moisturiser", routine: "both", ingredients: ["ceramides", "squalane", "cica"], prefs: ["Dry", "Sensitive"], price: 34, fragranceFree: true, vegan: false, crueltyFree: true, sponsored: false, image: 1 },
  { id: "p3", brand: "kindred", name: "10% Niacinamide Refining Drops", category: "Serum", routine: "both", ingredients: ["niacinamide", "glycerin"], prefs: ["Oily", "Combination", "Normal"], price: 19, fragranceFree: true, vegan: true, crueltyFree: true, sponsored: true, image: 0 },
  { id: "p4", brand: "nordic", name: "Bright C Morning Essence", category: "Serum", routine: "am", ingredients: ["vitc", "vite", "ha"], prefs: ["Normal", "Combination", "Dry"], price: 42, fragranceFree: false, vegan: true, crueltyFree: true, sponsored: false, image: 0 },
  { id: "p5", brand: "salt", name: "Soft Focus Lactic Toner", category: "Toner", routine: "pm", ingredients: ["lactic", "pha", "glycerin"], prefs: ["Normal", "Oily", "Combination"], price: 24, fragranceFree: true, vegan: true, crueltyFree: true, sponsored: false, image: 4 },
  { id: "p6", brand: "lumen", name: "Night Renew Retinal 0.05%", category: "Serum", routine: "pm", ingredients: ["retinal", "peptides", "squalane"], prefs: ["Normal", "Dry", "Combination"], price: 48, fragranceFree: true, vegan: true, crueltyFree: true, sponsored: false, image: 0 },
  { id: "p7", brand: "oura", name: "Calm Cica Gel Cleanser", category: "Cleanser", routine: "both", ingredients: ["cica", "glycerin"], prefs: ["Sensitive", "Normal", "Dry"], price: 16, fragranceFree: true, vegan: true, crueltyFree: true, sponsored: false, image: 2 },
  { id: "p8", brand: "kindred", name: "Clear Day BHA Wash", category: "Cleanser", routine: "pm", ingredients: ["bha", "niacinamide"], prefs: ["Oily", "Combination"], price: 14, fragranceFree: true, vegan: true, crueltyFree: true, sponsored: false, image: 2 },
  { id: "p9", brand: "nordic", name: "Daily Mineral Veil SPF 50", category: "Sunscreen", routine: "am", ingredients: ["zinc", "niacinamide", "vite"], prefs: ["Sensitive", "Normal", "Dry", "Combination", "Oily"], price: 30, fragranceFree: true, vegan: true, crueltyFree: true, sponsored: false, image: 3 },
  { id: "p10", brand: "salt", name: "Even Tone Azelaic Serum", category: "Serum", routine: "pm", ingredients: ["azelaic", "tranexamic", "niacinamide"], prefs: ["Combination", "Oily", "Sensitive"], price: 36, fragranceFree: true, vegan: true, crueltyFree: true, sponsored: false, image: 0 },
  { id: "p11", brand: "lumen", name: "Peptide Lift Eye Cream", category: "Eye care", routine: "both", ingredients: ["peptides", "ha", "bakuchiol"], prefs: ["Normal", "Dry", "Sensitive"], price: 38, fragranceFree: true, vegan: true, crueltyFree: true, sponsored: false, image: 5 },
  { id: "p12", brand: "oura", name: "Velvet Squalane Oil-Cream", category: "Moisturiser", routine: "pm", ingredients: ["squalane", "ceramides", "bakuchiol"], prefs: ["Dry", "Normal"], price: 44, fragranceFree: false, vegan: true, crueltyFree: true, sponsored: true, image: 1 },
  { id: "p13", brand: "kindred", name: "Weightless Gel Moisturiser", category: "Moisturiser", routine: "am", ingredients: ["glycerin", "niacinamide", "ha"], prefs: ["Oily", "Combination"], price: 22, fragranceFree: true, vegan: true, crueltyFree: true, sponsored: false, image: 1 },
  { id: "p14", brand: "nordic", name: "Glow Tonic PHA Mist", category: "Toner", routine: "am", ingredients: ["pha", "glycerin", "cica"], prefs: ["Sensitive", "Normal", "Dry"], price: 21, fragranceFree: true, vegan: true, crueltyFree: true, sponsored: false, image: 4 },
];

/**
 * Ingredient-led matching: each ingredient contributes support for the signals
 * it targets, weighted by how much each signal needs support (100 - score).
 */
export function matchProducts(signals: Partial<Record<SignalKey, number>> | null) {
  return PRODUCTS.map((p) => {
    if (!signals) return { product: p, match: 0, reasons: [] as SignalKey[] };
    let support = 0;
    const reasons = new Set<SignalKey>();
    for (const ingId of p.ingredients) {
      const ing = INGREDIENT_MAP[ingId];
      for (const s of ing.supports) {
        const score = signals[s];
        if (score === undefined) continue;
        const need = Math.max(0, 100 - score);
        support += need;
        if (score < 72) reasons.add(s);
      }
    }
    const match = Math.min(98, Math.round(40 + support / 6));
    return { product: p, match, reasons: [...reasons] };
  }).sort((a, b) => b.match - a.match);
}
