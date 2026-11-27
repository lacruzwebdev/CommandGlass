import { expect, test } from '@playwright/test';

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
  await expect(page.locator('.app')).toHaveCSS('--accent', '#7FA650');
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
  await expect(page.locator('.app')).toHaveCSS('--accent', '#7FA650');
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
  await expect(page.locator('.desk')).toHaveCSS('--accent', '#7FA650');
  await expect(page.locator('.desk')).toHaveCSS('--void', '#101510');
  await expect(page.locator('.desk')).toHaveCSS('--hull', '#192219');
  await expect(page.locator('.desk .setup-step.warn')).toHaveCSS('border-color', 'rgba(245, 194, 107, 0.4)');
  await expect(page.locator('.desk .setup-step.warn')).toHaveCSS('background-image', /42, 31, 12/);
  await expect(page.locator('.desk .manufacturer-logo')).toHaveAttribute('alt', 'Anvil logo');
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Manufacturer theme' })).toHaveValue('Anvil');
});
