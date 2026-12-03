import { describe, expect, it } from "vitest";
import {
  inciPriorities,
  inciSourceUrl,
  rankInciProducts,
  splitInci,
  type InciProduct,
} from "./inci";

const base: InciProduct = {
  id: "product",
  name: "Product",
  brand: "Brand",
  kind: "Serum",
  format: "leave-on",
  market: "United Kingdom",
  inci: "Glycerin",
  source_url: "https://example.org/label",
  reviewed_on: "2026-12-03",
  status: "published",
  updated_at: "2026-12-03T00:00:00Z",
};

describe("INCI matching", () => {
  it("preserves numeric and parenthetical commas inside ingredient names", () => {
    expect(splitInci("Aqua (Water, Eau), 1,2-Hexanediol; Squalane.")).toEqual([
      "Aqua (Water, Eau)",
      "1,2-Hexanediol",
      "Squalane",
    ]);
  });

  it("uses only available scan signals or explicit preferences and counts an outcome once", () => {
    const priorities = inciPriorities({ hydration: 59, tone: 83 }, undefined);
    expect(Object.keys(priorities)).toEqual(["hydration"]);
    const [first, second] = rankInciProducts(
      [
        { ...base, name: "A", inci: "Glycerin, Sodium Hyaluronate, Squalane" },
        { ...base, name: "B" },
        { ...base, name: "Unmatched", inci: "Niacinamide" },
      ],
      priorities,
      undefined,
    );
    expect(first?.score).toBe(second?.score);
    expect(first?.reasons).toHaveLength(3);
  });

  it("ranks fragrance-listed and rinse-off alternatives below the matching leave-on choice for sensitive skin", () => {
    const products = [
      { ...base, name: "Fragrance", inci: "Glycerin, Parfum (Fragrance)" },
      { ...base, name: "Rinse", format: "rinse-off" },
      { ...base, name: "Leave" },
    ];
    const matches = rankInciProducts(products, inciPriorities(undefined, "Sensitive"), "Sensitive");
    expect(matches.map(({ product }) => product.name)).toEqual(["Leave", "Rinse", "Fragrance"]);
    expect(matches.at(-1)?.fragrance).toBe(true);
  });

  it("rejects executable or credential-bearing label links", () => {
    expect(inciSourceUrl("javascript:alert(1)")).toBeUndefined();
    expect(inciSourceUrl("https://user:password@example.org/label")).toBeUndefined();
    expect(inciSourceUrl("https://example.org/label")).toBe("https://example.org/label");
  });
});
