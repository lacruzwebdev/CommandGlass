import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GameBalance, BALANCE_FRESHNESS_MS } from '../../modules/balance/index.ts';
import { Trade, type TradeContext, type TradeMarket, type UexTerminal, type UexPrice } from '../../modules/trade/index.ts';

function acquired(result: Awaited<ReturnType<Trade['calculate']>>) {
  assert.ok('scu' in result, 'Trade acquired a configured market');
  return result;
}

function unavailable(result: Awaited<ReturnType<Trade['calculate']>>) {
  assert.ok('code' in result, 'Trade rejected unavailable Balance');
  return result;
}

function delayedMarket() {
  let resolve!: (prices: UexPrice[]) => void;
  const promise = new Promise<UexPrice[]>(done => { resolve = done; });
  return { promise, resolve };
}

function fixture() {
  let now = Date.parse('2026-11-29T12:00:00Z');
  const balance = new GameBalance({
    load: () => ({ last: null, context: {} }),
    save() {},
    loginForSession: () => null,
  }, () => now, 'C:/Game/LIVE');
  balance.login({ accountId: 'pilot' });
  const terminal = (id: number, name: string): UexTerminal => ({
    id, name, displayname: name, nickname: name, star_system_name: 'Stanton',
    planet_name: null, moon_name: null, space_station_name: null, city_name: null,
    outpost_name: null, is_available_live: 1, is_visible: 1, is_player_owned: 0, max_container_size: 32,
  });
  const price = (id_terminal: number, price_buy: number, price_sell: number): UexPrice => ({
    id_commodity: 1, id_terminal, price_buy, price_sell, scu_buy: 100, scu_sell_stock: 0,
    scu_sell: 0, date_modified: 1_790_000_000, commodity_name: 'Gold', terminal_name: 'Terminal',
  });
  const prices = [price(1, 100, 0), price(2, 0, 150)];
  const market: TradeMarket = {
    configured: true, lastError: null, fetchedAt: () => '2026-11-29T12:00:00Z',
    terminals: async () => [terminal(1, 'Baijini Point'), terminal(2, 'Area18')],
    commodities: async () => [{ id: 1, name: 'Gold', code: 'GOLD', is_illegal: 0, is_raw: 0 }],
    vehicles: async () => [{ id: 1, name: 'Cutlass Black', name_full: 'Drake Cutlass Black', scu: 46, company_name: 'Drake' }],
    prices: async () => prices,
  };
  const context: TradeContext = {
    current: null,
    recent: [{
      location: { name: 'Baijini Point', system: 'Stanton', since: '2026-11-28T12:00:00Z' },
      ship: { name: 'Cutlass Black' },
    }],
  };
  let acquisitions = 0;
  const trade = new Trade({ market, balance, context: () => context, channel: 'LIVE', acquireBalance: () => { acquisitions++; } });
  return { trade, balance, market, context, prices, acquisitions: () => acquisitions, advance: (ms: number) => { now += ms; } };
}

test('Trade calculates local and system routes using fresh Balance and historical ship context', async () => {
  const f = fixture();
  f.balance.receive(250);
  const result = await f.trade.calculate({ budget: 'wallet' });
  assert.ok('routesHere' in result && !('code' in result));
  assert.equal(result.budget, 250);
  assert.equal(result.scu, 46);
  assert.deepEqual(result.ship, { name: 'Cutlass Black', uex: 'Drake Cutlass Black', scu: 46 });
  assert.equal(result.place?.live, false);
  assert.equal(result.routesHere[0]?.scu, 2);
  assert.equal(result.routesHere[0]?.profit, 100);
  assert.deepEqual(result.routesSystem, result.routesHere);
  assert.equal(f.acquisitions(), 1);
});

test('wallet funding rejects missing and stale Balance before waiting for market; new readings recover', async () => {
  const f = fixture();
  // An unreachable market must not prevent an immediate unavailable result.
  f.market.prices = async () => { throw new Error('Market must not be needed without fresh Balance'); };
  assert.equal(unavailable(await f.trade.calculate({ budget: 'wallet' })).code, 'balance_unavailable');
  f.balance.receive(300);
  f.advance(BALANCE_FRESHNESS_MS + 1);
  const stale = unavailable(await f.trade.calculate({ budget: 'wallet' }));
  assert.equal(stale.code, 'balance_unavailable');
  assert.equal(stale.balance.status, 'stale');
  f.market.prices = async () => f.prices;
  f.balance.receive(300);
  const recovered = acquired(await f.trade.calculate({ budget: 'wallet' }));
  assert.equal(recovered.routesHere?.[0]?.investment, 300);
});

test('wallet funding rechecks Balance after delayed market acquisition and recovers after invalidation', async (t) => {
  const changes = {
    expiry: (f: ReturnType<typeof fixture>) => f.advance(BALANCE_FRESHNESS_MS + 1),
    disconnect: (f: ReturnType<typeof fixture>) => f.balance.disconnect(),
    identity: (f: ReturnType<typeof fixture>) => f.balance.login({ accountId: 'another-pilot' }),
    build: (f: ReturnType<typeof fixture>) => f.balance.observe({ build: '4.8' }),
    environment: (f: ReturnType<typeof fixture>) => f.balance.observe({ gameDir: 'c:/game/ptu' }),
  };
  for (const [name, change] of Object.entries(changes)) await t.test(name, async () => {
    const f = fixture();
    f.balance.receive(500);
    const market = delayedMarket();
    f.market.prices = () => market.promise;
    const pending = f.trade.calculate({ budget: 'wallet' });
    change(f);
    market.resolve(f.prices);
    const invalidated = unavailable(await pending);
    assert.equal(invalidated.code, 'balance_unavailable');
    assert.equal(invalidated.budget, null);
    assert.deepEqual(invalidated.routesHere, []);
    assert.deepEqual(invalidated.routesSystem, []);
    f.balance.receive(100);
    const recovered = acquired(await f.trade.calculate({ budget: 'wallet' }));
    assert.equal(recovered.routesHere?.[0]?.scu, 1);
  });
});

