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
