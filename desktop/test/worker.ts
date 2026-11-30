import { once } from 'node:events';
import { appendFileSync, existsSync, writeFileSync } from 'node:fs';
import { createServer, type ServerHttp2Stream } from 'node:http2';
import { join } from 'node:path';
import { startServer } from '../../server/src/api/server.ts';
import { Store } from '../../server/src/store/db.ts';
import { setSetting } from '../../server/src/store/economy.ts';
import { LiveTailer } from '../../server/src/ingest/tailer.ts';
import { GameTelemetry } from '../../server/src/game/telemetry.ts';
import { BindingsService } from '../../server/src/game/bindings.ts';
import { KeySender } from '../../server/src/game/keysender.ts';
import { WikiMissions, slimMission } from '../../server/src/game/wiki.ts';
import { WikiCatalog } from '../../server/src/game/catalog.ts';
import { CommunityContracts } from '../../server/src/game/starstrings.ts';
import { GameStarmap } from '../../server/src/game/starmap.ts';
import { UexMarket } from '../../server/src/game/uex.ts';
import { GameBalance, BALANCE_FRESHNESS_MS } from '../../modules/balance/index.ts';
import { Trade, type UexTerminal, type UexPrice } from '../../modules/trade/index.ts';
import { sqliteBalance } from '../../server/src/adapters/balance/sqlite.ts';
import { serveApplication, type ApplicationPort } from '../../server/src/adapters/application.ts';
import { serveLive } from '../../server/src/adapters/live-ipc.ts';
import { Contacts } from '../../modules/contacts/index.ts';
import { sqliteContacts } from '../../server/src/adapters/contacts/sqlite.ts';
import { createContracts } from '../../server/src/adapters/contracts.ts';

const parent = (process as unknown as { parentPort: ApplicationPort }).parentPort;
const dir = process.env.CG_DATA_DIR!;
const store = new Store(join(dir, 'fixture.db'));
setSetting(store, 'lang', 'en');
const game = createServer();
let stream: ServerHttp2Stream | undefined;
game.on('stream', s => { stream = s; s.respond({ ':status': 200, 'content-type': 'application/grpc' }); });
game.listen(0, '127.0.0.1');
await once(game, 'listening');
const address = game.address();
if (!address || typeof address === 'string') throw new Error('No game port');
let now = Date.now();
const telemetry = new GameTelemetry({ ports: [address.port], now: () => now });
const balance = new GameBalance(sqliteBalance(store), () => now, dir);
const log = join(dir, 'Game.log');
if (!existsSync(log)) writeFileSync(log, '<2026-11-28T12:00:00.000Z> BackupNameAttachment=" Build(10000055) 28 Nov 26 (12 00 00)"\n');
const tailer = new LiveTailer(store, log, 20);
tailer.start();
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
const contacts = new Contacts(sqliteContacts(store), () => null);
const wiki = new WikiMissions(dir);
wiki.lookup = () => null;
wiki.lastError = 'Simulated offline source';
const community = new CommunityContracts(dir, dir);
community.lookup = () => null;
community.lastError = 'Simulated offline source';
const contracts = createContracts(store, wiki, community);
const { server, live } = startServer({
  config: { gameDir: dir, gameDirFound: false, port: Number(process.env.CG_FIXTURE_PORT ?? 0) }, store, tailer,
   telemetry, balance, trade, contacts, contracts, uex: market,
  bindings: new BindingsService(dir, dir), keys: new KeySender(dir),
  wiki, catalog: new WikiCatalog(dir),
  community, starmap: new GameStarmap(dir),
});
serveLive(parent, live);
serveApplication(parent, { telemetry, balance, trade, contacts, contracts });
await once(server, 'listening');
const httpAddress = server.address();
if (!httpAddress || typeof httpAddress === 'string') throw new Error('No HTTP port');
parent.postMessage({ type: 'ready', port: httpAddress.port });
parent.on('message', async ({ data }) => {
  const message = data as { type: string; id: number; args: { command: string; value: number } };
  if (message.type !== 'fixture') return;
  const { command, value } = message.args;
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
    balance.login({ accountId: 'pilot' });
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
  } else if (command === 'telemetry-disconnect') {
    const disconnected = once(telemetry, 'disconnected');
    stream!.close();
    await disconnected;
    stream = undefined;
  } else if (command === 'stale') now += BALANCE_FRESHNESS_MS + 1;
  else if (command === 'market-error') mode = 'error';
  else if (command === 'market-delay') { mode = 'delay'; entered = false; }
  else if (command === 'market-waiting' && !entered) await new Promise<void>(resolve => { waiting = resolve; });
  else if (command === 'market-release') { mode = 'normal'; release?.(); }
  parent.postMessage({ type: 'fixture:done', id: message.id });
});
