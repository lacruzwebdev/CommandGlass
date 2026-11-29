import { expect, test } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';

test('Systems keeps all module observations permanent and only exposes native power actions', async ({ page }) => {
  const state = { requests: [] as unknown[], failed: false, telemetry: {
    link: 'live', blocks: { vehicle: 0 }, vehicle: { name: 'Arrow', power: [true, true, false, null, true, false, true, false, true] },
  } };
  await mockMfd(page, state);
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions:
    ['weapons', 'shields'].map(name => ({ id: `spaceship_power.v_power_toggle_${name}`, label: name, keys: ['a'], sendable: true, mode: 'press', plan: { holdMs: 50 } })),
  }] } } }));
  await page.goto('/#mandos');
  const systems = page.getByRole('region', { name: 'Ship Systems', exact: true });
  const modules = systems.getByRole('region', { name: 'Module power' });
  for (const label of ['Weapons', 'Coolers', 'Life support', 'Gravity', 'Sensors', 'Shield generators', 'Shield emitters']) {
    await expect(modules.getByText(label, { exact: true })).toBeVisible();
  }
  await expect(modules.getByRole('button')).toHaveCount(2);
  await expect(modules).toContainText('No data');
  await modules.getByRole('button', { name: 'Weapons power', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Input sent');
  await expect(modules.getByRole('region', { name: 'Weapons', exact: true })).toContainText('Unpowered');
  expect(state.requests).toEqual([{ id: 'spaceship_power.v_power_toggle_weapons', phase: 'tap', confirm: false }]);
  await modules.getByRole('button', { name: 'Shield power', exact: true }).click();
  await expect.poll(() => state.requests.at(-1)).toEqual({ id: 'spaceship_power.v_power_toggle_shields', phase: 'tap', confirm: false });
  await expect(modules.getByRole('region', { name: 'Shields', exact: true })).toContainText('Unpowered');
  state.telemetry.blocks.vehicle = 9000;
  await expect(modules).toContainText('Outdated');
  state.failed = true;
  await systems.getByRole('tab', { name: 'Utilities', exact: true }).click();
  await expect(modules.getByText('Shield emitters', { exact: true })).toBeVisible();
  state.failed = false;
  state.telemetry.blocks.vehicle = 0;
  state.telemetry.vehicle.power[2] = true;
  await expect(modules.getByRole('region', { name: 'Weapons', exact: true })).toContainText('Powered');
});

const shortcuts = [
  ['Screens', 'Previous game MFD', 'vehicle_mfd.v_mfd_interact_cycle_backwards_short'],
  ['Screens', 'Next game MFD', 'vehicle_mfd.v_mfd_interact_cycle_forwards_short'],
  ['Screens', 'mobiGlas', 'spaceship_hud.mobiglas'],
  ['Screens', 'Game map', 'spaceship_hud.v_starmap'],
  ['Utilities', 'External camera', 'player.thirdperson'],
  ['Utilities', 'Ping', 'spaceship_radar.v_invoke_ping'],
  ['Utilities', 'Scanner', 'seat_general.v_toggle_scan_mode'],
  ['Utilities', 'Lights', 'lights_controller.v_lights'],
  ['Vision', 'Light amplification', 'seat_general.v_light_amplification_toggle'],
  ['Vision', 'Head tracking', 'player_input_optical_tracking.headtrack_enabled'],
] as const;

test('Systems sends native screen and utility inputs and releases holds on subpage changes', async ({ page }) => {
  const state = { requests: [] as unknown[], telemetry: { link: 'off', blocks: { vehicle: 0 }, vehicle: null } };
  await mockMfd(page, state);
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions:
    [...shortcuts.map(([, label, id]) => ({ id, label })),
      { id: 'spaceship_power.v_power_toggle_weapons', label: 'Weapons power' },
    ].map(action => ({ ...action, keys: ['a'], sendable: true,
      mode: action.label === 'Ping' || action.label === 'Weapons power' ? 'hold' : 'press', plan: { holdMs: 50 } })),
  }] } } }));
  await page.goto('/#mandos');
  const systems = page.getByRole('region', { name: 'Ship Systems', exact: true });
  for (const [tab, label, id] of shortcuts) {
    await systems.getByRole('tab', { name: tab, exact: true }).click();
    const button = systems.getByRole('button', { name: label === 'Ping' ? 'Ping, While held' : label, exact: true });
    if (label === 'Ping') {
      await button.dispatchEvent('pointerdown');
      await expect.poll(() => state.requests.at(-1)).toEqual({ id, phase: 'down', confirm: false });
      await systems.getByRole('tab', { name: 'Vision' }).click();
      await expect.poll(() => state.requests.at(-1)).toEqual({ id, phase: 'up', confirm: false });
    } else {
      await button.click();
      await expect.poll(() => state.requests.at(-1)).toEqual({ id, phase: 'tap', confirm: false });
    }
  }
  await systems.getByRole('button', { name: 'Weapons power, While held', exact: true }).dispatchEvent('pointerdown');
  await expect.poll(() => state.requests.at(-1)).toEqual({ id: 'spaceship_power.v_power_toggle_weapons', phase: 'down', confirm: false });
  await systems.getByRole('tab', { name: 'Screens' }).click();
  await expect.poll(() => state.requests.at(-1)).toEqual({ id: 'spaceship_power.v_power_toggle_weapons', phase: 'up', confirm: false });
});

