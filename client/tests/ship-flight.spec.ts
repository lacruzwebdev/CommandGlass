import { expect, test } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';

test.use({ hasTouch: true });

const operations = [
  ['Landing gear', 'spaceship_movement.v_toggle_landing_system'],
  ['Auto land', 'spaceship_movement.v_autoland'],
  ['Request hangar / ATC', 'spaceship_movement.v_atc_request'],
  ['VTOL', 'spaceship_movement.v_vtol_toggle'],
  ['Port locks', 'spaceship_general.v_toggle_all_portlocks'],
] as const;
const assists = [
  ['Coupled mode', 'spaceship_movement.v_ifcs_vector_decoupling_toggle'],
  ['Cruise', 'spaceship_movement.v_ifcs_throttle_swap_mode'],
  ['Speed limiter', 'spaceship_movement.v_ifcs_speed_limiter_toggle'],
  ['Gravity compensation', 'spaceship_movement.v_ifcs_gravity_compensation_toggle'],
  ['G-safe', 'spaceship_movement.v_ifcs_toggle_gforce_safety'],
  ['ESP', 'spaceship_movement.v_ifcs_toggle_esp'],
  ['Proximity assist', 'spaceship_movement.v_ifcs_proximity_assist_toggle'],
] as const;

test('Flight sends native operations and assists while instruments remain permanent', async ({ page }) => {
  const state = { requests: [] as unknown[], telemetry: { link: 'live', blocks: { vehicle: 0 }, vehicle: {
    speed: 42, heading: 90, altitude: 120, power: [], gear: 1, vtol: 1, ifcs: [true, true, true],
  } } };
  await mockMfd(page, state);
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions:
    [...operations, ...assists].map(([label, id]) => ({ id, label, keys: ['a'], sendable: true, mode: 'tap', plan: { holdMs: 50 } })),
  }] } } }));
  await page.goto('/#mandos');
  const flight = page.getByRole('region', { name: 'Flight', exact: true });
  for (const [tab, entries] of [['Operations', operations], ['Assists', assists]] as const) {
    await flight.getByRole('tab', { name: tab, exact: true }).click();
    for (const [label] of entries) await flight.getByRole('button', { name: label, exact: true }).tap();
    if (tab === 'Operations') {
      await expect(flight).toContainText('Gear up');
      await expect(flight).toContainText('VTOL retracted');
    }
    await expect(page.getByRole('region', { name: 'Flight instruments' })).toHaveCount(1);
    await expect(flight).toContainText('42 m/s');
    await expect(flight).toContainText('90°');
    await expect(flight).toContainText('120 m');
    await expect(flight.getByRole('switch')).toHaveCount(0);
    await expect(flight.locator('[aria-pressed]')).toHaveCount(0);
    await expect(flight.getByRole('button', { name: /Master mode|Space Brake|Quantum/i })).toHaveCount(0);
  }
  expect(state.requests).toEqual([...operations, ...assists].map(([, id]) => ({ id, phase: 'tap', confirm: false })));
});

