# MFD #39 — Ship Startup

## Scope and base

- Repository: `lacruzwebdev/CommandGlass`; spec #37 and ticket #39 read in full.
- Own branch: `feat/mfd-visual-39`, created from `integration/mfd-visual-spec-37`.
- Before edits, both refs resolved to `8ff6a8d16cb98e59d42ec05d8674f0ec0f758fab`; ancestor check passed.
- Re-merged the integration branch before final checks: already up to date at that base.
- Changes are local to the left component, its stylesheet, its existing Playwright suite, and this note.

## Implementation

Engine is a binary native-action button with a vertical rocker. Rocker position comes only from observed engine power; missing observations leave a dashed neutral rocker. Power is a large polygonal native-action button beside it. Flight Ready uses its single existing action across the inset width. The two emergency covers share the bottom row and retain independent mount/unmount cancellation and the existing 1.5-second confirmation protocol.

Lucide pictograms, manufacturer theme variables, compact text/symbol observations, full accessible names, visible focus, unavailable-action badges and delivery errors are preserved. No input success manufactures a power observation.

## Automated verification

Confirmed seam from spec #37: full MFD UI with mocked HTTP catalog, telemetry and send endpoints.

- TDD red: new composition test failed because Ship Startup heading was absent before implementation.
- Final green: `CG_UI_PORT=4239 npm --prefix client run test:ui -- mfd-left.spec.ts` — **9 passed**.
- `npm --prefix client run typecheck` — passed.
- `npm --prefix client run build` — passed.
- On this Windows host commands used `npm.cmd`.

Coverage includes relative composition, 48px touch dimensions, native request IDs, Ship/Combat, missing/live/stale/recovered power, unavailable controls, focus and send errors, keyboard activation and Escape cancellation, both emergency confirmations, closing-cover cancellation, navigation cancellation and held-input release. Theme scenarios check both covers open at 2560×720 and 1707×720.

## Browser visual review

Playwright generated screenshots under `client/test-results/mfd-left-startup-visual-review-in-{Anvil,RSI}/` (local ignored artifacts). Each theme has closed, open, and `1707-open` screenshots. Inspected Anvil with covers open, RSI closed, and RSI at 1707 with covers open. The left panel retains the intended hierarchy, readable labels, distinct emergency controls and clear theme differences; all left-panel controls fit the viewport. Center/right screenshots show their base implementation because those tickets are developed independently.

The original reference image was not supplied to this subagent; implementation follows the parent's composition description. **Exact image fidelity remains pending parent comparison against the original.** Browser geometry and screenshots are **not physical validation**: Xeneon Edge touch accuracy and physical legibility remain pending.
