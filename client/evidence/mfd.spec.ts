import { test, expect } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { mockMfd } from '../tests/fixtures/mfd';
import { baseActions } from '../tests/mandos-fixture';

const output = resolve(process.env.CG_EVIDENCE ?? 'playwright-evidence/captures');
const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();

for (const theme of ['Anvil', 'RSI']) test(`integrated MFD evidence ${theme}`, async ({ page }) => {
  mkdirSync(output, { recursive: true });
  const state = {
    requests: [] as unknown[],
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
  const ids = new Set([...baseActions.map(action => action.id), 'spaceship_power.v_power_toggle_thrusters', 'player.thirdperson',
    'spaceship_weapons.v_weapon_staggered_fire_toggle', 'spaceship_weapons.v_weapon_pip_toggle_lead_lag',
    'spaceship_movement.v_flight_advanced_hud_toggle',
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
  for (const mode of ['Ship', 'Combat']) {
    await page.getByRole('tab', { name: mode, exact: true }).click();
    const panels = mode === 'Ship'
      ? ['Power', 'Flight', 'Ship Systems', 'MFD', 'Emergency'].map(name => page.getByRole('region', { name, exact: true }))
      : [
        page.getByRole('complementary', { name: 'Ship systems', exact: true }),
        page.getByRole('region', { name: 'Energy MFD page', exact: true }),
        page.getByRole('complementary', { name: 'Game shortcuts', exact: true }),
      ];
    for (const panel of panels) {
      await expect(panel).toBeVisible();
      for (const button of await panel.getByRole('button').all()) await expect(button).toBeEnabled();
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
  }
  writeFileSync(resolve(output, `${theme}.json`), JSON.stringify({
    commit: git('rev-parse', 'HEAD'), branch: git('branch', '--show-current'),
    workingTree: git('status', '--porcelain'), viewport: { width: 2560, height: 720 },
    theme, lang: 'en', simulated: true, telemetry: state.telemetry, files,
    reference: 'docs/references/mfd-37/reference.json (required for a new original-image comparison)',
  }, null, 2));
  expect(state.requests).toEqual([]);
});
