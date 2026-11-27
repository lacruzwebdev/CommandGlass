# #26 — integrated UI review

Part of #18. Executed 2026-11-27 on Windows, Chromium/Playwright.

## Baseline and scope

- Read current GitHub #18 and #26, the implementation coordination record, domain
  guidance/glossary, and every `ui-review-19` through `ui-review-25-validation.md`.
- Fresh worktree `commandglass-ui-26`, branch `feat/ui-review-26`, created from
  `integration/ui-review-18`. HEAD and merge-base before edits:
  `bca1b5afb3dc24e69bbcaf0520e57ba80b757691` (all seven implementation tickets).
- Loaded TDD guidance. The confirmed seam remains #18's complete application in
  Playwright with isolated HTTP/live-event fixtures. No production test interface.
- Reviewed the existing regression coverage and ran the entire suite together.
  No integration regression or additional uncovered behavior requiring a new
  regression test was found. No production code or tests changed in this ticket.
  `client/DESIGN.md` now consolidates the implemented decisions, including the
  220 px context and non-attenuated stale Telemetry values.

## Executed checks

Evidence root, external to git:
`C:\Users\Usuario\AppData\Local\Temp\opencode\ui-review-26-evidence`.

Client dependencies were copied locally so Vite can serve the actual fonts;
root dependencies use a junction. Shared dependencies were not modified.
All browser commands use dedicated `CG_UI_PORT=4326`, strict port, and their own
worktree's Vite server. PowerShell commands use `npm.cmd`.

| Command / check | Result | Evidence under root |
| --- | --- | --- |
| `npm.cmd --prefix client run test:ui -- --workers=2 --output=<root>/integrated` | **93 passed**, no retries/skips | `ui.log`, `integrated/` |
| `npm.cmd run typecheck` | Root/server and client passed | `typecheck.log` |
| `npm.cmd run build` | Production Vite build passed | `build.log` |
| `npm.cmd test` | **58 passed**, no failures/skips | `server-tests.log` |
| Archive suite with `CG_EVIDENCE=<root>`, one worker | **8 passed**, explicit screenshot capture enabled | `archive-capture.log`, `archive-capture/`, `archive-after-*.png` |
| Baseline Archive capture with final fixture, one worker | **1 passed** (capture readiness, not regression suite) | `baseline-capture.log`, `archive-before-final-fixture.png` |

The additional Archive run was necessary because its screenshot capture is opt-in.
It does not increase the count of distinct regression tests beyond 93.
Logs were written by PowerShell and are UTF-16. Screenshot names/paths are retained,
including the multiplication sign in viewport directory names.

### What the integrated run exercised

| Surface | Observable coverage exercised by existing tests |
| --- | --- |
| Shell / Now (`edge.spec.ts`) | Tap through all ten destinations, including Contacts and immersive Controls; all navigation targets visible and ≥48 px at target size. Now's seven regions, complete context including shard, unique location/ship, nine session figures, independent scrolling, rescue link, visible focus, loading/error/retry/empty states. Shared context geometry and text. |
| Logbook (`ui-review-19.spec.ts`) | Context <260 px with all six fields, events ≥20 px, secondary text ≥18 px, controls ≥48 px; 125 long records, search, categories, details, session selection, pagination, retained history/retry, keyboard End and fixed neighboring controls. |
| Telemetry (`telemetry-edge.spec.ts`, `ui-review-20.spec.ts`) | Ship/on-foot, warning/caution/normal/unknown labels, zero vs missing, loading/waiting/live/stale/transport error/off, last data retained, activation help, long game names, 24 weapons, 80 debug records, focus/local scrolling, actual Debug pause/resume and IFCS. Reduced-motion flashing warning has a static pattern and zero animation duration. |
| Contracts (`contracts-edge.spec.ts`) | 75 long contracts, objectives, active briefings, type/outcome/search filters, load more, overview/history independent scroll, source links, long faction, loading/error/retry/empty. The settled-End correction documented in #19 is present and passes. |
| Combat (`combat-review.spec.ts`) | Long names, causes and rankings, large localized figures, bars, 40 incidents, independent End scrolling, summary/context stability, loading/error/retry/empty. |
| Trade (`trade-review.spec.ts`) | Selected commodity detail visible beside market/routes; 24 commodities, 20 terminals, 30 purchases; localized wallet input/save via mocked API, validation vs service failure, stale-detail replacement, focus and local scroll. |
| Map (`map-25.spec.ts`) | Actual drawn SVG area ≥60% of composition and separated planets, selection/second click, breadcrumbs/current location/system changes, jumps, route, long places, independent scrolling, loading/error/retry/missing cartography. Mouse pan/wheel, zoom/reset and CDP touch pan/two-finger pinch move visible objects. |
| Archive (`archive-24.spec.ts`) | 60 sessions, selected summary beside list, first/last rows and Space activation, annual year/rankings/totals, copy with real Chromium clipboard readback, independent scroll, copy control/focus, loading/error/retry/empty. |
| Other existing checks | Controls action/release protocol, overlays/search/emergency behavior and theme/desktop regressions also passed against simulated APIs. Contacts is covered as a navigation destination, not a new content redesign. |

