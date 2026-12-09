import { z } from "zod";
import query from "./shopify-variants.graphql?raw";
import storefrontQuery from "./shopify-storefront.graphql?raw";

const markets = {
  UK: { id: "A1F83G8C2ARO7P", region: "eu", domain: "amazon.co.uk" },
  US: { id: "ATVPDKIKX0DER", region: "na", domain: "amazon.com" },
  CA: { id: "A2EUQ1WTGCTBG2", region: "na", domain: "amazon.ca" },
  DE: { id: "A1PA6795UKMFR9", region: "eu", domain: "amazon.de" },
  FR: { id: "A13V1IB3VIYZZH", region: "eu", domain: "amazon.fr" },
  IT: { id: "APJ6JRA9NG5V4", region: "eu", domain: "amazon.it" },
  ES: { id: "A1RKKUPIHCS9HS", region: "eu", domain: "amazon.es" },
  AU: { id: "A39IBJ37TRP1C6", region: "fe", domain: "amazon.com.au" },
} as const;
const credential = z.string().trim().min(1).max(4096);
export const feedConnection = z.discriminatedUnion("provider", [
  z.object({
    provider: z.literal("shopify"),
    shop: z.string().regex(/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/),
    credential: z
      .union([
        z.object({ accessToken: credential }),
        z.object({ clientId: credential, clientSecret: credential }),
      ])
      .optional(),
  }),
  z.object({
    provider: z.literal("amazon"),
    marketplace: z.enum(["UK", "US", "CA", "DE", "FR", "IT", "ES", "AU"]),
    sellerId: z.string().regex(/^[A-Z0-9]{1,30}$/),
    clientId: credential,
    clientSecret: credential,
    refreshToken: credential,
    stockMode: z.enum(["merchant", "fba", "both"]).default("merchant"),
  }),
]);

export type FeedConnection = z.infer<typeof feedConnection>;
export type FeedListing = {
  sku: string;
  title: string;
  quantity: number | null;
  available_for_sale?: boolean;
  retailer_url: string;
  price_minor: number | null;
  currency: string | null;
};

const tokenSchema = z.object({ access_token: credential });
const quantity = z.number().int().min(-2147483648).max(2147483647);
const currencies = new Set(["GBP", "USD", "EUR", "CAD", "AUD"]);
const pageInfo = z.object({ hasNextPage: z.boolean(), endCursor: z.string().nullable() });
const shopPage = z.object({
  errors: z.array(z.unknown()).optional(),
  data: z
    .object({
      shop: z.object({ currencyCode: z.string() }),
      productVariants: z.object({
        pageInfo,
        nodes: z.array(
          z.object({
            id: z.string().regex(/^gid:\/\/shopify\/ProductVariant\/\d+$/),
            sku: z.string().nullable(),
            displayName: z.string(),
            price: z.string(),
            availableForSale: z.boolean(),
            sellableOnlineQuantity: quantity,
            inventoryItem: z.object({ tracked: z.boolean() }),
            product: z.object({ status: z.string(), onlineStoreUrl: z.string().nullable() }),
          }),
        ),
      }),
    })
    .optional(),
});
const storefrontPage = z.object({
  errors: z.array(z.unknown()).optional(),
  data: z
    .object({
      products: z.object({
        pageInfo,
        nodes: z.array(
          z.object({
            title: z.string(),
            onlineStoreUrl: z.string().nullable(),
            variants: z.object({
              pageInfo: z.object({ hasNextPage: z.boolean() }),
              nodes: z.array(
                z.object({
                  id: z.string().regex(/^gid:\/\/shopify\/ProductVariant\/\d+$/),
                  title: z.string(),
                  sku: z.string().nullable(),
                  availableForSale: z.boolean(),
                  currentlyNotInStock: z.boolean(),
                  price: z.object({ amount: z.string(), currencyCode: z.string() }),
                }),
              ),
            }),
          }),
        ),
      }),
    })
    .optional(),
});
const amazonListings = z.object({
  pagination: z.object({ nextToken: z.string().optional() }).optional(),
  items: z.array(
    z.object({
      sku: z.string(),
      summaries: z
        .array(
          z.object({
            marketplaceId: z.string(),
            asin: z.string().optional(),
            itemName: z.string().optional(),
            status: z.array(z.string()).optional(),
          }),
        )
        .optional(),
      fulfillmentAvailability: z
        .array(
          z.object({
            fulfillmentChannelCode: z.string(),
            quantity: quantity.optional(),
          }),
        )
        .optional(),
    }),
  ),
});
const amazonFba = z.object({
  pagination: z.object({ nextToken: z.string().optional() }).optional(),
  payload: z.object({
    inventorySummaries: z.array(
      z.object({
        sellerSku: z.string(),
        inventoryDetails: z.object({ fulfillableQuantity: quantity }).optional(),
      }),
    ),
  }),
});