test('Flight preserves unavailable reasons and fits both languages and manufacturer themes', async ({ page }) => {
  const state = { requests: [] as unknown[], telemetry: { link: 'off', blocks: {}, vehicle: null } };
  await mockMfd(page, state);
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions: [
    { id: operations[0][1], label: 'Landing gear', keys: null, sendable: false, mode: 'tap', plan: { holdMs: 50 } },
    { id: operations[3][1], label: 'VTOL', keys: ['mouse1'], sendable: false, mode: 'tap', plan: { holdMs: 50 } },
  ] }] } } }));
  for (const lang of ['en', 'es']) {
    for (const theme of ['RSI', 'Anvil', 'Grey', 'Drake']) {
      await page.route('**/api/settings', route => route.fulfill({ json: { lang, theme } }));
      await page.route('**/api/stream', route => route.fulfill({ contentType: 'text/event-stream',
        body: `event: settings\ndata: ${JSON.stringify({ lang, theme })}\n\n` }));
      await page.goto('/#mandos');
      await page.reload();
      await page.evaluate(() => document.fonts.ready);
      const flight = page.getByRole('region', { name: lang === 'en' ? 'Flight' : 'Vuelo', exact: true });
      if (lang === 'en') {
        await expect(flight.getByRole('button', { name: 'Landing gear, Unbound', exact: true })).toBeDisabled();
        await expect(flight.getByRole('button', { name: 'VTOL, Mouse only', exact: true })).toBeDisabled();
        await expect(flight.getByRole('button', { name: 'Port locks, Unavailable', exact: true })).toBeDisabled();
        await flight.getByRole('button', { name: 'Landing gear, Unbound', exact: true }).dispatchEvent('click');
        await expect(page.getByRole('status')).toContainText('no key in your profile');
      }
      for (const tab of await flight.getByRole('tab').all()) {
        await tab.click();
        const region = (await flight.boundingBox())!;
        for (const button of await flight.locator('button').all()) {
          const box = (await button.boundingBox())!;
          expect(box.height).toBeGreaterThanOrEqual(48);
          expect(box.width).toBeGreaterThanOrEqual(48);
          expect(box.y + box.height).toBeLessThanOrEqual(region.y + region.height);
          expect(box.x + box.width).toBeLessThanOrEqual(region.x + region.width);
          for (const text of await button.locator('span').all()) {
            if (!(await text.innerText())) continue;
            const metrics = await text.evaluate(el => ({
              size: parseFloat(getComputedStyle(el).fontSize), scroll: el.scrollWidth, client: el.clientWidth,
            }));
            expect(metrics.size).toBeGreaterThanOrEqual(18);
            expect(metrics.scroll).toBeLessThanOrEqual(metrics.client + 1);
          }
        }
        await expect(flight).toContainText(lang === 'en' ? 'Speed: —' : 'Velocidad: —');
      }
    }
  }
  expect(state.requests).toEqual([]);
});

test('Flight releases held actions on cancel, blur, local pagination and MFD context change', async ({ page }) => {
  const id = operations[1][1];
  const powerId = 'spaceship_power.v_power_toggle';
  const state = { requests: [] as unknown[], telemetry: { link: 'live', blocks: { vehicle: 0 }, vehicle: {
    speed: 0, heading: 0, altitude: 0, power: [], gear: 1, vtol: 1,
  } } };
  await mockMfd(page, state);
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions:
    [[id, 'Auto land'], [powerId, 'Main power']].map(([id, label]) => ({ id, label, keys: ['a'], sendable: true, mode: 'hold', plan: { holdMs: 50 } })),
  }] } } }));
  await page.goto('/#mandos');
  const flight = page.getByRole('region', { name: 'Flight', exact: true });
  const action = flight.getByRole('button', { name: 'Auto land, While held', exact: true });
  const released = [{ id, phase: 'down', confirm: false }, { id, phase: 'up', confirm: false }];
  for (const event of ['pointerup', 'pointercancel', 'blur', 'pagination', 'mfd']) {
    await flight.getByRole('tab', { name: 'Operations', exact: true }).click();
    state.requests.length = 0;
    await action.dispatchEvent('pointerdown', { button: 0 });
    await expect.poll(() => state.requests.length).toBe(1);
    if (event === 'blur') await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    else if (event === 'pagination') await flight.getByRole('tab', { name: 'Assists', exact: true }).click();
    else if (event === 'mfd') {
      const pages = page.getByRole('navigation', { name: 'Ship MFD pages', exact: true });
      await pages.getByRole('button', { name: 'Mining', exact: true }).click();
    } else await action.dispatchEvent(event);
    await expect.poll(() => state.requests).toEqual(released);
    await expect(flight).toContainText('0 m/s');
  }
  state.requests.length = 0;
  await page.getByRole('region', { name: 'Power', exact: true }).getByRole('button', { name: 'Main power, While held', exact: true }).dispatchEvent('pointerdown', { button: 0 });
  await expect.poll(() => state.requests.length).toBe(1);
  await flight.getByRole('tab', { name: 'Assists', exact: true }).click();
  await expect.poll(() => state.requests).toEqual([
    { id: powerId, phase: 'down', confirm: false }, { id: powerId, phase: 'up', confirm: false },
  ]);
  await expect(flight.getByRole('tab', { name: 'Assists', exact: true })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Mining', exact: true })).toBeVisible();
});
