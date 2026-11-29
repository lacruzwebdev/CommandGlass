# Desktop application operations

Balance and Trade routes use `window.commandglassApplication` in both preloads.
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
