# Desktop application operations

Stage record (#54–#69). For the final operation/consumer inventory and packaged
transport, see [Packaged desktop](packaged-desktop.md). The transitional HTTP
adapter described below was removed in #70.

Balance, Trade and Combat reads use `window.commandglassApplication` in both preloads.
React's `applicationRead` selects this bridge when present; IPC failure never
falls back to HTTP. History session/event/overview reads also use named IPC
operations (see [history-ipc.md](history-ipc.md)). Remaining operations and
resource loading still use HTTP/SSE during migration.

Contracts list/detail/statistics and blueprint receipts also use named restricted
IPC operations; see [Contracts IPC](contracts-ipc.md) for module/source semantics
and localized shared integration points.

Telemetry and Ship observations now use the named `telemetry()` and
`telemetryDebug()` bridge operations. `client/src/telemetry-read.ts` is their
transport seam; both HTTP and worker operations delegate to
`server/src/adapters/telemetry.ts` with the same `GameTelemetry` instance.
The existing per-window consumer loop combines MFD, Telemetry and Auto demand,
pauses hidden windows, aborts/discards late reads, and stops on last unmount.
Reads renew the existing worker acquisition lease (45-second idle grace);
they do not create game connections or persistent IPC subscriptions.
Worker loss fails reads without HTTP fallback; polling retries and the existing
supervisor window reload obtains a new initial reading after replacement.
Ship retains permitted interrupted readings with stale indication; a newly
mounted consumer never invents a reading. Control delivery is not involved.

Telemetry extension seams for parallel capability work:

- Two no-argument operations added to `ApplicationOperation`, preload and main
  allowlist; the broker payload format is unchanged.
- `ApplicationDependencies.telemetry` now requires `snapshot` and `debug` as
  well as `touch`. The production and desktop fixture already supply the same
  game acquisition instance.
- `applicationOperations.telemetry(debug)` also supplies the authoritative
  Balance snapshot, preserving the transitional HTTP response.

Extension points:

- Add a **named** method to `shared/application-ipc.ts` and
  `desktop/application-preload.ts`, not a generic invoke/send API.
- Register its channel and validate input in `desktop/application-ipc.ts`.
  Main authorizes owned, top-level local windows.
- Delegate in `server/src/adapters/application.ts` to a public application
  module. The production composition root supplies the **same instances** to
  HTTP and IPC; Balance ingestion remains owned by the worker.
- `WorkerRequests` correlates responses within one worker generation. Exit,
  replacement, send failure and a 30-second deadline settle requests; none are
  replayed. There is a 256-request bound. Balance's existing polling cancels
  on unmount and resumes after the supervisor reloads restored windows.

`npm run desktop:build && npm run test:desktop` runs the real Electron seam.
`desktop/test/` composes the production broker, handlers, preloads, HTTP adapter
and built React resources with a real SQLite store and simulated gRPC game /
market. Its main-process-only controls are not bundled into production.
`client/desktop-tests/harness.ts` manages isolated profiles and cleanup *after*
Chromium releases its Windows file handles. Test ports are OS-assigned; outputs
can be isolated with `CG_DESKTOP_RESULTS`.

Architecture checks include these adapters and prohibit migrated presentation
from importing Electron, Node or server/desktop code. Existing module privacy
and cycle checks apply. Native screen management, unrelated HTTP handlers and
other inventoried legacy capabilities remain transitional.

## Ships/catalog (#64)

`modules/ships/index.ts` is the public historical ship/catalog boundary:
`Ships.list`, `detail`, `names`, `resolver`, and `itemName`. It owns name
resolution, historical aggregation, equipment fallback and upgrade enrichment.
`createShips` composes SQLite/history and the existing cached WikiCatalog source;
main supplies one instance to HTTP and the worker. Archive uses `resolver()`;
Economy uses `itemName()`. Their surrounding history operations can migrate
independently while retaining these shared enrichment rules.

Named preload operations are `ships`, `shipDetail`, `shipNames` and
`catalogItemName`. `desktop/ships-ipc.ts` localizes channel registration and
identifier validation; `server/src/adapters/ships-ipc.ts` maps both transports
to the module. Existing `/api/hangar` reads select IPC through `shipRead`;
there is no new navigation entry. Ship reads have no telemetry/preference
mutation port, so consulting history cannot change Auto.

Tests cover the public module with real temporary SQLite and a simulated wiki,
including persistent-cache fallback and language changes. `ships.spec.ts`
exercises both preloads, HTTP equivalence, the active Archive consumer,
independent gRPC telemetry/Auto, rejected identifiers/origins, source failures
and worker loss. Desktop output and ports remain isolated by the existing harness.

### Controls

`controlCatalog()`, `controlFocus()` and `controlSend({ id, phase, confirm })`
are the only Controls preload operations. The worker resolves the user's
binding, sendability, press plan and confirmation through `modules/controls`;
HTTP delegates to the same instance. Release uses the original hold even
after catalogue or focus loss. Delivery does not update telemetry.

Electron owns the keyboard helper for each worker generation. Worker exit or
replacement closes the helper's stdin; the helper releases its outstanding
scan codes before exiting. The supervisor rejects input while a previous
helper drains. Lost acknowledgements are indeterminate and never replayed.
`client/desktop-tests/controls.spec.ts` exercises real Electron and the
PowerShell protocol with simulated Win32 input and gRPC game observations.
Physical keyboard delivery inside Star Citizen is a separate validation.

## Combat (#60)

`modules/combat` owns historical aggregation, ranking, corpse-burst deduplication
and feed/category limits. `server/src/adapters/combat/sqlite.ts` reads the existing
schema; the presentation adapter supplies the existing language/game-name rules.
The worker composes one `Combat` instance for HTTP and IPC. The named `combat()`
bridge takes no arguments; both Combate and Comercio's refinery read use it.
Existing live-event refresh and view retry behavior are preserved.

Shared-file integration points are additive: `combat` in the operation union,
bridge, preload, main handler, worker dispatch and worker/HTTP composition roots.
Desktop fixtures also supply that instance; their exact bridge-key assertion
must include it when merging other capabilities. Architecture enforcement covers
the module, adapters and both consuming views (Comercio's other reads remain
transitional). Combat statistics/history do not select a Mandos mode.

## Installation information and diagnostics (#69)

- Named preload operations: `desktopInfo`, `clientReport`, `saveDiagnostics`.
  `desktop/diagnostics-ipc.ts` is the native extension seam, registered with the
  same owned top-level-window authorization as Balance/Trade.
- `server/src/adapters/desktop-operations.ts` owns the shared operations used by
  HTTP and IPC. During transition `startServer` composes and returns `desktop`;
  both worker entry points pass that exact instance to `serveApplication`.
  When removing HTTP, compose it in the worker root with configuration, store,
  tailer, source summaries and connected-device summaries.
- Client reports retain renderer deduplication / 20-report cap, an 8192-byte
  input bound, 600/2000-character text bounds, the last 100 reports, and a shared
  30-report/minute worker limit (all local windows share the budget).
- Saving accepts only `{ gameLog: boolean }`. Main owns the native save dialog,
  selected destination and file write; the worker generates the existing ZIP.
  Neither destination nor archive bytes are exposed to the renderer. Cancellation
  skips generation, concurrent saves are rejected, failures settle without replay.
  Game.log remains opt-in/out with the existing 40 MiB tail bound.
- Real Electron coverage is `client/desktop-tests/diagnostics.spec.ts`. Native
  dialog choices are controlled from Playwright's main-process seam, never via
  a production renderer API; data, archives and profiles are temporary.
