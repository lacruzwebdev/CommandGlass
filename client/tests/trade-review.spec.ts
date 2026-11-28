import { expect, test } from '@playwright/test';
import { tradeFixture } from './trade-review-fixture';

test.use({ viewport: { width: 2560, height: 720 }, reducedMotion: 'reduce', hasTouch: true });
test('personal economy stays alongside long market, routes and selected detail while each scrolls', async ({ page }) => {
  await tradeFixture(page);
  await page.goto('/#comercio');
  const wallet = page.getByRole('region', { name: 'Wallet', exact: true });
  const totals = page.getByRole('region', { name: 'Totals', exact: true });
  const market = page.getByRole('region', { name: 'Market here', exact: true });
  const routes = page.getByRole('region', { name: 'Trade routes', exact: true });
  const detail = page.getByRole('region', { name: 'Search commodity', exact: true });
  const balance = wallet.getByText(/≈/);
  const spent = totals.getByText('5,000', { exact: true }).first();
  await expect(market).toBeVisible();
  await expect(balance).toBeInViewport({ ratio: 1 });
  await expect(spent).toBeInViewport({ ratio: 1 });
  const economyPosition = await balance.boundingBox();
  await market.getByRole('button', { name: 'Quantanium expedition grade 1', exact: true }).tap();
  await expect(detail.getByText('Cheapest to buy', { exact: true })).toBeInViewport({ ratio: 1 });
  for (const [region, last] of [
    [market, market.getByRole('button', { name: /Show all/ })],
    [routes, routes.getByText(/Travel isn't factored in/)],
    [detail, detail.getByRole('button', { name: 'Change UEX token' })],
  ] as const) {
    await region.focus();
    await page.keyboard.press('End');
    await expect(last).toBeInViewport({ ratio: 1 });
    await expect(balance).toBeInViewport({ ratio: 1 });
    await expect(spent).toBeInViewport({ ratio: 1 });
    expect(await balance.boundingBox()).toEqual(economyPosition);
  }
  await market.getByRole('button', { name: /Show all/ }).click();
  await market.getByRole('button', { name: 'Quantanium expedition grade 24', exact: true }).tap();
  await expect(detail.getByRole('textbox')).toHaveValue('Quantanium expedition grade 24');
  await expect(detail.getByText('Cheapest to buy', { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(detail.getByText('Mining outpost distribution terminal 1 for grade 24', { exact: false })).toBeInViewport({ ratio: 1 });
  await expect(balance).toBeInViewport({ ratio: 1 });
  await expect(spent).toBeInViewport({ ratio: 1 });
  await page.getByRole('region', { name: 'Recent purchases', exact: true }).getByText('Expedition supply crate 30', { exact: false }).scrollIntoViewIfNeeded();
  await expect(page.getByText('Expedition supply crate 30', { exact: false })).toBeInViewport({ ratio: 1 });
  await expect(detail.getByText('Cheapest to buy', { exact: true })).toBeInViewport({ ratio: 1 });
});

test('initial market failure has readable loading, error and retry', async ({ page }, info) => {
  await tradeFixture(page);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  const fail = async (route: import('@playwright/test').Route) => {
    await pending;
    await route.fulfill({ status: 503, json: {} });
  };
  await page.route('**/api/trade?*', fail);
  await page.goto('/#comercio');
  await expect(page.getByText('Loading market…')).toHaveCSS('font-size', '20px');
  release();
  await expect(page.getByRole('alert')).toContainText('Could not load market.');
  await expect(page.getByRole('alert')).toHaveCSS('font-size', '20px');
  await page.screenshot({ path: info.outputPath('market-error.png') });
  await page.unroute('**/api/trade?*', fail);
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Quantanium expedition grade 1', exact: true })).toBeVisible();
});
test('initial economy failure has readable loading, error and retry', async ({ page }, info) => {
  await tradeFixture(page);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/economy', async route => {
    await pending;
    await route.fulfill({ status: 503, json: {} });
  });
  await page.goto('/#comercio');
  await expect(page.getByText('Loading trade…')).toHaveCSS('font-size', '20px');
  release();
  await expect(page.getByRole('alert')).toContainText('Could not load trade.');
  await expect(page.getByRole('alert')).toHaveCSS('font-size', '20px');
  await page.screenshot({ path: info.outputPath('economy-error.png') });
  await page.unroute('**/api/economy');
  await tradeFixture(page);
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Wallet', exact: true })).toBeVisible();
});

test('commodity selection stays visible beside readable market lists', async ({ page }, info) => {
  await tradeFixture(page);
  await page.goto('/#comercio');
  const item = page.getByRole('button', { name: 'Quantanium expedition grade 1', exact: true });
  await expect(item).toBeVisible();
  await page.screenshot({ path: info.outputPath('trade-initial.png') });
  await item.click();
  await expect(page.getByText('Mining outpost distribution terminal 1', { exact: false }).first()).toBeVisible();
  await page.screenshot({ path: info.outputPath('trade-selected.png') });
  await expect(page.getByText('Cheapest to buy', { exact: true })).toBeInViewport({ ratio: 1 });
  expect(await item.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20);
  expect((await item.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  const market = page.getByRole('region', { name: 'Market here', exact: true });
  const detail = page.getByRole('region', { name: 'Search commodity', exact: true });
  const before = await detail.boundingBox();
  await market.focus();
  await page.keyboard.press('End');
  await expect(market.getByRole('button', { name: /Show all/ })).toBeInViewport();
  expect(await detail.boundingBox()).toEqual(before);
});

test('commodity failures are explicit and a new selection replaces stale details', async ({ page }) => {
  await tradeFixture(page);
  await page.goto('/#comercio');
  await page.getByRole('button', { name: 'Quantanium expedition grade 1', exact: true }).click();
  await expect(page.getByText('Cheapest to buy', { exact: true })).toBeVisible();
  await page.route('**/api/trade/commodity/2', route => route.fulfill({ status: 503, json: { error: 'offline' } }));
  await page.getByRole('button', { name: 'Quantanium expedition grade 2', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Could not load commodity');
  await expect(page.getByText('Cheapest to buy', { exact: true })).toHaveCount(0);
});

for (const lang of ['en', 'es']) {
  test(`wallet saves localized amounts and distinguishes validation from service errors (${lang})`, async ({ page }, info) => {
    await tradeFixture(page);
    await page.goto('/#comercio');
    await expect(page.getByRole('button', { name: 'Quantanium expedition grade 1', exact: true })).toBeVisible();
    if (lang === 'es') await page.getByRole('button', { name: 'ES', exact: true }).click();
    const wallet = page.getByRole('region', { name: lang === 'es' ? 'Cartera' : 'Wallet', exact: true });
    const input = wallet.getByRole('textbox');
    await input.fill('invalid');
    await wallet.getByRole('button').click();
    await expect(wallet.getByRole('alert')).toContainText(lang === 'es' ? 'sin letras' : 'no letters');
    await input.fill(lang === 'es' ? '2.500.000' : '2,500,000');
    const request = page.waitForRequest('**/api/economy/wallet');
    await wallet.getByRole('button').click();
    expect((await request).postDataJSON()).toEqual({ amount: 2500000 });
    await expect(wallet.getByText(/≈/)).toContainText(lang === 'es' ? '2.520.000' : '2,520,000');
    await expect(wallet.getByText(/Es una estimación|It's an estimate/)).toBeVisible();
    await wallet.scrollIntoViewIfNeeded();
    expect(await wallet.getByText(/Es una estimación|It's an estimate/).evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(18);
    await page.screenshot({ path: info.outputPath(`wallet-${lang}.png`) });
    await page.route('**/api/economy/wallet', route => route.fulfill({ status: 503, json: { error: 'offline' } }));
    await input.fill('3000000');
    await wallet.getByRole('button').click();
    await expect(wallet.getByRole('alert')).toContainText(lang === 'es' ? 'No se pudo guardar' : 'Could not save');
    await expect(input).toHaveValue('3000000');
  });
}

for (const viewport of [{ width: 2560, height: 720 }, { width: 2048, height: 576 }, { width: 1707, height: 480 }, { width: 1280, height: 1000 }]) {
  test(`trade remains usable across themes and languages at ${viewport.width}`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    await tradeFixture(page);
    await page.goto('/#comercio');
    for (const theme of ['RSI', 'Anvil']) {
      await page.getByRole('combobox', { name: /Manufacturer theme|Tema de fabricante/ }).selectOption(theme);
      for (const lang of ['es', 'en']) {
        await page.getByRole('button', { name: lang.toUpperCase(), exact: true }).click();
        const item = page.getByRole('button', { name: 'Quantanium expedition grade 1', exact: true });
        await item.click();
        const detail = page.getByRole('region', { name: /Search commodity|Buscar mercancía/ });
        await detail.getByRole('textbox').focus();
        await expect(detail.getByRole('textbox')).toBeFocused();
        if (viewport.width >= 1600) {
          await expect(detail.getByRole('textbox')).toHaveCSS('outline-style', 'solid');
          await expect(detail.getByText(/Cheapest to buy|Más barato para comprar/)).toBeInViewport({ ratio: 1 });
          await detail.focus();
          await page.keyboard.press('End');
          await expect(detail.getByRole('button', { name: /Change UEX token|Cambiar token/ })).toBeInViewport();
          await page.keyboard.press('Home');
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
        await page.screenshot({ path: info.outputPath(`trade-${theme}-${lang}.png`) });
      }
    }
  });
}
