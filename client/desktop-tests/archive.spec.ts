import { test, expect } from '@playwright/test';
import { startDesktop } from './harness';

test('Archive selects historical periods and copies session text with all Archive HTTP reads blocked', async () => {
  const desktop = await startDesktop({ archive: true });
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const page = desktop.app.windows().find(p => !p.url().includes('desktop.html'))!;
    await page.waitForFunction(() => Boolean(window.commandglassApplication));
    expect(await page.evaluate(() => window.commandglassApplication!.archiveSummary(1)))
      .toMatchObject({ status: 200, body: { summary: { id: 1, rewards: 4500 } } });
    expect(await page.evaluate(() => window.commandglassApplication!.archiveSummary(-1)))
      .toMatchObject({ status: 400 });
    expect(await page.evaluate(() => Reflect.apply(window.commandglassApplication.archiveHistory, null, [1])))
      .toMatchObject({ status: 400 });
    expect(await page.evaluate(() => Reflect.apply(window.commandglassApplication.archiveSummary, null, [1, 'extra'])))
      .toMatchObject({ status: 400 });
    expect(await desktop.app.evaluate(() => (globalThis as any).fixtureWorkerRequest('balance', 'unexpected')))
      .toMatchObject({ status: 400 });
    expect(await page.evaluate(() => window.commandglassApplication!.archiveYear(NaN)))
      .toMatchObject({ status: 400 });
    expect(await page.evaluate(() => window.commandglassApplication!.archiveSummary(999)))
      .toMatchObject({ status: 404 });
    let reads = 0;
    await page.route(/\/api\/(?:archive|overview|sessions|wrapped)(?:\/|\?|$)/, route => { reads++; return route.abort(); });
    await page.evaluate(() => { location.hash = 'archivo'; });
    const summary = page.getByRole('region', { name: 'Session summary', exact: true });
    await expect(summary).toContainText('30 min');
    await page.getByRole('region', { name: 'Recent sessions' }).getByRole('button').last().click();
    await expect(summary).toContainText('1 h 30 min');
    await expect(summary).toContainText('Area18');
    await summary.getByRole('button', { name: 'Copy summary' }).click();
    await expect(summary.getByRole('button', { name: 'Copied', exact: true })).toBeVisible();
    const copied = await desktop.app.evaluate(({ clipboard }) => clipboard.readText());
    expect(copied).toContain('Area18');
    expect(copied).toContain('1 h 30 min');
    await page.getByRole('button', { name: '2025', exact: true }).click();
    const review = page.getByRole('region', { name: 'Your 2025 in Star Citizen' });
    await expect(review).toContainText('Anvil Carrack');
    await expect(review).toContainText('4,500');
    expect(reads).toBe(0);
    await desktop.app.evaluate(() => (globalThis as any).fixtureKill());
    await expect.poll(() => page.evaluate(() => window.commandglassApplication.archiveHistory())).toMatchObject({ status: 503 });
    expect(await page.evaluate(() => Reflect.apply(window.commandglassApplication.archiveHistory, null, [1])))
      .toMatchObject({ status: 400 });
    await page.getByRole('button', { name: '2026', exact: true }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Could not load annual review.' })).toBeVisible();
    expect(reads).toBe(0);
  } finally { await desktop.close(); }
});
