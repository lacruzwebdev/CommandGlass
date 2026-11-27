# #19 — shared shell and Bitácora

## Merger validation and Contracts follow-up resolution

Merged feature HEAD `e98439f` into integration `248a207` with `--no-ff`:
merge commit `43a35f6`, preserving #21–24. Reviewed the scoped implementation
diff, ticket #19 and validation records. Corrected the #24 validation ancestry:
its feature merge parent was `84a441b`, while integration `248a207` includes Trade.

Merger evidence:
`C:\Users\Usuario\AppData\Local\Temp\opencode\ui-review-19-merge-evidence`.

- Initial integrated full suite: **78 passed**, two workers, port 4319 (`full/`).
  Includes shell/Now/navigation, all eight Bitácora tests, Contracts, Combat,
  Trade, Archive and the existing Controls/Telemetry/theme regressions.
- Root/client typecheck and production build: passed.
- Unmodified Contracts 1707×480 test: baseline `248a207` **10/10 passed**;
  merged **15/15**, then **50/50 passed**, two workers. These passing runs
  alone did not resolve the implementer's intermittent failure.
- Inspected the original failed trace and screenshot under
  `ui-review-19-evidence/contracts-repeat/`: End moved the correct focused
  overview from scrollTop 681 to 4034. The final screen shows the bottom
  reputation explanation, with the faction heading above the clip boundary.
- A minimal diagnostic waited for native End scrolling to reach the bottom
  before applying the original heading assertion: **3/3 failed** on the merge
  (`settled-red/`) and **1/1 failed** on baseline `248a207`
  (`baseline-settled-red/`), with identical geometry. Region y=93, height=248,
  scrollHeight=4282, scrollTop=4034; heading y=7.75, bottom=91.75; region
  retained focus. This rules out the compact shell as the cause.
- Root cause: the original assertion could pass while the heading crossed
  the viewport during native keyboard scrolling, but was false after settling
  at this stress height. It asserted an intermediate scroll position rather
  than End's destination.
- Test-only correction in `contracts-edge.spec.ts`: await the bottom scroll
  position, assert the Factions source link is in view, then explicitly bring
  the heading into view and require full visibility. Independent records
  geometry, keyboard focus, text sizes and control checks remain.
- First correction run exposed an ambiguous source-link locator (both the
  briefing and Factions contain it); scoped the locator to Factions.
  Corrected complete Contracts suite repeated five times: **30 passed**,
  two workers (`contracts-green/`), covering all four sizes and both themes
  and languages. No production Contracts changes were necessary.

The minimal diagnostic is preserved outside the repo as
`contracts-scroll-diagnostic.spec.ts` beside the evidence; its temporary
in-repo file and debug instrumentation were removed. The historical unresolved
note below describes the implementer's earlier state and is superseded by
this baseline-compared diagnosis.

## Decisions

- Branch `feat/ui-review-19`, created from verified merge-base `e866657` of
  `integration/ui-review-18`. Owns shared `edge.css` and Bitácora only.
- Edge context is 220 px, down from 260 px; navigation remains 184 px.
  The content gains 40 px. Both rails share manufacturer surface, seam and
  chamfer tokens. Informational context retains unboxed segments, distinct
  from actionable navigation with active/hover states.
- All six context fields remain, with wrapping 20 px values and 18 px labels.
  Integrated context opt-out and the accepted Now composition are preserved.
- Scoped `bitacora-edge.css`: 20 px event/controls, 18 px time/date/state text,
  48 px controls, independently keyboard-scrollable events, fixed filters and
  pagination. Filter results reset list scroll to show the result immediately.
- Category/detail toggles expose pressed state. Loading, initial failure and
  pagination failure have explicit readable states; retry preserves history.
- CSS remains behind the existing Edge media condition. Stress heights retain
  the existing horizontal context and two-column navigation fallback.

## Browser seam and red/green

The application-in-browser seam was already confirmed by spec #18. Tests use
the existing isolated API/live-event fixtures, with no production test hooks.

`client/tests/ui-review-19.spec.ts` covers:

- Compact context, complete long names, readable events and touch controls.
- 125 long records: keyboard End, persistent context/filters, load more,
  search, categories, details, archived session and full history.
- Loading, empty/error states and retry; pagination failure retains history and
  exposes its retry without scrolling back to the beginning.
- RSI/Anvil × English/Spanish at 2560×720, 2048×576, 1707×480 and representative
  non-Edge 1280×900; navigation visibility and no page horizontal overflow.

Observed failures before implementation: context width 260 (required <260);
missing focusable events region; missing loading message; pagination retry
outside viewport. Each corresponding slice passed after implementation.

Pre-integration checks: full existing + new UI suite **49 passed**, root/client
typecheck and production build passed. Additional pagination failure test then
passed after its red/green slice. Final integration checks recorded below.

### Final integration result

Merged integration tips `b593da7` (#21) and `84a441b` (#22) into this feature
branch, without changing integration itself. At the latter tip:

- Full Playwright suite: **62 passed**, `--workers=1`, port 4319.
- `npm run typecheck`: passed (server/root and client).
- `npm run build`: passed.
- Final screenshots: evidence directory `final-tip/`.

The subsequently advanced integration tip `3febbf3` (#23) was also merged.
Post-merge relevant UI checks (shell/Now/navigation, all #19 tests, Trade):
**24 passed**, artifacts `trade-tip/`; root/client typecheck and build passed.

An earlier 2-worker integrated run had 55 passes and one intermittent failure
in imported `contracts-edge.spec.ts:79`, at 1707×480: after keyboard End, the
faction name was outside the viewport. Isolated runs passed, then repeated
runs yielded 2 passes / 1 failure. The final full run passed, but this is **not
a demonstrated fix** for that intermittent test. Preserve this follow-up for
#21/#26; diagnostic artifacts are `final-integrated/`, `contracts-repro/` and
`contracts-repeat/`. No Contracts code/tests were changed by #19.

## Evidence

Artifacts are outside git:
`C:\Users\Usuario\AppData\Local\Temp\opencode\ui-review-19-evidence`.

Comparable 2560×720 RSI/English, same deterministic context and 14 events:

- Before: `ui-review-19-before/ui-review-19-compact-share-22341-s-beside-a-readable-logbook/logbook.png`
- After: `ui-review-19-after/ui-review-19-compact-share-22341-s-beside-a-readable-logbook/logbook.png`

Screenshots were read/reviewed: reduced left width, coherent rails, larger
central text and filters, complete wrapped context. Clock/session duration
reflect capture time; event/context inputs, theme and viewport are identical.
The `ui-review-19-after/ui-review-19-logbook-langu-*` directories contain each
theme/language/viewport capture with populated long history. Stress 1707×480
was also visually inspected: only about one event fits, but the essential
controls and all context/navigation stay visible.

Red traces/screenshots: `ui-review-19-before`, `ui-review-19-red-history`,
`ui-review-19-red-states`, `ui-review-19-red-pagination`.

Environment: Windows Chromium, `CG_UI_PORT=4319`, 1–2 workers. Client dependency
junction initially caused Vite to reject font URLs; it was replaced with a
local dependency copy before the authoritative before/after captures.

## Limits

No physical Edge/touch/arm's-length validation performed. Physical comfort and
integrated validation remain for #26. Stress viewport tests do not certify
Windows scaling or physical resolutions.
