import { expect, test } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';
import { telemetry } from './telemetry-fixture';

test('Ship retains observed positions and power through interruptions and recovery', async ({ page }) => {
  const vehicle = {
    ...telemetry().vehicle!,
    gear: 3, vtol: 1,
    power: [true, false, true, true, false, null, null, null, null],
  };
  const state = {
    requests: [], failed: false,
    telemetry: { link: 'off', blocks: { vehicle: 0 }, vehicle: null as typeof vehicle | null },
  };
  await mockMfd(page, state);
  await page.goto('/#mandos');
  await expect(page.getByRole('button', { name: /Landing gear, No reading/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Toggle power: Weapons · No data/ })).toBeVisible();
  state.telemetry = { link: 'live', blocks: { vehicle: 0 }, vehicle };
  await expect(page.getByRole('button', { name: /Landing gear, Deployed/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Toggle power: Engines · Unpowered/ })).toBeVisible();
  for (const interruption of ['stale', 'off', 'transport']) {
    if (interruption === 'transport') state.failed = true;
    else state.telemetry = { link: interruption, blocks: { vehicle: 5000 }, vehicle: interruption === 'off' ? null : vehicle };
    await expect(page.getByRole('button', { name: /Landing gear, Deployed · Stale reading/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /VTOL, Retracted · Stale reading/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Toggle power: Weapons · Powered · Stale reading/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Toggle power: Engines · Unpowered · Stale reading/ })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Coolers · Powered · Stale reading', exact: true })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Life support · Unpowered · Stale reading', exact: true })).toBeVisible();
    await expect(page.getByRole('img', { name: 'Radar (sensors) · No data', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /Toggle power: Shields · No data/ })).not.toHaveAccessibleName(/Stale/);
    await expect(page.getByRole('button', { name: /Landing gear, Deployed/ }).getByText('Stale', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /Landing gear, Deployed/ }).locator('.cg-lever')).toHaveAttribute('data-position', 'on');
    await expect(page.getByRole('button', { name: /VTOL, Retracted/ }).locator('.cg-lever')).toHaveAttribute('data-position', 'off');
    await expect(page.getByRole('button', { name: /Toggle power: Weapons/ }).locator('.channel-toggle-face')).toHaveAttribute('data-state', 'powered');
    await expect(page.getByRole('button', { name: /Toggle power: Engines/ }).locator('.channel-toggle-face')).toHaveAttribute('data-state', 'off');
    state.failed = false;
    state.telemetry = { link: 'live', blocks: { vehicle: 0 }, vehicle };
    await expect(page.getByRole('button', { name: /Landing gear, Deployed/ })).not.toHaveAccessibleName(/Stale/);
  }
  state.telemetry.vehicle = { ...vehicle, gear: 4, vtol: 2, power: Array(9).fill(false) };
  await expect(page.getByRole('button', { name: /Landing gear, Retracting/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /VTOL, Deploying/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /Toggle power: Weapons · Unpowered/ })).toBeVisible();
  expect(state.requests).toEqual([]);
});
