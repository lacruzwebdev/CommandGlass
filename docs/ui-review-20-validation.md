# #20 — Telemetría orientada al estado

Part of #18. Branch: `feat/ui-review-20`. Base/merge-base verified against
`integration/ui-review-18`: `876436577c79785b3997e08fd786f00763c492fd`.
Coordination: `ui-review-implementation-context.md` in the parent OpenCode temp directory.

## References and applied decisions

Concrete CIG reference: **Inside Star Citizen: Alpha 3.24.2 — Zeus and MFDs**,
Star Citizen official channel, 12 September 2024:
https://www.youtube.com/watch?v=zHYhi7se4F8

- **10:34–12:12**, Self Status and weapon views: separate immediate flight/ship
  information from the full weapon inventory. Here: a flight-readout surface,
  reserve instruments, and an independently scrollable weapon list.
- **13:48–14:39**, Power Management and Diagnostics: separate system states,
  with an error summary above the component details. Here: an explicit
  game-reported warning/caution summary beside flight instruments, preserving
  every annunciator and its label underneath. IFCS remains in existing Debug.
- **15:27–17:05**, HUD velocity, afterburner and annunciators: clearer focal
  information and less competition from background elements. Here: velocity
  and heading have a distinct accent surface; nominal annunciators have quiet
  surfaces while warnings keep their semantic fills and text.

Source verification: official video title/channel/transcript retrieved by web
search; timestamped transcript cross-check:
https://sc-archive.subliminal.gg/video/zHYhi7se4F8 .
Official RSI announcement corroborating the episode and MFD subject:
https://robertsspaceindustries.com/en/comm-link/SCW/20149-API .
These are specific design references, not a claim of watching or measuring the
entire video. The existing manufacturer tokens and mobiGlas rules in
`client/DESIGN.md` determine this app's styling.

Additional adaptation for the Edge's final narrow context rail:

- Retain four recognizable groups: Character, Ship, Power, Weapons.
  Replace six squeezed ship-instrument columns with a readable three-by-two
  bank; keep every original value, unit, missing-data reason, and game name.
- Character values are separate instrument cells, with environment and seat
  below and balance in a distinct footer. Power uses solid/outlined states.
- On foot, Health/Oxygen have an accent surface, while cautions have an amber
  outline, icon **and text**. Physical status, suit/environment and balance
  remain distinct visible regions.
- No new limits, scales, inferred vehicle states or thresholds. The new ship
  summary uses existing annunciator codes, including explicit unknowns.
  “No reported warnings” does not claim all systems are powered or known.
  Physical caution labels use the existing `warn` calculation unchanged.
- The redundant decorative legend is replaced by the already-present explicit
  state on each annunciator. No operational field is moved to a new disclosure.
- Existing polling, last-snapshot retention, activation help and Debug
  pause/resume behavior remain intact. Telemetry remains read-only.

## Browser validation

Confirmed seam: #18 Testing Decisions — complete app through Playwright,
existing API fixtures; no new production testing interface.

Run from `client`, with Node on PATH and `CG_UI_PORT=4320`:

```text
npm run test:ui -- ui-review-20.spec.ts telemetry-edge.spec.ts --workers=2
```

14 tests cover:

- 2560×720, Spanish/English, Anvil/RSI, persisted navigation preferences;
- 2048×576 and 1707×480 stress layouts; 1440×1000 outside Edge;
- named warning/caution/unknown summary and quiet no-warning state;
- on-foot named caution in both languages;
- zero speed, hydrogen, altitude and balance versus missing altitude/density;
- reduced-motion static pattern for flashing game annunciators;
- loading, waiting, live, stale, transport error and off/activation instructions;
- stale instruments retaining full opacity and readable last values;
- long game names, 24 weapons, 80 debug records, independent keyboard scrolling,
  visible focus, 48px controls and all ten navigation destinations;
- actual received Debug data freezing until Resume, and uninterpreted IFCS.

TDD evidence:

1. Ship-summary test failed because no named Ship status existed; green after
   summary and composition implementation.
2. On-foot caution test failed because only color conveyed caution; green after
   adding the visible translated label and icon.
3. Heading-tape secondary text assertion failed at 12px; raised to 18px.

Root `npm run typecheck` and `npm run build` pass.
No changes to schema, API, shared shell, dependencies or manufacturer selection.
The client dependencies were installed locally because a junction caused Vite
to reject font requests; baseline screenshots were recaptured after that fix.

## Visual evidence

Evidence root (outside git):
`C:\Users\Usuario\AppData\Local\Temp\opencode\ui-review-20-evidence`

Comparable 2560×720, RSI, English, same `telemetry()` fixture:

| View | Before | After |
| --- | --- | --- |
| Ship | `ui-review-20-before/ui-review-20-ship-warning--eb1f4-thout-losing-normal-systems/ship.png` | `ui-review-20-after/ui-review-20-ship-warning--eb1f4-thout-losing-normal-systems/ship.png` |
| No vehicle | `ui-review-20-before/ui-review-20-on-foot-evidence/foot.png` | `ui-review-20-after/ui-review-20-on-foot-evidence/foot.png` |

The no-vehicle comparison retains the baseline fixture's seated actor, while the
functional on-foot test explicitly uses locomotion 1. Live shell clock/session
time can differ between captures. Existing telemetry tests additionally capture
both manufacturer themes and both languages at all three Edge/stress sizes.
Failure screenshots/traces for the red cycles are in `ui-review-20-before`,
`ui-review-20-foot-red` and `ui-review-20-heading-red`.

Visual review: primary ship readouts now have a separate focal surface; warnings
are visible without scanning all ten lights; instrument labels no longer break
across the old narrow six-column bank. Character/environment/balance remain
visible together at the target size, while weapons scroll independently.

Physical arm's-length reading, real touchscreen precision and real-device
motion/comfort validation remain for #26. Browser evidence does not certify
physical Edge/Windows scaling.
