import { once } from 'node:events';
import { appendFileSync, existsSync, writeFileSync } from 'node:fs';
import { createServer, type ServerHttp2Stream } from 'node:http2';
import { join } from 'node:path';
import { createLiveData } from '../../server/src/adapters/live.ts';
import { createBalance } from '../../server/src/adapters/balance.ts';
import { createPreferences } from '../../server/src/adapters/preferences.ts';
import { createHistory } from '../../server/src/adapters/history.ts';
import { desktopOperations } from '../../server/src/adapters/desktop-operations.ts';
import { Store } from '../../server/src/store/db.ts';
import { getSetting, setSetting } from '../../server/src/store/economy.ts';
import { LiveTailer } from '../../server/src/ingest/tailer.ts';
import { GameTelemetry } from '../../server/src/game/telemetry.ts';
import { simulatedBindings } from './controls.ts';
import { workerKeyboard } from '../../server/src/adapters/keyboard.ts';
import { Controls } from '../../modules/controls/index.ts';
import { getLang } from '../../server/src/i18n.ts';
import { WikiMissions, slimMission } from '../../server/src/game/wiki.ts';
import { WikiCatalog } from '../../server/src/game/catalog.ts';
import { CommunityContracts } from '../../server/src/game/starstrings.ts';
import { GameStarmap } from '../../server/src/game/starmap.ts';
import { UexMarket } from '../../server/src/game/uex.ts';
import { BALANCE_FRESHNESS_MS } from '../../modules/balance/index.ts';
import { Trade, MarketDetails, type UexTerminal, type UexPrice } from '../../modules/trade/index.ts';
import { createEconomyCapabilities } from '../../server/src/adapters/economy.ts';
import { saveUexToken } from '../../server/src/store/uexToken.ts';
import { serveApplication, type ApplicationPort } from '../../server/src/adapters/application.ts';
import { serveLive } from '../../server/src/adapters/live-ipc.ts';
import { createShips } from '../../server/src/adapters/ships.ts';
import { emptyState } from '../../server/src/state/reducer.ts';
import { Combat } from '../../modules/combat/index.ts';
import { sqliteCombat } from '../../server/src/adapters/combat/sqlite.ts';
import { combatPresentation } from '../../server/src/adapters/combat/presentation.ts';
import { seedArchive } from './archive.ts';
import { sqliteArchive } from '../../server/src/adapters/archive.ts';
import { Contacts } from '../../modules/contacts/index.ts';
import { sqliteContacts } from '../../server/src/adapters/contacts/sqlite.ts';
import { importBackups } from '../../server/src/ingest/importer.ts';
import { createContracts } from '../../server/src/adapters/contracts.ts';
import { createMap } from '../../server/src/adapters/map.ts';
import type { MapSource } from '../../modules/map/index.ts';

