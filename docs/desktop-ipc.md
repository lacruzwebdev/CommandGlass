# Desktop application operations

Balance and Trade routes use `window.commandglassApplication` in both preloads.
React's `applicationRead` selects this bridge when present; IPC failure never
falls back to HTTP. Other operations and resource loading still use HTTP/SSE.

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
