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

test('Ship distinguishes missing observations, zero/off, interruption and recovery', async ({ page }) => {
  const vehicle = {
    name: 'Observed ship', className: 'RSI Aurora', speed: null as number | null,
    hydrogen: null as number | null, heading: null as number | null, altitude: null as number | null,
    power: Array(9).fill(null),
  };
  const state = { telemetry: { link: 'off', blocks: { vehicle: 0 }, vehicle: null as typeof vehicle | null }, requests: [], failed: false };
  await mockMfd(page, state);
  await page.goto('/#mandos');
  const summary = page.getByRole('region', { name: 'Ship summary' });
  const flight = page.getByRole('region', { name: 'Flight instruments' });
  const plant = page.getByRole('region', { name: 'Main power', exact: true });
  await expect(summary).toContainText('No ship data');
  await expect(flight).toContainText('Speed: —');
  state.telemetry = { link: 'live', blocks: { vehicle: 0 }, vehicle };
  await expect(summary).toContainText('RSI Aurora');
  await expect(summary).toContainText('Hydrogen: —');
  await expect(flight).toContainText('Heading: —');
  await expect(flight).toContainText('Altitude: —');
  await expect(plant).toContainText('No data');
  state.telemetry.vehicle = { ...vehicle, speed: 0, hydrogen: 0, heading: 0, altitude: 0, power: Array(9).fill(false) };
  await expect(summary).toContainText('Hydrogen: 0%');
  await expect(flight).toContainText('Speed: 0 m/s');
  await expect(flight).toContainText('Heading: 0°');
  await expect(flight).toContainText('Altitude: 0 m');
  await expect(plant).toContainText('Unpowered');
  state.telemetry = { link: 'off', blocks: { vehicle: 0 }, vehicle: null };
  await expect(summary).toContainText('Outdated');
  await expect(flight).toContainText('0 m/s');
  await expect(plant).toContainText('Unpowered');
  state.telemetry = { link: 'live', blocks: { vehicle: 0 }, vehicle: { ...vehicle, speed: 42, hydrogen: 0.5, heading: 180, altitude: null, power: Array(9).fill(true) } };
  await expect(summary).toContainText('Live');
  await expect(summary).toContainText('50%');
  await expect(flight).toContainText('42 m/s');
  await expect(flight).toContainText('180°');
  await expect(flight).toContainText('Altitude: —');
  await expect(plant).toContainText('Powered');
  state.failed = true;
  await expect(summary).toContainText('Outdated');
  await expect(flight).toContainText('42 m/s');
  await page.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Mining', exact: true }).click();
  await expect(flight).toContainText('42 m/s');
  await expect(summary).toContainText('RSI Aurora');
  state.failed = false;
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  await expect(flight).toHaveCount(0);
  await expect(summary).toContainText('42 m/s');
});
