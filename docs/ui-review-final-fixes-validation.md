# Final UI review fixes — spec #18

Date: 2026-11-27. Single implementer, branch `feat/ui-review-fixes`, worktree
`commandglass-ui-review-fixes`. Created from `e8494ff8420bc55d8316f5518d35a46e571786ac`;
`git merge-base HEAD integration/ui-review-18` returned that same commit before edits.
Read the implementation handoff, local spec #18, GitHub issue #18/comments, domain
and tracker guidance, glossary, and relevant `client/DESIGN.md` rules (especially
245–246). No ADR files were present. Loaded TDD instructions.

## Findings and changes

Original line references below were verified against the starting revision.

| Finding | Implementation and observable coverage |
| --- | --- |
| Standards P2, `Contratos.tsx:35–37,64–69` | A failed mission-event refresh retains history and adds an explicit last-received-data warning and Retry in the overview. Browser test first loads real fixture history, emits a mission stream event, fails the subsequent API request, verifies retained history and a 20px alert, then retries into a changed successful result. |
| Standards P2, `Mapa.tsx:62–74,99–108` | A failed refresh retains cartography and exposes an explicit last-received-data warning with Retry. Test starts with pending background starmap data, fails the scheduled refresh, verifies retained map, then retries into visibly renamed map content. Alert is 20px in Edge; Retry remains in the viewport without horizontal overflow at 1707×480. |
| Standards P3, `Telemetria.tsx:509–514` | Summary filters now consult canonical `ANN_STATE` tones rather than duplicating numeric severity lists. Coverage includes both caution codes, both warning codes, nominal/off, unknown, and existing reduced-motion behavior. |
| Standards P3, `SessionSummary.tsx:63–78`, `Archivo.tsx:34–49` | Small `useReplacementJson<T>(url)` hook owns replacement loading, error, retry, and cancellation-safe completion. Only session summary and annual review use it. Copy feedback remains component-local. Existing selection/copy/error coverage passes; added annual retry recovery and a held old session response that must not overwrite a newer selected session. |
| Spec P2, `Comercio.tsx:30–32,57`, `Mercado.tsx:162,187` | Explicit loading/status, failure/alert and Retry for economy and market. Economy loading now has the `trade-view` typography scope. Both endpoint tests independently hold loading, return 503, check readable 20px messages, and retry successfully to wallet/commodity content. Existing wallet saving and commodity selection behavior passes. |
| Spec P2, `bitacora-edge.css:27–28`, `styles.css:683` | Edge-only `.bitacora .ev.imp0 .txt` overrides the detail child's 14px rule with 20px. Existing Show details interaction now asserts the actual child's computed font size. Separate non-Edge test retains 14px. |

## Red → green evidence

Tests use the full-browser/API-and-stream seam already confirmed in spec #18,
with deterministic isolated fixtures and `CG_UI_PORT=4390`.

- Contracts refresh: red because no alert existed after successful history followed
  by failed refresh; green after the retained-data warning/retry addition.
- Map background refresh: red because no alert existed after the scheduled fetch
  failed; green after the warning/retry addition.
- Economy initial failure: red with computed loading font **14px**, expected
  **20px**; green with the scoped loading/error/retry implementation.
- Market initial failure: red because the alert never appeared; green after
  explicit failure state and retry.
- Logbook detail: red with computed child font **14px**, expected **20px**;
  non-Edge control passed at 14px. Both passed after the scoped CSS override.
- Screenshot inspection prompted an additional map alert font assertion: red
  **15px**, expected **20px**. Green after scoped alert typography; the warning
  occupies its own wrapping row so it does not crowd system controls.
- Deduplication was behavior-preserving review work: 15 telemetry/archive tests
  passed before extraction (including the added severity characterization);
  all passed afterwards, with extra annual-retry and late-response coverage.
  No artificial red failure is claimed for those refactors.

## Integrated validation

Final production-code checks:

| Command | Result |
| --- | --- |
| `CG_UI_PORT=4390 npm --prefix client run test:ui -- --workers=2` | **100 passed**, 1.8 minutes |
| `npm test` | **58 passed**, 0 failed/skipped |
| `npm run typecheck` | Root and client TypeScript passed |
| `npm run build` | Production Vite build passed, 1711 modules |
| `git diff --check` | Passed |

The UI suite includes both languages/manufacturer themes, 2560×720, stress
viewports, representative non-Edge cases, accepted Now regressions, gestures,
navigation, and existing wallet/archive/telemetry behavior.

The initial dependency junction caused Vite to reject external font paths.
Replaced only this worktree's client junction with a local `npm ci` installation;
all final runs use correctly served local fonts. Shared dependencies were not modified.

## Evidence

Persistent local evidence directory:
`C:\Users\Usuario\AppData\Local\Temp\opencode\ui-review-final-fixes-evidence`

- `ui-review-full-tests.log`: final 100-test run.
- `ui-review-server-tests.log`: 58 server tests.
- `ui-review-types.log`, `ui-review-build.log`: final type/build output.
- `contracts-refresh-error.png`, `map-refresh-error.png`,
  `economy-error.png`, `market-error.png`: final error states at 2560×720,
  English/RSI with deterministic fixtures. Original copies also live under this
  worktree's ignored `client/test-results/`.

Red failures were observed in the sequential test runs above; their temporary
Playwright traces/screenshots were replaced by later runs. Existing panel
before/after evidence remains documented in the #19–26 validation records.

## Integration and physical pending

Integration tip at validation remained `e8494ff8420bc55d8316f5518d35a46e571786ac`.
After committing, `git merge integration/ui-review-18` returned **Already up to
date**. `git merge-base --is-ancestor integration/ui-review-18 HEAD` succeeded.
No production files changed during this synchronization, so the final integrated
results above apply. No integration-branch merge or tracker closure was performed.

**Physical validation remains pending:** arm-distance reading, real Edge
touch precision/pinch, alert recognition, and comfort. Browser screenshots,
emulated gestures and stress CSS viewports do not certify a physical device
or Windows scaling.
