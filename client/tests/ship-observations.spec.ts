import { expect, test } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';
import { telemetry, telemetryFixture } from './telemetry-fixture';

test('Telemetry preserves unknown instruments and electrical states without rendering zero or off', async ({ page }) => {
  await telemetryFixture(page);
  const snapshot = telemetry();
  await page.route('**/api/telemetry*', route => route.fulfill({ json: {
    ...snapshot, vehicle: { ...snapshot.vehicle, speed: null, hydrogen: null, heading: null, altitude: null, power: Array(9).fill(null) },
  } }));
  await page.goto('/#telemetria');
  const ship = page.getByRole('region', { name: 'Ship', exact: true });
  await expect(ship).toContainText('Heading —');
  await expect(ship).not.toContainText('000°');
  const power = page.getByRole('region', { name: 'Power', exact: true });
  await expect(power.getByText('No data', { exact: true })).toHaveCount(10);
  await expect(power.getByText('off', { exact: true })).toHaveCount(0);
  await expect(power).not.toContainText('0 of 9');
});

test('Ship instruments replace absent altitudes and show Boost activation without adding a label', async ({ page }) => {
  const vehicle = { ...telemetry().vehicle, altitude: null as number | null, radarAltitude: null as number | null };
  const state = { requests: [], telemetry: { link: 'live', blocks: { vehicle: 0 }, vehicle } };
  await mockMfd(page, state);
  await page.goto('/#mandos');
  const flight = page.getByRole('region', { name: 'Flight', exact: true });
  const boost = flight.locator('.tl-ins').filter({ hasText: 'Boost' });
  const normal = await boost.evaluate(el => getComputedStyle(el).backgroundColor);
  vehicle.boost.engaged = true;
  await expect.poll(() => boost.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(normal);
  await expect(boost.getByText('Active', { exact: true })).toBeHidden();
  vehicle.boost.engaged = false;
  await expect.poll(() => boost.evaluate(el => getComputedStyle(el).backgroundColor)).toBe(normal);
  for (const name of ['Altitude', 'Radar alt.']) {
    const card = flight.locator('.tl-ins').filter({ has: page.getByText(name, { exact: true }) });
    await expect(card).toContainText('No data in space');
    await expect(card).not.toContainText('—');
  }
  vehicle.altitude = 0;
  vehicle.radarAltitude = 123;
  await expect(flight.locator('.tl-ins').filter({ hasText: /^Altitude/ })).toContainText(/0\s*m/);
  await expect(flight.locator('.tl-ins').filter({ hasText: /^Radar alt/ })).toContainText(/123\s*m/);
  await expect(flight.getByText('No data in space', { exact: true })).toHaveCount(0);
  const g = flight.locator('.tl-ins').filter({ hasText: 'G-force' });
  const title = (await g.getByText('G-force', { exact: true }).boundingBox())!;
  const max = (await g.getByText(/Max /).boundingBox())!;
  expect(Math.abs(title.y + title.height / 2 - max.y - max.height / 2)).toBeLessThanOrEqual(1);
  expect(max.x).toBeGreaterThan(title.x + title.width);
});

test('Ship distinguishes missing observations, zero/off, interruption and recovery', async ({ page }) => {
  const vehicle = {
    name: 'Observed ship', className: 'RSI Aurora', speed: null as number | null,
    hydrogen: null as number | null, heading: null as number | null, altitude: null as number | null,
    power: Array(9).fill(null),
  };
  const state = { telemetry: { link: 'off', blocks: { vehicle: 0 }, vehicle: null as typeof vehicle | null }, requests: [], failed: false };
  await mockMfd(page, state);
  await page.goto('/#mandos');
  const summary = page.getByRole('region', { name: 'Flight', exact: true });
  const flight = page.getByRole('region', { name: 'Flight instruments' });
  const engines = page.getByRole('button', { name: /^Toggle power: Engines/ });
  await expect(summary).toContainText('No ship data');
  await expect(flight.locator('.tl-speed')).toContainText('—');
  state.telemetry = { link: 'live', blocks: { vehicle: 0 }, vehicle };
  await expect(summary).toContainText('RSI Aurora');
  await expect(summary.locator('.tl-ins').filter({ hasText: 'Hydrogen' })).toContainText('—');
  await expect(flight).toContainText('Heading —');
  const altitude = summary.locator('.tl-ins').filter({ hasText: /^Altitude/ });
  await expect(altitude).toContainText('No data in space');
  await expect(altitude).not.toContainText('—');
  await expect(engines).toHaveAccessibleName(/No data/);
  state.telemetry.vehicle = { ...vehicle, speed: 0, hydrogen: 0, heading: 0, altitude: 0, power: Array(9).fill(false) };
  await expect(summary.locator('.tl-ins').filter({ hasText: 'Hydrogen' })).toContainText('0.0%');
  await expect(flight).toContainText(/0\s*m\/s/);
  await expect(flight).toContainText('000°');
  await expect(altitude).toContainText(/0\s*m/);
  await expect(altitude).not.toContainText('No data in space');
  await expect(engines).toHaveAccessibleName(/Unpowered/);
  state.telemetry = { link: 'off', blocks: { vehicle: 0 }, vehicle: null };
  await expect(engines).toHaveAccessibleName(/Unpowered · Stale reading/);
  await expect(flight).toContainText(/0\s*m\/s/);
  state.telemetry = { link: 'live', blocks: { vehicle: 0 }, vehicle: { ...vehicle, speed: 42, hydrogen: 0.5, heading: 180, altitude: null, power: Array(9).fill(true) } };
  await expect(engines).not.toHaveAccessibleName(/Stale/);
  await expect(summary).toContainText('50.0%');
  await expect(flight).toContainText(/42\s*m\/s/);
  await expect(flight).toContainText('180°');
  await expect(altitude).toContainText('No data in space');
  await expect(engines).toHaveAccessibleName(/Powered/);
  state.failed = true;
  await expect(engines).toHaveAccessibleName(/Powered · Stale reading/);
  await expect(flight).toContainText(/42\s*m\/s/);
  await page.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Mining', exact: true }).click();
  await expect(flight).toContainText(/42\s*m\/s/);
  await expect(summary).toContainText('RSI Aurora');
  state.failed = false;
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Combat', exact: true }).click();
  await expect(flight).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Combat', exact: true })).toBeVisible();
});
