# #15 — Adjacent personal economy

Implemented 2026-11-28 from `integration/edge-spec-5`.

## Change

Comercio owns a panoramic split: the existing market, routes and selected-detail
columns sit beside personal economy. Wallet and totals appear together at the
top of that area's independent scroll; purchases, shops, refinery and rewards
remain below them, without new disclosure controls or removed data. Long market,
route and detail lists cannot push economy out of the viewport. View-owned CSS
preserves the existing reading scale, touch targets and non-Edge layout.

## Automated evidence

- TDD red: the new full-UI regression failed on the original composition because
  wallet visibility dropped to viewport ratio zero during list scrolling.
- Green: `CG_UI_PORT=4515 npm.cmd run test:ui -- tests/trade-review.spec.ts --workers=1`
  from `client`: **11 passed**.
- Regression uses 24 commodities, five long routes, 20 selected-detail terminals,
  and 30 purchases. It checks wallet and totals in the viewport and wallet geometry
  during each independent list scroll, successive touch selections (grades 1 and
  24), selection-specific visible terminal data, and the final purchase remaining
  reachable without displacing selected detail.
- Existing loading/retry, selection errors, localized wallet validation/save/
  service errors, keyboard focus, RSI/Anvil and EN/ES cases pass.
- Tested target: 2560×720 CSS. Existing 2048×576, 1707×480 stress and 1280×1000
  traditional-layout checks also pass; these do not extend certified support.
- `npm.cmd run typecheck`: passed (root and client).
- `npm.cmd run build`: passed.
- Integration tip `09d63ed` merged without conflicts. Post-merge run with
  `CG_UI_PORT=4515 npm.cmd run test:ui -- tests/trade-review.spec.ts tests/contracts-edge.spec.ts --workers=1`
  passed **19/19**; root typecheck and build passed again.

This is deterministic fixture/browser evidence, not physical approval of Comercio.
The existing #10 human approval applies to its recorded sample; Commerce still
needs its own hardware review as part of integrated validation. No real game calls.
