import { test, expect } from '@playwright/test';
import { startDesktop } from './harness';

test('the packaged application origin loads the local model for the IPC vehicle', async () => {
  const desktop = await startDesktop();
  try {
    const page = desktop.app.windows().find(p => !p.url().includes('desktop.html'))!;
    const model = page.waitForResponse('commandglass://app/holograms/anvl_carrack.glb');
    await desktop.control('vehicle-anvil');
    await page.evaluate(() => { location.hash = 'mandos'; });
    expect((await model).ok()).toBe(true);
    await expect(page.getByRole('img', { name: 'Vehicle hologram' })).toHaveAttribute('data-status', 'ready');
  } finally { await desktop.close(); }
});

test('telemetry is shared through restricted IPC with debug, expiry and worker loss', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const pages = desktop.app.windows();
    await Promise.all(pages.map(p => p.waitForFunction(() => Boolean(window.commandglassApplication))));
    const read = (page = pages[0]!) => page.evaluate(() => window.commandglassApplication!.telemetry());
    expect((await read()).body).toMatchObject({ vehicle: null, blocks: { vehicle: null } });
    await desktop.control('telemetry-missing');
    for (const page of pages) expect((await read(page)).body).toMatchObject({
      link: 'live', vehicle: { speed: null, power: Array(9).fill(null) },
    });
    await desktop.control('telemetry-zero');
    for (const page of pages) expect((await read(page)).body).toMatchObject({
      vehicle: { speed: 0, power: Array(9).fill(false) },
    });
    expect((await pages[0]!.evaluate(() => window.commandglassApplication!.telemetryDebug())).body)
      .toMatchObject({ debug: { rawBytes: 13 } });
    await desktop.control('stale');
    expect((await read()).body).toMatchObject({ link: 'stale', vehicle: { speed: 0 } });
    await desktop.control('telemetry-zero');
    expect((await read()).body).toMatchObject({ link: 'live', blocks: { vehicle: 0 } });
    await desktop.app.evaluate(() => (globalThis as any).fixtureKill());
    expect(await read()).toMatchObject({ status: 503 });
    await pages[0]!.goto('data:text/html,Untrusted');
    expect(await read()).toMatchObject({ status: 403 });
  } finally { await desktop.close(); }
});

test('Ship retains interrupted observations and recovers through IPC without telemetry HTTP', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const page = desktop.app.windows().find(p => !p.url().includes('desktop.html'))!;
    let httpReads = 0;
    await page.route(/\/api\/telemetry(?:\?|$)/, route => { httpReads++; return route.abort(); });
    await page.evaluate(() => { location.hash = 'mandos'; });
    const engines = page.getByRole('button', { name: /^Toggle power: Engines/ });
    await desktop.control('telemetry-missing');
    await expect(engines).toHaveAccessibleName(/No data/);
    await desktop.control('telemetry-zero');
    await expect(engines).toHaveAccessibleName(/Unpowered/);
    await expect(page.getByRole('region', { name: 'Flight instruments' })).toContainText(/0\s*m\/s/);
    await desktop.control('telemetry-disconnect');
    await expect(engines).toHaveAccessibleName(/Unpowered · Stale reading/);
    await expect(page.getByRole('region', { name: 'Flight instruments' })).toContainText(/0\s*m\/s/);
    await desktop.control('telemetry-zero');
    await expect(engines).not.toHaveAccessibleName(/Stale/);
    expect(httpReads).toBe(0);
  } finally { await desktop.close(); }
});