Both languages and both manufacturer themes were exercised with preference
persistence on navigation. Logbook, Contracts, Combat, Trade, Map and Archive
exercise the four RSI/Anvil × EN/ES combinations. Telemetry's viewport matrix pairs
RSI/EN with Anvil/ES; Now pairs RSI/ES with Anvil/EN. This is **not** a claim of every
state in every language/theme combination. Existing theme tests also exercise
reload persistence and semantic warning colors. Telemetry and Now assert semantic
amber independent of theme.

Target **2560×720 CSS**, stress **2048×576 / 1707×480**, and representative non-Edge:
Logbook 1280×900, Contracts/Trade 1280×1000, Combat/Map/Archive 1280×960,
Telemetry 1440×1000. Existing matrices check page/region horizontal overflow,
region visibility, relevant typography and controls, focus, and local scrolling.
They are behavioral/geometry checks of the sampled fixtures, not an exhaustive
pixel audit of every possible datum. Most view suites emulate reduced motion;
this run did not newly assess normal-motion comfort.

## Visual review and comparable evidence

Opened and visually inspected the seven prior baseline images identified below
and the corresponding new integrated target screenshots. All comparison pairs use
2560×720, RSI, English and the same deterministic per-view inputs. Live shell
clock/session duration can differ; Combat/Trade use their fixed fixture clock.
Contracts' baseline shows the old document scroll position after bringing the
first history row into view; the new layout can show it beside overview content.

The original #24 baseline had a fixture revision (dated third session). To remove
that comparison ambiguity, recaptured Archive at detached baseline `e866657` using
the **final** `archive-24-fixture.ts` and `edge-fixture.ts`, with fonts ready.
Capture source/config/fixtures are preserved under the evidence root; the diagnostic
worktree is `commandglass-ui-26-baseline`. Its capture is not part of the 93 tests.

Paths below are relative to
`C:\Users\Usuario\AppData\Local\Temp\opencode`; **E** means `ui-review-26-evidence`.

| View | Before | Integrated after |
| --- | --- | --- |
| Logbook | `ui-review-19-evidence/ui-review-19-before/ui-review-19-compact-share-22341-s-beside-a-readable-logbook/logbook.png` | `E/integrated/ui-review-19-compact-share-22341-s-beside-a-readable-logbook/logbook.png` |
| Telemetry | `ui-review-20-evidence/ui-review-20-before/ui-review-20-ship-warning--eb1f4-thout-losing-normal-systems/ship.png` | `E/integrated/ui-review-20-ship-warning--eb1f4-thout-losing-normal-systems/ship.png` |
| Contracts | `ui-21-evidence/before/contracts-edge-contracts-k-8c1e1-endently-scrollable-history/contracts.png` | `E/integrated/contracts-edge-contracts-k-8c1e1-endently-scrollable-history/contracts.png` |
| Combat | `ui-review-22-evidence/ui-review-22-before/combat-review-Combat-keeps-00173-beside-essential-statistics/combat.png` | `E/integrated/combat-review-Combat-keeps-00173-beside-essential-statistics/combat.png` |
| Trade | `trade-23-before/trade-review-commodity-sel-929b2-eside-readable-market-lists/trade-selected.png` | `E/integrated/trade-review-commodity-sel-929b2-eside-readable-market-lists/trade-selected.png` |
| Map | `map-25-evidence/before.png` | `E/integrated/map-25-drawn-cartography-o-cbff4-a-useful-dominant-rectangle/map.png` |
| Archive | `E/archive-before-final-fixture.png` | `E/archive-after-en-rsi.png` |

