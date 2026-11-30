import { expect, test, type Page } from '@playwright/test';
import type { Balance } from '../../modules/balance/index.ts';

async function setup(page: Page) {
  let balance: Balance = { amount: null, receivedAt: null, status: 'unavailable' };
  let reads = 0;
  await page.route('**/api/**', (route) => {
    const path = new URL(route.request().url()).pathname;
    const json = path === '/api/settings' ? { lang: 'en', theme: 'RSI' }
      : path === '/api/balance' ? (reads++, balance)
      : path === '/api/economy' ? { balance, totals: { spent: 50, rewards: 100, purchases: 1 }, byKind: [], byShop: [], recent: [], rewards: [{ ts: '2026-11-28T12:00:00Z', amount: 100 }] }
      : path === '/api/combat' ? { refinery: [] }
      : path === '/api/trade' ? { configured: true, channel: 'LIVE', balance, scu: 10, routesHere: [], routesSystem: [] }
      : path === '/api/telemetry' ? { link: 'off', balance, blocks: {}, actor: null, vehicle: null, weapons: null }
      : {};
    return route.fulfill({ json });
  });
  return {
    set: (value: Balance) => { balance = value; },
    reads: () => reads,
  };
}

test('Trade acquires Balance without Telemetry, retains history and shares dated status with Telemetry', async ({ page }) => {
  const game = await setup(page);
  await page.goto('/#comercio');
  const panel = page.getByRole('region', { name: 'Balance', exact: true });
  await expect(panel).toContainText('Not available');
  await expect(page.getByRole('button', { name: 'Save balance' })).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Rewards', exact: true })).toContainText('+100');
  game.set({ amount: 1250, receivedAt: new Date().toISOString(), status: 'fresh' });
  await expect(panel).toContainText('1,250');
  await expect(panel).toContainText('Up to date');
  await expect(panel.locator('time')).toHaveAttribute('datetime', /T/);
  expect(game.reads()).toBeGreaterThan(1);
  game.set({ amount: 1250, receivedAt: '2026-11-28T12:00:00Z', status: 'stale' });
  await expect(panel).toContainText('Out of date');
  await page.getByRole('button', { name: 'Telemetry', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Telemetry', exact: true })).toBeVisible();
  await expect(panel).toContainText('1,250');
  await expect(panel).toContainText('Out of date');
  await expect(panel.locator('time')).toHaveAttribute('datetime', '2026-11-28T12:00:00Z');
});

test('wallet routes refresh on amount and freshness changes, keep zero enabled and explain unavailable budgets', async ({ page }) => {
  const game = await setup(page);
  let amount = 1000;
  let status: 'fresh' | 'stale' = 'fresh';
  const update = () => game.set({ amount, receivedAt: new Date().toISOString(), status });
  update();
  const budgets: number[] = [];
  await page.route('**/api/trade?*', (route) => {
    const wallet = new URL(route.request().url()).searchParams.get('budget') === 'wallet';
    if (wallet) budgets.push(amount);
    return route.fulfill({ json: {
      configured: true, channel: 'LIVE', scu: 10,
      balance: { amount, receivedAt: new Date().toISOString(), status },
      routesHere: [], routesSystem: amount && status === 'fresh' ? [{
        commodity: `Gold ${wallet ? amount : 'unlimited'}`, commodityId: 1, illegal: false,
        from: { id: 1, name: 'A' }, to: { id: 2, name: 'B' },
        buy: 100, sell: 150, scu: 10, investment: amount, profit: 500, updated: new Date().toISOString(),
      }] : [],
    } });
  });
  await page.goto('/#comercio');
  const wallet = page.getByRole('button', { name: /Within my wallet/ });
  await expect(wallet).toBeEnabled();
  await wallet.click();
  await expect(page.getByText('Gold 1000', { exact: true })).toBeVisible();
  amount = 500;
  update();
  await expect(page.getByText('Gold 500', { exact: true })).toBeVisible();
  await expect(page.getByText('Gold 1000', { exact: true })).toHaveCount(0);
  status = 'stale';
  update();
  await expect(page.getByRole('region', { name: 'Trade routes' })).toContainText('An up-to-date Balance is required');
  await expect(page.getByText('Gold 500', { exact: true })).toHaveCount(0);
  await expect(wallet).toHaveAttribute('aria-pressed', 'true');
  amount = 0;
  status = 'fresh';
  update();
  await expect(wallet).toBeEnabled();
  await expect(wallet).toContainText('(0)');
  await expect.poll(() => budgets.includes(0)).toBe(true);
  await expect(page.getByText('No profitable routes with this data.')).toBeVisible();
});

test('a server-side unavailable budget is explained and retried after a new game reading', async ({ page }) => {
  // This scenario controls server rejection/recovery, not elapsed-time expiry.
  // Keep browser time and game readings aligned even during slow CI navigation.
  const now = new Date('2026-11-29T12:00:00Z');
  await page.clock.setFixedTime(now);
  const game = await setup(page);
  game.set({ amount: 1000, receivedAt: now.toISOString(), status: 'fresh' });
  let rejected = false;
  let accepted = false;
  await page.route('**/api/trade?*', async (route) => {
    if (!route.request().url().includes('budget=wallet')) return route.fallback();
    if (!rejected) {
      rejected = true;
      return route.fulfill({ status: 409, json: {
        code: 'balance_unavailable', error: 'Balance unavailable',
        balance: { amount: 1000, receivedAt: now.toISOString(), status: 'stale' },
        budget: null, routesHere: [], routesSystem: [],
      } });
    }
    accepted = true;
    return route.fallback();
  });
  await page.goto('/#comercio');
  const wallet = page.getByRole('button', { name: /Within my wallet/ });
  await expect(wallet).toBeEnabled();
  await wallet.click();
  await expect(page.getByRole('region', { name: 'Trade routes' })).toContainText('An up-to-date Balance is required');
  expect(rejected).toBe(true);
  expect(accepted).toBe(false);
  const nextReading = new Date(now.getTime() + 1000);
  await page.clock.setFixedTime(nextReading);
  game.set({ amount: 1000, receivedAt: nextReading.toISOString(), status: 'fresh' });
  await expect.poll(() => accepted).toBe(true);
  await expect(page.getByText('No profitable routes with this data.')).toBeVisible();
});

test('a delayed wallet response cannot restore routes after freshness is lost', async ({ page }) => {
  const game = await setup(page);
  game.set({ amount: 1000, receivedAt: new Date().toISOString(), status: 'fresh' });
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => { release = resolve; });
  let requested = false;
  let delivered = false;
  await page.route('**/api/trade?*', async (route) => {
    if (!route.request().url().includes('budget=wallet')) return route.fallback();
    requested = true;
    await delayed;
    await route.fulfill({ json: {
      configured: true, channel: 'LIVE', scu: 10,
      balance: { amount: 1000, receivedAt: new Date().toISOString(), status: 'fresh' },
      routesHere: [], routesSystem: [{
        commodity: 'Obsolete Gold', commodityId: 1, from: { id: 1, name: 'A' }, to: { id: 2, name: 'B' },
        buy: 100, sell: 150, scu: 10, investment: 1000, profit: 500, updated: new Date().toISOString(),
      }],
    } });
    delivered = true;
  });
  await page.goto('/#comercio');
  await page.getByRole('button', { name: /Within my wallet/ }).click();
  await expect.poll(() => requested).toBe(true);
  game.set({ amount: 1000, receivedAt: new Date().toISOString(), status: 'stale' });
  await expect(page.getByRole('region', { name: 'Trade routes' })).toContainText('An up-to-date Balance is required');
  release();
  await expect.poll(() => delivered).toBe(true);
  await expect(page.getByText('Obsolete Gold', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Within my wallet/ })).toHaveAttribute('aria-pressed', 'true');
});

