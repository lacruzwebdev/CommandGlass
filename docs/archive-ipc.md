# Archive IPC (#65)

`modules/archive/index.ts` is the public Archive interface. Session aggregation,
annual aggregation and export text live in the technology-independent module.
`sqliteArchive` supplies historical reads and existing mission/ship/place folds,
localized strings and the catalog name resolver. The composition root shares one
Archive instance between HTTP and IPC. No schema or stored data changes.

The console uses `archiveHistory`, `archiveSummary(id | 'last')` and
`archiveYear(year)` through the restricted application preload. Both main and
worker validate session/year input. IPC failure stays an error; it never retries
over HTTP. The existing copy-summary action exports the returned text using the
clipboard, awaits completion, and requires no URL navigation or HTTP download.

## Integration seams for parallel IPC work

- Append named methods in `shared/application-ipc.ts`,
  `desktop/application-preload.ts` and `desktop/application-ipc.ts`.
- `WorkerRequests.request` accepts an unknown payload; the main and worker
  allowlists own operation-specific validation.
- Add capability dependencies/dispatch in `server/src/adapters/application.ts`;
  keep each module instance shared in `server/src/main.ts`.
- Archive-specific validation is in `shared/archive-ipc.ts`; presentation
  selection is in `client/src/archive.ts`. `useReplacementJson` accepts a stable
  reader while retaining its existing default and stale-selection protection.
- The desktop fixture adds `fixtureArchive` in its own file. Preserve other
  agents' dependencies in `desktop/test/worker.ts` when integrating.
- Extend the exact bridge allowlist assertion in
  `client/desktop-tests/balance-trade.spec.ts` with every integrated named method.

Validation: `server/test/archive.test.ts` uses temporary SQLite, including
reopening saved historical data, empty periods, localization and enriched names.
`client/desktop-tests/archive.spec.ts` runs the actual Electron/worker/SQLite
path, compares HTTP/IPC during transition, blocks Archive HTTP reads, selects
sessions/years, checks the OS clipboard, and verifies worker loss does not
fall back. Its ports are OS-assigned and `CG_DESKTOP_RESULTS` isolates output.