Observed:

- Compact context rail wraps the full context and shares the right rail's surface,
  seams and chamfer without suggesting context blocks are actions.
- Logbook event text and filters are larger; Contracts history has readable
  full titles beside overview/briefings; Combat exposes all comparison groups and
  history together instead of pushing lower groups below the viewport.
- Telemetry separates warning summary and flight readouts from the instrument
  bank; the environment, balance and weapons remain present.
- Trade's selection is immediately adjacent, rather than below the route list.
  Archive exposes sessions, selected summary and annual information together.
- Map drawing is visibly panoramic, with usable neighboring details/route/jumps.
  The interpretation remains explicitly schematic.
- Reviewed Now's integrated Anvil/EN target image:
  `integrated/edge-themes-language-focus-and-rescue-link-at-2560×720/now.png`.
  Four-column composition, session figures and amber health state remain intact.

Additional images actually reviewed:

- `archive-after-es-anvil.png`: readable selection and copy focus, semantic figures.
- `integrated/ui-review-19-logbook-langu-430c5-stable-controls-at-1707×480/Anvil-es.png`:
  narrow event window but filters, pagination, all context and ten entries remain.
- `integrated/contracts-edge-active-brie-59503-s-and-languages-at-2048×576/active-Anvil-ES.png`:
  two scrollable content columns above horizontal context.
- `integrated/telemetry-edge-telemetry-p-fb4b8-ns-at-1707×480-stress-only-/telemetry-Anvil.png`:
  dense short-height instrument windows require local scrolling; not equivalent
  to the target's at-a-glance presentation.
- `integrated/trade-review-trade-remains-a8fb0-hemes-and-languages-at-1280/trade-Anvil-es.png`:
  traditional non-Edge document flow and HUD retained; this is not an assertion
  that non-Edge adopts Edge's full-name HUD/typography requirements.

Original design/red-green evidence and per-view details:
[19](ui-review-19-validation.md), [20](ui-review-20-validation.md),
[21](ui-review-21-validation.md), [22](ui-review-22-validation.md),
[23](ui-review-23-validation.md), [24](ui-review-24-validation.md),
[25](ui-review-25-validation.md).
The historical Contracts intermittent scroll assertion was diagnosed and corrected
by the #19 merger; its superseded pending note is not a new unresolved failure.

## Physical validation — explicitly pending

No person performed arm's-length reading or used the physical Edge touchscreen
for this ticket. Hardware/user observation was unavailable to this validation
session. Chromium touch events are not digitalizer or Electron validation.

The existing [#6 measurement](edge-6-validation.md) reports XENEON EDGE
2560×720 DIP, scaleFactor 1 (100%), hidden diagnostic renderer inner viewport
2560×720, DPR 1 and zoom 1. This is historical **renderer/display measurement**,
not reading/touch validation and not a new measurement of the installed app.
The actual installed-window viewport, Windows scale, DPR and zoom still need
recording when physical validation is performed.

Pending human observations:

1. At normal arm's-length seating distance, read all seven panels and Now without
   leaning; record distance, viewport/scale and any difficult secondary text.
2. Identify Telemetry normality, warning, alert, stale and missing data quickly.
3. Touch navigation, filters, selection and wallet/copy controls accurately.
4. Pan/pinch/reset Map on the real digitizer; assess useful cartographic width
   and the schematic projection.
5. Assess prolonged Trade/Archive reading and selection comfort.

There is no physical pass result for these items. The two stress CSS sizes do not
certify Windows scaling or additional physical resolutions. This explicit pending
record follows #26's permitted hardware-unavailable delivery condition.
