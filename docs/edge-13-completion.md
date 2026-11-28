# #13 — Contracts: simultaneous objectives and context

## Implementation

- Based on `integration/edge-spec-5`, following the approved #10 measurements (2560×720 CSS, 100%).
- Three horizontal view-owned zones: active briefings, auxiliary context, history. Active briefings, statistics/by-type, factions and history scroll independently.
- Statistics and factions each retain a bounded area regardless of briefing length. The current objective precedes community/wiki intelligence so the next action is visible immediately.
- All existing briefing content, historical expansion, search, outcome/type filters, pagination, retry, source links and information remain available. No additional disclosure clicks or collapsed active briefings.
- Changes are confined to Contracts TSX/CSS and its existing UI fixture/tests. No shared shell, domain, API or transport changes.

## Automated evidence

Confirmed seam: complete UI through existing Playwright API fixtures; no real game calls.

- Red: the new dense-data test failed against the original view because the current objective had viewport intersection ratio 0.
- Green: `CG_UI_PORT=4513 npm run test:ui -- contracts-edge.spec.ts --workers=1` — **8 passed**.
- Additional strengthened independent-statistics scrolling assertion: targeted dense-data test — **1 passed**.
- `npm run typecheck` — passed (root and client).
- `npm run build` — passed.
- Dense fixture: four active long contracts, 24 objectives per contract, populated intelligence/community details, 12 factions and 75 history entries. Checks initial objective/statistics/faction/history visibility, horizontal geometry, fourth briefing access, last faction access, history pagination, independent statistics scrolling and absence of document horizontal overflow.
- Existing seven tests retained, with faction keyboard scrolling now targeting its dedicated region. They cover filters, expanded historical briefings, touch-sized controls, focus, empty/loading/retry/refresh failure, RSI/Anvil and EN/ES preference preservation.
- 2560×720 is the approved target. Existing 2048×576, 1707×480 and 1280×1000 cases remain stress/regression checks, not newly certified hardware configurations.
- Playwright screenshots include `contracts-simultaneous-context.png` and `contracts-independent-scroll.png`; artifacts remain in the worktree's ignored `client/test-results`.

## Validation boundary

#10's human approval applies to its physical sample and established measurements. This Contracts change has automated UI and screenshot evidence; no new physical-device approval is claimed. Parent session owns integration and tracker closure.
