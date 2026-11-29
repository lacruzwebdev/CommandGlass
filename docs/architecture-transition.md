# Capability migration — #51 / #52

`modules/<capability>/index.ts` is the public interface. Rules and use cases
may import their own implementation or another capability's public interface,
never technology packages or legacy code. Balance owns identity, environment,
freshness and persistence decisions; economic history cannot infer its value.

Balance's clock and persistence port are supplied explicitly in
`server/src/main.ts`, inside the existing isolated worker. The SQLite adapter
in `server/src/adapters/balance/sqlite.ts` preserves the installed settings keys
and atomically writes context invalidation. HTTP supplies game observations and
delegates reads to the same instance. Its startup session observation still
recovers login events ingested before transport startup. React consumes the
public contract and freshness rule; `shared/balance.ts` is a compatibility export.

## Explicit remaining inventory

`docs/agents/legacy-architecture.json` lists individual runtime files, grouped by
directory, rather than excluding legacy trees. New unclassified runtime files
fail CI. Remove entries as their responsibilities migrate:

- `server/src/api`: HTTP/SSE coordination, Trade and remaining operations.
- `server/src/game`: game integration, controls, telemetry and external data.
- `server/src/ingest`, `parser`, `state`, `store`: history, persistence and
  existing deep ingestion modules; preserve their behavior and schema.
- Server root and CLI: diagnostics, localization, configuration and developer tools.
- Client root, components and views: React presentation and temporary HTTP/SSE
  adapters, including Trade, controls, history, preferences and telemetry.
- `desktop`: existing worker supervision, windows, native integration and
  preload; IPC migration belongs to subsequent tickets.

The inventory exempts these files only from the pure-capability dependency
rule. **Every runtime source** still participates in private-interface and
cycle checks, including type imports, re-exports and literal dynamic imports.
Adapters may use technology but may not bypass capability interfaces.
Assets, generated bundles and tests are outside the runtime dependency graph.

`npm run check:architecture` is enforced by Checks. CLI fixture tests prove
technology, private access, cycle and unclassified-source detection. Tests for
Balance use its public interface with temporary SQLite and a controlled clock;
HTTP/gRPC regression scenarios protect the existing application's behavior.
