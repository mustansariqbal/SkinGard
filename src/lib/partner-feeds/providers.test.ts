import { describe, expect, it, vi } from "vitest";
import { feedConnection, loadPartnerListings } from "./providers.server";

const shopify = feedConnection.parse({
  provider: "shopify",
  shop: "example.myshopify.com",
  credential: { accessToken: "test" },
});
const amazon = feedConnection.parse({
  provider: "amazon",
  marketplace: "UK",
  sellerId: "A123",
  clientId: "id",
  clientSecret: "secret",
  refreshToken: "refresh",
  stockMode: "both",
});

const sellable = {
  id: "gid://shopify/ProductVariant/123",
  sku: "SKU-1",
  displayName: "Barrier cream",
  availableForSale: true,
  inventoryItem: { tracked: true },
  sellableOnlineQuantity: 7,
  price: "14.90",
  product: { status: "ACTIVE", onlineStoreUrl: "https://example.test/products/barrier" },
};
function shopPage(nodes: object[], next: string | null) {
  return Response.json({
    data: {
      shop: { currencyCode: "GBP" },
      productVariants: { nodes, pageInfo: { hasNextPage: next !== null, endCursor: next } },
    },
  });
}

describe("partner inventory providers", () => {
  it("follows Shopify pages and only counts tracked online stock for active listings", async () => {
    const send = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(shopPage([sellable], "page-2"))
      .mockResolvedValueOnce(
        shopPage(
          [
            { ...sellable, sku: "UNTRACKED", inventoryItem: { tracked: false } },
            { ...sellable, sku: "BACKORDER", sellableOnlineQuantity: -3 },
            { ...sellable, sku: "DRAFT", product: { ...sellable.product, status: "DRAFT" } },
            { ...sellable, sku: "HIDDEN", product: { ...sellable.product, onlineStoreUrl: null } },
          ],
          null,
        ),
      );
    const snapshot = await loadPartnerListings(shopify, send);
    expect(snapshot.rows.map((row) => row.quantity)).toEqual([7, 0, 0, 0, 0]);
    expect(snapshot.rows[0]).toMatchObject({
      retailer_url: "https://example.test/products/barrier?variant=123",
      currency: "GBP",
      price_minor: 1490,
    });
    expect(JSON.parse(String(send.mock.calls[1][1]?.body)).variables).toEqual({ after: "page-2" });
  });

  it("uses the Shopify variant ID to link listings without a merchant SKU", async () => {
    const send = vi.fn<typeof fetch>().mockResolvedValueOnce(
      shopPage(
        [
          { ...sellable, sku: null },
          {
            ...sellable,
            id: "gid://shopify/ProductVariant/234",
            sku: "",
            product: { ...sellable.product, status: "UNLISTED" },
          },
        ],
        null,
      ),
    );
    const snapshot = await loadPartnerListings(shopify, send);
    expect(snapshot.rows.map(({ sku, quantity }) => [sku, quantity])).toEqual([
      ["shopify-variant:123", 7],
      ["shopify-variant:234", 0],
    ]);
  });

  it("fetches public Shopify listings without a merchant token or invented quantities", async () => {
    const publicShop = feedConnection.parse({ provider: "shopify", shop: "example.myshopify.com" });
    const variant = {
      id: "gid://shopify/ProductVariant/123",
      sku: "",
      title: "100 ml",
      availableForSale: true,
      currentlyNotInStock: false,
      price: { amount: "12.50", currencyCode: "GBP" },
    };
    const send = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        data: {
          products: {
            pageInfo: { hasNextPage: false, endCursor: null },
            nodes: [
              {
                title: "Oil",
                onlineStoreUrl: "https://example.test/products/oil",
                variants: {
                  pageInfo: { hasNextPage: false },
                  nodes: [
                    variant,
                    {
                      ...variant,
                      id: "gid://shopify/ProductVariant/456",
                      currentlyNotInStock: true,
                    },
                  ],
                },
              },
            ],
          },
        },
      }),
    );
    const { rows } = await loadPartnerListings(publicShop, send);
    expect(rows[0]).toMatchObject({
      sku: "shopify-variant:123",
      quantity: null,
      available_for_sale: true,
      price_minor: 1250,
    });
    expect(rows[1]).toMatchObject({ quantity: null, available_for_sale: false });
    expect(
      new Headers(send.mock.calls[0][1]?.headers).has("x-shopify-storefront-access-token"),
    ).toBe(false);
    expect(new Headers(send.mock.calls[0][1]?.headers).has("x-shopify-access-token")).toBe(false);
  });

  it("excludes duplicate SKUs and rejects partial provider results", async () => {
    const send = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        shopPage([sellable, { ...sellable, id: "gid://shopify/ProductVariant/321" }], null),
      );
    await expect(loadPartnerListings(shopify, send)).resolves.toEqual({ rows: [], duplicates: 1 });
    send
      .mockResolvedValueOnce(shopPage([sellable], "p2"))
      .mockResolvedValueOnce(Response.json({ errors: [{ message: "forbidden" }] }));
    await expect(loadPartnerListings(shopify, send)).rejects.toThrow(/could not provide/);
  });

  it("uses the Amazon marketplace, combining live merchant and fulfilable FBA stock only when buyable", async () => {
    const send = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ access_token: "lwa" }))
      .mockResolvedValueOnce(
        Response.json({
          payload: {
            inventorySummaries: [
              { sellerSku: "SKU-1", inventoryDetails: { fulfillableQuantity: 8 } },
            ],
          },
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          items: [
            {
              sku: "SKU-1",
              summaries: [
                {
                  marketplaceId: "A1F83G8C2ARO7P",
                  asin: "B01TEST234",
                  itemName: "Cream",
                  status: ["BUYABLE"],
                },
              ],
              fulfillmentAvailability: [
                { fulfillmentChannelCode: "DEFAULT", quantity: 2 },
                { fulfillmentChannelCode: "AMAZON_EU", quantity: 500 },
              ],
            },
            {
              sku: "SKU-2",
              summaries: [
                { marketplaceId: "A1F83G8C2ARO7P", asin: "B01TEST235", status: ["DISCOVERABLE"] },
              ],
              fulfillmentAvailability: [{ fulfillmentChannelCode: "DEFAULT", quantity: 4 }],
            },
          ],
        }),
      );
    const snapshot = await loadPartnerListings(amazon, send);
    expect(snapshot.rows.map(({ quantity }) => quantity)).toEqual([10, 0]);
    expect(snapshot.rows[0].retailer_url).toBe("https://www.amazon.co.uk/dp/B01TEST234");
    expect(String(send.mock.calls[2][0])).toContain("sellingpartnerapi-eu.amazon.com");
    expect(String(send.mock.calls[1][0])).toContain("details=true");
  });

  it("restricts credential requests to the authorised platform domains", () => {
    expect(
      feedConnection.safeParse({
        provider: "shopify",
        shop: "example.myshopify.com.evil.test",
        credential: { accessToken: "test" },
      }).success,
    ).toBe(false);
    expect(
      feedConnection.safeParse({
        ...amazon,
        sellerId: "../unexpected",
      }).success,
    ).toBe(false);
  });
});
