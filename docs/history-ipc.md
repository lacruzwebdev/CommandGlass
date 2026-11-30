# History / Bitácora (#58)

`modules/history` exposes session listing, the general overview and filtered
event queries. The worker composes one History instance through
`server/src/adapters/history.ts`; HTTP and IPC use that same instance and
`historyOperation`. SQLite and localization remain in the existing Store
adapter. An absent current session returns no events, rather than all history.

The named preload methods are `historySessions`, `historyOverview` and
`historyEvents`. Main authorizes the same owned top-level windows as other
application operations. Main and worker validate bounded query arguments.
History uses the existing generation-scoped request broker, with no new
subscription or replay mechanism.

`client/src/history.ts` redirects History reads from all existing consumers
(Bitácora, Ahora, Archivo and contact event lists) to IPC. IPC failure does not
fall back to HTTP. Bitácora uses #55's shared live feed, deduplicates by event ID,
reloads sessions/events on reconnection or current-session changes, and retains
its local filters. Late pagination cannot enter a replacement query.

Archive import and live tailing still use `SessionIngestor`, including the
shared key, parser version and saved byte offset. There is no schema migration
or Electron dependency in import/statistics CLI tools. Per-session analytical
summaries, wrapped statistics and other Archivo resources remain separate
legacy capabilities; the migrated general summary is `/api/overview`.

## Parallel integration points

- Shared edits are additive: three `ApplicationBridge` methods,
  `HistoryOperation` in the request union, three preload wrappers,
  one `registerHistoryIpc` call and worker dispatch/dependency.
- `startServer` returns `history` alongside `server`/`live`; production and the
  desktop fixture pass that exact instance to `serveApplication`.
- Main handlers and validation live in History-specific files to keep shared
  registrations small. The #56 readiness harness is untouched.

## Verification

- `server/test/historyModule.test.ts`: real temporary SQLite, archived import,
  reopening the database, continuing the same session through live ingestion,
  idempotent reimport, overview, current-session semantics, search and cursor
  pagination.
- `client/desktop-tests/history.spec.ts`: real Electron/utility worker,
  HTTP/IPC equivalence, restricted input, live deduplication, archived
  pagination and re-reading persisted changes on recovery while keeping filters.
- `client/tests/ui-review-19.spec.ts`: existing filters, languages, layout,
  errors/retry and pagination, plus a delayed-page/filter replacement regression.

Desktop ports/profiles are OS-isolated. Set `CG_DESKTOP_RESULTS` to a dedicated
output directory; browser tests use `CG_UI_PORT=45858` for this worktree.
Integrated CI, final evidence and issue closure belong to the integration owner.
