import { test, expect } from '@playwright/test';
import { startDesktop } from './harness';

test('React shows commodity and token errors and saves using IPC with economy HTTP blocked', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const page = desktop.app.windows().find(p => !p.url().includes('escritorio'))!;
    let httpRequests = 0;
    await page.route(/\/api\/(?:economy|trade)(?:\/|\?|$)/, route => { httpRequests++; return route.abort(); });
    await desktop.control('economy-history');
    await page.evaluate(() => { localStorage.setItem('cg-lang', 'en'); location.hash = 'comercio'; });
    await page.getByRole('region', { name: 'Market here', exact: true }).getByRole('button', { name: 'Gold', exact: true }).click();
    const detail = page.getByRole('region', { name: 'Search commodity', exact: true });
    await expect(detail).toContainText('Area18');
    await expect(detail).toContainText('150 /SCU');
    await detail.getByRole('button', { name: 'Change UEX token' }).click();
    await detail.getByLabel('UEX token', { exact: true }).fill('InvalidToken1234567890');
    await detail.getByRole('button', { name: 'Save token' }).click();
    await expect(detail.getByRole('alert')).toContainText('does not recognize');
    await detail.getByLabel('UEX token', { exact: true }).fill('NetworkToken1234567890');
    await detail.getByRole('button', { name: 'Save token' }).click();
    await expect(detail.getByRole('alert')).toContainText('Could not reach UEX');
    await detail.getByLabel('UEX token', { exact: true }).fill('ValidToken1234567890');
    await detail.getByRole('button', { name: 'Save token' }).click();
    await expect(detail.getByLabel('UEX token', { exact: true })).toHaveCount(0);
    expect(httpRequests).toBe(0);
  } finally { await desktop.close(); }
});

test('economy and market operations share HTTP rules through restricted desktop IPC without changing Balance', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const pages = desktop.app.windows();
    const page = pages[0];
    await Promise.all(pages.map(p => p.waitForFunction(() => Boolean(window.commandglassApplication))));
    await desktop.control('balance', 0);
    await desktop.control('economy-history');
    const balance = await page.evaluate(() => window.commandglassApplication!.balance());
    for (const p of pages) {
      const movements = await p.evaluate(() => window.commandglassApplication!.economy());
      expect(movements).toMatchObject({ status: 200, body: {
        totals: { spent: 306, rewards: 500, purchases: 1 },
        recent: [{ quantity: 51, price: 306 }], rewards: [{ amount: 500 }],
        balance: { amount: 0, status: 'fresh' },
      } });
      expect(await p.evaluate(async () => {
        const r = await fetch('/api/economy'); return { status: r.status, body: await r.json() };
      })).toEqual(movements);
      const detail = await p.evaluate(() => window.commandglassApplication!.commodity(1));
      expect(detail).toMatchObject({ status: 200, body: { name: 'Gold',
        buy: [{ terminal: 'Baijini Point', buy: 100, scuBuy: 100 }],
        sell: [{ terminal: 'Area18', sell: 150 }],
      } });
      expect(await p.evaluate(async () => {
        const r = await fetch('/api/trade/commodity/1'); return { status: r.status, body: await r.json() };
      })).toEqual(detail);
      expect(await p.evaluate(() => window.commandglassApplication!.commodity(-1))).toMatchObject({ status: 400 });
    }
    for (const [token, status, code] of [
      ['bad', 400, 'invalid_token_format'],
      ['InvalidToken1234567890', 400, 'invalid_token'],
      ['NetworkToken1234567890', 502, 'market_unavailable'],
      ['ValidToken1234567890', 200, undefined],
    ] as const) {
      const response = await page.evaluate(token => window.commandglassApplication!.marketToken(token), token);
      expect(response.status).toBe(status);
      if (code) expect(response.body).toMatchObject({ code, error: expect.any(String) });
      else expect(response.body).toEqual({ ok: true, configured: true });
      expect(JSON.stringify(response)).not.toContain(token);
      expect(await page.evaluate(async token => {
        const r = await fetch('/api/trade/token', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
        return { status: r.status, body: await r.json() };
      }, token)).toEqual(response);
    }
    expect(await page.evaluate(() => window.commandglassApplication!.balance())).toEqual(balance);
    await desktop.control('market-error');
    expect(await page.evaluate(() => window.commandglassApplication!.commodity(1))).toMatchObject({ status: 500 });
  } finally { await desktop.close(); }
});
