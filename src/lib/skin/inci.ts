import type { Tables } from "@/integrations/supabase/types";
import type { SkinPref } from "./catalog";
import { SIGNALS, type SignalKey } from "./signals";

export type InciProduct = Tables<"inci_products">;

export const PRODUCT_KINDS = [
  "Cleanser",
  "Toner",
  "Serum",
  "Moisturiser",
  "Sunscreen",
  "Eye care",
  "Oil or balm",
] as const;
export const SKIN_TYPES: readonly SkinPref[] = [
  "Dry",
  "Oily",
  "Combination",
  "Sensitive",
  "Normal",
];

const TYPE_PRIORITIES: Record<SkinPref, Partial<Record<SignalKey, number>>> = {
  Dry: { hydration: 2 },
  Oily: { oilBalance: 2, pores: 1 },
  Combination: { oilBalance: 1.5, hydration: 1.5 },
  Sensitive: { hydration: 2 },
  Normal: { hydration: 1 },
};

interface IngredientRule {
  names: readonly string[];
  role: string;
  targets: readonly SignalKey[];
}

const MATCH_RULES: IngredientRule[] = [
  {
    names: ["glycerin", "glycerol", "sodium pca", "betaine"],
    role: "Humectant that helps hold moisture at the skin surface.",
    targets: ["hydration"],
  },
  {
    names: [
      "sodium hyaluronate",
      "hyaluronic acid",
      "hydrolyzed hyaluronic acid",
      "sodium acetylated hyaluronate",
    ],
    role: "Water-binding ingredient used for surface hydration.",
    targets: ["hydration"],
  },
  {
    names: ["ceramide np", "ceramide ap", "ceramide eop", "ceramide ng", "ceramide ns"],
    role: "A skin-barrier lipid used in moisturising formulations.",
    targets: ["hydration"],
  },
  {
    names: ["squalane"],
    role: "Emollient that helps soften skin and support moisture retention.",
    targets: ["hydration"],
  },
  {
    names: ["petrolatum", "dimethicone"],
    role: "Helps reduce moisture loss from the skin surface.",
    targets: ["hydration"],
  },
  {
    names: ["panthenol"],
    role: "Skin-conditioning ingredient that supports surface hydration.",
    targets: ["hydration"],
  },
  {
    names: ["niacinamide"],
    role: "Used in cosmetic formulas for visible shine, texture and uneven-looking tone.",
    targets: ["oilBalance", "texture", "tone"],
  },
  {
    names: ["zinc pca"],
    role: "Used in cosmetics formulated for oily-looking skin.",
    targets: ["oilBalance"],
  },
  {
    names: ["ascorbic acid"],
    role: "Antioxidant used in formulas for dullness and uneven-looking tone.",
    targets: ["radiance", "tone"],
  },
];

const FRAGRANCE_NAMES = new Set(["parfum", "fragrance", "aroma", "perfume"]);

function normaliseName(label: string) {
  return label
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function splitInci(label: string): string[] {
  const ingredients: string[] = [];
  let depth = 0;
  let start = 0;

  for (let i = 0; i < label.length; i++) {
    const character = label[i];
    if (character === "(") depth++;
    if (character === ")") depth = Math.max(0, depth - 1);
    const numericComma =
      character === "," && /\d/.test(label[i - 1] ?? "") && /\d/.test(label[i + 1] ?? "");
    if (
      depth === 0 &&
      !numericComma &&
      (character === "," || character === ";" || character === "\n")
    ) {
      ingredients.push(label.slice(start, i).trim());
      start = i + 1;
    }
  }

  ingredients.push(label.slice(start).trim().replace(/\.$/, ""));
  return ingredients.filter(Boolean);
}

export function inciPriorities(
  signals: Partial<Record<SignalKey, number>> | undefined,
  skinType: SkinPref | undefined,
) {
  const typeWeights = skinType ? TYPE_PRIORITIES[skinType] : {};
  return Object.fromEntries(
    SIGNALS.flatMap(({ key }) => {
      const measured = signals?.[key];
      const need =
        measured !== undefined && Number.isFinite(measured)
          ? Math.max(0, (80 - Math.max(0, Math.min(100, measured))) / 20)
          : 0;
      const weight = need + (typeWeights[key] ?? 0);
      return weight > 0 ? [[key, weight]] : [];
    }),
  ) as Partial<Record<SignalKey, number>>;
}

export function rankInciProducts(
  products: readonly InciProduct[],
  priorities: Partial<Record<SignalKey, number>>,
  skinType: SkinPref | undefined,
) {
  return products
    .flatMap((product) => {
      const labels = [
        ...new Map(splitInci(product.inci).map((name) => [normaliseName(name), name])),
      ];
      const reasons = MATCH_RULES.flatMap(({ names, role, targets }) => {
        const label = labels.find(([normalised]) => names.includes(normalised))?.[1];
        const matches = targets.filter((signal) => priorities[signal]);
        return label && matches.length ? [{ label, role, matches }] : [];
      });
      const covered = new Set(reasons.flatMap(({ matches }) => matches));
      const support = [...covered].reduce((total, key) => total + (priorities[key] ?? 0), 0);
      if (!support) return [];
      const fragrance =
        skinType === "Sensitive" && labels.some(([name]) => FRAGRANCE_NAMES.has(name));
      const score = support * (product.format === "rinse-off" ? 0.6 : 1) * (fragrance ? 0.4 : 1);
      return [{ product, reasons, fragrance, score }];
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(a.fragrance) - Number(b.fragrance) ||
        a.product.name.localeCompare(b.product.name),
    );
}

export function inciSourceUrl(value: string): string | undefined {
  try {
    const url = new URL(value.trim());
    if (url.protocol === "https:" && !url.username && !url.password) return url.href;
  } catch {
    return undefined;
  }
  return undefined;
}