for (const lang of ['en', 'es']) {
  test(`Systems observations and unavailable shortcuts fit Edge in ${lang} for all themes`, async ({ page }) => {
    await mockMfd(page, { requests: [], telemetry: {
      link: 'off', blocks: { vehicle: 9000 }, vehicle: { name: 'Arrow', power: Array(9).fill(false) },
    } });
    for (const theme of ['RSI', 'Anvil', 'Grey', 'Drake']) {
      await page.route('**/api/settings', route => route.fulfill({ json: { lang, theme } }));
      await page.route('**/api/stream', route => route.fulfill({ contentType: 'text/event-stream',
        body: `event: settings\ndata: ${JSON.stringify({ lang, theme })}\n\n` }));
      await page.goto('/#mandos');
      const systems = page.getByRole('region', { name: lang === 'en' ? 'Ship Systems' : 'Sistemas de nave', exact: true });
      await expect(systems).toBeVisible();
      for (const tab of await systems.getByRole('tab').all()) {
        await tab.click();
        const bounds = (await systems.boundingBox())!;
        for (const control of await systems.getByRole('button').or(systems.getByRole('tab')).all()) {
          const box = (await control.boundingBox())!;
          expect(box.height).toBeGreaterThanOrEqual(48);
          expect(box.width).toBeGreaterThanOrEqual(48);
          expect(box.y + box.height).toBeLessThanOrEqual(bounds.y + bounds.height);
        }
        for (const text of await systems.locator('span, strong').all()) {
          if (!(await text.isVisible())) continue;
          const metrics = await text.evaluate(el => ({
            size: parseFloat(getComputedStyle(el).fontSize), scroll: el.scrollWidth, client: el.clientWidth,
            bottom: el.getBoundingClientRect().bottom, width: el.getBoundingClientRect().width,
          }));
          if (metrics.width <= 1) continue;
          expect(metrics.size).toBeGreaterThanOrEqual(18);
          expect(metrics.scroll).toBeLessThanOrEqual(metrics.client + 1);
          expect(metrics.bottom).toBeLessThanOrEqual(bounds.y + bounds.height);
        }
      }
    }
  });
}

test('Systems unavailable inputs retain reasons and held utilities release on cancellation, blur and mode change', async ({ page }) => {
  const state = { requests: [] as unknown[], telemetry: { link: 'off', blocks: { vehicle: 0 }, vehicle: null } };
  await mockMfd(page, state);
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions: [
    { id: 'spaceship_power.v_power_toggle_weapons', label: 'Weapons', keys: null, sendable: false, mode: 'press' },
    { id: 'spaceship_power.v_power_toggle_shields', label: 'Shields', keys: ['mouse1'], sendable: false, mode: 'press' },
    { id: 'spaceship_radar.v_invoke_ping', label: 'Ping', keys: ['a'], sendable: true, mode: 'hold' },
  ].map(action => ({ ...action, plan: { holdMs: 50 } })) }] } } }));
  await page.goto('/#mandos');
  const systems = page.getByRole('region', { name: 'Ship Systems', exact: true });
  for (const [name, message] of [
    ['Weapons power, Unbound', 'no key in your profile'],
    ['Shield power, Mouse only', 'on the mouse'],
    ['Previous game MFD, Unavailable', "doesn't exist"],
  ]) {
    const button = systems.getByRole('button', { name, exact: true });
    await expect(button).toBeDisabled();
    await button.dispatchEvent('click');
    await expect(page.getByRole('status')).toContainText(message);
  }
  expect(state.requests).toEqual([]);
  await systems.getByRole('tab', { name: 'Utilities' }).click();
  const ping = systems.getByRole('button', { name: 'Ping, While held' });
  for (const event of ['pointerup', 'pointercancel', 'blur', 'mode']) {
    state.requests.length = 0;
    await ping.dispatchEvent('pointerdown');
    await expect.poll(() => state.requests.length).toBe(1);
    if (event === 'blur') await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    else if (event === 'mode') await page.getByRole('tab', { name: 'Combat', exact: true }).click();
    else await ping.dispatchEvent(event);
    await expect.poll(() => state.requests).toEqual([
      { id: 'spaceship_radar.v_invoke_ping', phase: 'down', confirm: false },
      { id: 'spaceship_radar.v_invoke_ping', phase: 'up', confirm: false },
    ]);
  }
});

test('changing Systems subpage releases pending inputs in other Ship columns', async ({ page }) => {
  const state = { requests: [] as unknown[], telemetry: { link: 'off', blocks: { vehicle: 0 }, vehicle: null } };
  await mockMfd(page, state);
  const id = 'spaceship_power.v_engineering_assignment_weapons_increase';
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions: [
    { id, label: 'Increase Weapons', keys: ['a'], sendable: true, mode: 'hold', plan: { holdMs: 50 } },
  ] }] } } }));
  await page.goto('/#mandos');
  await page.getByRole('button', { name: 'Increase Weapons, While held', exact: true }).dispatchEvent('pointerdown');
  await expect.poll(() => state.requests.length).toBe(1);
  const systems = page.getByRole('region', { name: 'Ship Systems', exact: true });
  await systems.getByRole('tab', { name: 'Utilities' }).click();
  await expect.poll(() => state.requests).toEqual([{ id, phase: 'down', confirm: false }, { id, phase: 'up', confirm: false }]);
  await expect(systems.getByRole('tab', { name: 'Utilities' })).toHaveAttribute('aria-selected', 'true');
});
