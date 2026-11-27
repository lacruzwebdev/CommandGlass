# Comercio / Mercado — #23

## Implementation

- Based on `integration/ui-review-18` at `e866657`; own branch `feat/ui-review-23`.
- Browser seam confirmed in #18: full application, isolated API responses and simulated live state.
- Edge-only view stylesheet: market, routes and selected commodity share three equal columns. Each is keyboard-focusable and independently scrollable. Selection resets the detail scroll, clears stale results and reports loading/errors with retry.
- Operational text 20–22px, secondary text 18px, controls at least 48px. Long names and prices wrap; lists do not resize neighboring panels. Short-height stress viewports reserve room for the shared context.
- Wallet, totals, purchases, shops, refinery and rewards retain the existing document sequence beneath the market. Wallet supports localized input and distinguishes validation failures, save failures and successful saves.
- No shared shell changes. Manufacturer tokens and semantic colors retained. Traditional non-Edge composition retained.

## Red → green evidence

1. Initial selection test failed: “Cheapest to buy” had viewport intersection ratio 0. Three-column market passes the same test.
2. Wallet tests failed in both languages: HTTP 503 incorrectly displayed a numeric-input validation message. Separate service-failure feedback now passes.
3. Commodity error test failed because no alert was rendered; explicit loading/error and clearing the previous detail now pass.
4. At 1707×480, the end of the detail panel was below the usable viewport. Reduced local panel height resolves this without shrinking text.

## Checks

- Full UI suite: **50 passed** before integration; **56 passed** after merging integration tip `b593da7`, Chromium, two workers, dedicated `CG_UI_PORT=4323`.
- `npm run typecheck`: passed (server and client).
- `npm run build`: passed.
- Trade matrix: 2560×720, 2048×576, 1707×480, non-Edge 1280×1000; RSI/Anvil × ES/EN, reduced motion. Long fixture lists (24 commodities, 20 detail terminals, 30 purchases), large amounts, keyboard focus/scroll, selection, save and failure paths.
- Visual inspection: selected detail remains beside market and routes; wallet explanation and localized saved amount readable. Inner lists deliberately scroll; the market does not hide its detail below the list.

## Screenshots

External evidence root: `C:\Users\Usuario\AppData\Local\Temp\opencode`.

- Before: `trade-23-before\trade-review-commodity-sel-929b2-eside-readable-market-lists\trade-initial.png` and `trade-selected.png`.
- After: corresponding files in `trade-23-after`.
- Matrix: `trade-23-after\trade-review-trade-remains-*\trade-{RSI,Anvil}-{es,en}.png`.
- Wallet: `trade-23-after\trade-review-wallet-saves-*\wallet-{es,en}.png`.
- Comparison uses the same 2560×720 viewport, RSI, English, fixed date and deterministic API data. Client dependencies were installed locally after a junction caused Vite font access errors; the retained before/after evidence uses correctly loaded fonts.

Physical Edge arm-distance reading and actual touch precision remain pending integrated validation #26. Stress sizes are browser checks, not Windows scaling certification.
