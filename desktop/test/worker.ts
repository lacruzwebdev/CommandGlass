import { once } from 'node:events';
import { createServer, type ServerHttp2Stream } from 'node:http2';
import { join } from 'node:path';
import { startServer } from '../../server/src/api/server.ts';
import { Store } from '../../server/src/store/db.ts';
import { setSetting } from '../../server/src/store/economy.ts';
import { LiveTailer } from '../../server/src/ingest/tailer.ts';
import { GameTelemetry } from '../../server/src/game/telemetry.ts';
import { BindingsService } from '../../server/src/game/bindings.ts';
import { KeySender } from '../../server/src/game/keysender.ts';
import { WikiMissions } from '../../server/src/game/wiki.ts';
import { WikiCatalog } from '../../server/src/game/catalog.ts';
import { CommunityContracts } from '../../server/src/game/starstrings.ts';
import { GameStarmap } from '../../server/src/game/starmap.ts';
import { UexMarket } from '../../server/src/game/uex.ts';
import { GameBalance, BALANCE_FRESHNESS_MS } from '../../modules/balance/index.ts';
import { Trade, MarketDetails, type UexTerminal, type UexPrice } from '../../modules/trade/index.ts';
import { createEconomyCapabilities } from '../../server/src/adapters/economy.ts';
import { saveUexToken } from '../../server/src/store/uexToken.ts';
import { sqliteBalance } from '../../server/src/adapters/balance/sqlite.ts';
import { serveApplication, type ApplicationPort } from '../../server/src/adapters/application.ts';
import { Contacts } from '../../modules/contacts/index.ts';
import { sqliteContacts } from '../../server/src/adapters/contacts/sqlite.ts';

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
const tailer = new LiveTailer(store, join(dir, 'Game.log'));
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
const catalog = new WikiCatalog(dir);
const capabilities = createEconomyCapabilities({ store, balance, telemetry, catalog, uex: market, sharedDir: dir });
capabilities.marketDetails = new MarketDetails({
  terminals: () => market.terminals(), prices: () => market.prices(),
  check: token => UexMarket.check(token, async () => {
    if (token.startsWith('Network')) throw new Error('Simulated network unavailable');
    return token.startsWith('Valid') ? Response.json({ status: 'ok' }) : new Response('', { status: 401 });
  }),
  save: token => saveUexToken(store, dir, token), forget: () => market.forget(),
});
const contacts = new Contacts(sqliteContacts(store), () => null);
const { server } = startServer({
  config: { gameDir: dir, gameDirFound: false, port: 0 }, store, tailer,
  telemetry, balance, trade, contacts, uex: market,
  bindings: new BindingsService(dir, dir), keys: new KeySender(dir),
  wiki: new WikiMissions(dir), catalog, ...capabilities,
  community: new CommunityContracts(dir, dir), starmap: new GameStarmap(dir),
});
serveApplication(parent, { telemetry, balance, trade, contacts, ...capabilities });
await once(server, 'listening');
const httpAddress = server.address();
if (!httpAddress || typeof httpAddress === 'string') throw new Error('No HTTP port');
parent.postMessage({ type: 'ready', port: httpAddress.port });
parent.on('message', async ({ data }) => {
  const message = data as { type: string; id: number; args: { command: string; value: number } };
  if (message.type !== 'fixture') return;
  const { command, value } = message.args;
  if (command === 'contacts-seed') {
    const session = store.openSession('contacts', null, 1);
    store.insertEvents(session.id, [{
      ts: '2026-11-20T10:00:00Z', type: 'social.party_member_joined', category: 'social',
      importance: 1, summary: 'Pilot joined', data: { name: 'Pilot' }, mentions: [{ name: 'Pilot', role: 'party' }],
    }]);
  }
  if (command === 'balance') {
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
  } else if (command === 'economy-history') {
    const session = store.openSession('economy-fixture', null, 1);
    store.insertEvents(session.id, [
      { ts: '2026-11-28T12:00:00Z', type: 'economy.buy', category: 'economy', importance: 1,
        summary: 'Purchase', data: { item: 'Drink_water', quantity: 51, price: 306, shop: 'SCShop_Test' } },
      { ts: '2026-11-28T12:00:01Z', type: 'economy.reward', category: 'economy', importance: 1,
        summary: 'Reward', data: { amount: 500 } },
    ]);
  } else if (command === 'stale') now += BALANCE_FRESHNESS_MS + 1;
  else if (command === 'market-error') mode = 'error';
  else if (command === 'market-delay') { mode = 'delay'; entered = false; }
  else if (command === 'market-waiting' && !entered) await new Promise<void>(resolve => { waiting = resolve; });
  else if (command === 'market-release') { mode = 'normal'; release?.(); }
  parent.postMessage({ type: 'fixture:done', id: message.id });
});
