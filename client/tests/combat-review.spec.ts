import { expect, test } from '@playwright/test';
import { combat, combatFixture } from './combat-review-fixture';
import { isolate } from './edge-fixture';

test.use({ viewport: { width: 2560, height: 720 }, hasTouch: true, reducedMotion: 'reduce' });

test('Combat keeps readable comparisons and incident history beside essential statistics', async ({ page }, info) => {
  await combatFixture(page);
  await page.goto('/#combate');
  const summary = page.getByRole('region', { name: 'Combat summary', exact: true });
  await expect(summary).toBeVisible();
  await page.screenshot({ path: info.outputPath('combat.png') });
  const name = page.getByText(combat.lostBy[0].key, { exact: true });
  expect(await name.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20);
  for (const region of await page.getByRole('main').getByRole('region').all()) {
    await expect(region).toBeInViewport({ ratio: 1 });
    expect(await region.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
  const history = page.getByRole('region', { name: 'Combat history', exact: true });
  const before = await summary.boundingBox();
  await history.focus();
  await expect(history).toBeFocused();
  await expect(history).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('End');
  await expect(history.getByText(combat.feed[39].summary, { exact: true })).toBeInViewport();
  expect(await summary.boundingBox()).toEqual(before);
  await expect(page.getByRole('contentinfo', { name: 'Status' })).toBeInViewport();
});

for (const viewport of [{ width: 2560, height: 720 }, { width: 2048, height: 576 }, { width: 1707, height: 480 }, { width: 1280, height: 960 }]) {
  test(`Combat language, themes and full rankings at ${viewport.width}×${viewport.height}`, async ({ page }, info) => {
    await page.setViewportSize(viewport);
    await combatFixture(page);
    await page.goto('/#combate');
    for (const theme of ['RSI', 'Anvil']) for (const lang of ['EN', 'ES']) {
      await page.getByRole('combobox', { name: /Manufacturer theme|Tema de fabricante/ }).selectOption(theme);
      await page.getByRole('button', { name: lang, exact: true }).click();
      const main = page.getByRole('main');
      const summary = page.getByRole('region', { name: lang === 'EN' ? 'Combat summary' : 'Resumen de combate', exact: true });
      await expect(summary.getByText(lang === 'EN' ? '98,765' : '98.765', { exact: true })).toBeVisible();
      const regions = main.getByRole('region');
      if (viewport.width >= 1600) {
        for (const region of await regions.all()) {
          await expect(region).toBeInViewport({ ratio: 1 });
          expect(await region.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        }
        const smallText = await main.evaluate(el => Array.from(el.querySelectorAll('*'))
          .filter(node => node.children.length === 0 && node.textContent?.trim() && getComputedStyle(node).display !== 'none')
          .filter(node => parseFloat(getComputedStyle(node).fontSize) < 18)
          .map(node => node.textContent));
        expect(smallText).toEqual([]);
      }
      if (viewport.width === 2560) await page.screenshot({ path: info.outputPath(`combat-${theme}-${lang}.png`) });
      const targets = [
        [lang === 'EN' ? 'Who shoots you down' : 'Quién te derriba', combat.lostReasons[15].key],
        [lang === 'EN' ? 'What you shoot down' : 'Qué derribas', combat.destroyedShips[15].key],
        [lang === 'EN' ? 'Ships lost' : 'Naves perdidas', combat.deathCauses[15].key],
        [lang === 'EN' ? 'Law' : 'Ley', 'Crime 10'],
        [lang === 'EN' ? 'Combat history' : 'Historial de combate', combat.feed[39].summary],
      ];
      for (const [label, text] of targets) {
        const region = page.getByRole('region', { name: label, exact: true });
        if (viewport.width >= 1600) {
          await region.focus();
          await page.keyboard.press('End');
        } else await expect(async () => {
          await region.getByText(text, { exact: false }).scrollIntoViewIfNeeded();
          await expect(region.getByText(text, { exact: false })).toBeInViewport();
        }).toPass();
        await expect(region.getByText(text, { exact: false })).toBeInViewport();
        expect(await region.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
        if (viewport.width >= 1600) {
          await expect(summary).toBeInViewport({ ratio: 1 });
          await page.keyboard.press('Home');
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
      const nav = page.getByRole('navigation');
      await expect(nav.getByRole('button')).toHaveCount(10);
      await nav.getByRole('button', { name: lang === 'EN' ? 'Now' : 'Ahora', exact: true }).click();
      await nav.getByRole('button', { name: lang === 'EN' ? 'Combat' : 'Combate', exact: true }).click();
      await expect(page.getByRole('combobox', { name: /Manufacturer theme|Tema de fabricante/ })).toHaveValue(theme);
      await expect(summary).toBeVisible();
    }
  });
}

test('Combat distinguishes loading, failure and an empty record and can retry', async ({ page }) => {
  await isolate(page);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/combat', async route => {
    await pending;
    await route.fulfill({ status: 503, json: { error: 'Unavailable' } });
  });
  await page.goto('/#combate');
  await expect(page.getByText('Loading combat…')).toBeVisible();
  release();
  await expect(page.getByRole('alert')).toHaveText('Could not load combat.');
  await page.route('**/api/combat', route => route.fulfill({ json: {
    shipsLost: 0, vehiclesDestroyed: 0, deaths: 0, kills2025: 0,
    lostBy: [], lostReasons: [], lostShips: [], destroyedShips: [],
    deathCauses: [], crimes: [], crimeTypes: [], feed: [],
  } }));
  const retry = page.getByRole('button', { name: 'Retry', exact: true });
  expect((await retry.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  await retry.tap();
  for (const text of ['Nobody has destroyed one of your ships yet.', "You haven't destroyed any ships yet.", "You haven't lost any ships.", 'Clean record: no crimes logged.', 'No combat recorded.']) {
    const message = page.getByText(text, { exact: true });
    await expect(message).toBeInViewport();
    expect(await message.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(18);
  }
});
