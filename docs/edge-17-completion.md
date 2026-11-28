# #17 — Global notices and integrated Edge validation

## Current final evidence — 2026-11-28

Final implementation: **`0443d4148dcc01c91835a897a4ec09fd09c280f6`**, integrated
through `3d253eba`. **147/147 full UI tests passed**, two workers on port 4518;
root/client types and production build passed. **58/58 server tests** remain the
prior executed evidence: server logic was unchanged by the later CSS alignment
revision. This documentation-only update reruns no tests.

Independent verification of `88d4780`: **Standards: 0 remaining findings**;
**Spec: 29 targeted tests passed, 0 remaining findings**. The subsequent
clarified-alignment diff `0443d414` was reviewed and its full 147-test UI suite,
types and build passed. Contactos scoping, shared independent hover/focus expiry,
partial focused dismissal and bounded Trade refresh errors remain corrected.
See [final review fixes](edge-final-review-fixes.md).

The user physically rechecked the actual updated Electron sample and replied
exactly **“Ahora está perfecto”**, approving the five mode tabs centered on the
**whole display including the right rail**, and the clock/status next to that rail.
Reported diagnostic coordinates: document x=495, width=2560; tab group x=1453,
width=644 → **1280 CSS px relative center**; clock/status right=2837,
sidebar left=2847 → **10 px gap**.

[Approved physical screenshot](evidence/edge-final-review/physical-0443d41-approved.png),
preserved from
`C:/Users/Usuario/AppData/Local/Temp/opencode/edge-10-physical-tools/physical-0443d41.png`.
This adds approval only for the clarified centering/clock placement to the
earlier #10 sample evidence. Later panels, global notices, physical Map gestures
and native game injection/focus return have **no new human approval**.
The genuine remaining physical checks below retain that boundary.

The following delivery record, counts and commands are **historical initial #17
evidence**. Its 132 UI total is superseded by 147; the intermediate 143-test
revision is also historical. Sample processes remain running; parent coordination
owns integration and tracker closure.

## Historical initial #17 delivery

2026-11-28. Branch `implement/edge-17-global`, fresh worktree
`C:/Users/Usuario/AppData/Local/Temp/opencode/commandglass-edge-17`.
Base: `integration/edge-spec-5` at `5e07add`; ancestry confirmed before edits.
Live #5/#17 bodies/comments, coordination, domain/tracker instructions and
#10–16 completion records were read. TDD loaded; agreed seam is the complete
application through deterministic API/EventSource fixtures.

## Delivered

- ContractToast and AlertCenter use 48×48 close targets (previously 36/32).
  Sound toggle is also 48×48. Edge notice titles are 20–22 px; secondary text,
  headings and reward badges are 18 px; briefing/alert actions are ≥48 px.
- Separate left contract / right alert surfaces, 560 px wide, bounded local
  scrolling, wrapping, and reserved right navigation space. Stress heights use
  480 px surfaces and respect the two-column navigation exception.
- All four alerts remain reachable through scrolling and keyboard focus.
  Notice links navigate to their destination and dismiss the selected notice;
  close buttons work with touch and keyboard.
- Focus/pointer engagement pauses expiry. On leaving, the contract gets a fresh
  14-second window; the visible alert batch gets 10 seconds after arrival,
  dismissal or interaction. Dismissed focused notices reset engagement so later
  unattended notices still expire. Existing limits (one contract, four alerts)
  remain; no new notification history or production API.
- Mandos task overlays take stacking precedence over global notices; notices
  leave the emergency dock clear. This fixes a reproduced search-close
  interception. Passive notices can temporarily cover consultation content;
  they are bounded, nonmodal and dismissible, not a new layout/disclosure mode.
- Semantic colors are unchanged: red illegal/danger, green reputation/good,
  amber waves/warning; manufacturer surfaces remain themed.
- DESIGN and the local spec reconcile Contactos, simultaneous Contracts context,
  adjacent Trade economy, five Mandos modes, no Health in Now, the Map selector,
  and the actual physical approval boundary.

