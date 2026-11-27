import { expect, test } from '@playwright/test';
import { isolate } from './edge-fixture';

test.beforeEach(async ({ page }) => isolate(page));

test('Anvil recolors the rendered page, frame, HUD and immersive surfaces', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(4, 7, 11)');
  await page.getByRole('combobox', { name: 'Manufacturer theme' }).selectOption('Anvil');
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
  await page.getByRole('combobox', { name: 'Manufacturer theme' }).selectOption('RSI');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(4, 7, 11)');
  expect(await page.locator('.app').evaluate((element) => getComputedStyle(element, '::after').backgroundColor)).toBe('rgb(6, 10, 16)');
});

test('selects a manufacturer theme accessibly and restores it after reload', async ({ page }) => {
  await page.goto('/');
  const selector = page.getByRole('combobox', { name: 'Manufacturer theme' });
  await expect(selector).toHaveValue('RSI');
  await expect(page.locator('.brand img')).toHaveAttribute('alt', 'RSI logo');
  await selector.focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
  await expect(page.locator('.brand img')).toHaveAttribute('alt', 'Anvil logo');
  await expect(page.locator('.status-emblem img')).toHaveAttribute('src', /data:image\/svg\+xml/);
  await expect(page.locator('.status-emblem img')).toHaveCSS('filter', /brightness\(0\).*invert\(1\)/);
  await expect(page.locator('.theme-switch select')).toHaveCSS('border-color', 'rgb(43, 119, 100)');
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Manufacturer theme' })).toHaveValue('Anvil');
  await page.getByRole('combobox', { name: 'Manufacturer theme' }).selectOption('RSI');
  await expect(page.locator('.brand img')).toHaveAttribute('alt', 'RSI logo');
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Manufacturer theme' })).toHaveValue('RSI');
});

test('theme selection remains usable when local storage writes are denied', async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'cg-theme') throw new DOMException('Denied', 'QuotaExceededError');
      return original.call(this, key, value);
    };
  });
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Manufacturer theme' }).selectOption('Anvil');
  await expect(page.getByRole('combobox', { name: 'Manufacturer theme' })).toHaveValue('Anvil');
  await expect(page.locator('.brand img')).toHaveAttribute('alt', 'Anvil logo');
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
  await expect(page.getByRole('combobox', { name: 'Manufacturer theme' })).toHaveValue('RSI');
});


test('manufacturer theme survives dashboard navigation and immersive controls', async ({ page }) => {
  await page.goto('/');
  const selector = page.getByRole('combobox', { name: 'Manufacturer theme' });
  await selector.selectOption('Anvil');
  await page.getByRole('button', { name: /Mandos|Controls/ }).click();
  await expect(page.locator('.app.immersive')).toHaveAttribute('data-theme', 'Anvil');
  await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(3, 17, 15)');
  await page.getByRole('button', { name: /CommandGlass/ }).click();
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
});

test('unknown saved theme falls back to RSI', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('cg-theme', 'unknown'));
  await page.goto('/');
  await expect(page.getByRole('combobox', { name: 'Manufacturer theme' })).toHaveValue('RSI');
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