async function request(url: string | URL, label: string, init: RequestInit, send: typeof fetch) {
  const response = await send(url, {
    ...init,
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`${label} returned HTTP ${response.status}.`);
  return response.json();
}

function nextCursor(cursor: string | null | undefined, seen: Set<string>) {
  if (!cursor || seen.has(cursor)) throw new Error("The partner returned incomplete pagination.");
  seen.add(cursor);
  return cursor;
}

function httpsUrl(candidate: string | null) {
  if (!candidate || candidate.length > 2000 || /[\s]/.test(candidate)) return null;
  try {
    const url = new URL(candidate);
    return url.protocol === "https:" && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

function priceMinor(value: string) {
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(value)) return null;
  const minor = Math.round(Number(value) * 100);
  return minor <= 2147483647 ? minor : null;
}

async function readPublicShopify(shop: string, send: typeof fetch) {
  const results: FeedListing[] = [];
  const seen = new Set<string>();
  let after: string | null = null;
  for (let page = 0; page < 20; page++) {
    const { data, errors } = storefrontPage.parse(
      await request(
        `https://${shop}/api/2026-10/graphql.json`,
        "Shopify storefront sync",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: storefrontQuery, variables: { after } }),
        },
        send,
      ),
    );
    if (!data || errors?.length) throw new Error("Shopify could not provide the public catalogue.");
    for (const product of data.products.nodes) {
      if (product.variants.pageInfo.hasNextPage) {
        throw new Error(
          "Shopify returned more than 30 variants for a product. No partial snapshot was saved.",
        );
      }
      if (!product.onlineStoreUrl) continue;
      for (const variant of product.variants.nodes) {
        const id = variant.id.slice(variant.id.lastIndexOf("/") + 1);
        const url = httpsUrl(product.onlineStoreUrl);
        if (!url) continue;
        url.searchParams.set("variant", id);
        const currency = currencies.has(variant.price.currencyCode)
          ? variant.price.currencyCode
          : null;
        results.push({
          sku: variant.sku?.trim() || `shopify-variant:${id}`,
          title:
            variant.title === "Default Title"
              ? product.title
              : `${product.title} — ${variant.title}`,
          quantity: null,
          available_for_sale: variant.availableForSale && !variant.currentlyNotInStock,
          retailer_url: url.href,
          currency,
          price_minor: currency ? priceMinor(variant.price.amount) : null,
        });
      }
    }
    if (results.length > 2000) throw new Error("Shopify returned more than 2,000 variants.");
    if (!data.products.pageInfo.hasNextPage) return results;
    after = nextCursor(data.products.pageInfo.endCursor, seen);
  }
  throw new Error("Shopify returned more than 320 public products.");
}

async function readShopify(
  connection: Extract<FeedConnection, { provider: "shopify" }>,
  send: typeof fetch,
) {
  const origin = `https://${connection.shop}`;
  const auth = connection.credential;
  if (!auth) return readPublicShopify(connection.shop, send);
  const token =
    "accessToken" in auth
      ? auth.accessToken
      : tokenSchema.parse(
          await request(
            `${origin}/admin/oauth/access_token`,
            "Shopify authentication",
            {
              method: "POST",
              body: new URLSearchParams({
                grant_type: "client_credentials",
                client_id: auth.clientId,
                client_secret: auth.clientSecret,
              }),
            },
            send,
          ),
        ).access_token;
  const results: FeedListing[] = [];
  const seen = new Set<string>();
  let after: string | null = null;
  for (let page = 0; page < 20; page++) {
    const { data, errors } = shopPage.parse(
      await request(
        `${origin}/admin/api/2026-10/graphql.json`,
        "Shopify listing sync",
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Shopify-Access-Token": token },
          body: JSON.stringify({ query, variables: { after } }),
        },
        send,
      ),
    );
    if (!data || errors?.length)
      throw new Error("Shopify could not provide products and online inventory.");
    const currency = currencies.has(data.shop.currencyCode) ? data.shop.currencyCode : null;
    for (const item of data.productVariants.nodes) {
      const variantId = item.id.slice(item.id.lastIndexOf("/") + 1);
      const sku = item.sku?.trim() || `shopify-variant:${variantId}`;
      const address = httpsUrl(item.product.onlineStoreUrl);
      address?.searchParams.set("variant", variantId);
      const sellable =
        address &&
        item.product.status === "ACTIVE" &&
        item.availableForSale &&
        item.inventoryItem.tracked;
      results.push({
        sku,
        title: item.displayName,
        quantity: sellable ? Math.max(0, item.sellableOnlineQuantity) : 0,
        retailer_url: address?.href ?? "",
        price_minor: currency ? priceMinor(item.price) : null,
        currency,
      });
    }
    if (!data.productVariants.pageInfo.hasNextPage) return results;
    after = nextCursor(data.productVariants.pageInfo.endCursor, seen);
  }
  throw new Error("The Shopify feed exceeds the supported snapshot size of 2,000 variants.");
}

