import { test, expect } from '@playwright/test';
import { startDesktop } from './harness';

test('Contracts uses restricted IPC for list, selection, detail and blueprint receipts', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const page = desktop.app.windows().find(p => !p.url().includes('escritorio'))!;
    await page.waitForFunction(() => Boolean(window.commandglassApplication));
    expect(await page.evaluate(() => window.commandglassApplication!.contracts()))
      .toMatchObject({ status: 200, body: { missions: [], totals: { total: 0 } } });
    await desktop.control('contracts-accept');
    const id = '6c1a2b3c-0000-4000-8000-000000000059';
    for (const window of desktop.app.windows()) {
      expect(await window.evaluate(id => window.commandglassApplication!.contract(id), id))
        .toMatchObject({ status: 200, body: { mission: { title: 'IPC Bounty', outcome: 'open' }, intel: null, wiki: { error: 'Simulated offline source' } } });
    }
    const equivalent = await page.evaluate(async () => ({
      ipc: (await window.commandglassApplication!.contracts()).body,
      http: await (await fetch('/api/missions')).json(),
    }));
    expect(equivalent.ipc).toEqual(equivalent.http);
    let http = 0;
    await page.route(/\/api\/(?:missions|blueprints)(?:\/|\?|$)/, route => { http++; return route.abort(); });
    await page.evaluate(() => { location.hash = 'contratos'; });
    const records = page.getByRole('region', { name: 'Contract records' });
    await records.getByRole('button', { name: /IPC Bounty/ }).click();
    await records.getByRole('button', { name: 'Show briefing' }).click();
    await expect(records.getByRole('article', { name: 'Briefing: IPC Bounty' })).toBeVisible();
    await desktop.control('contracts-objective');
    await expect(records.getByRole('article').getByText('Protect the convoy', { exact: true }).first()).toBeVisible();
    await desktop.control('contracts-complete');
    await expect(records.getByRole('button', { name: /IPC Bounty.*Completed/ })).toBeVisible();
    await desktop.control('log', 0);
    expect(await page.evaluate(() => window.commandglassApplication!.blueprints()))
      .toMatchObject({ status: 200, body: { received: [expect.objectContaining({ name: expect.stringContaining('Live IPC') })] } });
    expect(await page.evaluate(() => window.commandglassApplication!.contract('missing'))).toMatchObject({ status: 404 });
    expect(await page.evaluate(() => window.commandglassApplication!.contracts(-1))).toMatchObject({ status: 400 });
    expect(await page.evaluate(() => window.commandglassApplication!.contract({} as any))).toMatchObject({ status: 400 });
    await desktop.app.evaluate(() => (globalThis as any).fixtureRestart());
    expect(await page.evaluate(id => window.commandglassApplication!.contract(id), id))
      .toMatchObject({ status: 200, body: { mission: { outcome: 'completed' } } });
    expect(http).toBe(0);
    await desktop.app.evaluate(() => (globalThis as any).fixtureKill());
    await expect.poll(() => page.evaluate(() => window.commandglassApplication!.contracts())).toMatchObject({ status: 503 });
    await page.evaluate(() => { location.hash = 'inicio'; });
    await page.evaluate(() => { location.hash = 'contratos'; });
    await expect(page.getByRole('alert').filter({ hasText: 'Could not load contracts.' })).toBeVisible();
    expect(http).toBe(0);
  } finally { await desktop.close(); }
});

test('cached contract rewards and community reputation reach live notices and detail while sources are offline', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const page = desktop.app.windows().find(p => !p.url().includes('escritorio'))!;
    await expect(page.getByText('Live', { exact: true })).toBeVisible();
    let http = 0;
    await page.route(/\/api\/(?:missions|blueprints|stream|state)(?:\/|\?|$)/, route => { http++; return route.abort(); });
    await desktop.control('contracts-cached');
    await desktop.control('contracts-accept');
    await expect(page.getByText('Contract accepted', { exact: true })).toBeVisible();
    await expect(page.getByText('+150 rep · Guild', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('May award blueprints', { exact: true }).first()).toBeVisible();
    const detail = await page.evaluate(() => window.commandglassApplication!.contract('6c1a2b3c-0000-4000-8000-000000000059'));
    expect(detail).toMatchObject({ status: 200, body: {
      intel: { rewardMin: 2500, rewardMax: 5000, reputation: [{ faction: 'Guild', amount: 25 }] },
      community: { reputationValue: 150, blueprints: [{ rank: 'Member', items: ['Arrow'] }] },
      wiki: { error: 'Simulated offline source' }, communityInfo: { error: 'Simulated offline source' },
    } });
    await page.evaluate(() => { location.hash = 'contratos'; });
    await expect(page.getByRole('article', { name: 'Briefing: IPC Bounty' }).getByText('Arrow', { exact: true }).last()).toBeVisible();
    expect(http).toBe(0);
  } finally { await desktop.close(); }
});
