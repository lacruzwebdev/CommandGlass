import { expect, test } from '@playwright/test';
import { telemetry, telemetryFixture } from './telemetry-fixture';
import { setPreferences } from './edge-fixture';

test.use({ viewport: { width: 2560, height: 720 }, reducedMotion: 'reduce' });
test('warning lights distinguish both caution/warning variants, off and unknown without a duplicate summary', async ({ page }) => {
  const value = telemetry();
  value.vehicle.annunciators = [1, 2, 3, 4, 5, 6, 99, 1, 1, 1];
  await telemetryFixture(page, value);
  await page.goto('/#telemetria');
  const ship = page.getByRole('region', { name: 'Ship', exact: true });
  await expect(ship.getByRole('status', { name: 'Ship status' })).toHaveCount(0);
  await expect(ship.getByRole('img', { name: / · Caution$/ })).toHaveCount(2);
  await expect(ship.getByRole('img', { name: / · Warning$/ })).toHaveCount(2);
  for (const state of ['Nominal', 'Caution', 'Warning', 'Off']) {
    await expect(ship.getByText(state, { exact: true })).toHaveCount(0);
  }
  await expect(ship.getByText('Unknown', { exact: true })).toBeVisible();
});

test('flight instruments use the full ship width while warning lights retain the states', async ({ page }, info) => {
  await telemetryFixture(page);
  await page.goto('/#telemetria');
  const ship = page.getByRole('region', { name: 'Ship', exact: true });
  await expect(ship).toBeVisible();
  await page.screenshot({ path: info.outputPath('ship.png') });
  await expect(ship.getByRole('status', { name: 'Ship status' })).toHaveCount(0);
  await expect(ship.getByText('WPN', { exact: true })).toHaveCount(1);
  await expect(ship.getByText('THR', { exact: true })).toHaveCount(1);
  const heading = ship.getByText('Heading', { exact: false }).first();
  const tape = heading.locator('..');
  const box = (await tape.boundingBox())!;
  expect(box.width).toBeGreaterThan(300);
  await expect(ship.getByText('245', { exact: false }).first()).toBeVisible();
  await expect(ship.getByRole('img', { name: / · Nominal$/ }).last()).toBeInViewport();
  await expect(ship.getByText('No data in space', { exact: true }).first()).toBeInViewport();
  expect(await ship.getByText('100', { exact: true }).evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(18);
});

test('on-foot evidence', async ({ page }, info) => {
  const value = telemetry();
  await telemetryFixture(page, { ...value, vehicle: null, weapons: null });
  await page.goto('/#telemetria');
  await expect(page.getByRole('region', { name: 'Physical status' })).toBeVisible();
  await page.screenshot({ path: info.outputPath('foot.png') });
});

test('on-foot cautions are named rather than communicated only by color', async ({ page }) => {
  const value = telemetry();
  await telemetryFixture(page, { ...value, vehicle: null, weapons: null, actor: { ...value.actor, locomotion: 1 } });
  await page.goto('/#telemetria');
  const physical = page.getByRole('region', { name: 'Physical status' });
  await expect(physical.getByText('Caution', { exact: true })).toBeInViewport();
  await expect(physical.getByText('22', { exact: false })).toBeInViewport();
  await setPreferences(page, { lang: 'es' });
  await expect(page.getByRole('region', { name: 'Estado físico' }).getByText('Aviso', { exact: true })).toBeInViewport();
});

test('reported zeros remain measurements while missing values and unknown states remain explicit', async ({ page }) => {
  const value = telemetry();
  value.vehicle.speed = 0;
  value.vehicle.hydrogen = 0;
  value.actor.uecBalance = 0;
  value.vehicle.annunciators = [1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
  await telemetryFixture(page, { ...value, vehicle: { ...value.vehicle, altitude: 0 } });
  await page.goto('/#telemetria');
  const ship = page.getByRole('region', { name: 'Ship', exact: true });
  await expect(ship.getByRole('img', { name: / · Nominal$/ })).toHaveCount(10);
  await expect(ship.getByText('0m/s', { exact: true })).toBeInViewport();
  await expect(ship.getByText('0m', { exact: true })).toBeInViewport();
  await expect(ship.getByText('0.0%', { exact: true })).toBeInViewport();
  await expect(ship.getByText('No data in space', { exact: true })).toHaveCount(1);
  await expect(page.getByRole('region', { name: 'Character', exact: true }).getByText('0aUEC', { exact: true })).toBeInViewport();
  await page.route('**/api/telemetry*', route => route.fulfill({ json: {
    ...value, vehicle: { ...value.vehicle, annunciators: [1, 3, 5, 1, 1, 99, 1, 1, 1, 1] },
  } }));
  await expect(ship.getByText('Unknown', { exact: true })).toBeVisible();
  await expect(ship.getByRole('img', { name: / · Caution$/ })).toHaveCount(1);
  // The flashing game state has a static pattern with reduced motion, not opacity pulses.
  const warning = ship.getByRole('img', { name: / · Warning$/ }).last();
  expect(await warning.evaluate(el => {
     const style = getComputedStyle(el);
    return { duration: style.animationDuration, pattern: style.backgroundImage };
  })).toEqual({ duration: '0s', pattern: expect.stringContaining('repeating-linear-gradient') });
});

test('debug pause holds received values until resume and IFCS stays uninterpreted', async ({ page }) => {
  const value = telemetry();
  let record = 'Original received record';
  await telemetryFixture(page);
  await page.route('**/api/telemetry*', route => route.fulfill({ json: {
    ...value, debug: { ...value.debug, raw: { record } },
  } }));
  await page.goto('/#telemetria');
  await page.getByRole('tab', { name: 'Debug', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Original received record', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Uninterpreted IFCS', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Pause', exact: true }).click();
  record = 'Next received record';
  // Wait for a fresh debug response rather than a timing-based delay.
  await page.waitForResponse(response => response.url().includes('/api/telemetry?debug=1'));
  await expect(page.getByRole('cell', { name: 'Original received record', exact: true })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Next received record', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Resume', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'Next received record', exact: true })).toBeVisible();
});

test('non-Edge preserves navigation and readable telemetry outside the panoramic composition', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await telemetryFixture(page);
  await page.goto('/#telemetria');
  await expect(page.getByRole('region', { name: 'Ship', exact: true })).toBeVisible();
  await expect(page.getByRole('status', { name: 'Ship status' })).toHaveCount(0);
  await expect(page.getByText('WPN', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('tab', { name: 'Debug', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
});
