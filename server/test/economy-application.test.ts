import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Economy } from '../../modules/economy/index.ts';
import { MarketDetails } from '../../modules/trade/index.ts';
import type { UexTerminal, UexPrice } from '../../modules/trade/index.ts';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { UexMarket } from '../src/game/uex.ts';

test('saving a replacement token invalidates persisted prices and in-flight old-token responses', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'cg62-market-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  let token = 'old';
  let release: ((response: Response) => void) | undefined;
  const market = new UexMarket(dir, () => token, async (_url, options) => {
    if ((options?.headers as Record<string, string>).authorization === 'Bearer old')
      return new Promise<Response>(resolve => { release = resolve; });
    return Response.json({ status: 'ok', data: [{ price_buy: 90 }] });
  });
  const old = market.prices();
  token = 'new';
  market.forget();
  assert.equal((await market.prices())[0]?.price_buy, 90);
  release!(Response.json({ status: 'ok', data: [{ price_buy: 10 }] }));
  await old;
  assert.equal((await market.prices())[0]?.price_buy, 90);
  const reopened = new UexMarket(dir, () => token, async () => { throw new Error('offline'); });
  assert.equal((await reopened.prices())[0]?.price_buy, 90);
  reopened.forget();
  assert.deepEqual(await reopened.prices(), []);
});

test('commodity detail preserves visible terminal prices and report dates', async () => {
  const terminal = (id: number, visible: number): UexTerminal => ({
    id, name: `Terminal ${id}`, displayname: '', nickname: '', star_system_name: 'Stanton',
    planet_name: 'ArcCorp', moon_name: null, space_station_name: null, city_name: null,
    outpost_name: null, is_available_live: 1, is_visible: visible, is_player_owned: 0, max_container_size: 32,
  });
  const price = (id_terminal: number, price_buy: number, price_sell: number): UexPrice => ({
    id_commodity: 1, id_terminal, price_buy, price_sell, scu_buy: 42,
    scu_sell_stock: 0, scu_sell: 0, date_modified: 0, commodity_name: 'Gold', terminal_name: '',
  });
  const market = new MarketDetails({
    terminals: async () => [terminal(1, 1), terminal(2, 1), terminal(3, 0)],
    prices: async () => [price(1, 100, 150), price(2, 90, 140), price(3, 1, 999)],
    check: async () => true, save: () => {}, forget: () => {},
  });
  const detail = await market.commodity(1);
  assert.equal(detail.name, 'Gold');
  assert.deepEqual(detail.buy.map(p => p.buy), [90, 100]);
  assert.deepEqual(detail.sell.map(p => p.sell), [150, 140]);
  assert.deepEqual(detail.buy[0], { terminal: 'Terminal 2', system: 'Stanton', body: 'ArcCorp',
    buy: 90, sell: 140, scuBuy: 42, updated: '1970-01-01T00:00:00.000Z' });
  assert.deepEqual(await market.commodity(999), { name: null, buy: [], sell: [] });
});

test('market token validation protects the saved secret and invalidates only on success', async () => {
  let saved = 'previous';
  let invalidations = 0;
  const market = new MarketDetails({
    terminals: async () => [], prices: async () => [],
    check: async token => { if (token.startsWith('Network')) throw new Error(token); return token.startsWith('Valid'); },
    save: token => { saved = token; }, forget: () => { invalidations++; },
  });
  assert.deepEqual(await market.saveToken('bad'), { code: 'invalid_token_format' });
  assert.deepEqual(await market.saveToken('InvalidToken1234567890'), { code: 'invalid_token' });
  assert.deepEqual(await market.saveToken('NetworkToken1234567890'), { code: 'market_unavailable' });
  assert.equal(saved, 'previous');
  assert.equal(invalidations, 0);
  assert.deepEqual(await market.saveToken(' ValidToken1234567890 '), { ok: true, configured: true });
  assert.equal(saved, 'ValidToken1234567890');
  assert.equal(invalidations, 1);
});

test('movements retain totals, groups and names without deriving Balance', async () => {
  const balance = { amount: 0, receivedAt: '2026-11-28T12:00:00Z', status: 'fresh' as const };
  const economy = new Economy({
    history: () => ({
      purchases: [
        { ts: 'first', item: 'water', quantity: 51, price: 306, shop: 'shop', shopName: 'Shop', kind: 'Drink' },
        { ts: 'last', item: 'unknown', quantity: 1, price: 10, shop: 'shop', shopName: 'Shop', kind: 'Other' },
      ],
      rewards: [{ ts: 'reward', amount: 500 }],
    }),
    balance: () => balance, acquireBalance: () => {},
    itemName: async item => item === 'water' ? 'Water' : null,
  });
  const result = await economy.movements();
  assert.deepEqual(result.totals, { spent: 316, rewards: 500, purchases: 2 });
  assert.deepEqual(result.byShop, [{ key: 'Shop', spent: 316, count: 2 }]);
  assert.deepEqual(result.byKind, [{ key: 'Drink', spent: 306, count: 1 }, { key: 'Other', spent: 10, count: 1 }]);
  assert.deepEqual(result.recent.map(p => p.name), ['unknown', 'Water']);
  assert.deepEqual(result.rewards, [{ ts: 'reward', amount: 500 }]);
  assert.deepEqual(result.balance, balance);
  assert.equal(balance.amount, 0);
});
