import { expect, test } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';

test('startup observations remain independent from delivery and keyboard emergency cancellation', async ({ page }) => {
  const state = { requests: [] as unknown[], error: '', telemetry: {
    link: 'live', blocks: { vehicle: 0 }, vehicle: { name: 'Test ship', power: [true, false] },
  } };
  await mockMfd(page, state);
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions:
    ['spaceship_power.v_power_toggle', 'spaceship_power.v_power_toggle_thrusters', 'spaceship_general.v_flightready', 'seat_general.v_eject']
      .map(id => ({ id, label: id, keys: ['a'], sendable: true, mode: 'press', plan: { holdMs: 50 } })),
  }] } } }));
  await page.clock.install();
  await page.goto('/#mandos');
  const engine = page.getByRole('button', { name: /^Toggle power: Engines/ });
  await expect(engine).toHaveAccessibleName(/Unpowered/);
  await engine.focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => state.requests.length).toBe(1);
  await expect(engine).toHaveAccessibleName(/Unpowered/);
  state.error = 'Windows rejected input';
  await page.getByRole('button', { name: 'Flight Ready', exact: true }).click();
  await expect(page.getByRole('alert', { name: 'Notice' })).toContainText('Flight Ready: Windows rejected input');
  await expect(engine).toHaveAccessibleName(/Unpowered/);
  await page.getByRole('button', { name: 'Dismiss alert' }).click();
  await page.getByRole('button', { name: 'Ejection: lift the cover' }).click();
  const eject = page.getByRole('button', { name: 'Ejection, Hold 1.5 s', exact: true });
  await eject.focus();
  await page.keyboard.down('Space');
  await page.clock.runFor(1000);
  await page.keyboard.press('Escape');
  await page.keyboard.up('Space');
  await page.clock.runFor(1000);
  expect(state.requests).toHaveLength(2);
});
