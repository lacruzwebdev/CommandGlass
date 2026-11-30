import { test, expect } from '@playwright/test';
import { startDesktop } from './harness';

test('History reads cross the restricted desktop bridge and Bitácora merges live events once', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const page = desktop.app.windows().find(p => !p.url().includes('escritorio'))!;
    await page.waitForFunction(() => Boolean(window.commandglassApplication));
    await desktop.control('log', 180_000);
    const result = await page.evaluate(() => window.commandglassApplication!.historyEvents({ session: 'current' }));
    expect(result.status).toBe(200);
    expect(result.body).toHaveLength(1);
    expect(await page.evaluate(async () => {
      const ipc = await window.commandglassApplication!.historyEvents({});
      const http = await fetch('/api/events').then(r => r.json());
      return JSON.stringify(ipc.body) === JSON.stringify(http);
    })).toBe(true);
    expect((await page.evaluate(() => window.commandglassApplication!.historyEvents({ limit: -1 }))).status).toBe(400);
    let httpHistory = 0;
    await page.route(/\/api\/(?:events|sessions|overview)(?:\?|$)/, route => { httpHistory++; return route.abort(); });
    await page.goto(new URL('/#bitacora', page.url()).href);
    await expect(page.getByLabel(/Session|Sesión/, { exact: true })).toBeVisible();
    const rows = page.locator('.bitacora .ev').filter({ hasText: 'Live IPC' });
    await expect(rows).toHaveCount(1);
    await desktop.control('log', 0);
    await expect(rows).toHaveCount(2);
    await page.getByLabel(/Search the logbook|Buscar en la bitácora/).fill('missing');
    await expect(rows).toHaveCount(0);
    await page.getByLabel(/Search the logbook|Buscar en la bitácora/).fill('Live IPC');
    await expect(rows).toHaveCount(2);
    await desktop.app.evaluate(() => (globalThis as any).fixtureRestart());
    await expect.poll(async () => (await page.evaluate(() => window.commandglassApplication!.historyEvents({}))).status).toBe(200);
    await expect(rows).toHaveCount(2);
    expect(httpHistory).toBe(0);
  } finally { await desktop.close(); }
});

test('Bitácora paginates imported history and preserves filters across worker recovery', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const page = desktop.app.windows().find(p => !p.url().includes('escritorio'))!;
    await desktop.control('history-seed');
    await page.waitForFunction(() => Boolean(window.commandglassApplication));
    expect((await page.evaluate(() => window.commandglassApplication!.historySessions())).body).toHaveLength(1);
    expect((await page.evaluate(() => window.commandglassApplication!.historyOverview())).body).toMatchObject({ events: 125 });
    await page.route(/\/api\/(?:events|sessions|overview)(?:\?|$)/, route => route.abort());
    await page.goto(new URL('/#bitacora', page.url()).href);
    await page.getByLabel(/Session|Sesión/, { exact: true }).selectOption('all');
    const rows = page.locator('.bitacora .ev');
    await expect(rows).toHaveCount(120);
    await page.getByRole('button', { name: /Load more|Cargar más/ }).click();
    await expect(rows).toHaveCount(125);
    await page.getByLabel(/Search the logbook|Buscar en la bitácora/).fill('Archive 12');
    await expect(rows).toHaveCount(6);
    // Archived ingestion does not emit a live event. Recovery must obtain a new reading.
    await desktop.control('history-seed', 126);
    await desktop.app.evaluate(() => (globalThis as any).fixtureRestart());
    await expect.poll(async () => (await page.evaluate(() => window.commandglassApplication!.historyOverview())).status).toBe(200);
    await expect(page.getByLabel(/Search the logbook|Buscar en la bitácora/)).toHaveValue('Archive 12');
    await expect(rows).toHaveCount(7);
  } finally { await desktop.close(); }
});
