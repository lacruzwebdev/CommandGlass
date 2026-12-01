import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mockMfd } from '../tests/fixtures/mfd';
import { baseActions } from '../tests/mandos-fixture';
import { extraActions } from '../tests/mandos-extra-fixture';

const output = resolve(process.env.CG_EVIDENCE ?? 'playwright-evidence/captures');
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();

for (const theme of ['Anvil', 'RSI', 'Grey', 'Drake']) test(`integrated MFD evidence ${theme}`, async ({ page }) => {
  mkdirSync(output, { recursive: true });
  const state = {
    requests: [] as unknown[],
    error: 'Simulated helper delivery error',
    telemetry: { link: 'live', blocks: { vehicle: 0, actor: 0, weapons: 0 },
      actor: { health: { current: 92, max: 100 }, hunger: { current: 77, max: 100 }, thirst: { current: 63, max: 100 } },
      weapons: { countermeasures: [{ type: 1, amount: 48 }, { type: 2, amount: 4 }] }, vehicle: {
      className: 'ANVL_Arrow', name: 'Arrow', speed: 123, hydrogen: .75, gear: 3, vtol: 1, hull: .93, shields: .87, masterMode: 2, doorLock: 2,
      power: [true, false, true, true, true, true, true, true, false],
    } },
  };
  await mockMfd(page, state);
  await page.route('**/api/settings', route => route.fulfill({ json: { lang: 'en', theme } }));
  await page.route('**/api/stream', route => route.fulfill({
    contentType: 'text/event-stream', body: `event: settings\ndata: ${JSON.stringify({ lang: 'en', theme })}\n\n`,
  }));
  const ids = new Set([...baseActions.map(action => action.id), ...extraActions.map(action => action.id), 'spaceship_power.v_power_toggle_thrusters', 'player.thirdperson',
    'spaceship_weapons.v_weapon_staggered_fire_toggle', 'spaceship_weapons.v_weapon_pip_toggle_lead_lag',
    'spaceship_movement.v_flight_advanced_hud_toggle',
    ...['v_ifcs_speed_limiter_toggle', 'v_ifcs_gravity_compensation_toggle', 'v_ifcs_toggle_gforce_safety',
      'v_ifcs_toggle_esp', 'v_ifcs_proximity_assist_toggle'].map(name => `spaceship_movement.${name}`),
  ]);
  await page.route('**/api/controls', route => route.fulfill({ json: {
    available: true, catalog: { maps: [{ actions: [...ids].map(id => ({
      id, label: id, keys: ['f1'], sendable: true, mode: 'press', plan: { holdMs: 50 },
    })) }] },
  } }));
  await page.goto('/#mandos');
  await expect(page.getByRole('heading', { name: 'Active vehicle', exact: true })).toBeVisible();
  await expect(page.locator('.app')).toHaveAttribute('data-theme', theme);
  await page.evaluate(() => document.fonts.ready);
  const files: string[] = [];
  await expect(page.getByRole('img', { name: 'Vehicle hologram' })).toHaveAttribute('data-status', 'ready');
  for (const name of ['Operations', 'Assists']) {
    await page.getByRole('tab', { name }).click();
    const filename = `${theme}-Ship-${name}-2560x720.png`;
    await page.screenshot({ path: resolve(output, filename), animations: 'disabled' });
    files.push(filename);
  }
  await page.getByRole('tab', { name: 'Operations' }).click();
  expect(state.requests).toEqual([]);
  const geometry = () => page.locator('.ship-column button').evaluateAll(buttons =>
    buttons.map(button => button.getBoundingClientRect().toJSON()));
  const before = await geometry();
  await page.getByRole('button', { name: 'Flight Ready', exact: true }).click();
  const error = page.getByRole('alert', { name: 'Notice' });
  await expect(error).toContainText(state.error);
  const during = await geometry();
  expect(during).toEqual(before);
  const filename = `${theme}-Ship-delivery-error-2560x720.png`;
  await page.screenshot({ path: resolve(output, filename), animations: 'disabled' });
  files.push(filename);
  await page.getByRole('button', { name: 'Dismiss alert' }).click();
  await expect(error).toBeHidden();
  expect(await geometry()).toEqual(before);
  writeFileSync(resolve(output, `${theme}.json`), JSON.stringify({
    commit: git('rev-parse', 'HEAD'), branch: git('branch', '--show-current'),
    workingTree: git('status', '--porcelain'), viewport: { width: 2560, height: 720 },
    theme, lang: 'en', simulated: true, telemetry: state.telemetry, catalog: [...ids], files,
    deliveryError: state.error, geometry: { before, during },
    reference: 'Issue #49: existing ShipColumn POWER header and ship-console.css; no external image supplied.',
  }, null, 2));
  expect(state.requests).toHaveLength(1);
});
