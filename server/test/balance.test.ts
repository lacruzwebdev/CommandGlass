import assert from 'node:assert/strict';
import { once } from 'node:events';
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer, type ServerHttp2Stream } from 'node:http2';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, type TestContext } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { startServer } from '../src/api/server.ts';
import { BindingsService } from '../src/game/bindings.ts';
import { Controls } from '../../modules/controls/index.ts';
import { getLang } from '../src/i18n.ts';
import { WikiCatalog } from '../src/game/catalog.ts';
import { KeySender } from '../src/game/keysender.ts';
import { GameStarmap } from '../src/game/starmap.ts';
import { CommunityContracts } from '../src/game/starstrings.ts';
import { GameTelemetry } from '../src/game/telemetry.ts';
import { UexMarket } from '../src/game/uex.ts';
import { WikiMissions } from '../src/game/wiki.ts';
import { LiveTailer } from '../src/ingest/tailer.ts';
import { Store } from '../src/store/db.ts';
import { setSetting } from '../src/store/economy.ts';
import { emptyState } from '../src/state/reducer.ts';
import { GameBalance } from '../../modules/balance/index.ts';
import { sqliteBalance } from '../src/adapters/balance/sqlite.ts';
import { Trade } from '../../modules/trade/index.ts';
import { tradeContext } from '../src/adapters/trade/context.ts';
import { Combat } from '../../modules/combat/index.ts';
import { sqliteCombat } from '../src/adapters/combat/sqlite.ts';
import { combatPresentation } from '../src/adapters/combat/presentation.ts';

