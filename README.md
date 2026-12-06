# SkinGrad

SkinGrad is a TanStack Start and React application for facial cosmetic estimates, account scan history and ingredient-led product matching.

## Run locally

Use Node.js 22 or later.

```sh
npm install
cp .env.example .env.local
npm run dev
```

For signed-in scans and the CMS, use a development backend with the application schema and set its URL and public publishable key in `.env.local`. Configure the local app URL as an allowed redirect in the development auth settings. Keep service-role credentials out of client variables. The homepage demonstration works without backend credentials.

Run `npm test` for unit tests and `npm run build` for the production build.

## Catalogue and scan modes

- Use **Ingredient catalogue** in the CMS to manage published ingredient lists and **Partners** to manage partner offers and stock imports.
- The catalogue and routine demonstration use the sample product data in `src/lib/skin/catalog.ts`.
- Real scans estimate visible texture, tone and sheen on-device from standard-light photos. The homepage demonstration labels illustrative spectral modes. Specialised hardware is required for actual UV, Wood's light and polarised captures. Keep measured reports and demonstration data separate.
