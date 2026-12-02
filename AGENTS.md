<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## SkinGrad architecture
- Informational pages share a reading layout and leaf metadata helper; keep legal content separate from product workflows for clear navigation.
- Professional content and the demo form live exclusively on `/professionals`; homepage phone previews use presentation-only sample state so they do not create real scans.
- The homepage ingredient explorer uses the shared catalogue and isolates presentation-only sample states; real analysis remains behind the provider boundary.
- Skin analysis goes through `getAnalysisProvider()` in src/lib/skin/analysis.ts; swap the simulated provider for a real API there so UI stays unchanged.
- Product matching runs client-side from src/lib/skin/catalog.ts, which mirrors the seeded products/brands/ingredients tables; keep ids in sync.
- Signed-in scans live in the `scans` table; guest scans stay in localStorage (src/lib/skin/store.ts), merged by src/lib/skin/history.ts.
- Anonymised insights are written to `scan_insights` only when the profile has `insights_consent`; never store images or user ids there.
- Demo requests insert via a server function with the admin client because anonymous visitors have no insert grant.
- Signals are optional in stored analysis records; missing historical values remain unmeasured rather than receiving invented defaults.
- Shared spectral overlays are illustrative presentation layers, not captured findings; specialist modes must identify hardware requirements.
- Routine and white-label customisation previews remain session-only so experimentation does not modify business or client data.
