# Issue #49 — integrated validation

The approved seam is the running application, Playwright and simulated HTTP/SSE.
The visual reference is the existing POWER header (`ShipColumn` and
`ship-console.css`), not an external image.

## Regression migration

The former mode tabs and action search are no longer public interfaces.
Their UI-specific assertions have been replaced with saved-mode normalization
and absence-of-entry-point assertions. Hidden mode implementations are retained.

Behavioral coverage is exercised from SHIP:

- `ship-console`, `ship-flight`, `ship-systems`, `ship-pages`, `ship-labels`:
  native action inventories, localized labels, missing/unbound/mouse bindings,
  observed state versus input delivery, local pagination and persisted pages.
- `ship-integration`, `mandos`, `mandos-extra`, `mfd-left`:
  touch/keyboard, cover confirmation and cancellation, release on pointer,
  focus, availability, local navigation, section changes and unmount.
- `mfd-config`: delayed, failed, disconnected and stalled accepted downs
  (both headers and body), queued release and subsequent holds.
- `mfd`, `ship-observations`, `ship-retained-state`: polling lifecycle,
  missing/zero/off, stale blocks, interrupted reads and recovery.
- `header-clock`, `edge`, `theme`: common header, four focus states and errors,
  a single polling interval, clock/navigation geometry and manufacturer themes.
- `notices-edge`, `visual-unification`: all three sources, LIFO, no discard
  limit, remaining time, pointer/focus overlap, navigation, enriched contract
  updates/CTA, sounds, errors, overlays and non-displacing geometry.
- Existing Telemetry, Contracts, Combat, Trade, Map and Archive suites retain
  their counters, expansion, breadcrumbs, annual controls and responsive checks.

## Evidence

Run from the clean integrated tree:

```powershell
$env:CG_UI_PORT = '4292'
$env:CG_EVIDENCE = 'C:\Users\Usuario\AppData\Local\Temp\opencode\cg49-evidence'
npm.cmd --prefix client run evidence:mfd
```

The capturer includes SHIP covers, six other affected sections, both Anvil and
RSI, warnings, contract replacement and restored warnings. JSON sidecars record
the exact commit, branch, dirty state, viewport, theme and simulated inputs.
CI publication and in-game/physical validation are separate delivery steps.
