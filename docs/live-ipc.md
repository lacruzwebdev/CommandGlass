# Live IPC (#55)

`modules/live` owns the shared state projection, recent-event delivery, the
120-second historical-notice filter, subscriber lifetime and heartbeat cleanup.
`server/src/adapters/live.ts` connects existing log ingestion, localization,
mission sources and stored preferences. HTTP `/api/state`, SSE and desktop IPC
consume the same instance returned by `startServer`.

## Extension points for integration

- `ApplicationBridge.subscribeLive(callback)` is the only new renderer method.
  It returns an idempotent disposer. Existing Balance/Trade operations and their
  request broker remain independent.
- `desktop/live-ipc.ts` registers named channels separately from
  `registerApplicationIpc`; use the same owned top-level window authorization.
  Navigation, renderer loss and destruction release every window subscription.
- `WorkerLive` attaches alongside `WorkerRequests` in the supervisor. It waits
  for worker `ready`, restores only subscriptions, and discards retired-worker
  callbacks. Do not reload surviving windows on readiness: their local
  presentation remains intact, and existing polling continues.
- `serveLive(parent, live)` attaches separately from `serveApplication`.
  Its disposer removes its port listener and worker-side subscriptions.
- `client/src/stream.ts` shares one subscription between LiveProvider and
  preferences. Electron uses IPC exclusively; browser development retains SSE.
  The `settings` event remains here so #56 can extend preference operations
  without creating another live transport. Call `live.refresh()` after a
  preference write to publish updated settings and localized state.
- Live messages contain named `state`, `status`, `events`, `alerts`, `settings`
  and `connection` events. Initial delivery includes state/status, bounded recent
  events, empty notices and settings before connected. Transient notices are
  never replayed to a new subscriber. Renderer event/notice history resets on
  disconnect because event IDs belong to a worker's game database.

## Verification

`server/test/liveModule.test.ts` exercises real SQLite/log ingestion and release
of the public tailer's subscriptions. `client/desktop-tests/live.spec.ts` uses
two real sandboxed Electron windows and a real utility worker: SSE/IPC initial
equivalence, log updates, historical-notice filtering, window closure,
idempotent cancellation, two worker restarts, and deliberately late callbacks
captured from the retired worker. React also renders notices with live HTTP
requests blocked. Fixture controls exist only in test main/worker entry points.

Ports and profiles are isolated by the harness; output stays in the worktree
or the directory selected by `CG_DESKTOP_RESULTS`. Integrated CI/evidence and
issue closure remain the integration owner's responsibility.
