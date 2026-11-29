# Desktop application operations

Balance, Trade and Combat reads use `window.commandglassApplication` in both preloads.
React's `applicationRead` selects this bridge when present; IPC failure never
falls back to HTTP. Other operations and resource loading still use HTTP/SSE.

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
