# Economy / market extension (#62)

Named preload operations: `economy()`, `commodity(id)`, `marketToken(token)`.
Both IPC boundaries validate inputs; the token operation returns only success
or a localized error code/message, never the credential or provider response.
Renderer callers live in `client/src/economy.ts`; desktop failures never retry
over HTTP. The non-desktop transitional adapter remains for existing tests.

`modules/economy` owns movement totals, grouping, limits and name resolution.
It can read Balance and request telemetry acquisition, but cannot change Balance.
`MarketDetails` (public `modules/trade` export) owns commodity selection and token
validation/save/invalidation. `server/src/adapters/economy.ts` supplies SQLite,
catalog, shared token persistence and UEX. Production injects the same capability
instances into HTTP and IPC from `server/src/main.ts`.

Parallel integration seams: append operations in `shared/application-ipc.ts`,
`desktop/application-preload.ts`, `desktop/application-ipc.ts` and the worker
allowlist in `server/src/adapters/application.ts`. Economy rules and transport
result mapping are localized in their own module/adapter; retain other agents'
operations when combining these registration points. `WorkerRequests.request`
accepts the economy scalar inputs in addition to Trade's request.

Successful token replacement invalidates memory and persisted market resources.
A generation guard prevents an old pending download from restoring discarded
prices or errors. Shared token storage remains `store/uexToken.ts`, independent
of LIVE/PTU history. No schema migration.

Verification: `server/test/economy-application.test.ts` covers movement semantics,
commodity detail, token failures and cache generation behavior with simulated
market responses. `client/desktop-tests/economy.spec.ts` covers both real Electron
preloads, SQLite movements, HTTP equivalence, Balance invariance, visible token
errors, secret-free replies and React operation with migrated HTTP blocked.
Existing Balance and shared-token persistence scenarios remain part of the suite.
