import { expect, test as base, type Page } from '@playwright/test';
import { telemetry, telemetryFixture as baseTelemetryFixture } from './telemetry-fixture';

async function sharedSettings(page: Page) {
  await page.route('**/api/settings', route => route.fallback());
  // Bypass the page-level isolation route for preferences supplied by this suite.
  await page.unroute('**/api/**');
}

async function telemetryFixture(page: Page, value?: unknown) {
  await baseTelemetryFixture(page, value);
  await sharedSettings(page);
}

const test = base.extend<{ desktop: Page }>({
  desktop: async ({ context }, use) => {
    const desktop = await context.newPage();
    await desktop.goto('/desktop.html');
    await use(desktop);
    await desktop.close();
  },
});

test.beforeEach(async ({ context }) => {
  await context.route('**/api/**', route => route.fulfill({ status: 503, json: { error: 'Isolated test' } }));
});

test('Auto ignores a live vehicle response that expires during transport', async ({ page }) => {
  await telemetryFixture(page);
  const live = telemetry();
  let requests = 0;
  await page.route('**/api/telemetry*', async route => {
    requests++;
    if (requests === 2) {
      await new Promise(resolve => setTimeout(resolve, 1800));
      await route.fulfill({ json: { ...live, vehicle: { ...live.vehicle, className: 'DRAK_Cutlass_Black' } } });
    } else {
      await route.fulfill({ json: requests === 1 ? live : { ...live, vehicle: null } });
    }
  });
  await page.goto('/desktop.html');
  const selector = page.getByRole('combobox', { name: 'Manufacturer theme' });
  await selector.selectOption('Auto');
  await expect(selector.locator('option:checked')).toHaveText('Auto · Anvil');
  await expect.poll(() => requests).toBeGreaterThanOrEqual(3);
  await expect(selector.locator('option:checked')).toHaveText('Auto · Anvil');
});

test('Auto follows the active vehicle from desktop without opening Telemetry', async ({ page }) => {
  await telemetryFixture(page);
  await page.goto('/desktop.html');
  const selector = page.getByRole('combobox', { name: 'Manufacturer theme' });
  await expect(selector.getByRole('option', { name: 'Auto', exact: true })).toBeAttached();
  await selector.selectOption('Auto');
  await expect(selector).toHaveValue('Auto');
  await expect(selector.locator('option:checked')).toHaveText('Auto · Anvil');
  await expect(page.locator('.manufacturer-logo')).toHaveAttribute('alt', 'Anvil logo');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(3, 17, 15)');
});

test('enabling Auto ignores an expired snapshot cached by Telemetry', async ({ page }) => {
  await telemetryFixture(page);
  let requests = 0;
  let stall = false;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/telemetry*', async route => {
    requests++;
    const stalled = stall;
    if (stalled) await pending;
    await route.fulfill({ json: stalled ? { ...telemetry(), vehicle: null } : telemetry() });
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Telemetry', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Ship', exact: true })).toBeVisible();
  // Mount acquisition can be abandoned by StrictMode. Stall only after the
  // user has actually received instruments, rather than assuming request #1 won.
  const received = requests;
  stall = true;
  await expect.poll(() => requests).toBeGreaterThan(received);
  await page.waitForTimeout(1800);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fixture-stream', { detail: { type: 'settings', data: { lang: 'en', theme: 'Auto' } } })));
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'RSI');
  release();
  await page.waitForResponse('**/api/telemetry');
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'RSI');
});

test('Auto restarts after its last consumer leaves a stalled request and ignores the late response', async ({ page }) => {
  await telemetryFixture(page);
  let requests = 0;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  let releaseCurrent!: () => void;
  const currentPending = new Promise<void>(resolve => { releaseCurrent = resolve; });
  await page.route('**/api/telemetry*', async route => {
    const request = ++requests;
    if (request === 1) await pending;
    if (request === 3) await currentPending;
    await route.fulfill({ json: request === 1 ? telemetry() : request === 2 ? {
      ...telemetry(), vehicle: { ...telemetry().vehicle, className: 'DRAK_Cutlass_Black' },
    } : { ...telemetry(), vehicle: null } });
  });
  await page.goto('/desktop.html');
  const selector = page.getByRole('combobox', { name: 'Manufacturer theme' });
  await selector.selectOption('Auto');
  await expect.poll(() => requests).toBe(1);
  await selector.selectOption('Grey');
  await selector.selectOption('Auto');
  await expect(selector.locator('option:checked')).toHaveText('Auto · Drake');
  await expect.poll(() => requests).toBe(3);
  release();
  await page.waitForTimeout(600);
  await expect(selector.locator('option:checked')).toHaveText('Auto · Drake');
  expect(requests).toBe(3);
  releaseCurrent();
  await expect.poll(() => requests).toBeGreaterThanOrEqual(4);
  await expect(selector.locator('option:checked')).toHaveText('Auto · Drake');
});

