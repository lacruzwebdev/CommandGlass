import { test, expect } from '@playwright/test';
import { startDesktop } from './harness';

test('ship IPC shares historical catalog enrichment with Archive and leaves telemetry Auto independent', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const pages = desktop.app.windows();
    const page = pages.find(p => !p.url().includes('escritorio'))!;
    const settings = pages.find(p => p.url().includes('escritorio'))!;
    await page.waitForFunction(() => Boolean(window.commandglassApplication));
    await desktop.control('ships-fixture');
    await page.evaluate(async () => {
      await fetch('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ theme: 'Auto', lang: 'en' }) });
      location.hash = 'archivo';
    });
    await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Drake');
    await expect(page.getByRole('region', { name: /Your \d+ in Star Citizen/ })).toContainText('Anvil Arrow');
    const list = await page.evaluate(() => window.commandglassApplication!.ships());
    expect(list).toMatchObject({ status: 200, body: { ships: [{ className: 'ANVL_Arrow', name: 'Anvil Arrow', own: true }] } });
    expect(list).toEqual(await settings.evaluate(() => window.commandglassApplication!.ships()));
    expect(list).toEqual(await page.evaluate(async () => {
      const res = await fetch('/api/hangar');
      return { status: res.status, body: await res.json() };
    }));
    await page.route(/\/api\/hangar/, route => route.abort());
    expect(await page.evaluate(() => window.commandglassApplication!.shipNames()))
      .toMatchObject({ status: 200, body: [{ className: 'ANVL_Arrow' }] });
    expect(await page.evaluate(() => window.commandglassApplication!.shipDetail('ANVL_Arrow')))
      .toMatchObject({ status: 404, body: { error: 'The wiki has no page for this ship' } });
    expect(await page.evaluate(() => window.commandglassApplication!.catalogItemName('unknown')))
      .toEqual({ status: 200, body: 'unknown' });
    expect(await page.evaluate(() => window.commandglassApplication!.shipDetail('../secret')))
      .toMatchObject({ status: 400 });
    await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Drake');
    expect(await page.evaluate(() => localStorage.getItem('cg-theme'))).toBe('Auto');
    await page.evaluate(() => { location.hash = 'hangar'; });
    await expect(page.getByRole('heading', { name: /Hangar/ })).toHaveCount(0);
    await desktop.control('catalog-error');
    expect(await page.evaluate(() => window.commandglassApplication!.shipNames()))
      .toMatchObject({ status: 500, body: { error: 'Internal error' } });
    await settings.goto('data:text/html,Untrusted');
    expect(await settings.evaluate(() => window.commandglassApplication!.ships())).toMatchObject({ status: 403 });
    await desktop.app.evaluate(() => (globalThis as any).fixtureKill());
    expect(await page.evaluate(() => window.commandglassApplication!.ships())).toMatchObject({ status: 503 });
  } finally { await desktop.close(); }
});