async function readFba(
  origin: string,
  marketplaceId: string,
  headers: HeadersInit,
  send: typeof fetch,
) {
  const endpoint = new URL("/fba/inventory/v1/summaries", origin);
  endpoint.search = new URLSearchParams({
    details: "true",
    granularityType: "Marketplace",
    granularityId: marketplaceId,
    marketplaceIds: marketplaceId,
  }).toString();
  const stock = new Map<string, number>();
  const seen = new Set<string>();
  for (let page = 0; page < 20; page++) {
    const result = amazonFba.parse(
      await request(endpoint, "Amazon FBA inventory sync", { headers }, send),
    );
    for (const item of result.payload.inventorySummaries) {
      stock.set(item.sellerSku, Math.max(0, item.inventoryDetails?.fulfillableQuantity ?? 0));
    }
    if (!result.pagination?.nextToken) return stock;
    endpoint.searchParams.set("nextToken", nextCursor(result.pagination.nextToken, seen));
  }
  throw new Error("The Amazon FBA feed exceeds the supported snapshot size.");
}

async function readAmazon(
  connection: Extract<FeedConnection, { provider: "amazon" }>,
  send: typeof fetch,
) {
  const market = markets[connection.marketplace];
  const origin = `https://sellingpartnerapi-${market.region}.amazon.com`;
  const token = tokenSchema.parse(
    await request(
      "https://api.amazon.com/auth/o2/token",
      "Amazon authentication",
      {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "refresh_token",
          client_id: connection.clientId,
          client_secret: connection.clientSecret,
          refresh_token: connection.refreshToken,
        }),
      },
      send,
    ),
  ).access_token;
  const headers = { "x-amz-access-token": token, "User-Agent": "SkinGrad/1.0" };
  const fba =
    connection.stockMode === "merchant"
      ? new Map<string, number>()
      : await readFba(origin, market.id, headers, send);
  const endpoint = new URL(`/listings/2021-08-01/items/${connection.sellerId}`, origin);
  endpoint.search = new URLSearchParams({
    marketplaceIds: market.id,
    includedData: "summaries,fulfillmentAvailability",
    pageSize: "20",
  }).toString();
  const results: FeedListing[] = [];
  const seen = new Set<string>();
  for (let page = 0; page < 20; page++) {
    const result = amazonListings.parse(
      await request(endpoint, "Amazon listings sync", { headers }, send),
    );
    for (const item of result.items) {
      const summary = item.summaries?.find((entry) => entry.marketplaceId === market.id);
      const asin = summary?.asin;
      const url =
        asin && /^[A-Z0-9]{10}$/.test(asin) ? `https://www.${market.domain}/dp/${asin}` : "";
      const merchant =
        item.fulfillmentAvailability?.find((entry) => entry.fulfillmentChannelCode === "DEFAULT")
          ?.quantity ?? 0;
      const stock =
        (connection.stockMode === "fba" ? 0 : Math.max(merchant, 0)) + (fba.get(item.sku) ?? 0);
      results.push({
        sku: item.sku,
        title: summary?.itemName ?? item.sku,
        quantity: url && summary?.status?.includes("BUYABLE") ? Math.min(stock, 2147483647) : 0,
        retailer_url: url,
        price_minor: null,
        currency: null,
      });
    }
    if (!result.pagination?.nextToken) return results;
    endpoint.searchParams.set("pageToken", nextCursor(result.pagination.nextToken, seen));
  }
  throw new Error("The Amazon listings feed exceeds the supported snapshot size of 400 listings.");
}

export async function loadPartnerListings(connection: FeedConnection, send: typeof fetch = fetch) {
  const rows =
    connection.provider === "shopify"
      ? await readShopify(connection, send)
      : await readAmazon(connection, send);
  const unique = new Map<string, FeedListing>();
  const duplicated = new Set<string>();
  for (const row of rows) {
    if (!row.sku || row.sku !== row.sku.trim() || row.sku.length > 100) continue;
    if (unique.has(row.sku)) duplicated.add(row.sku);
    unique.set(row.sku, { ...row, title: row.title.trim().slice(0, 200) || row.sku });
  }
  for (const sku of duplicated) unique.delete(sku);
  return { rows: [...unique.values()], duplicates: duplicated.size };
}