test('Auto retains its effective theme through absent, disconnected and stale telemetry, then resumes', async ({ page }) => {
  const live = telemetry();
  let value: unknown = live;
  let disconnected = false;
  await telemetryFixture(page);
  await page.route('**/api/telemetry*', route => disconnected
    ? route.abort()
    : route.fulfill({ json: value }));
  await page.goto('/desktop.html');
  const selector = page.getByRole('combobox', { name: 'Manufacturer theme' });
  await selector.selectOption('Auto');
  await expect(selector.locator('option:checked')).toHaveText('Auto · Anvil');
  for (const next of [
    { ...live, vehicle: null },
    { ...live, link: 'off' },
    { ...live, link: 'waiting' },
    { ...live, link: 'stale', vehicle: { ...live.vehicle, className: 'DRAK_Cutlass_Black' } },
    { ...live, blocks: { ...live.blocks, vehicle: 2000 }, vehicle: { ...live.vehicle, className: 'DRAK_Cutlass_Black' } },
  ]) {
    value = next;
    await page.waitForResponse('**/api/telemetry');
    // Observe across the following poll as well, rather than racing React's update.
    await page.waitForResponse('**/api/telemetry');
    await expect(selector.locator('option:checked')).toHaveText('Auto · Anvil');
  }
  disconnected = true;
  await page.waitForEvent('requestfailed', request => request.url().endsWith('/api/telemetry'));
  await expect(selector.locator('option:checked')).toHaveText('Auto · Anvil');
  disconnected = false;
  value = { ...live, vehicle: { ...live.vehicle, className: 'DRAK_Cutlass_Black' } };
  await expect(selector.locator('option:checked')).toHaveText('Auto · Drake');
});

