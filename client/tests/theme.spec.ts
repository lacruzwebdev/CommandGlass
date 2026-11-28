import { expect, test as base, type Page } from '@playwright/test';

const test = base.extend<{ desktop: Page }>({
  desktop: async ({ context }, use) => {
    const desktop = await context.newPage();
    await desktop.goto('/desktop.html');
    await use(desktop);
    await desktop.close();
  },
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
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(4, 7, 11)');
  await desktop.getByRole('combobox', { name: 'Manufacturer theme' }).selectOption('Anvil');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(3, 17, 15)');
  const frame = await page.locator('.app').evaluate((element) => {
    const style = getComputedStyle(element, '::after');
    return { color: style.backgroundColor, image: style.backgroundImage };
  });
  expect(frame.color).toBe('rgb(6, 26, 23)');
  expect(frame.image).toContain('42, 191, 147');
  expect(frame.image).not.toContain('40, 110, 190');
  const hud = await page.locator('.statusbar').evaluate((element) => getComputedStyle(element, '::after').backgroundImage);
  expect(hud).toContain('rgb(11, 37, 33)');
  expect(hud).toContain('rgb(6, 28, 24)');
  await page.getByRole('button', { name: /Mandos|Controls/ }).click();
  await expect(page.locator('.mx')).toBeVisible();
  const dock = await page.locator('.mx-dock').evaluate((element) => getComputedStyle(element, '::after').backgroundImage);
  expect(dock).toContain('rgb(11, 37, 33)');
  expect(dock).toContain('rgb(6, 28, 24)');
  await page.getByRole('button', { name: /CommandGlass/ }).click();
  await desktop.getByRole('combobox', { name: 'Manufacturer theme' }).selectOption('RSI');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(4, 7, 11)');
  expect(await page.locator('.app').evaluate((element) => getComputedStyle(element, '::after').backgroundColor)).toBe('rgb(6, 10, 16)');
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
  await page.getByRole('button', { name: /CommandGlass/ }).click();
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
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
