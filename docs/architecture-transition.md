# Capability migration — #51 / #52 / #53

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

Trade's public `calculate` operation owns acquisition, Balance freshness checks
before and after market acquisition, historical context selection, cargo and
budget rules, and local/system route selection. `server/src/main.ts` explicitly
injects the shared Balance reader, telemetry acquisition, the existing UEX
cached market adapter, and log context. The context adapter resolves log location
metadata and supplies current/recent observations; Trade selects the location and
historical ship independently. The active telemetry vehicle is not a Trade input.

HTTP only decodes route parameters and maps the application result to its
existing JSON/status/localized error. UEX network/cache acquisition remains in
`server/src/game/uex.ts`; its old route exports forward to Trade's public
interface for compatibility. All extracted route rules are checked as pure
capability code. Market token configuration and commodity detail HTTP operations
remain in the explicit legacy inventory for the next transport stages.

## Explicit remaining inventory

`docs/agents/legacy-architecture.json` lists individual runtime files, grouped by
directory, rather than excluding legacy trees. New unclassified runtime files
fail CI. Remove entries as their responsibilities migrate:

- `server/src/api`: HTTP/SSE coordination, Trade token/detail adapters and remaining operations.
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
Trade's public-operation scenarios use controlled market promises and the Balance
clock to cover expiry, disconnect, identity/build/environment invalidation,
zero, recovery, historical context and route filters. The existing Trade/Balance
view scenarios continue to verify the temporary HTTP presentation contract.