test('wallet routes reconcile a delayed server budget after Balance returns to the original amount', async ({ page }) => {
  const game = await setup(page);
  game.set({ amount: 100, receivedAt: new Date().toISOString(), status: 'fresh' });
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => { release = resolve; });
  let requests = 0;
  await page.route('**/api/trade?*', async (route) => {
    if (!route.request().url().includes('budget=wallet')) return route.fallback();
    const budget = ++requests === 1 ? 200 : 100;
    if (budget === 200) await delayed;
    return route.fulfill({ json: {
      configured: true, channel: 'LIVE', scu: 10, budget,
      balance: { amount: budget, receivedAt: new Date().toISOString(), status: 'fresh' },
      routesHere: [], routesSystem: [{
        commodity: `Gold ${budget}`, commodityId: 1, from: { id: 1, name: 'A' }, to: { id: 2, name: 'B' },
        buy: 10, sell: 15, scu: 10, investment: budget, profit: 50, updated: new Date().toISOString(),
      }],
    } });
  });
  await page.goto('/#comercio');
  await page.getByRole('button', { name: /Within my wallet/ }).click();
  await expect.poll(() => requests).toBe(1);
  // The server observed 200 while awaiting market data; the next client poll sees 100 again.
  game.set({ amount: 100, receivedAt: new Date().toISOString(), status: 'fresh' });
  release();
  await expect(page.getByText('Gold 200', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Gold 100', { exact: true })).toBeVisible();
  expect(requests).toBe(2);
});

test('persistent budget disagreement stops retrying and can recover with an explicit retry', async ({ page }) => {
  await setup(page);
  let reads = 0;
  await page.route('**/api/balance', (route) => {
    reads++;
    return route.fulfill({ json: { amount: 100, receivedAt: new Date().toISOString(), status: 'fresh' } });
  });
  let requests = 0;
  let budget = 200;
  await page.route('**/api/trade?*', (route) => {
    if (!route.request().url().includes('budget=wallet')) return route.fallback();
    requests++;
    return route.fulfill({ json: {
      configured: true, channel: 'LIVE', scu: 10, budget,
      balance: { amount: budget, receivedAt: new Date().toISOString(), status: 'fresh' },
      routesHere: [], routesSystem: [],
    } });
  });
  await page.goto('/#comercio');
  await page.getByRole('button', { name: /Within my wallet/ }).click();
  await expect(page.getByRole('alert')).toContainText('Balance changed while calculating');
  expect(requests).toBe(3);
  const readsAtFailure = reads;
  await expect.poll(() => reads - readsAtFailure).toBeGreaterThan(8);
  expect(requests).toBe(3);
  await expect(page.getByText('No profitable routes with this data.')).toHaveCount(0);
  budget = 100;
  await page.getByRole('button', { name: 'Retry routes', exact: true }).click();
  await expect(page.getByText('No profitable routes with this data.')).toBeVisible();
  expect(requests).toBe(4);
});

test('a stopped Balance endpoint expires the last reading and retains its date', async ({ page }) => {
  const game = await setup(page);
  const receivedAt = new Date().toISOString();
  game.set({ amount: 250, receivedAt, status: 'fresh' });
  await page.goto('/#comercio');
  const panel = page.getByRole('region', { name: 'Balance', exact: true });
  await expect(panel).toContainText('Up to date');
  await page.route('**/api/balance', (route) => route.abort());
  await expect(panel).toContainText('Out of date');
  await expect(panel).toContainText('250');
  await expect(panel.locator('time')).toHaveAttribute('datetime', receivedAt);
  await expect(page.getByRole('button', { name: /Within my wallet/ })).toBeDisabled();
});
