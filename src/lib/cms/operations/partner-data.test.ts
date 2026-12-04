import { describe, expect, it } from "vitest";
import { INVENTORY_COLUMNS, ORDER_COLUMNS, parsePartnerImport } from "./partner-data";

const catalogueId = "12515900-1234-4000-8200-235804876543";
const userId = "52415900-1234-4000-8200-235804876543";

describe("partner CSV integration", () => {
  it("preserves quoted SKUs and distinguishes unknown stock from out of stock", () => {
    const header = INVENTORY_COLUMNS.join(",");
    const file = `\uFEFF${header}\r\n"SK,1",${catalogueId},,1299,GBP,https://example.test/p,false\r\nSK-2,${catalogueId},0,,EUR,,false`;
    expect(parsePartnerImport(file, "inventory")).toMatchObject([
      { sku: "SK,1", quantity: null, price_minor: 1299, listed: false },
      { sku: "SK-2", quantity: 0, price_minor: null, retailer_url: "" },
    ]);
  });

  it("rejects duplicated order lines even when their SKUs differ", () => {
    const header = ORDER_COLUMNS.join(",");
    const fields = "order-1,line-1,2026-12-04T10:00:00Z,1,1500,GBP,paid";
    expect(() =>
      parsePartnerImport(
        `${header}\n${userId},SKU-1,${fields}\n${userId},SKU-2,${fields}`,
        "orders",
      ),
    ).toThrow("repeats a SKU or order line");
  });

  it("rejects purchase rows without an explicit customer ID", () => {
    const header = ORDER_COLUMNS.join(",");
    expect(() =>
      parsePartnerImport(
        `${header}\n,SKU-1,order-1,line-1,2026-12-04T10:00:00Z,1,1500,GBP,paid`,
        "orders",
      ),
    ).toThrow("user_id");
  });
});
