# Contracts IPC (#59)

`modules/contracts` owns mission reconstruction, briefing/history, kind and faction
statistics, blueprint receipt deduplication and live reward enrichment. Its public
`Contracts` interface receives history, source readers and language explicitly.
It has no SQLite, React, Electron or HTTP dependency.

`server/src/adapters/contracts.ts` supplies SQLite history and the existing
Wiki/StarStrings acquisition instances. The production composition root supplies
one Contracts instance to HTTP and worker IPC. The old `store/missions.ts` exports
are compatibility adapters for reports and history consumers, delegating rules to
the module.

Source semantics remain distinct: the game owns title/outcome/objectives; detail
exposes both external sources and their cache/error metadata; historical faction
totals are wiki estimates. Live rewards use wiki monetary values and community
reputation when present, falling back to wiki reputation. `modules/live` calls the
Contracts public enrichment function, preserving the existing live delivery,
notices and historical filtering.

## Shared integration points

- `contracts(limit?)`, `contract(id)` and `blueprints()` are named preload methods.
  Main and worker validate inputs independently; main uses the existing owned,
  top-level-window authorization. No generic invocation channel is exposed.
- Shared edits are confined to `shared/application-ipc.ts`,
  `desktop/application-{ipc,preload}.ts`, `server/src/adapters/application.ts`
  and the production/test composition roots. Validation and dispatch rules
  are localized in `shared/contracts-ipc.ts` and the Contracts adapter.
- `client/src/contracts.ts` selects IPC exclusively when the bridge exists.
  Failed IPC never falls back to HTTP. Transitional browser consumers retain HTTP.
- Contracts refresh on mission events, language changes and worker reconnection;
  selected briefing reads discard late replies. Hangar blueprint receipts refresh
  on receipt events and reconnection. Other Hangar operations remain transitional.
- The #56 fixture readiness handshake and #55 subscription recovery are retained.
  Test-only source and log controls are confined to `desktop/test/worker.ts`.

## Verification

`server/test/contractsModule.test.ts` covers public reads with SQLite, cached
sources after simulated HTTP 503, source matching, language, history and estimates.
Existing mission/source/live suites remain applicable.
`client/desktop-tests/contracts.spec.ts` exercises both sandboxed windows,
HTTP/IPC equivalence, blocked HTTP consumers, selection/detail, live objectives
and completion, notices/rewards, offline sources, validation, worker restart/loss
and blueprint receipts. Ports and outputs are isolated by the desktop harness.
Architecture checks include the Contracts module, presentation and restricted
IPC boundary. Integrated CI/evidence and issue closure belong to the integrator.