Changes to shared `styles.css`/`edge.css` are necessary for these sibling global
components; no view compositions, theme resolution, transport, schema or native
game action semantics were changed.

## Red → green evidence

`CG_UI_PORT=4517 npm.cmd --prefix client run test:ui -- notices-edge.spec.ts --workers=2`

1. Actual newly accepted contract through the stream fixture: close measured
   **36 px**, failing the 48 px assertion. Green with readable notice styles.
2. Focused briefing link disappeared after 15 seconds; focused alert likewise
   needed preservation. Green: links survive expiry while engaged and keyboard
   activation/dismissal works. A follow-up red caught engagement persisting after
   dismissal, pinning a later unattended notice; reset fixes that case.
3. Four long alerts received while Mandos search was open intercepted its Close
   tap (`alert-close … intercepts pointer events`). Green: search result sends
   to the simulated action API, Close works, emergency cover opens/closes, focus
   returns to its opener while notices are still pending.
4. EN/RSI long multi-notice journey; ES/Anvil reward/intelligence details at
   2560×720 plus 2048×576/1707×480 stress. Checks actual navigation, full-size
   closes, local scrolling, keyboard action, semantic colors and preferences.

**Six notice tests pass.** Fixtures extend only the existing test EventSource
replacement with event injection; production ContractToast/AlertCenter receive
their normal state/alerts messages. No static substitute notice DOM.

### Integrated regression found

First full run: **127 passed, 1 failed** (128 total before four additional notice
cases). `theme.spec.ts` “enabling Auto ignores an expired snapshot cached by
Telemetry” never reached Ship: its fixture allowed only request #1, although
StrictMode can abandon that mount acquisition. The failure reproduced in a
two-test targeted run. The fixture now supplies live instruments until the user
can see Ship, then stalls later responses and ages that real received snapshot.
It still verifies Auto stays RSI rather than applying the expired Anvil vehicle.
Targeted red/green: **2 failed → 2 passed**, including the notice engagement
regression. No Auto production behavior was changed.

## Historical initial checks

```powershell
$env:CG_UI_PORT='4517'
npm.cmd --prefix client run test:ui -- --workers=2 --output=C:/Users/Usuario/AppData/Local/Temp/opencode/edge-17-evidence/final
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
git merge integration/edge-spec-5
git diff --check
```

- **Full integrated UI: 132/132 passed**, Chromium, two workers, **2.2 minutes**,
  no retries. This supersedes the earlier 127/128 run and historical Map failures.
- **Server: 58/58 passed**, zero skipped/cancelled/failed.
- **Root and client typechecks passed.**
- **Production build passed**, 1716 modules; client and desktop entry bundles.
- Final integration merge: **Already up to date**, integration still `5e07add`.
- Dependencies installed as real local files (`npm ci --ignore-scripts` root,
  `npm --prefix client ci`); no shared installation mutated.

### Historical initial suite inventory: ten sections / five modes

These are executed suites, not claims that every pixel/state was exhaustively
measured. Counts include stress and non-Edge regression cases where present.

