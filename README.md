# SkinGrad

SkinGrad is a TanStack Start and React application for facial cosmetic estimates, account scan history and ingredient-led product matching.

## Run locally

Use Node.js 22 or later.

```sh
npm install
cp .env.example .env.local
npm run dev
```

Open `/demo` to try either sample portrait and build a routine. You can also load a front-facing photo for a browser-only estimate. In a standalone installation you can choose to save the resulting report to that browser. Account-based installations require sign-in to save actual scans.

For signed-in scans and the CMS, apply the repository's Drizzle migrations to a development backend and set its URL and public publishable key in `.env.local`. Configure the local app URL as an allowed redirect in the development auth settings. Apply `0010_cosmetic_research_and_routine_slots.sql` before releasing the research and catalogue settings to an existing database.

## Optional vision

`/api/analyze` is a TanStack Start server route. To enable optional vision estimates, set either `OPENAI_API_KEY` or `GEMINI_API_KEY` in the server environment. Set `OPENAI_VISION_MODEL` or `GEMINI_VISION_MODEL` to override the defaults in `.env.example`. Keep keys out of client-prefixed variables, and configure rate limits for this endpoint before enabling billable traffic.

Only a signed-in user's explicit per-scan opt-in sends the final cropped JPEG and RGB image metrics to the named provider. The response is validated against the twelve-signal cosmetic schema. A model can decline an unsupported grade. On-device RGB estimates and skin-type evidence remain the fallback without a service key or during a provider failure. Example scores stay out of personal reports.

Run `npm test` for unit tests and `npm run build` for the production build.

## Catalogue and scan modes

- Use **Ingredient catalogue** in the CMS to manage products, full INCI lists and morning/evening availability. Published products feed the recommendation page and its routine builder. Use **Partners** to manage partner offers and stock imports.
- Edit the sample catalogue in `src/lib/skin/catalog.ts` and the demonstration scores in `src/lib/skin/spectrum.ts`. Sample routines are session-only and can be copied or downloaded.
- `src/lib/skinVision.ts` computes exposure, sharpness, uneven lighting and glare estimates, then derives visible colour, texture and shine contrast across five facial zones. A verified standard-light face can receive twelve deterministic appearance grades without a model key.
- The canvas lens views are software simulations from the same RGB photo. Specialised hardware is required for actual UV, Wood's light and polarised captures. These views do not measure pigment depth, moisture, sebum or medical conditions. Demo mode can display simulated views for uploads that do not pass the checks for saved reports.
- **My scans** allows account holders to delete reports and opt in to contributing future texture and tone scores to grouped research counts. The aggregation table has no user IDs, photos, individual scores or timestamps.

## Automatic partner inventory

Apply `drizzle/migrations/0011_partner_feeds.sql` to the same database serving the live CMS.
The Cloudflare Worker runs a cron every 15 minutes, rotating among up to four configured partners.
Apply `drizzle/migrations/0012_partner_stock_writer.sql` to the same database. Generate a 32-byte
random token as lowercase hex (`openssl rand -hex 32`) and store it as the encrypted Cloudflare
secret `PARTNER_STOCK_WRITER_TOKEN`. Put only its SHA-256 digest in the private
`partner_stock_internal.allowed_writers` table, with a separate row for each approved partner ID
and provider. The database function checks this credential and writes only to the existing stock
snapshot procedure. Use the existing publishable database key and URL on the Worker, and store
`PARTNER_FEED_CONNECTIONS` as a Worker secret. Use the ID shown in
**CMS → Partners → Integrations** as each JSON key. Never store these values in the repository or
use a Vite-prefixed name.

Example structure with placeholders:

```json
{
  "11111111-1111-4111-8111-111111111111": {
    "provider": "shopify",
    "shop": "your-store.myshopify.com",
    "credential": { "clientId": "APP_CLIENT_ID", "clientSecret": "APP_CLIENT_SECRET" }
  },
  "22222222-2222-4222-8222-222222222222": {
    "provider": "amazon",
    "marketplace": "UK",
    "sellerId": "SELLER_ID",
    "clientId": "LWA_CLIENT_ID",
    "clientSecret": "LWA_CLIENT_SECRET",
    "refreshToken": "AUTHORISED_REFRESH_TOKEN",
    "stockMode": "merchant"
  }
}
```

- For public Shopify shops, supply only `"provider": "shopify"` and the store's `shop` domain.
  This uses tokenless Storefront API access in the UK and stores orderability separately from a
  physical quantity. Backordered variants are excluded. The public storefront migration is required
  for these offers. A listing needs a verified INCI match just like an authenticated feed.
- Shopify stock counts need an installed read-only app with `read_products` and `read_inventory`. Client
  credentials work when the app and store belong to the same organisation. Alternatively, supply
  `"credential": { "accessToken": "OFFLINE_ADMIN_API_TOKEN" }` for an authorised store with a
  non-expiring token. Shopify stock comes from sellable online inventory for tracked, active variants.
  When a variant has no merchant SKU, SkinGrad uses its Shopify variant ID for the INCI link.
- Amazon needs a Selling Partner API app authorised by the seller for the selected marketplace.
  The supported marketplace codes are UK, US, CA, DE, FR, IT, ES, and AU. Use `merchant` for
  merchant-fulfilled stock, `fba` for fulfilable FBA stock, or `both` for both pools. FBA stock
  requires access to the FBA Inventory API. Amazon prices are omitted.
- Activate the partner, select **Sync now**, then link relevant SKUs to the exact published INCI
  product in Integrations. The next complete sync verifies stock. A product needs an active partner,
  an enabled listing, a retailer URL, positive verified stock, a published INCI label, and ingredient
  support for the selected scan to appear as a retailer offer in recommendations.
- A partial or rejected snapshot leaves the last successful quantities intact. Offers disappear after
  two hours without a successful refresh. Oversized snapshots fail with an error in the CMS
  (2,000 Shopify variants or 400 Amazon listings per connection); no partial inventory is applied.
