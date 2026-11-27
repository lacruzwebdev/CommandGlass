import { expect, test } from '@playwright/test';
import { archiveFixture, summary } from './archive-24-fixture';

test.use({ viewport: { width: 2560, height: 720 }, reducedMotion: 'reduce' });

test('Archive keeps the selected summary beside the long session list with readable text', async ({ page }) => {
  await archiveFixture(page);
  await page.goto('/#archivo');
  await expect(page.getByText('Recovery last — retrieve the stranded research expedition', { exact: true })).toBeVisible();
  if (process.env.CG_EVIDENCE) await page.screenshot({ path: `${process.env.CG_EVIDENCE}/archive-${process.env.CG_STAGE ?? 'after'}-en-rsi.png` });
  const row = page.getByRole('button', { name: /Expedition 1 —/ });
  await row.click();
  const detail = page.getByRole('region', { name: 'Session summary', exact: true });
  await expect(detail.getByText('Recovery 1 — retrieve the stranded research expedition', { exact: true })).toBeInViewport();
  await expect(row).toBeInViewport();
  expect(await row.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20);
  const list = page.getByRole('region', { name: 'Recent sessions', exact: true });
  const before = await detail.boundingBox();
  await list.focus();
  await page.keyboard.press('End');
  const last = list.getByRole('button', { name: /Expedition 60 —/ });
  await expect(last).toBeInViewport();
  expect(await detail.boundingBox()).toEqual(before);
  await last.press('Space');
  await expect(detail.getByText('Recovery 60 — retrieve the stranded research expedition', { exact: true })).toBeInViewport();
  await expect(last).toHaveAttribute('aria-pressed', 'true');
  await expect(detail.getByRole('button', { name: 'Copy summary' })).toBeInViewport();
  await detail.focus();
  await page.keyboard.press('End');
  await expect(detail.getByText(summary('60').text, { exact: true })).toBeInViewport();
  expect(await detail.getByText(summary('60').text, { exact: true }).evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(18);
  await expect(detail.getByRole('button', { name: 'Copy summary' })).toBeInViewport();
  await expect(last).toBeInViewport();
});

test('annual figures, rankings, year selection and copied session text remain available', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await archiveFixture(page);
  await page.goto('/#archivo');
  const detail = page.getByRole('region', { name: 'Session summary', exact: true });
  await detail.getByRole('button', { name: 'Copy summary' }).click();
  await expect(detail.getByRole('button', { name: 'Copied', exact: true })).toBeVisible();
  expect((await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n')).toBe(summary('last').text);
  const annual = page.getByRole('region', { name: 'Your 2026 in Star Citizen', exact: true });
  await expect(annual.getByText('9,876,543', { exact: true })).toBeInViewport();
  await expect(annual.getByText('42 uses', { exact: true })).toBeInViewport();
  await annual.getByRole('button', { name: '2025', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Your 2025 in Star Citizen', exact: true }).getByText('321', { exact: true })).toBeInViewport();
  const review = page.getByRole('region', { name: 'Annual review and history', exact: true });
  await review.focus();
  await page.keyboard.press('End');
  await expect(review.getByText('456', { exact: true })).toBeInViewport();
  await expect(detail.getByRole('button', { name: 'Copied', exact: true })).toBeInViewport();
});

test('Archive explains loading, failed requests and empty history', async ({ page }) => {
  await archiveFixture(page);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/sessions?**', async route => {
    await pending;
    await route.fulfill({ status: 503, json: {} });
  });
  await page.goto('/#archivo');
  await expect(page.getByText('Loading archive…', { exact: true })).toBeVisible();
  release();
  await expect(page.getByRole('alert')).toContainText('Could not load archive.');
  await page.route('**/api/sessions?**', route => route.fulfill({ json: [] }));
  await page.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByText('No sessions recorded yet.', { exact: true })).toBeVisible();
});

test('selected summary and annual review explain unavailable data and can retry', async ({ page }) => {
  await archiveFixture(page);
  await page.route('**/api/sessions/*/summary', route => route.fulfill({ status: 503, json: {} }));
  await page.route('**/api/wrapped?**', route => route.fulfill({ status: 503, json: {} }));
  await page.goto('/#archivo');
  const detail = page.getByRole('region', { name: 'Session summary', exact: true });
  const annual = page.getByRole('region', { name: 'Annual review and history', exact: true });
  await expect(detail.getByRole('alert')).toHaveText('Could not load session summary.');
  await expect(annual.getByRole('alert')).toHaveText('Could not load annual review.');
  await page.route('**/api/sessions/*/summary', route => route.fulfill({ json: summary('last') }));
  await detail.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(detail.getByText('Recovery last — retrieve the stranded research expedition', { exact: true })).toBeInViewport();
  await expect(page.getByRole('region', { name: 'Recent sessions', exact: true })).toBeInViewport({ ratio: 1 });
  await page.unroute('**/api/wrapped?**');
  await archiveFixture(page);
  await annual.getByRole('button', { name: 'Retry', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Your 2026 in Star Citizen', exact: true })).toBeVisible();
});

test('late session responses cannot replace a newer selection', async ({ page }) => {
  await archiveFixture(page);
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('**/api/sessions/1/summary', async route => {
    await pending;
    await route.fulfill({ json: summary('1') });
  });
  await page.goto('/#archivo');
  const detail = page.getByRole('region', { name: 'Session summary', exact: true });
  await expect(detail.getByRole('button', { name: 'Copy summary' })).toBeVisible();
  await page.getByRole('button', { name: /Expedition 1 —/ }).click();
  await expect(detail.getByRole('status')).toHaveText('Loading session summary…');
  await expect(detail.getByText('Recovery last — retrieve the stranded research expedition', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: /Expedition 2 —/ }).click();
  await expect(detail.getByText('Recovery 2 — retrieve the stranded research expedition', { exact: true })).toBeVisible();
  const response = page.waitForResponse('**/api/sessions/1/summary');
  release();
  await response;
  // A subsequent user action confirms the committed summary remains the selected one.
  await detail.getByRole('button', { name: 'Copy summary' }).click();
  await expect(detail.getByText('Recovery 2 — retrieve the stranded research expedition', { exact: true })).toBeVisible();
  await expect(detail.getByText('Recovery 1 — retrieve the stranded research expedition', { exact: true })).toHaveCount(0);
});

for (const viewport of [{ width: 2560, height: 720 }, { width: 2048, height: 576 }, { width: 1707, height: 480 }, { width: 1280, height: 960 }]) {
  test(`Archive reading, theme, language and keyboard at ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await archiveFixture(page);
    await page.goto('/#archivo');
    for (const theme of ['RSI', 'Anvil']) {
      await page.getByRole('combobox', { name: /Manufacturer theme|Tema de fabricante/ }).selectOption(theme);
      for (const lang of ['EN', 'ES']) {
        await page.getByRole('button', { name: lang, exact: true }).click();
        const list = page.getByRole('region', { name: /^(Recent sessions|Últimas sesiones)$/ });
        const row = list.getByRole('button', { name: /Expedition 2 —/ });
        await row.click();
        const detail = page.getByRole('region', { name: /^(Session summary|Resumen de la sesión)$/ });
        await expect(detail.getByText('Recovery 2 — retrieve the stranded research expedition', { exact: true })).toBeVisible();
        if (viewport.width >= 1600) {
          for (const region of [list, detail, page.getByRole('region', { name: /^(Annual review and history|Resumen anual e historial)$/ })]) {
            await expect(region).toBeInViewport({ ratio: 1 });
            expect(await region.evaluate(el => el.scrollWidth - el.clientWidth), await region.getAttribute('aria-label') ?? '').toBeLessThanOrEqual(1);
          }
          const copy = detail.getByRole('button', { name: /^(Copy summary|Copiar resumen)$/ });
          await page.keyboard.press('Tab');
          await copy.focus();
          await expect(copy).toHaveCSS('outline-style', 'solid');
          const box = (await copy.boundingBox())!;
          expect(box.height).toBeGreaterThanOrEqual(48);
          expect(box.width).toBeGreaterThanOrEqual(48);
          for (const text of [detail.getByText('Recovery 2 — retrieve the stranded research expedition', { exact: true }), list.getByText(/4.10.0-PTU/).first(), detail.getByText(/EU Persistent Universe 001/).first()]) {
            expect(await text.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(18);
          }
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
        if (process.env.CG_EVIDENCE && viewport.width === 2560 && theme === 'Anvil' && lang === 'ES') {
          await page.screenshot({ path: `${process.env.CG_EVIDENCE}/archive-after-es-anvil.png` });
        }
      }
    }
    await page.getByRole('navigation').getByRole('button', { name: 'Ahora', exact: true }).click();
    await page.getByRole('navigation').getByRole('button', { name: 'Archivo', exact: true }).click();
    await expect(page.getByRole('combobox', { name: 'Tema de fabricante' })).toHaveValue('Anvil');
  });
}