const parent = (process as unknown as { parentPort: ApplicationPort }).parentPort;
const dir = process.env.CG_DATA_DIR!;
const store = new Store(join(dir, 'fixture.db'));
if (process.env.CG_ARCHIVE_FIXTURE) seedArchive(store);
if (!getSetting(store, 'lang')) setSetting(store, 'lang', 'en');
const game = createServer();
let stream: ServerHttp2Stream | undefined;
game.on('stream', s => { stream = s; s.respond({ ':status': 200, 'content-type': 'application/grpc' }); });
game.listen(0, '127.0.0.1');
await once(game, 'listening');
const address = game.address();
if (!address || typeof address === 'string') throw new Error('No game port');
let now = Date.now();
const telemetry = new GameTelemetry({ ports: [address.port], now: () => now });
const log = join(dir, 'Game.log');
if (!existsSync(log)) writeFileSync(log, '<2026-11-28T12:00:00.000Z> BackupNameAttachment=" Build(10000055) 28 Nov 26 (12 00 00)"\n');
const tailer = new LiveTailer(store, log, 20);
tailer.start();
const { balance, dispose: stopObserving } = createBalance({ store, now: () => now, gameDir: dir, telemetry, tailer });
process.once('exit', stopObserving);
const market = new UexMarket(dir, () => 'simulated-token');
const terminal = (id: number, name: string): UexTerminal => ({
  id, name, displayname: name, nickname: name, star_system_name: 'Stanton',
  planet_name: null, moon_name: null, space_station_name: null, city_name: null,
  outpost_name: null, is_available_live: 1, is_visible: 1, is_player_owned: 0, max_container_size: 32,
});
const price = (id_terminal: number, price_buy: number, price_sell: number): UexPrice => ({
  id_commodity: 1, id_terminal, price_buy, price_sell, scu_buy: 100, scu_sell_stock: 0,
  scu_sell: 0, date_modified: 1_790_000_000, commodity_name: 'Gold', terminal_name: 'Terminal',
});
market.terminals = async () => [terminal(1, 'Baijini Point'), terminal(2, 'Area18')];
market.commodities = async () => [{ id: 1, name: 'Gold', code: 'GOLD', is_illegal: 0, is_raw: 0 }];
market.vehicles = async () => [];
let mode = 'normal';
let release: (() => void) | undefined;
let waiting: (() => void) | undefined;
let entered = false;
market.prices = async () => {
  if (mode === 'error') throw new Error('Simulated market failure');
  if (mode === 'delay') await new Promise<void>(resolve => {
    release = resolve;
    entered = true;
    waiting?.();
  });
  return [price(1, 100, 0), price(2, 0, 150)];
};
const trade = new Trade({
  market, balance, acquireBalance: () => telemetry.touch(), channel: 'LIVE',
  context: () => ({ current: { ship: null, location: { name: 'Baijini Point', system: 'Stanton', since: '2026-11-28T12:00:00Z' } }, recent: [] }),
});
const combat = new Combat(sqliteCombat(store), combatPresentation);
const catalog = new WikiCatalog(dir);
catalog.vehicleNames = async () => [ ...(process.env.CG_ARCHIVE_FIXTURE ? [{ className: 'ANVL_Carrack', name: 'Carrack', gameName: 'Anvil Carrack' }] : []), { className: 'ANVL_Arrow', name: 'Arrow', gameName: 'Anvil Arrow' }];
catalog.ship = async () => null;
catalog.itemName = async () => null;
const ships = createShips(store, tailer, catalog);
const capabilities = createEconomyCapabilities({ store, balance, telemetry, ships, uex: market, sharedDir: dir });
capabilities.marketDetails = new MarketDetails({
  terminals: () => market.terminals(), prices: () => market.prices(),
  check: token => UexMarket.check(token, async () => {
    if (token.startsWith('Network')) throw new Error('Simulated network unavailable');
    return token.startsWith('Valid') ? Response.json({ status: 'ok' }) : new Response('', { status: 401 });
  }),
  save: token => saveUexToken(store, dir, token), forget: () => market.forget(),
});
const contacts = new Contacts(sqliteContacts(store), () => null);
const bindings = simulatedBindings();
const controls = new Controls(bindings, workerKeyboard(parent), getLang);
const mapSource: MapSource = {
  get info() { return { source: 'simulated', build: existsSync(join(dir, 'map-ready')) ? 'test' : null, fetchedAt: null, error: null }; },
  get: () => existsSync(join(dir, 'map-ready')) ? {
    systems: [{ name: 'Stanton', belts: [], bodies: [
      { id: 'star', name: 'Stanton', kind: 'star', parent: null, x: 0, y: 0 },
      { id: 'hur', name: 'Hurston', kind: 'planet', parent: 'star', x: -900, y: -100 },
      { id: 'arc', name: 'ArcCorp', kind: 'planet', parent: 'star', x: 1000, y: 100 },
    ] }], jumps: [],
  } : null,
};
const map = createMap(store, tailer, mapSource);
const wiki = new WikiMissions(dir);
wiki.lookup = () => null;
wiki.lastError = 'Simulated offline source';
const community = new CommunityContracts(dir, dir);
community.lookup = () => null;
community.lastError = 'Simulated offline source';
const contracts = createContracts(store, wiki, community);
const archive = sqliteArchive(store, community, () => ships.resolver());
const config = { gameDir: dir, gameDirFound: false };
const starmap = new GameStarmap(dir);
const live = createLiveData({ store, tailer, wiki, community, gameDir: config.gameDir });
const preferences = createPreferences(store, () => live.refresh());
const history = createHistory(store, () => tailer.status().sessionId);
const subscriptions = serveLive(parent, live);
const desktop = desktopOperations(() => ({ config, store, tailer, devices: subscriptions.devices(),
  sources: { wiki: wiki.info, community: community.info, starmap: starmap.info, uex: { configured: market.configured } },
}), () => market.configured);
let delayPreferenceReply = false;
let preferenceReply: unknown;
const preferenceRequests = new Set<number>();
let delayPlanner = false;
let plannerWaiting: (() => void) | undefined;
let plannerPending = false;
const plannerRequests = new Set<number>();
serveApplication({
  on(_event, listener) {
    return parent.on('message', event => {
      const message = event.data as { operation?: string; id: number };
      if (message.operation === 'updatePreferences') preferenceRequests.add(message.id);
      if (message.operation === 'planner' && delayPlanner) plannerRequests.add(message.id);
      listener(event);
    });
  },
  postMessage(message) {
    const result = message as { id: number };
    if (plannerRequests.delete(result.id)) {
      parent.postMessage({ type: 'fixture:retired-reply', result: message });
      plannerPending = true;
      plannerWaiting?.();
      return;
    }
    if (preferenceRequests.delete(result.id) && delayPreferenceReply) preferenceReply = message;
    else parent.postMessage(message);
  },
}, { plannerDirectory: dir, telemetry, balance, trade, combat, ships, archive, contracts, contacts, desktop, preferences, history, controls, map, ...capabilities });
parent.postMessage({ type: 'ready' });
parent.on('message', async ({ data }) => {
  const message = data as { type: string; id: number; args: { command: string; value: number } };
  if (message.type !== 'fixture') return;
  const { command, value } = message.args;
  if (command === 'planner-delay') delayPlanner = true;
  if (command === 'planner-waiting' && !plannerPending) await new Promise<void>(resolve => { plannerWaiting = resolve; });
  if (command === 'block-worker') {
    parent.postMessage({ type: 'fixture:done', id: message.id });
    const gate = join(dir, 'block-worker');
    const deadline = Date.now() + 10_000;
    const wait = new Int32Array(new SharedArrayBuffer(4));
    while (existsSync(gate) && Date.now() < deadline) Atomics.wait(wait, 0, 0, 20);
    return;
  }
  if (command === 'remove-hold-binding') bindings.get('en').maps[0]!.actions.splice(1, 1);
  if (command === 'map-seed') {
    writeFileSync(join(dir, 'map-ready'), '');
    const session = store.openSession('map', null, 1);
    const ts = `2026-11-28T12:0${value ?? 1}:00Z`;
    store.insertEvents(session.id, [{
      ts, type: 'travel.location', category: 'travel',
      importance: 1, summary: 'Lorville', data: { code: 'Stanton1_Lorville', name: 'Lorville', system: 'Stanton', body: 'Hurston' },
    }]);
    if (tailer.state) tailer.state.location = { code: 'Stanton1_Lorville', name: 'Lorville', system: 'Stanton', body: 'Hurston', since: ts };
    live.refresh();
  }
  if (command === 'combat-history') {
    const session = store.openSession('combat-archive', '2025', 1);
    const insert = store.db.prepare('INSERT INTO events(session_id, ts, type, category, importance, summary, summary_en, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?)');
    insert.run(session.id, '2025-06-01T12:00:00Z', 'combat.vehicle_destroyed', 'combat', 1,
      'Nave histórica perdida', 'Historical ship lost', JSON.stringify({ mine: true, destroyed: true, killer: 'Archive pirate', ship: 'Anvil Arrow', reason: 'Collision' }));
    insert.run(session.id, '2025-06-01T12:01:00Z', 'law.crime', 'combat', 1,
      'Delito histórico', 'Historical crime', JSON.stringify({ crime: 'Homicide', against: 'Pilot' }));
    insert.run(session.id, '2025-06-01T12:02:00Z', 'economy.refinery', 'economy', 1,
      'Refinería histórica', 'Historical refinery', JSON.stringify({ station: 'ARC-L1', orders: 2 }));
  } else if (command === 'combat-error') store.db.exec('ALTER TABLE events RENAME TO unavailable_events');
  else if (command === 'combat-recover') store.db.exec('ALTER TABLE unavailable_events RENAME TO events');
  if (command === 'preferences-delay') delayPreferenceReply = true;
  if (command === 'preferences-release') {
    delayPreferenceReply = false;
    if (preferenceReply) parent.postMessage(preferenceReply);
    preferenceReply = undefined;
  }
  if (command === 'vehicle-anvil' || command === 'vehicle-drake') {
    telemetry.touch();
    if (!stream || stream.destroyed) await once(game, 'stream');
    const name = Buffer.from(command === 'vehicle-anvil' ? 'ANVL_Carrack' : 'DRAK_Cutlass_Black');
    const vehicle = Buffer.concat([Buffer.from([18, name.length]), name]);
    const payload = Buffer.concat([Buffer.from([26, vehicle.length + 2, 18, vehicle.length]), vehicle]);
    const header = Buffer.alloc(5);
    header.writeUInt32BE(payload.length, 1);
    const received = once(telemetry, 'frame');
    stream!.write(Buffer.concat([header, payload]));
    await received;
  }
  if (command === 'contracts-cached') {
    wiki.lookup = () => slimMission({
      debug_name: 'Guild_Bounty', faction: { name: 'Guild' }, reward_min: 2500, reward_max: 5000,
      reputation_gained: [{ faction: 'Guild', amount: 25 }],
    });
    community.lookup = () => ({
      debugNames: ['Guild_Bounty'], title: 'IPC Bounty', reputation: '150', reputationValue: 150,
      cooldown: '10 min', hostiles: ['Arrow'], blueprints: [{ rank: 'Member', items: ['Arrow'] }], hasBlueprints: true,
    });
  }
  if (command === 'contracts-accept' || command === 'contracts-complete' || command === 'contracts-objective') {
    const ts = new Date().toISOString();
    const received = once(tailer, 'events');
    const text = command === 'contracts-objective' ? 'New Objective: Protect the convoy'
      : `${command === 'contracts-accept' ? 'Contract Accepted' : 'Contract Complete'}: IPC Bounty`;
    appendFileSync(log, `<${ts}> [Notice] <SHUDEvent_OnNotification> Added notification "${text}: " [59] to queue. New queue size: 1, MissionId: [6c1a2b3c-0000-4000-8000-000000000059], ObjectiveId: [] [Team_CoreGameplayFeatures][Missions][Comms]\n`);
    await received;
  }
  if (command === 'log') {
    const ts = new Date(Date.now() - value).toISOString();
    const received = once(tailer, 'events');
    appendFileSync(log, `<${ts}> [Notice] <SHUDEvent_OnNotification> Added notification "Received Blueprint: Live IPC ${ts}: " [1] to queue. New queue size: 1, MissionId: [], ObjectiveId: [] [Team_CoreGameplayFeatures][Missions][Comms]\n`);
    await received;
  } else if (command === 'log-quit') {
    const received = once(tailer, 'events');
    appendFileSync(log, `<${new Date(now).toISOString()}> [Notice] <SystemQuit> reason=User requested quit [System]\n`);
    await received;
  } else if (command === 'history-seed') {
    const archive = join(dir, 'Game Build(10000058) 27 Nov 26 (12 00 00).log');
    writeFileSync(archive, Array.from({ length: value || 125 }, (_, i) =>
      `<2026-11-27T12:00:01.000Z> [Notice] <SHUDEvent_OnNotification> Added notification "Received Blueprint: Archive ${i}: " [1] to queue. New queue size: 1, MissionId: [], ObjectiveId: [] [Team_CoreGameplayFeatures][Missions][Comms]\n`).join(''));
    importBackups(store, dir);
  } else if (command === 'contacts-seed') {
    const session = store.openSession('contacts', null, 1);
    store.insertEvents(session.id, [{
      ts: '2026-11-20T10:00:00Z', type: 'social.party_member_joined', category: 'social',
      importance: 1, summary: 'Pilot joined', data: { name: 'Pilot' }, mentions: [{ name: 'Pilot', role: 'party' }],
    }]);
  }
  if (command === 'telemetry-missing' || command === 'telemetry-zero') {
    telemetry.touch();
    if (!stream || stream.destroyed) await once(game, 'stream');
    const payload = Buffer.from(command === 'telemetry-missing'
      ? [26, 5, 18, 3, 10, 1, 65]
      : [26, 11, 18, 9, 10, 1, 65, 66, 2, 26, 0, 74, 0]);
    const header = Buffer.alloc(5);
    header.writeUInt32BE(payload.length, 1);
    const received = once(telemetry, 'frame');
    stream!.write(Buffer.concat([header, payload]));
    await received;
  } else if (command === 'balance') {
    telemetry.touch();
    if (!stream) await once(game, 'stream');
    const number = Buffer.alloc(9);
    number[0] = 33;
    number.writeDoubleLE(value, 1);
    const payload = Buffer.concat([Buffer.from([50, 11, 18, 9]), number]);
    const header = Buffer.alloc(5);
    header.writeUInt32BE(payload.length, 1);
    const received = once(telemetry, 'frame');
    stream!.write(Buffer.concat([header, payload]));
    await received;
  } else if (command === 'economy-history') {
    const session = store.openSession('economy-fixture', null, 1);
    store.insertEvents(session.id, [
      { ts: '2026-11-28T12:00:00Z', type: 'economy.buy', category: 'economy', importance: 1,
        summary: 'Purchase', data: { item: 'Drink_water', quantity: 51, price: 306, shop: 'SCShop_Test' } },
      { ts: '2026-11-28T12:00:01Z', type: 'economy.reward', category: 'economy', importance: 1,
        summary: 'Reward', data: { amount: 500 } },
    ]);
  } else if (command === 'telemetry-disconnect') {
    const disconnected = once(telemetry, 'disconnected');
    stream!.close();
    await disconnected;
    stream = undefined;
  } else if (command === 'ships-fixture') {
    const state = emptyState();
    state.startedAt = state.lastEventAt = `${new Date().getFullYear()}-01-01T12:00:00Z`;
    const session = store.openSession('historical-ships', null, 1);
    store.insertEvents(session.id, [{
      ts: state.lastEventAt, type: 'ship.boarded', category: 'travel', importance: 1,
      summary: 'Historical ship', data: { ship: 'Anvil Arrow', own: true },
    }]);
    store.updateSessionProgress(session.id, 0, 1, state);
    telemetry.touch();
    if (!stream) await once(game, 'stream');
    const cls = Buffer.from('DRAK_Cutlass_Black');
    const vehicle = Buffer.concat([Buffer.from([18, cls.length]), cls]);
    const block = Buffer.concat([Buffer.from([18, vehicle.length]), vehicle]);
    const payload = Buffer.concat([Buffer.from([26, block.length]), block]);
    const header = Buffer.alloc(5);
    header.writeUInt32BE(payload.length, 1);
    const received = once(telemetry, 'frame');
    stream!.write(Buffer.concat([header, payload]));
    await received;
  } else if (command === 'catalog-error') catalog.vehicleNames = async () => { throw new Error('Catalog source failed'); };
  else if (command === 'stale') now += BALANCE_FRESHNESS_MS + 1;
  else if (command === 'market-error') mode = 'error';
  else if (command === 'market-delay') { mode = 'delay'; entered = false; }
  else if (command === 'market-waiting' && !entered) await new Promise<void>(resolve => { waiting = resolve; });
  else if (command === 'market-release') { mode = 'normal'; release?.(); }
  parent.postMessage({ type: 'fixture:done', id: message.id });
});
