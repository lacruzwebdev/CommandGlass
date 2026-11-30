# Production operations after the packaged-desktop cutover (#70)

The console loads `commandglass://app/index.html`; settings loads
`commandglass://app/desktop.html`. Electron resolves both documents, scripts,
styles, icons and fonts from the client build shipped beside `app.asar`.
Neither the main process nor the isolated worker starts an application web
server. `npm start` and `CommandGlass.cmd` launch the desktop application.

## Operations and consumers

`shared/application-ipc.ts` defines the renderer contract. Each method has a
named preload binding and an authorized main-process handler. The worker
composition is in `server/src/main.ts`.

- Both windows: `subscribeLive` supplies the initial snapshot and subsequent
  state, status, events, alerts and preference changes. The subscription is
  released on teardown. Worker recovery obtains fresh state without reloading
  either window. `preferences` is also used by the tray to read its language;
  `updatePreferences` persists language and theme.
- Economy and Trade: `balance`, `trade`, `economy`, `commodity`, `marketToken`.
  Both the console market and initial desktop setup save the token via the same
  operation. Balance also enriches telemetry. No manual wallet mutation exists.
- Controls and telemetry: `controlCatalog`, `controlFocus`, `controlSend`,
  `telemetry`, `telemetryDebug`. Controls keeps its ordered delivery and
  independent main-process keyboard helper. Auto uses active telemetry.
- History: `historySessions`, `historyEvents`, `historyOverview` cover session
  selection, filters and pagination, contact timelines, recent events and the
  general overview. Archive reads `archiveHistory`, `archiveSummary` (including
  clipboard text), and `archiveYear`.
- Contracts and combat: `contracts`, `contract`, `blueprints`, `combat` supply
  contracts, briefing, receipts, combat history and refinery work.
- Contacts and map: `contacts`, `contact`, `contactNote`, `map` supply the list,
  details, editable marks/notes and map exploration.
- Ships: `ships`, `shipDetail`, `shipNames`, `catalogItemName` preserve the #64
  query contract. Archive and Economy use the worker's catalog enrichment;
  the retired Hangar navigation remains retired.
- Diagnostics: `desktopInfo`, `clientReport`, `saveDiagnostics`. The native
  dialog owns the destination. Connected panels are identified from live IPC
  subscriptions; the optional game log stays under the user's control.
- Native settings preload: game-directory selection, channel listing/switching,
  data folder, Windows startup, telemetry launcher, update status/check/install,
  display listing/toggling and display/update notifications. The console preload
  retains its owned-window text-entry/focus operation.

## Boundaries and compatibility

The asset protocol accepts packaged paths only. Application IPC requires the
owned window, its main frame and its exact document (hash navigation is local).
The renderers remain sandboxed, context-isolated and without Node integration.
Allowed external links, game gRPC, wiki/catalog, community sources, UEX and
updater connections are independent of application transport.

SQLite files and settings stay in their existing per-channel directories.
On upgrade, an inert Chromium document reads only recognized local preferences
from the former origin without making a request there. Existing preferences
at the new origin are never overwritten. `npm run import` and `npm run stats`
continue to use the store directly from Node.

## Verification

After `npm ci`, `npm ci --prefix client` and `npm run desktop:build`:

- `npm run test:desktop` exercises both real preloads, SQLite, worker recovery,
  live updates, controls and exports with controlled game and data sources.
- `npm run test:packaged` builds the unpacked Windows distribution and launches
  its executable with a private profile, a synthetic game directory and the old
  application port occupied. It checks migration, display opening, shared theme,
  Balance, fonts, images, absence of Node and absence of a worker TCP listener.
- `npm --prefix client run test:ui` and `evidence:mfd` use a test-only application
  bridge and isolated scenario data. Set `CG_UI_PORT` for each concurrent run
  and `CG_EVIDENCE` for captures. The fixture is absent from the production build.
