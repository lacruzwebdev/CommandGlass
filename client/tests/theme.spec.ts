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
  await expect(page.locator('.app')).toHaveCSS('--accent', '#7FA650');
  await page.reload();
  await expect(page.getByRole('combobox', { name: 'Manufacturer theme' })).toHaveValue('Anvil');
});