async function fixture(t: TestContext, directory?: string, options: { market?: boolean; gameDir?: string; tailerFirst?: boolean } = {}) {
  const dir = directory ?? mkdtempSync(join(tmpdir(), 'commandglass-balance-'));
  const store = new Store(join(dir, 'test.db'));
  const game = createServer();
  let stream: ServerHttp2Stream | null = null;
  game.on('stream', (s) => { stream = s; s.respond({ ':status': 200, 'content-type': 'application/grpc' }); });
  game.listen(0, '127.0.0.1');
  await once(game, 'listening');
  const gameAddress = game.address();
  assert.ok(gameAddress && typeof gameAddress === 'object');
  let now = Date.parse('2026-11-28T12:00:00Z');
  const telemetry = new GameTelemetry({ ports: [gameAddress.port], now: () => now });
  const tailer = new LiveTailer(store, join(dir, 'Game.log'), 5);
  if (options.tailerFirst) tailer.start();
  const uex = new UexMarket(dir, () => options.market ? 'test-token' : null);
  if (options.market) {
    const terminal = (id: number, name: string) => ({
      id, name, displayname: name, nickname: name, star_system_name: 'Stanton',
      planet_name: null, moon_name: null, space_station_name: null, city_name: null,
      outpost_name: null, is_available_live: 1, is_visible: 1, is_player_owned: 0, max_container_size: 32,
    });
    const price = (id_terminal: number, price_buy: number, price_sell: number) => ({
      id_commodity: 1, id_terminal, price_buy, price_sell, scu_buy: 100,
      scu_sell_stock: 0, scu_sell: 0, date_modified: 1_790_000_000, commodity_name: 'Gold', terminal_name: 'Terminal',
    });
    const resources = {
      terminals_type_commodity: [terminal(1, 'Baijini Point'), terminal(2, 'Area18')],
      commodities: [{ id: 1, name: 'Gold', code: 'GOLD', is_illegal: 0, is_raw: 0 }],
      vehicles: [{ id: 1, name: 'Cutlass Black', name_full: 'Drake Cutlass Black', scu: 46, company_name: 'Drake' }],
      commodities_prices_all: [price(1, 100, 0), price(2, 0, 150)],
    };
    for (const [resource, data] of Object.entries(resources)) {
      writeFileSync(join(dir, 'game', 'uex', `${resource}.json`), JSON.stringify({ fetchedAt: new Date().toISOString(), data }));
    }
    const session = store.openSession('market-fixture', null, 1);
    const state = emptyState();
    state.location = { code: 'baijini', name: 'Baijini Point', system: 'Stanton', body: null, since: '2026-11-28T12:00:00Z' };
    store.updateSessionProgress(session.id, 0, 0, state);
  }
  const balance = new GameBalance(sqliteBalance(store), () => now, options.gameDir ?? dir);
  const { server } = startServer({
    config: { gameDir: options.gameDir ?? dir, gameDirFound: false, port: 0 }, store,
    tailer,
    controls: new Controls(new BindingsService(dir, dir), new KeySender(dir), getLang),
    combat: new Combat(sqliteCombat(store), combatPresentation),
    wiki: new WikiMissions(dir), catalog: new WikiCatalog(dir),
    community: new CommunityContracts(dir, dir), uex,
    starmap: new GameStarmap(dir), telemetry,
    balance,
    trade: new Trade({
      market: uex, balance, acquireBalance: () => telemetry.touch(),
      context: () => tradeContext(tailer, store),
      channel: (options.gameDir ?? dir).replace(/[\\/]+$/, '').split(/[\\/]/).pop()!.toUpperCase(),
    }),
  });
  await once(server, 'listening');
  if (!options.tailerFirst) tailer.start();
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const url = `http://127.0.0.1:${address.port}`;
  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    tailer.stop();
    telemetry.stop();
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await new Promise<void>((resolve) => game.close(() => resolve()));
    store.close();
  };
  t.after(async () => {
    await close();
    if (!directory) rmSync(dir, { recursive: true, force: true });
  });
  const get = async (path: string) => (await fetch(`${url}${path}`)).json();
  return {
    store, url, get, dir, close,
    advance: (ms: number) => { now += ms; },
    login: async (name: string, accountId: string, build?: string) => {
      if (build) writeFileSync(join(dir, 'Game.log'), `<2026-11-28T12:00:00.000Z> BackupNameAttachment=" Build(${build}) 28 Nov 26 (12 00 00)"\n`);
      const read = once(tailer, 'events');
      appendFileSync(join(dir, 'Game.log'), `<2026-11-28T12:00:00.000Z> [Notice] <AccountLoginCharacterStatus_Character> Character: geid 100 - accountId ${accountId} - name ${name} - state STATE_CURRENT\n`);
      await read;
    },
    history: async () => {
      const read = once(tailer, 'events');
      appendFileSync(join(dir, 'Game.log'), [
        '<2026-11-28T12:00:01.000Z> [Notice] <CEntityComponentShopUIProvider::SendShopBuyRequest> shopName[SCShop_Test] client_price[100] itemName[Drink_water] quantity[2]',
        '<2026-11-28T12:00:01.000Z> [Notice] <SHUDEvent_OnNotification> Added notification "Awarded 500 aUEC" [1] to queue. New queue size: 1, MissionId: []',
        '',
      ].join('\n'));
      await read;
    },
    send: async (amount: number | null | Buffer) => {
      await get('/api/balance');
      for (let i = 0; !stream && i < 100; i++) await delay(5);
      assert.ok(stream, 'Trade acquisition opens the game telemetry stream');
      // Actor / state / balance, encoded as a double to also exercise invalid numbers.
      const value = Buffer.alloc(9);
      value[0] = 33;
      value.writeDoubleLE(typeof amount === 'number' ? amount : 0, 1);
      const payload = Buffer.isBuffer(amount) ? amount : amount === null ? Buffer.from([50, 2, 18, 0]) : Buffer.concat([Buffer.from([50, 11, 18, 9]), value]);
      const header = Buffer.alloc(5);
      header.writeUInt32BE(payload.length, 1);
      stream.write(Buffer.concat([header, payload]));
      await delay(20);
    },
    disconnect: async () => { stream?.session?.destroy(); stream = null; await delay(20); },
  };
}

test('Balance starts unavailable; legacy manual money never seeds it and manual writes are removed', async (t) => {
  const f = await fixture(t);
  setSetting(f.store, 'wallet', { amount: 900_000, at: '2026-11-01T00:00:00Z' });
  const balance = { amount: null, receivedAt: null, status: 'unavailable' };
  assert.deepEqual(await f.get('/api/balance'), balance);
  assert.deepEqual((await f.get('/api/economy')).balance, balance);
  assert.equal('wallet' in await f.get('/api/economy'), false);
  assert.equal((await fetch(`${f.url}/api/economy/wallet`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"amount":12}',
  })).status, 404);
});