| Surface | Suite (passed) | Behavior / auxiliary evidence |
| --- | --- | --- |
| Ahora / common shell | `edge` (12), `header-clock` (1) | No Health; full-height Session and deaths retained; independent lists; loading/error/retry/empty/waiting; ten touch accesses; stable rail/clock; shared context once |
| Mandos: Nave, Combate | `mandos` (6) | Readable targets; simulated tap/down/up; hold release on focus loss, pointer cancel, mode/section change; confirmation |
| Mandos: Minería, Chatarreo, Social; all-mode overlays | `mandos-extra` (12) | Representative actions; missing bindings; loading/catalogue/send failures; search/no results, long result scroll, focus return; emergency cover and hold-confirm; EN/ES |
| Bitácora | `ui-review-19` (9) | 125 long records; filters/search/session/detail/pagination; errors/retry retaining history; fixed context while scrolling |
| Contactos | `contacts-edge` (4) | 160 contacts; long names/notes; visible selected detail; independent records; save/mark serialization; loading/empty/missing/errors/retry; focus/touch |
| Telemetría nave/a pie | `telemetry-edge` (8), `ui-review-20` (7) | Weapons/debug scroll; help/activation; pause/resume; loading/waiting/stale/error; retained instruments; missing versus zero; semantic warnings |
| Contratos | `contracts-edge` (8) | Four dense briefings, 24 objectives each, 12 factions, 75 history entries; objective/statistics/factions/history together; independent scroll; filters, loading/retry/stale response retention |
| Combate | `combat-review` (6) | Rankings/causes/names, ten crimes and forty incidents; fixed summary; loading/error/retry/empty |
| Comercio | `trade-review` (11) | 24 commodities, routes and selected-detail lists; visible wallet/totals beside market; 30 purchases; selection changes, validation/save/retry failures; focus |
| Mapa | `map-25` (12) | Accepted Detalle/Ruta/Saltos, selection returns to Detalle, 48 px selector, breadcrumbs/current location, long lists, empty/error/refresh/wait states; pan/wheel/CDP touch pinch |
| Archivo | `archive-24` (9) | 60 sessions; visible selected summary; copied text, annual figures/year/rankings; independent scroll; loading/errors/retry/stale response rejection |
| Preferences | `theme` (21) | Manual selection independent of queried ship; Auto active-vehicle resolution, stale/absent data, navigation and persistence; denied storage; semantic colors |
| Global notices | `notices-edge` (6) | Real components, stream updates, long concurrent messages, focus/touch/expiry, modal precedence, sound persistence and theme/language |

## Visual evidence

Artifacts: `C:/Users/Usuario/AppData/Local/Temp/opencode/edge-17-evidence/final`.
Screenshots generated for all ten sections and all five Mandos modes by the
existing suites. Current inspection included:

- `notices-edge-live-contract-*/notices-long-stack.png`: separate contract and
  alert stack, wrapped full text, all navigation targets unobstructed.
- `notices-edge-Spanish-*-2560/notices-es-anvil.png`: Spanish controls, Anvil
  surfaces, retained reward/reputation/illegal/blueprint/wave content and colors.
  Archive is in its loading state in this notice-navigation screenshot; populated
  Archive evidence belongs to its dedicated suite.
- `contracts-edge-long-active-*/contracts-simultaneous-context.png`: objective,
  statistics/factions and history simultaneously visible.
- `trade-review-trade-remains-*-2560/trade-Anvil-es.png`: market/route/detail and
  wallet/totals together, with detail independently scrolled.

Map geometry from this run: drawn area **1359.33×354.125 CSS px** out of 2088 px
interior width, **65.1%**. Geometry, screenshots and emulated touch are automated
evidence, not photographs or human physical approval.

## Physical evidence and genuine remaining checks

The original human evidence is **the recorded #10 sample approval**, supplemented
only by the final centering/clock approval recorded at the top of this document:
`edge-10-validation.md`, user’s final “Ahora sí, todo ok”; approximately
**60–70 cm**, actual diagnostic Electron **2560×720 CSS**, Windows/Electron
scale **100%**, zoom **1**, DPR **1**, using the production screen manager/preload
and fixture APIs. Approved: Ahora/list scrolling, Telemetría ship/on-foot, five
Mandos modes, search/focus, hold/release/emergencies, ten accesses and
language/theme, fixed right navigation and clock. Hold/emergency approval is
human testimony; the limited action log did not independently corroborate all
hold pairs. See #10's explicit distinction.

**Still pending physical observation:**

- Reading and touch precision for Bitácora, Contactos, Contratos, Combate,
  Comercio, Mapa, Archivo and the newly changed global notices/overlap behavior.
- Native Edge digitizer pan/pinch and touch precision on Map.
- Native game injection/return to focus and cancellation with a real game:
  the diagnostic sample had no native Star Citizen running.

The approved CSS target is 2560×720 at 100%; reduced sizes remain stress only.
No new human approval of later views is claimed. No known failing automated
checks remain in this scope. The parent updated the diagnostic sample for the
final centering/clock recheck; this documentation update leaves its processes and
the installed app untouched. Parent session owns review, integration, hardware
coordination and tracker closure.
