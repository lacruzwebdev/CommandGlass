import { test, expect } from '@playwright/test';
import { startDesktop } from './harness';

test('console and settings share worker Balance and Trade; HTTP equivalence and loss are bounded', async () => {
  const desktop = await startDesktop();
  const { app } = desktop;
  try {
    await expect.poll(() => app.windows().length).toBe(2);
    const pages = app.windows();
    const consolePage = pages.find(p => !p.url().includes('escritorio'))!;
    const settings = pages.find(p => p.url().includes('escritorio'))!;
    await Promise.all(pages.map(p => p.waitForFunction(() => Boolean(window.commandglassApplication))));
    const read = (page = consolePage) => page.evaluate(() => window.commandglassApplication!.balance());
    expect((await read()).body).toMatchObject({ status: 'unavailable', amount: null });
    const equivalentBalance = async () => expect(await read()).toEqual(
      await consolePage.evaluate(async () => {
        const r = await fetch('/api/balance');
        return { status: r.status, body: await r.json() };
      }),
    );
    await equivalentBalance();
    for (const p of pages) {
      expect(await p.evaluate(() => ({ node: typeof (globalThis as any).require, keys: Object.keys(window.commandglassApplication!) })))
        .toEqual({ node: 'undefined', keys: ['controlCatalog', 'controlFocus', 'controlSend', 'preferences', 'updatePreferences', 'historySessions', 'historyOverview', 'historyEvents', 'contracts', 'contract', 'blueprints', 'map', 'balance', 'combat', 'trade', 'desktopInfo', 'clientReport', 'saveDiagnostics', 'archiveHistory', 'archiveSummary', 'archiveYear', 'economy', 'commodity', 'marketToken', 'subscribeLive', 'ships', 'shipDetail', 'shipNames', 'catalogItemName', 'contacts', 'contact', 'contactNote', 'telemetry', 'telemetryDebug'] });
    }
    expect(await consolePage.evaluate(() => window.commandglassApplication!.trade({ scu: 'invalid' } as any)))
      .toMatchObject({ status: 400 });
    const control = (command: string, value?: number) => test.step(command, () => desktop.control(command, value), { timeout: 5000 });
    await control('balance', 0);
    await equivalentBalance();
    for (const p of pages) expect((await read(p)).body).toMatchObject({ status: 'fresh', amount: 0 });
    const trade = () => consolePage.evaluate(() => window.commandglassApplication!.trade({ budget: 'wallet', scu: 4 }));
    const equivalent = async () => {
      const ipc = await trade();
      const http = await consolePage.evaluate(async () => {
        const r = await fetch('/api/trade?budget=wallet&scu=4');
        return { status: r.status, body: await r.json() };
      });
      expect(ipc).toEqual(http);
      return ipc;
    };
    expect((await equivalent()).body).toMatchObject({ budget: 0, routesHere: [], routesSystem: [] });
    await control('balance', 250);
    expect((await equivalent()).body).toMatchObject({ budget: 250, routesHere: [{ scu: 2, profit: 100 }] });
    await control('stale');
    await equivalentBalance();
    expect(await equivalent()).toMatchObject({ status: 409, body: { code: 'balance_unavailable' } });
    await control('balance', 250);
    await control('market-error');
    expect(await equivalent()).toMatchObject({ status: 500, body: { error: 'Internal error' } });
    await control('market-delay');
    const waiting = trade();
    await control('market-waiting');
    await control('stale');
    await control('market-release');
    expect(await waiting).toMatchObject({ status: 409, body: { code: 'balance_unavailable' } });
    await control('balance', 250);
    await control('market-delay');
    const lost = trade();
    await control('market-waiting');
    await app.evaluate(() => (globalThis as any).fixtureKill());
    expect(await lost).toMatchObject({ status: 503 });
    expect(await read(settings)).toMatchObject({ status: 503 });
    await settings.goto('data:text/html,Untrusted page');
    expect(await read(settings)).toMatchObject({ status: 403 });
  } finally {
    await desktop.close();
  }
});

test('React reads Balance and calculates routes through IPC with migrated HTTP requests blocked', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const page = desktop.app.windows().find(p => !p.url().includes('escritorio'))!;
    let httpReads = 0;
    await page.route(/\/api\/(?:balance|trade)(?:\?|$)/, route => { httpReads++; return route.abort(); });
    await page.evaluate(() => {
      localStorage.setItem('cg-lang', 'en');
      location.hash = 'comercio';
    });
    await desktop.control('balance', 250);
    await expect(page.getByRole('region', { name: 'Balance', exact: true })).toContainText('250');
    await expect(page.getByRole('region', { name: /Market here|Mercado aquí/ })).toContainText('Gold');
    await page.getByRole('textbox', { name: 'SCU', exact: true }).fill('4');
    await page.getByRole('button', { name: /Within my wallet|Con mi cartera/ }).click();
    const routes = page.getByRole('region', { name: /Trade routes|Rutas de comercio/ });
    await expect(routes).toContainText('Area18');
    await expect(routes).toContainText('100');
    expect(httpReads).toBe(0);
  } finally { await desktop.close(); }
});
