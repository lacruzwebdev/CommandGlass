import type { Page } from '@playwright/test';
import { isolate, liveFixture } from './edge-fixture';

export async function tradeFixture(page: Page) {
  await isolate(page);
  await liveFixture(page);
  await page.clock.install({ time: new Date('2026-11-27T13:00:00Z') });
  const ts = '2026-11-27T12:00:00Z';
  let balance = 1250000;
  await page.route('**/api/economy', route => route.fulfill({ json: {
    wallet: { base: { amount: balance, at: ts }, rewardsSince: 25000, spentSince: 5000, estimate: balance + 20000 },
    totals: { spent: 5000, rewards: 25000, purchases: 30 },
    byKind: [{ key: 'Exploration supplies', spent: 5000, count: 30 }],
    byShop: [{ key: 'New Babbage Interstellar equipment and supplies', spent: 5000, count: 30 }],
    recent: Array.from({ length: 30 }, (_, i) => ({ ts, item: `${i}`, name: `Expedition supply crate ${i + 1}`, quantity: 200, price: 123456, shopName: 'New Babbage Interstellar equipment and supplies', kind: 'Supplies' })),
    rewards: [{ ts, amount: 25000 }],
  } }));
  await page.route('**/api/economy/wallet', route => {
    balance = route.request().postDataJSON().amount;
    return route.fulfill({ json: { ok: true } });
  });
  await page.route('**/api/combat', route => route.fulfill({ json: { refinery: [] } }));
  await page.route('**/api/trade?*', route => route.fulfill({ json: {
    configured: true, channel: 'LIVE', place: { name: 'New Babbage', system: 'Stanton', since: ts, live: true },
    terminals: [{ id: 1, name: 'TDD' }], ship: { name: 'Anvil Carrack Expedition', scu: 456 }, scu: 456, wallet: balance,
    here: Array.from({ length: 24 }, (_, i) => ({ commodity: `Quantanium expedition grade ${i + 1}`, commodityId: i + 1, buy: 12345, sell: 0, scuBuy: 9999, updated: ts })),
    commodities: [{ id: 1, name: 'Quantanium expedition grade 1' }],
    routesHere: Array.from({ length: 5 }, () => ({ commodity: 'Quantanium expedition grade', from: { id: 1, name: 'New Babbage' }, to: { id: 2, name: 'Area18 Trade and Development Division' }, scu: 456, buy: 12345, sell: 15000, investment: 5629320, profit: 1210680, updated: ts })),
    routesSystem: [],
  } }));
  await page.route('**/api/trade/commodity/*', route => route.fulfill({ json: {
    name: `Quantanium expedition grade ${route.request().url().split('/').pop()}`,
    buy: Array.from({ length: 20 }, (_, i) => ({ terminal: `Mining outpost distribution terminal ${i + 1} for grade ${route.request().url().split('/').pop()}`, system: 'Stanton', buy: 12345, updated: ts })),
    sell: [{ terminal: 'Area18 Trade and Development Division', system: 'Stanton', sell: 15000, updated: ts }],
  } }));
}
