import { expect, test } from '@playwright/test';
import { controlsFixture } from './mandos-fixture';
import { snapshot } from './edge-fixture';
import { contractsFixture } from './contracts-fixture';
import { combatFixture } from './combat-review-fixture';
import { tradeFixture } from './trade-review-fixture';
import { archiveFixture } from './archive-24-fixture';

test.use({ viewport: { width: 2560, height: 720 } });

test('Controls normalizes retired modes and shares the global header without search', async ({ page }) => {
  await controlsFixture(page);
  await page.addInitScript(() => localStorage.setItem('cg-mandos', JSON.stringify({ mode: 'combate' })));
  await page.goto('/#mandos');
  await expect(page.getByRole('heading', { name: 'Controls', exact: true })).toBeVisible();
  await expect(page.getByRole('tablist', { name: 'Mode', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Search any action' })).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Power', exact: true })).toBeVisible();
  const dot = page.getByRole('img', { name: 'Game ready', exact: true });
  await expect(dot).toBeVisible();
  await expect(dot).toHaveText('');
  await expect(dot).not.toHaveAttribute('title');
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Combat', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Combat', exact: true })).toBeVisible();
  await expect(page.getByRole('contentinfo', { name: 'Status' })).toBeVisible();
  const view = page.getByRole('main');
  await expect(view).toHaveCSS('animation-name', 'view-in');
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Controls', exact: true }).click();
  await expect(view.getByRole('heading', { name: 'Power', exact: true })).toBeVisible();
  await expect(view).toHaveCSS('animation-name', 'view-in');
  await expect(page.getByRole('contentinfo', { name: 'Status' })).toHaveCount(0);
  await expect(dot).toBeVisible();
});

test('Balance uses the POWER header finish and retains its balance reading', async ({ page }) => {
  await controlsFixture(page);
  await page.goto('/#telemetria');
  const panel = page.getByRole('region', { name: 'Balance', exact: true });
  const title = panel.getByRole('heading', { name: 'Balance', exact: true });
  await expect(title).toBeVisible();
  expect(await title.evaluate(el => getComputedStyle(el).backgroundImage)).toContain('linear-gradient');
  expect(await title.evaluate(el => getComputedStyle(el, '::after').backgroundImage)).toBe('none');
  await expect(panel.getByText('Not available', { exact: true }).first()).toBeVisible();
});

for (const [section, title] of [['contratos', 'Your history'], ['combate', 'Since logging began'], ['comercio', 'Since logging began'], ['archivo', 'Recent sessions']]) {
  test(`${section} offers the shared block heading`, async ({ page }) => {
    await controlsFixture(page);
    if (section === 'contratos') await contractsFixture(page, true);
    if (section === 'combate') await combatFixture(page);
    if (section === 'comercio') await tradeFixture(page);
    if (section === 'archivo') await archiveFixture(page);
    await page.goto(`/#${section}`);
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible();
  });
}

test('mixed notices are LIFO, retain remaining time and survive navigation', async ({ page }) => {
  await controlsFixture(page);
  await page.clock.install({ time: new Date('2026-11-27T11:59:00Z') });
  await page.clock.pauseAt(new Date('2026-11-27T12:00:00Z'));
  await page.goto('/#mandos');
  await expect(page.getByRole('heading', { name: 'Power', exact: true })).toBeVisible();
  const emit = (type: string, data: unknown) => page.evaluate(({ type, data }) => window.dispatchEvent(new CustomEvent('fixture-stream', { detail: { type, data } })), { type, data });
  await emit('alerts', [{ id: 'A', kind: 'crime', level: 'warn', title: 'Warning A', ts: new Date().toISOString() }]);
  await expect(page.getByText('Warning A', { exact: true })).toBeVisible();
  await page.clock.runFor(3000);
  const next = structuredClone(snapshot);
  next.state!.missions.push({ ...next.state!.missions[0]!, id: 'B', title: 'Contract B' });
  await emit('state', next);
  await expect(page.getByText('Contract B', { exact: true })).toBeVisible();
  await expect(page.getByText('Warning A', { exact: true })).toHaveCount(0);
  await page.clock.runFor(5000);
  await emit('alerts', [{ id: 'C', kind: 'crime', level: 'danger', title: 'Error C', ts: new Date().toISOString() }]);
  await expect(page.getByText('Error C', { exact: true })).toBeVisible();
  await page.clock.runFor(7900);
  await expect(page.getByText('Error C', { exact: true })).toBeVisible();
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Trade', exact: true }).click();
  await page.clock.runFor(100);
  await expect(page.getByText('Contract B', { exact: true })).toBeVisible();
  await page.clock.runFor(8900);
  await expect(page.getByText('Contract B', { exact: true })).toBeVisible();
  await page.clock.runFor(200);
  await expect(page.getByText('Warning A', { exact: true })).toBeVisible();
  await page.clock.runFor(4800);
  await expect(page.getByText('Warning A', { exact: true })).toBeVisible();
  await page.clock.runFor(300);
  await expect(page.getByText('Warning A', { exact: true })).toHaveCount(0);
});
