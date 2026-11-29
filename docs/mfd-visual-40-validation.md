# MFD right grid — #40 / #37

Base confirmed: `integration/mfd-visual-spec-37`, `8ff6a8d`.
Repository: `lacruzwebdev/CommandGlass`.

## Implementation

- GENERAL heading; twelve original actions in row-major order, 3 × 4 at
  2560×720. Dark bordered buttons, centered Lucide pictograms above short
  localized captions, decorative side marks.
- Full catalog names and availability explanations remain accessible. The
  side marks are decorative, not invented telemetry or input confirmation.
- Gear/VTOL retain explicit observed state and freshness; coupled mode remains
  unknown. State text distinguishes conditions without relying on color.
- Existing catalog dispatch, held-input release, failure handling and modes
  are reused. Only shared change: expose the existing Pad children capability
  in `MfdActionProps`.

## Browser validation

Approved seam: full MFD UI with simulated HTTP catalog and telemetry.
New composition test first failed on the missing General heading, then passed.
`CG_UI_PORT=4240 npx playwright test tests/mfd-right.spec.ts`: 10 passed.
`npm run typecheck`: passed.
`npm run build`: passed.
Post-merge `CG_UI_PORT=4240 npx playwright test tests/mfd`: 41 passed.
The full suite caught overflow with almost every action unavailable; tighter
internal spacing fixed it without reducing text sizes or touch targets.
The existing integration regression now passes at all three viewport sizes.
An initial merge reported already up to date (`8ff6a8d`). A final merge
incorporated integration tip `17a3854` (left-panel #39) cleanly.
After that merge, typecheck passed and the full MFD run reported **44 passed,
1 failed**: `mfd.spec.ts:85` still expects exact visible `Unpowered` text
in the left panel, whose new compact presentation changed that surface.
All ten right-panel tests and the target/stress integration layout checks
passed. The shared left-state assertion is left for the integration owner
to reconcile with #39; it is not a right-panel regression.

Coverage includes all twelve actions in Nave/Combate, row-major layout,
accessible full names, keyboard activation and visible focus, ≥48 px targets,
missing/unbound/mouse-only actions, freshness/missing data, unknown coupled
state, dispatch errors and release on navigation.

All four manufacturer themes were exercised at 2560×720, 2048×576 and
1707×480 CSS. Smaller layouts retain two columns and local panel scrolling;
these are stress checks, not physical Windows scaling certification.
Button content fits without horizontal clipping; all twelve target-size
buttons fit on screen.

Screenshots inspected directly in this implementation session:

- [RSI](mfd-visual-40/right-RSI-2560.png)
- [Anvil](mfd-visual-40/right-Anvil-2560.png)
- [Grey](mfd-visual-40/right-Grey-2560.png)
- [Drake](mfd-visual-40/right-Drake-2560.png)

These show Spanish captions and unavailable-action explanations. The grid
is visually distinct, icons precede captions consistently, and blue,
turquoise, lime and amber themes retain their identities. Observed state
text occupies a compact line below its associated control.

## Pending validation

The original reference image was not attached to this subagent session;
the supplied composition description guided implementation. Exact visual
fidelity against that image is **not verified**.

Physical Xeneon Edge touch operation and legibility at viewing distance,
and live Star Citizen effects, remain pending. Browser mocks/screenshots
do not certify these.
