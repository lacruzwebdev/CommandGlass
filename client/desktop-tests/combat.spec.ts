import { test, expect } from '@playwright/test';
import { startDesktop } from './harness';

test('Combat presents historical categories through IPC, preserves empty/error states and matches HTTP', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const page = desktop.app.windows().find(p => !p.url().includes('escritorio'))!;
    await page.waitForFunction(() => Boolean(window.commandglassApplication));
    const read = () => page.evaluate(() => window.commandglassApplication!.combat());
    expect(await read()).toMatchObject({ status: 200, body: { shipsLost: 0, feed: [], refinery: [] } });
    let httpReads = 0;
    await page.route('**/api/combat', route => { httpReads++; return route.abort(); });
    await page.evaluate(() => { location.hash = 'combate'; });
    await expect(page.getByText('Nobody has destroyed one of your ships yet.')).toBeVisible();
    await desktop.control('combat-history');
    await page.evaluate(() => { location.hash = 'inicio'; });
    await page.evaluate(() => { location.hash = 'combate'; });
    await expect(page.getByRole('region', { name: 'Combat summary' })).toContainText('1');
    await expect(page.getByText('Archive pirate', { exact: true })).toBeVisible();
    await expect(page.getByText('Historical ship lost', { exact: true })).toBeVisible();
    await expect(page.getByText('Homicide', { exact: true }).first()).toBeVisible();
    await page.evaluate(() => { location.hash = 'comercio'; });
    await expect(page.getByRole('region', { name: 'Refinery', exact: true })).toContainText('ARC-L1 · 2 jobs');
    await page.evaluate(() => { location.hash = 'combate'; });
    await expect(page.getByText('Historical ship lost', { exact: true })).toBeVisible();
    expect(httpReads).toBe(0);
    await page.unroute('**/api/combat');
    expect(await read()).toEqual(await page.evaluate(async () => {
      const response = await fetch('/api/combat');
      return { status: response.status, body: await response.json() };
    }));
    await desktop.control('combat-error');
    expect(await read()).toEqual(await page.evaluate(async () => {
      const response = await fetch('/api/combat');
      return { status: response.status, body: await response.json() };
    }));
    await page.route('**/api/combat', route => { httpReads++; return route.abort(); });
    await page.evaluate(() => { location.hash = 'inicio'; });
    await page.evaluate(() => { location.hash = 'combate'; });
    await expect(page.getByRole('alert')).toHaveText('Could not load combat.');
    await desktop.control('combat-recover');
    await page.getByRole('button', { name: 'Retry', exact: true }).click();
    await expect(page.getByText('Historical ship lost', { exact: true })).toBeVisible();
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(httpReads).toBe(0);
  } finally { await desktop.close(); }
});