test('a fresh zero received during acquisition stays zero; unlimited routes do not require Balance', async () => {
  const f = fixture();
  f.balance.receive(500);
  const market = delayedMarket();
  f.market.prices = () => market.promise;
  const pending = f.trade.calculate({ budget: 'wallet' });
  f.balance.receive(0);
  market.resolve(f.prices);
  const zero = acquired(await pending);
  assert.equal(zero.budget, 0);
  assert.deepEqual(zero.routesHere, []);
  assert.deepEqual(zero.routesSystem, []);
  f.balance.disconnect();
  const unlimited = acquired(await f.trade.calculate());
  assert.equal(unlimited.budget, null);
  assert.equal(unlimited.routesHere?.[0]?.scu, 46);
  assert.equal(unlimited.balance.amount, 0);
  assert.equal(unlimited.balance.status, 'stale');
});

test('context is selected after acquisition, with independent live location and historical ship fallback', async () => {
  const f = fixture();
  const market = delayedMarket();
  f.market.prices = () => market.promise;
  const pending = f.trade.calculate();
  f.context.current = {
    location: { name: 'Area18', system: 'Stanton', since: '2026-11-29T12:00:01Z' },
    ship: null,
  };
  market.resolve(f.prices);
  const moved = acquired(await pending);
  assert.deepEqual(moved.place, { name: 'Area18', system: 'Stanton', since: '2026-11-29T12:00:01Z', live: true });
  assert.equal(moved.ship?.name, 'Cutlass Black');
  assert.equal(moved.scu, 46);
  assert.deepEqual(moved.routesHere, []);
  assert.equal(moved.routesSystem?.[0]?.from.name, 'Baijini Point');
  f.context.current.ship = { name: 'Unknown logged ship' };
  const unknownShip = acquired(await f.trade.calculate());
  assert.equal(unknownShip.scu, 0);
  assert.deepEqual(unknownShip.routesSystem, []);
  const manual = acquired(await f.trade.calculate({ scu: 3.6 }));
  assert.equal(manual.scu, 4);
  assert.equal(manual.routesSystem?.[0]?.scu, 4);
});

test('Trade preserves illegal, availability, same-system and cargo/stock filters', async () => {
  const f = fixture();
  const terminals = await f.market.terminals();
  f.market.terminals = async () => [
    ...terminals,
    { ...terminals[1]!, id: 3, name: 'Pyro buyer', star_system_name: 'Pyro' },
    { ...terminals[1]!, id: 4, name: 'Hidden buyer', is_visible: 0 },
    { ...terminals[1]!, id: 5, name: 'Unavailable buyer', is_available_live: 0 },
  ];
  f.prices.push(...[3, 4, 5].map(id => ({ ...f.prices[1]!, id_terminal: id, price_sell: 999 })));
  f.prices[0]!.scu_buy = 3;
  f.market.commodities = async () => [{ id: 1, name: 'Gold', code: 'GOLD', is_illegal: 1, is_raw: 0 }];
  const legal = acquired(await f.trade.calculate());
  assert.deepEqual(legal.routesHere, []);
  assert.equal(legal.here?.[0]?.illegal, true);
  const illegal = acquired(await f.trade.calculate({ illegal: true, scu: 999_999 }));
  assert.equal(illegal.scu, 100_000);
  assert.equal(illegal.routesHere?.[0]?.scu, 3);
  assert.equal(illegal.routesHere?.[0]?.to.name, 'Area18');
  assert.equal(illegal.routesHere?.[0]?.profit, 150);
  assert.deepEqual(illegal.routesSystem, illegal.routesHere);
});

test('unconfigured market reports configuration; market errors retain cached routes and allow recovery', async () => {
  const f = fixture();
  const unconfigured = new Trade({
    market: { ...f.market, configured: false, prices: async () => { throw new Error('Not configured'); } },
    balance: f.balance, acquireBalance() {}, context: () => f.context, channel: 'PTU',
  });
  assert.deepEqual(await unconfigured.calculate(), {
    configured: false, channel: 'PTU', source: 'UEX', sourceUrl: 'https://uexcorp.space',
    balance: { amount: null, receivedAt: null, status: 'unavailable' },
  });
  const failedMarket = { ...f.market, lastError: 'UEX unavailable' as string | null };
  const trade = new Trade({
    market: failedMarket, balance: f.balance, acquireBalance() {}, context: () => f.context, channel: 'LIVE',
  });
  const cached = acquired(await trade.calculate());
  assert.equal(cached.error, 'UEX unavailable');
  assert.equal(cached.fetchedAt, '2026-11-29T12:00:00Z');
  assert.equal(cached.routesHere?.[0]?.profit, 2300);
  failedMarket.prices = async () => [];
  const empty = acquired(await trade.calculate());
  assert.equal(empty.error, 'UEX unavailable');
  assert.deepEqual(empty.routesHere, []);
  failedMarket.lastError = null;
  failedMarket.prices = async () => f.prices;
  const recovered = acquired(await trade.calculate());
  assert.equal(recovered.error, null);
  assert.equal(recovered.routesHere?.[0]?.profit, 2300);
});