test('Auto and Telemetry share acquisition, including debug, and manual selection leaves instruments live', async ({ page }) => {
  await telemetryFixture(page);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  let requests = 0;
  let hold = true;
  await page.route('**/api/telemetry*', async route => {
    requests++;
    if (hold) await pending;
    await route.fulfill({ json: telemetry() });
  });
  await page.goto('/');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fixture-stream', { detail: { type: 'settings', data: { lang: 'en', theme: 'Auto' } } })));
  await expect.poll(() => requests).toBe(1);
  await page.getByRole('button', { name: 'Telemetry', exact: true }).click();
  await expect(page.locator('.tl')).toBeVisible();
  // A delayed API response must not start a second acquisition for the view.
  await page.waitForTimeout(600);
  expect(requests).toBe(1);
  hold = false;
  release();
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
  await expect(page.getByRole('region', { name: 'Ship', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Debug', exact: true }).click();
  await expect(page.getByText('Telemetry record 1 with full unabridged value', { exact: true })).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fixture-stream', { detail: { type: 'settings', data: { lang: 'en', theme: 'Grey' } } })));
  await page.waitForResponse('**/api/telemetry?debug=1');
  await expect(page.locator('.brand img')).toHaveAttribute('alt', 'Grey logo');
});

for (const setup of [true, false]) {
  test(`Auto follows telemetry in desktop ${setup ? 'setup' : 'home'} and preserves semantic warnings`, async ({ page }) => {
    await telemetryFixture(page);
    await page.route('**/api/desktop', route => route.fulfill({
      json: { version: 'test', gameDir: '', gameDirFound: false, dataDir: '', status: { found: false, active: false, lastWriteAt: null }, uexConfigured: !setup },
    }));
    await page.goto('/desktop.html');
    const selector = page.getByRole('combobox', { name: 'Manufacturer theme' });
    await expect(selector.locator('option[value="Auto"]')).toBeAttached();
    await selector.selectOption('Auto');
    await expect(selector.locator('option:checked')).toHaveText('Auto · Anvil');
    await expect(page.locator('.desk .manufacturer-logo')).toHaveAttribute('alt', 'Anvil logo');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(3, 17, 15)');
    const warning = setup ? page.locator('.setup-step.warn') : page.getByRole('region', { name: 'Star Citizen' });
    await expect(warning).toHaveCSS('border-color', 'rgba(245, 194, 107, 0.4)');
    await expect(warning).toHaveCSS('background-image', /42, 31, 12/);
    await page.reload();
    await expect(selector).toHaveValue('Auto');
    await expect(selector.locator('option:checked')).toHaveText('Auto · Anvil');
    await selector.selectOption('Drake');
    await expect(page.locator('.desk .manufacturer-logo')).toHaveAttribute('alt', 'Drake logo');
  });
}

test('Auto resolves vehicle classes locally for every manufacturer, crew role and vehicle type', async ({ page }) => {
  const live = telemetry();
  let value: unknown = { ...live, vehicle: null };
  await telemetryFixture(page);
  await page.route('**/api/telemetry*', route => route.fulfill({ json: value }));
  const wikiRequests: string[] = [];
  page.on('request', request => {
    if (/wiki/i.test(request.url())) wikiRequests.push(request.url());
  });
  await page.goto('/desktop.html');
  const selector = page.getByRole('combobox', { name: 'Manufacturer theme' });
  // Existing native selector remains keyboard-accessible; Auto is the last option.
  await selector.focus();
  await page.keyboard.press('End');
  await page.keyboard.press('Enter');
  await expect(selector).toHaveValue('Auto');
  await expect(selector.locator('option:checked')).toHaveText('Auto · RSI');
  for (const [className, theme, role, type] of [
    ['ANVL_Carrack_Expedition', 'Anvil', 1, 1],
    ['DRAK_Cutlass_Black', 'Drake', 2, 1],
    ['GRIN_ROC', 'Grey', 3, 2],
    ['RSI_Ursa', 'RSI', 3, 2],
    ['DRAK_Dragonfly', 'Drake', 2, 3],
    ['ORIG_890Jump', 'RSI', 3, 1],
    ['ANVL_Hornet', 'Anvil', 1, 1],
    ['UNKNOWN_Vehicle', 'RSI', 1, 4],
    ['GRIN_STV', 'Grey', 3, 2],
    ['', 'RSI', 3, 2],
    ['DRAK_Caterpillar', 'Drake', 2, 1],
    [null, 'RSI', 2, 1],
    ['ANVL_Carrack', 'Anvil', 1, 1],
    [undefined, 'RSI', 1, 1],
  ] as const) {
    // The log fixture says an owned Anvil ship; neither it nor this misleading name
    // nor ownership/crew role may override the active telemetry class.
    value = { ...live, actor: { ...live.actor, crewRole: role },
      vehicle: { ...live.vehicle, className, type, name: 'Anvil Carrack' } };
    await expect(selector.locator('option:checked')).toHaveText(`Auto · ${theme}`);
    await expect(page.locator('.manufacturer-logo')).toHaveAttribute('alt', `${theme} logo`);
  }
  expect(wikiRequests).toEqual([]);
});

test('Auto keeps following vehicles through navigation and immersive controls; manual selection opts out', async ({ page }) => {
  const value = telemetry();
  await telemetryFixture(page, value);
  await page.goto('/');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fixture-stream', { detail: { type: 'settings', data: { lang: 'en', theme: 'Auto' } } })));
  await expect(page.locator('.brand img')).toHaveAttribute('alt', 'Anvil logo');
  await page.getByRole('button', { name: 'Controls', exact: true }).click();
  await expect(page.locator('.app.immersive')).toHaveAttribute('data-theme', 'Anvil');
  await expect(page.getByRole('region', { name: 'Flight', exact: true })).toContainText('ANVL_Carrack');
  value.vehicle.className = 'DRAK_Cutlass_Black';
  await expect(page.locator('.app.immersive')).toHaveAttribute('data-theme', 'Drake');
  await expect(page.getByRole('region', { name: 'Flight', exact: true })).toContainText('DRAK_Cutlass');
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Now', exact: true }).click();
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Drake');
  await page.getByRole('button', { name: 'Contacts', exact: true }).click();
  value.vehicle.className = 'GRIN_ROC';
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Grey');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('fixture-stream', { detail: { type: 'settings', data: { lang: 'en', theme: 'Anvil' } } })));
  await expect(page.locator('.brand img')).toHaveAttribute('alt', 'Anvil logo');
  value.vehicle.className = 'DRAK_Cutlass_Black';
  await page.getByRole('button', { name: 'Telemetry', exact: true }).click();
  await page.waitForResponse('**/api/telemetry');
  await page.waitForResponse('**/api/telemetry');
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
  await expect(page.locator('.brand img')).toHaveAttribute('alt', 'Anvil logo');
  await page.reload();
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
});

test('Auto persists the preference but starts each client session at RSI without vehicle data', async ({ page }) => {
  await telemetryFixture(page);
  await page.goto('/desktop.html');
  const selector = page.getByRole('combobox', { name: 'Manufacturer theme' });
  await selector.selectOption('Auto');
  await expect(selector.locator('option:checked')).toHaveText('Auto · Anvil');
  await page.route('**/api/telemetry*', route => route.fulfill({ status: 503, json: { error: 'unavailable' } }));
  await page.reload();
  await expect(selector).toHaveValue('Auto');
  await expect(selector.locator('option:checked')).toHaveText('Auto · RSI');
  await expect(page.locator('.manufacturer-logo')).toHaveAttribute('alt', 'RSI logo');
  await page.route('**/api/telemetry*', route => route.fulfill({ json: { ...telemetry(), vehicle: null } }));
  await selector.selectOption('Grey');
  await selector.selectOption('Auto');
  await page.waitForResponse('**/api/telemetry');
  await expect(selector.locator('option:checked')).toHaveText('Auto · RSI');
});

test('Auto remains usable when theme storage is denied', async ({ page }) => {
  await telemetryFixture(page);
  await page.addInitScript(() => {
    const get = Storage.prototype.getItem;
    const set = Storage.prototype.setItem;
    Storage.prototype.getItem = function (key) {
      if (key === 'cg-theme') throw new DOMException('Denied', 'SecurityError');
      return get.call(this, key);
    };
    Storage.prototype.setItem = function (key, value) {
      if (key === 'cg-theme') throw new DOMException('Denied', 'QuotaExceededError');
      return set.call(this, key, value);
    };
  });
  await page.goto('/desktop.html');
  const selector = page.getByRole('combobox', { name: 'Manufacturer theme' });
  await expect(selector).toHaveValue('RSI');
  await selector.selectOption('Auto');
  await expect(selector.locator('option:checked')).toHaveText('Auto · Anvil');
  await expect(page.locator('.manufacturer-logo')).toHaveAttribute('alt', 'Anvil logo');
  await selector.selectOption('Grey');
  await expect(page.locator('.manufacturer-logo')).toHaveAttribute('alt', 'Grey logo');
});

test('saved manual preferences remain opt-in and leaving Auto stops its telemetry acquisition', async ({ page }) => {
  await telemetryFixture(page);
  await page.addInitScript(() => localStorage.setItem('cg-theme', 'Grey'));
  let requests = 0;
  await page.route('**/api/telemetry*', route => {
    requests++;
    return route.fulfill({ json: telemetry() });
  });
  await page.goto('/desktop.html');
  const selector = page.getByRole('combobox', { name: 'Manufacturer theme' });
  await expect(selector).toHaveValue('Grey');
  await expect(page.locator('.manufacturer-logo')).toHaveAttribute('alt', 'Grey logo');
  await page.waitForTimeout(600);
  expect(requests).toBe(0);
  await selector.selectOption('Auto');
  await expect(selector.locator('option:checked')).toHaveText('Auto · Anvil');
  await selector.selectOption('Grey');
  const stoppedAt = requests;
  await page.waitForTimeout(600);
  expect(requests).toBe(stoppedAt);
  await expect(page.locator('.manufacturer-logo')).toHaveAttribute('alt', 'Grey logo');
});

test.beforeEach(async ({ context }) => {
  const settings: { lang: string; theme: string | null } = { lang: 'en', theme: null };
  await context.route('**/api/settings', async (route) => {
    if (route.request().method() === 'POST') Object.assign(settings, route.request().postDataJSON());
    await route.fulfill({ json: settings });
  });
  // Respuestas SSE finitas: cada reconexión recibe el estado vigente.
  await context.route('**/api/stream', (route) => route.fulfill({
    contentType: 'text/event-stream',
    body: `retry: 100\nevent: settings\ndata: ${JSON.stringify(settings)}\n\n`,
  }));
  await context.route('**/api/desktop', (route) => route.fulfill({
    json: { version: 'test', gameDir: '', gameDirFound: false, dataDir: '', status: { found: false, active: false, lastWriteAt: null }, uexConfigured: true },
  }));
});

test('Anvil recolors the rendered page, frame, HUD and immersive surfaces', async ({ page, desktop }) => {
  await page.goto('/');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(8, 41, 68)');
  await desktop.getByRole('combobox', { name: 'Manufacturer theme' }).selectOption('Anvil');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(3, 17, 15)');
  const frame = await page.locator('.app').evaluate((element) => {
    const style = getComputedStyle(element, '::after');
    return { color: style.backgroundColor, image: style.backgroundImage };
  });
  expect(frame.color).toBe('rgb(6, 26, 23)');
  expect(frame.image).toContain('42, 191, 147');
  expect(frame.image).not.toContain('38, 162, 234');
  await page.getByRole('navigation').getByRole('button', { name: 'Telemetry', exact: true }).click();
  const hud = await page.locator('.statusbar').evaluate((element) => getComputedStyle(element, '::after').backgroundImage);
  expect(hud).toContain('rgb(11, 37, 33)');
  expect(hud).toContain('rgb(16, 51, 45)');
  await page.getByRole('button', { name: /Mandos|Controls/ }).click();
  await expect(page.locator('.mx')).toBeVisible();
  const header = await page.getByRole('heading', { name: 'Power', exact: true }).evaluate(element => getComputedStyle(element).backgroundImage);
  expect(header).toContain('linear-gradient');
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Now', exact: true }).click();
  await desktop.getByRole('combobox', { name: 'Manufacturer theme' }).selectOption('RSI');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(8, 41, 68)');
  expect(await page.locator('.app').evaluate((element) => getComputedStyle(element, '::after').backgroundColor)).toBe('rgb(9, 53, 82)');
});

test('selects a manufacturer theme accessibly and restores it after reload', async ({ page, desktop }) => {
  await page.goto('/');
  const selector = desktop.getByRole('combobox', { name: 'Manufacturer theme' });
  await expect(page.getByRole('combobox', { name: 'Manufacturer theme' })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Language' })).toHaveCount(0);
  await expect(selector).toHaveValue('RSI');
  await expect(page.locator('.brand img')).toHaveAttribute('alt', 'RSI logo');
  await selector.focus();
  await desktop.keyboard.press('ArrowDown');
  await desktop.keyboard.press('Enter');
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
  await expect(page.locator('.brand img')).toHaveAttribute('alt', 'Anvil logo');
  await expect(page.locator('.status-emblem img')).toHaveAttribute('src', /data:image\/svg\+xml/);
  await expect(page.locator('.status-emblem img')).toHaveCSS('filter', /brightness\(0\).*invert\(1\)/);
  await expect(selector).toHaveCSS('border-color', 'rgb(43, 119, 100)');
  await page.reload();
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
  await selector.selectOption('RSI');
  await expect(page.locator('.brand img')).toHaveAttribute('alt', 'RSI logo');
  await page.reload();
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'RSI');
});

test('theme selection remains usable when local storage writes are denied', async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'cg-theme') throw new DOMException('Denied', 'QuotaExceededError');
      return original.call(this, key, value);
    };
  });
  await page.goto('/desktop.html');
  await page.getByRole('combobox', { name: 'Manufacturer theme' }).selectOption('Anvil');
  await expect(page.getByRole('combobox', { name: 'Manufacturer theme' })).toHaveValue('Anvil');
  await expect(page.locator('.desk .manufacturer-logo')).toHaveAttribute('alt', 'Anvil logo');
});

