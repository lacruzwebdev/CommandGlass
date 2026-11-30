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
    telemetry: { link: 'live', blocks: { vehicle: 0 }, vehicle: {
      className: 'ANVL Arrow', speed: 123, hydrogen: .75, gear: 3, vtol: 1,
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
  await expect(page.getByRole('heading', { name: 'Configuration', exact: true })).toBeVisible();
  await expect(page.locator('.app')).toHaveAttribute('data-theme', theme);
  await page.evaluate(() => document.fonts.ready);
  const files: string[] = [];
  for (const mode of ['Ship']) {
    const panels = ['Power', 'Flight', 'Ship Systems', 'MFD', 'Emergency'].map(name => page.getByRole('region', { name, exact: true }));
    for (const panel of panels) {
      await expect(panel).toBeVisible();
      for (const button of await panel.getByRole('button').all()) await expect(button).toBeVisible();
    }
    for (const covers of ['closed', 'open']) {
      if (covers === 'open') {
        await page.getByRole('button', { name: 'Ejection: lift the cover', exact: true }).click();
        await page.getByRole('button', { name: 'Self-destruct: lift the cover', exact: true }).click();
      }
      const filename = `${theme}-${mode}-${covers}-2560x720.png`;
      await page.screenshot({ path: resolve(output, filename), animations: 'disabled' });
      files.push(filename);
    }
    await page.getByRole('button', { name: 'Ejection: close the cover', exact: true }).click();
    await page.getByRole('button', { name: 'Self-destruct: close the cover', exact: true }).click();
    const pages = page.getByRole('navigation', { name: 'Ship MFD pages' });
    for (const name of ['Configuration', 'Mining', 'Salvage']) {
      await pages.getByRole('button', { name, exact: true }).click();
      for (const flight of ['Operations', 'Assists']) {
        await page.getByRole('tab', { name: flight, exact: true }).click();
        const filename = `${theme}-Ship-${name}-${flight}-2560x720.png`;
        await page.screenshot({ path: resolve(output, filename), animations: 'disabled' });
        files.push(filename);
      }
      const next = page.getByRole('button', { name: 'Next settings', exact: true });
      if (await next.count() && await next.isEnabled()) {
        await next.click();
        const filename = `${theme}-Ship-${name}-secondary-2560x720.png`;
        await page.screenshot({ path: resolve(output, filename), animations: 'disabled' });
        files.push(filename);
      }
    }
  }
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
