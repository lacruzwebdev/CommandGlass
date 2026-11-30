# Desktop dependency boundaries (#51 / #71)

The [packaged desktop inventory](packaged-desktop.md) is the current operation
and consumer inventory. Ticket-specific `*-ipc.md` notes describe their stage
of the migration; HTTP/SSE coexistence ended at #70.

- `modules/<capability>/index.ts` is the public interface. Rules and use cases
  import their own implementation or a public capability. Technology belongs in
  adapters. An index re-export does not exempt its target from checking.
- `shared/` contains technology-independent IPC contracts and validation. It
  may depend on other contracts and public capabilities. Neither shared code
  nor a capability can import a renderer or worker implementation.
- `client/src/` presents both windows. Its dependencies are local presentation,
  React, icons/fonts, assets, shared contracts and public capabilities. The only
  application transport available to these consumers is the named preload API.
- `server/src/main.ts` wires the isolated worker. `adapters/` connects
  capabilities to existing `store/` SQLite queries, `ingest/` log ingestion
  and `game/` telemetry, catalog, market and binding sources. The parser,
  state reducer, alert rules and localization cannot import these adapters.
  The import/stats CLIs still use the same worker-side implementation.
- `desktop/` owns windows, packaged asset loading, IPC and supervisor recovery.
  Main uses the native key sender and game-directory locator through
  `server/src/native/index.ts`; the worker keyboard message type is in `shared/`.
  Native code cannot pull SQLite or ingestion into the window supervisor.

`npm run check:architecture` checks runtime source in all five trees, including
the code retained from before the migration. Only desktop test fixtures,
build resources and generated desktop bundles are excluded there. There is no
per-file migration bypass. Type imports, re-exports, `require` and literal
dynamic imports participate in the file and capability cycle checks. Local
code imports must resolve inside the graph. The CLI fixtures in
`scripts/test/architecture.test.mjs` exercise forbidden edges as well as a
permitted SQLite adapter using a public capability.
