# Map IPC (#63)

`modules/map` combines visited places, the latest travel session, current location
and external cartography. It owns discovery filtering, location fallback, gateway
aliases and visit totals. Its `MapApplication.read()` interface accepts an
explicit history reader, location reader and `MapSource`; it imports no transport,
filesystem or database code.

`server/src/adapters/map.ts` supplies real SQLite history and the existing tailer.
Production supplies the existing `GameStarmap`, retaining its download/cache
lifetime. HTTP and IPC use the same application instance. Source errors and
cached data remain separate: a failed refresh does not erase cached cartography
or visited places.

## Integration points

- One named no-argument `map()` method / `cg:map` channel in the shared allowlist,
  preload and main handler. Main rejects payloads and unauthorized windows;
  the worker dispatches only that operation.
- The application dependency is optional for transitional fixtures; production
  and the desktop fixture explicitly supply it. There is no broker format change.
- `client/src/map-read.ts` selects IPC exclusively in desktop. Worker failure
  never falls back to HTTP. Map reads follow live location **and arrival time**,
  session and connection transitions, so returning to the same place or restarting
  the worker refreshes data while local selection/navigation survives.
- The existing effect releases its retry timer and discards obsolete reads on
  unmount/context change. It adds no live subscription.
- `server/src/store/places.ts`, `parser/names.ts` and `game/starmap.ts` retain
  compatibility exports for existing consumers of the now module-owned rules.
- Refresh errors overlay the map instead of shrinking its touch surface.

## Verification

`server/test/mapModule.test.ts` checks discovery, inferred systems, gateway
aliases, cache/error/no-data states and repeated arrivals in new sessions through
the public module. Existing starmap tests protect external-data reduction.
`client/desktop-tests/map.spec.ts` uses real Electron, worker, SQLite and simulated
cartography, with HTTP map requests blocked: initial equivalence, live arrival,
worker restart, selection, route, pan, pinch and failure geometry.
`client/tests/map-25.spec.ts` retains the broader touch, dimensions, themes,
loading and retry coverage.

Run desktop tests with `CG_DESKTOP_RESULTS=desktop-test-results/map` and browser
tests with an isolated `CG_UI_PORT`. Integrated evidence, published Checks and
issue closure belong to the integration owner.