test('Trade uses the historical ship and inferred location system even when telemetry observes another vehicle', async (t) => {
  const f = await fixture(t, undefined, { market: true });
  const session = f.store.openSession('historical-ship', null, 2);
  const state = emptyState();
  state.ship = { name: 'Cutlass Black', owner: 'Pilot', own: true, since: '2026-11-28T12:00:00Z' };
  state.location = { code: 'Stanton1_station', name: 'Baijini Point', system: null, body: null, since: '2026-11-28T12:00:00Z' };
  f.store.updateSessionProgress(session.id, 0, 0, state);
  // Vehicle block / vehicle state / name, sent by the independent game connection.
  const name = Buffer.from('RSI_Aurora_Mk2');
  await f.send(Buffer.concat([Buffer.from([26, name.length + 4, 18, name.length + 2, 10, name.length]), name]));
  assert.equal((await f.get('/api/telemetry')).vehicle.name, 'RSI_Aurora_Mk2');
  const trade = await f.get('/api/trade');
  assert.deepEqual(trade.ship, { name: 'Cutlass Black', uex: 'Drake Cutlass Black', scu: 46 });
  assert.equal(trade.place.system, 'Stanton');
  assert.equal(trade.place.live, false);
  assert.equal(trade.routesHere[0].scu, 46);
});

test('economic history remains available but cannot create or adjust Balance', async (t) => {
  const f = await fixture(t);
  await f.login('Pilot', '9', '10000001');
  await f.history();
  const economy = await f.get('/api/economy');
  assert.deepEqual(economy.totals, { spent: 100, rewards: 500, purchases: 1 });
  assert.equal(economy.recent[0].price, 100);
  assert.equal(economy.rewards[0].amount, 500);
  assert.equal(economy.balance.status, 'unavailable');
  await f.send(1234);
  await f.history();
  assert.equal((await f.get('/api/economy')).balance.amount, 1234);
});

test('changing the configured game environment discards the persisted reading before serving it', async (t) => {
  const f = await fixture(t, undefined, { gameDir: 'C:\\StarCitizen\\LIVE' });
  await f.send(700);
  await f.close();
  await t.test('PTU must wait for a new reading', async (t) => {
    const ptu = await fixture(t, f.dir, { gameDir: 'C:\\StarCitizen\\PTU' });
    assert.equal((await ptu.get('/api/balance')).status, 'unavailable');
    await ptu.send(800);
    assert.equal((await ptu.get('/api/balance')).amount, 800);
  });
});

test('a login already ingested before HTTP startup invalidates the previous account balance', async (t) => {
  const f = await fixture(t);
  await f.login('Pilot', '9', '10000001');
  await f.send(100);
  await f.close();
  appendFileSync(join(f.dir, 'Game.log'), '<2026-11-28T12:00:02.000Z> [Notice] <AccountLoginCharacterStatus_Character> Character: geid 200 - accountId 10 - name Other - state STATE_CURRENT\n');
  await t.test('normal application startup order', async (t) => {
    const restarted = await fixture(t, f.dir, { tailerFirst: true });
    assert.deepEqual(await restarted.get('/api/balance'), { amount: null, receivedAt: null, status: 'unavailable' });
  });
});

test('a balance field with the wrong protobuf wire type is missing data, never a zero reading', async (t) => {
  const f = await fixture(t);
  await f.send(100);
  await f.send(Buffer.from([50, 5, 18, 3, 34, 1, 65]));
  assert.deepEqual(await f.get('/api/balance'), {
    amount: 100, receivedAt: '2026-11-28T12:00:00.000Z', status: 'stale',
  });
});

