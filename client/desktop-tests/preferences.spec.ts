import { test, expect } from '@playwright/test';
import { startDesktop } from './harness';

test('two windows share persisted preferences and recover without losing presentation', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const pages = desktop.app.windows();
    for (const page of pages) {
      await page.waitForFunction(() => Boolean(window.commandglassApplication));
      await page.evaluate(() => {
        (window as any).preferences = [];
        window.commandglassApplication!.subscribeLive(message => {
          if (message.event === 'settings') (window as any).preferences.push(message.data);
        });
        (window as any).presentation = 'retained';
      });
    }
    const write = (change: any) => pages[0]!.evaluate(change =>
      window.commandglassApplication!.updatePreferences(change), change);
    expect((await write({ lang: 'es', theme: 'Anvil' })).status).toBe(200);
    for (const page of pages) await expect.poll(() => page.evaluate(() => (window as any).preferences.at(-1)))
      .toEqual({ lang: 'es', theme: 'Anvil' });
    for (const invalid of [{ lang: 'en', theme: 'unknown' }, { theme: ['RSI'] }, { lang: 'fr' }, {}]) {
      expect((await write(invalid)).status).toBe(400);
    }
    expect((await pages[1]!.evaluate(() => window.commandglassApplication.preferences())).body)
      .toEqual({ lang: 'es', theme: 'Anvil' });
    await write({ theme: 'Auto' });
    await desktop.app.evaluate(() => (globalThis as any).fixtureRestart());
    for (const page of pages) {
      await expect.poll(() => page.evaluate(async () => (await window.commandglassApplication!.preferences()).body))
        .toEqual({ lang: 'es', theme: 'Auto' });
      expect(await page.evaluate(() => (window as any).presentation)).toBe('retained');
    }
    await write({ lang: 'en', theme: 'Drake' });
    for (const page of pages) await expect.poll(() => page.evaluate(() => (window as any).preferences.at(-1)))
      .toEqual({ lang: 'en', theme: 'Drake' });
  } finally { await desktop.close(); }
});

test('React keeps successive pending choices through late IPC replies and worker loss', { tag: '@ipc-lifecycle' }, async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const consolePage = desktop.app.windows().find(p => !p.url().includes('desktop.html'))!;
    const settings = desktop.app.windows().find(p => p !== consolePage)!;
    let httpSettings = 0;
    for (const page of [consolePage, settings]) {
      await page.route(/\/api\/settings/, route => { httpSettings++; return route.abort(); });
    }
    const selector = settings.getByRole('combobox', { name: 'Manufacturer theme' });
    await expect(selector).toBeVisible();
    await desktop.control('preferences-delay');
    await selector.selectOption('Anvil');
    await expect(consolePage.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
    await selector.selectOption('Grey');
    await selector.selectOption('Drake');
    await desktop.control('preferences-release');
    await expect(consolePage.locator('.app')).toHaveAttribute('data-theme', 'Drake');
    await expect(selector).toHaveValue('Drake');
    await desktop.control('preferences-delay');
    await selector.selectOption('Anvil');
    await expect(consolePage.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
    await selector.selectOption('Grey');
    await desktop.app.evaluate(() => (globalThis as any).fixtureRestart());
    await expect(selector).toHaveValue('Grey');
    await expect(consolePage.locator('.app')).toHaveAttribute('data-theme', 'Grey');
    await expect.poll(() => settings.evaluate(() => localStorage.getItem('cg-pending-preferences'))).toBeNull();
    await settings.getByRole('button', { name: 'ES', exact: true }).click();
    await expect(consolePage.locator('html')).toHaveAttribute('lang', 'es');
    await desktop.control('log', 0);
    await expect(consolePage.getByText('Blueprint conseguida', { exact: true })).toBeVisible();
    expect(httpSettings).toBe(0);
  } finally { await desktop.close(); }
});

test('Auto follows telemetry while manual theme and MFD navigation remain independent', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const consolePage = desktop.app.windows().find(p => !p.url().includes('desktop.html'))!;
    const settings = desktop.app.windows().find(p => p !== consolePage)!;
    const selector = settings.getByRole('combobox', { name: 'Manufacturer theme' });
    await selector.selectOption('Auto');
    await desktop.control('vehicle-anvil');
    await expect(selector.locator('option:checked')).toHaveText('Auto · Anvil');
    await expect(consolePage.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
    // Legacy historical-ship links now route to Telemetry; their class is not active telemetry.
    await consolePage.evaluate(() => { location.hash = 'hangar/DRAK_Cutlass_Black'; });
    await expect(consolePage.getByRole('button', { name: 'Telemetry', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(consolePage.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
    expect((await consolePage.evaluate(async () => (await window.commandglassApplication!.telemetry()).body)) as any)
      .toMatchObject({ vehicle: { className: 'ANVL_Carrack' } });
    // Controls have not migrated yet; supply an empty game binding catalog only.
    await consolePage.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [] } } }));
    await consolePage.getByRole('button', { name: 'Controls', exact: true }).click();
    await consolePage.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Mining', exact: true }).click();
    await desktop.control('vehicle-drake');
    await expect(consolePage.locator('.app')).toHaveAttribute('data-theme', 'Drake');
    await selector.selectOption('Grey');
    await desktop.control('vehicle-anvil');
    await expect(consolePage.locator('.app')).toHaveAttribute('data-theme', 'Grey');
    await desktop.app.evaluate(() => (globalThis as any).fixtureRestart());
    await expect(selector).toHaveValue('Grey');
    await expect(consolePage.getByRole('region', { name: 'Ship local MFD', exact: true }).getByRole('heading', { name: 'Mining' })).toBeVisible();
    await settings.goto(consolePage.url().split('#')[0]!);
    await settings.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [] } } }));
    await settings.getByRole('button', { name: 'Controls', exact: true }).click();
    await settings.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Salvage', exact: true }).click();
    await settings.evaluate(() => window.commandglassApplication!.updatePreferences({ lang: 'es' }));
    await expect(consolePage.getByRole('region', { name: 'MFD local de nave', exact: true }).getByRole('heading', { name: 'Minería' })).toBeVisible();
    await expect(settings.getByRole('region', { name: 'MFD local de nave', exact: true }).getByRole('heading', { name: 'Chatarreo' })).toBeVisible();
  } finally { await desktop.close(); }
});