test('theme defaults to RSI when local storage reads are denied', async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      if (key === 'cg-theme') throw new DOMException('Denied', 'SecurityError');
      return original.call(this, key);
    };
  });
  await page.goto('/');
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'RSI');
});


test('manufacturer theme survives dashboard navigation and immersive controls', async ({ page, desktop }) => {
  await page.goto('/');
  const selector = desktop.getByRole('combobox', { name: 'Manufacturer theme' });
  await selector.selectOption('Anvil');
  await page.getByRole('button', { name: /Mandos|Controls/ }).click();
  await expect(page.locator('.app.immersive')).toHaveAttribute('data-theme', 'Anvil');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(3, 17, 15)');
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Now', exact: true }).click();
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
});

test('desktop Auto preference reaches an open dashboard and shares MFD telemetry acquisition', async ({ page, desktop, context }) => {
  const value = telemetry();
  let dashboardReads = 0;
  await context.route('**/api/telemetry*', route => {
    if (route.request().frame().page() === page) dashboardReads++;
    return route.fulfill({ json: value });
  });
  await page.goto('/');
  const selector = desktop.getByRole('combobox', { name: 'Manufacturer theme' });
  await selector.selectOption('Auto');
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
  await page.getByRole('button', { name: 'Controls', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Flight', exact: true })).toContainText('ANVL_Carrack');
  value.vehicle.className = 'DRAK_Cutlass_Black';
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Drake');
  await expect(selector.locator('option:checked')).toHaveText('Auto · Drake');
  await selector.selectOption('Grey');
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Grey');
  const reads = dashboardReads;
  await expect.poll(() => dashboardReads).toBeGreaterThan(reads);
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Now', exact: true }).click();
  await page.waitForTimeout(400);
  const stopped = dashboardReads;
  await page.waitForTimeout(600);
  expect(dashboardReads).toBe(stopped);
});

test('desktop language changes reach an open dashboard without navigation', async ({ page, desktop }) => {
  await page.goto('/#archivo');
  await expect(page.getByRole('heading', { name: 'Archive', exact: true })).toBeVisible();
  await desktop.getByRole('button', { name: 'ES', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Archivo', exact: true })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'es');
  await expect(page).toHaveURL(/#archivo$/);
  await desktop.getByRole('button', { name: 'EN', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Archive', exact: true })).toBeVisible();
});

test('a theme chosen during a connection failure is saved on reconnect', async ({ page, desktop }) => {
  await page.goto('/');
  await desktop.getByRole('combobox', { name: 'Manufacturer theme' }).selectOption('RSI');
  let failed = false;
  await desktop.route('**/api/settings', (route) => {
    if (route.request().method() === 'POST' && !failed) {
      failed = true;
      return route.abort();
    }
    return route.fallback();
  });
  await desktop.getByRole('combobox', { name: 'Manufacturer theme' }).selectOption('Anvil');
  await expect.poll(() => desktop.evaluate(async () => (await (await fetch('/api/settings')).json()).theme)).toBe('Anvil');
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
  await expect(desktop.getByRole('combobox', { name: 'Manufacturer theme' })).toHaveValue('Anvil');
});

test('a pending theme survives reopening the desktop after a connection failure', async ({ page, desktop }) => {
  await page.goto('/');
  await desktop.getByRole('combobox', { name: 'Manufacturer theme' }).selectOption('RSI');
  let offline = true;
  await desktop.route('**/api/settings', (route) => {
    if (offline && route.request().method() === 'POST') return route.abort();
    return route.fallback();
  });
  await desktop.getByRole('combobox', { name: 'Manufacturer theme' }).selectOption('Drake');
  await desktop.reload();
  await expect(desktop.getByRole('combobox', { name: 'Manufacturer theme' })).toHaveValue('Drake');
  offline = false;
  await expect.poll(() => desktop.evaluate(async () => (await (await fetch('/api/settings')).json()).theme)).toBe('Drake');
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Drake');
});

test('unknown saved theme falls back to RSI', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cg-theme', 'unknown'));
  await page.goto('/');
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'RSI');
});

test('desktop setup restores manufacturer theme and keeps warning colors semantic', async ({ page }) => {
  await page.route('**/api/desktop', (route) => route.fulfill({
    json: { version: 'test', gameDir: '', gameDirFound: false, dataDir: '', status: { found: false, active: false, lastWriteAt: null }, uexConfigured: false },
  }));
  await page.goto('/desktop.html');
  const selector = page.getByRole('combobox', { name: 'Manufacturer theme' });
  await expect(selector).toHaveValue('RSI');
  await selector.selectOption('Anvil');
  await expect(page.locator('.desk')).toHaveAttribute('data-theme', 'Anvil');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(3, 17, 15)');
  await expect(page.locator('body')).toHaveCSS('background-image', /84, 243, 194/);
  await expect(selector).toHaveCSS('background-color', 'rgb(11, 37, 33)');
  await expect(page.locator('.desk .setup-step.warn')).toHaveCSS('border-color', 'rgba(245, 194, 107, 0.4)');
  await expect(page.locator('.desk .setup-step.warn')).toHaveCSS('background-image', /42, 31, 12/);
  await expect(page.locator('.desk .manufacturer-logo')).toHaveAttribute('alt', 'Anvil logo');
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Manufacturer theme' })).toHaveValue('Anvil');
});

test('desktop game warning stays readable and themed on the normal desktop path', async ({ page }) => {
  await page.route('**/api/desktop', (route) => route.fulfill({
    json: { version: 'test', gameDir: '', gameDirFound: false, dataDir: '', status: { found: false, active: false, lastWriteAt: null }, uexConfigured: true },
  }));
  await page.goto('/desktop.html');

  const selector = page.getByRole('combobox', { name: 'Manufacturer theme' });
  const game = page.getByRole('region', { name: 'Star Citizen' });
  const warning = game.getByText("Can't find Star Citizen");
  await expect(warning).toBeVisible();

  const getRenderedWarningColors = async () => {
    const [text, panel] = await Promise.all([
      warning.evaluate((element) => getComputedStyle(element).color),
      game.evaluate((element) => {
        const style = getComputedStyle(element);
        return { border: style.borderTopColor, background: style.backgroundImage };
      }),
    ]);
    return {
      text,
      ...panel,
    };
  };

  const getFocusContrast = () => selector.evaluate((element) => {
    const style = getComputedStyle(element);
    const color = style.outlineColor.match(/\d+/g)?.map(Number);
    const background = getComputedStyle(document.body).backgroundColor.match(/\d+/g)?.map(Number);
    if (!color || !background) throw new Error('Could not read rendered focus colors');
    const luminance = ([r, g, b]: number[]) => {
      const linear = (channel: number) => {
        const value = channel / 255;
        return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
    };
    const [a, b] = [luminance(color), luminance(background)].sort((x, y) => y - x);
    return { width: style.outlineWidth, style: style.outlineStyle, color: style.outlineColor, contrast: (a + 0.05) / (b + 0.05) };
  });
  await expect(selector).toHaveValue('RSI');
  const rsiColors = await getRenderedWarningColors();
  expect(rsiColors).toEqual({
    text: 'rgb(245, 194, 107)',
    border: 'rgba(245, 194, 107, 0.4)',
    background: 'linear-gradient(rgba(42, 31, 12, 0.95), rgba(20, 15, 7, 0.95))',
  });

  await selector.focus();
  const focus = await getFocusContrast();
  expect(focus.width).toBe('2px');
  expect(focus.style).toBe('solid');
  expect(focus.contrast).toBeGreaterThanOrEqual(3);

  await selector.selectOption('Anvil');
  const anvilColors = await getRenderedWarningColors();
  expect(anvilColors).toEqual(rsiColors);
  await selector.focus();
  const anvilFocus = await getFocusContrast();
  expect(anvilFocus).toEqual({
    width: '2px',
    style: 'solid',
    color: 'rgb(84, 243, 194)',
    contrast: expect.any(Number),
  });
  expect(anvilFocus.contrast).toBeGreaterThanOrEqual(3);
  await expect(selector).toHaveValue('Anvil');
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Manufacturer theme' })).toHaveValue('Anvil');
});