test('wallet routes require fresh Balance, update with readings, and zero cannot become unlimited', async (t) => {
  const f = await fixture(t, undefined, { market: true });
  const path = '/api/trade?scu=10&budget=wallet';
  const missing = await fetch(`${f.url}${path}`);
  assert.equal(missing.status, 409);
  assert.equal((await missing.json()).code, 'balance_unavailable');
  await f.send(250);
  const funded = await f.get(path);
  assert.equal(funded.budget, 250);
  assert.equal(funded.balance.status, 'fresh');
  assert.equal('wallet' in funded, false);
  assert.equal(funded.routesHere[0].investment, 200);
  assert.equal(funded.routesSystem[0].scu, 2);
  await f.send(500);
  assert.equal((await f.get(path)).routesHere[0].scu, 5);
  await f.send(0);
  const zero = await f.get(path);
  assert.equal(zero.budget, 0);
  assert.deepEqual(zero.routesHere, []);
  assert.deepEqual(zero.routesSystem, []);
  const unlimited = await f.get('/api/trade?scu=10');
  assert.equal(unlimited.budget, null);
  assert.equal(unlimited.routesHere[0].investment, 1000);
  f.advance(3001);
  const stale = await fetch(`${f.url}${path}`);
  assert.equal(stale.status, 409);
  const unavailable = await stale.json();
  assert.equal(unavailable.balance.status, 'stale');
  assert.deepEqual(unavailable.routesHere, []);
  assert.deepEqual(unavailable.routesSystem, []);
});

test('verified account and build changes discard saved money and cannot reuse the previous telemetry frame', async (t) => {
  const f = await fixture(t);
  await f.login('Pilot', '9', '10000001');
  await f.send(42_000);
  // AccountId is available in the login event even when character/name stay the same.
  await f.login('Pilot', '10');
  const unavailable = { amount: null, receivedAt: null, status: 'unavailable' };
  assert.deepEqual(await f.get('/api/balance'), unavailable);
  assert.deepEqual((await f.get('/api/telemetry')).balance, unavailable);
  await f.close();
  await t.test('discard survives restart, new readings recover, build changes discard again', async (t) => {
    const restarted = await fixture(t, f.dir);
    assert.deepEqual(await restarted.get('/api/balance'), unavailable);
    await restarted.send(500);
    assert.equal((await restarted.get('/api/balance')).status, 'fresh');
    await restarted.login('Pilot', '10', '10000002');
    assert.deepEqual(await restarted.get('/api/balance'), unavailable);
    await restarted.send(600);
    assert.equal((await restarted.get('/api/balance')).amount, 600);
  });
});

test('readings persist automatically without a subsequent HTTP read; restart restores amount and date only as stale', async (t) => {
  const f = await fixture(t);
  await f.send(10);
  f.advance(1000);
  await f.send(23_456);
  await f.close();
  await t.test('reopened service', async (t) => {
    const restarted = await fixture(t, f.dir);
    const saved = { amount: 23_456, receivedAt: '2026-11-28T12:00:01.000Z', status: 'stale' };
    assert.deepEqual(await restarted.get('/api/balance'), saved);
    await restarted.send(null);
    assert.deepEqual(await restarted.get('/api/balance'), saved);
    await restarted.send(0);
    assert.deepEqual(await restarted.get('/api/balance'), { amount: 0, receivedAt: '2026-11-28T12:00:00.000Z', status: 'fresh' });
  });
});

test('Trade acquisition shares game readings with Telemetry, including zero, expiry, missing data and recovery', async (t) => {
  const f = await fixture(t);
  await f.send(125_000);
  const first = { amount: 125_000, receivedAt: '2026-11-28T12:00:00.000Z', status: 'fresh' };
  assert.deepEqual(await f.get('/api/balance'), first);
  assert.deepEqual((await f.get('/api/telemetry')).balance, first);
  assert.deepEqual((await f.get('/api/economy')).balance, first);
  f.advance(3000);
  assert.equal((await f.get('/api/balance')).status, 'fresh');
  f.advance(1);
  assert.deepEqual(await f.get('/api/balance'), { ...first, status: 'stale' });
  await f.send(0);
  const zero = { amount: 0, receivedAt: '2026-11-28T12:00:03.001Z', status: 'fresh' };
  assert.deepEqual(await f.get('/api/balance'), zero);
  for (const invalid of [null, NaN, Infinity, -1, 1.5]) {
    await f.send(invalid);
    assert.deepEqual(await f.get('/api/balance'), { ...zero, status: 'stale' });
  }
  await f.send(500);
  assert.equal((await f.get('/api/balance')).status, 'fresh');
  await f.disconnect();
  assert.deepEqual(await f.get('/api/balance'), { ...zero, amount: 500, status: 'stale' });
});
