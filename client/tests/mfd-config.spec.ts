import { expect, test, type Page } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';

const groups = {
  Flight: [
    ['Coupled mode', 'spaceship_movement.v_ifcs_vector_decoupling_toggle'],
    ['Cruise', 'spaceship_movement.v_ifcs_throttle_swap_mode'],
    ['Master mode', 'spaceship_movement.v_master_mode_cycle_long'],
    ['Speed limiter', 'spaceship_movement.v_ifcs_speed_limiter_toggle'],
    ['Gravity compensation', 'spaceship_movement.v_ifcs_gravity_compensation_toggle'],
    ['G-safe', 'spaceship_movement.v_ifcs_toggle_gforce_safety'],
    ['ESP', 'spaceship_movement.v_ifcs_toggle_esp'],
    ['Proximity assist', 'spaceship_movement.v_ifcs_proximity_assist_toggle'],
  ],
  Weapons: [
    ['Gimbals', 'spaceship_weapons.v_weapon_gimbals_state_toggle'],
    ['Aim mode', 'spaceship_weapons.v_weapon_aim_type_cycle'],
    ['Staggered fire', 'spaceship_weapons.v_weapon_staggered_fire_toggle'],
    ['Lead/lag PIP', 'spaceship_weapons.v_weapon_pip_toggle_lead_lag'],
  ],
  HUD: [
    ['Light amplification', 'seat_general.v_light_amplification_toggle'],
    ['Look Ahead', 'spaceship_targeting.v_look_ahead_enable'],
    ['Advanced HUD', 'spaceship_movement.v_flight_advanced_hud_toggle'],
  ],
};

async function setup(page: Page, options: { hold?: boolean; bindings?: boolean } = {}) {
  const requests: unknown[] = [];
  await mockMfd(page, {
    requests,
    telemetry: {
      link: 'live', blocks: { vehicle: 0 },
      vehicle: { name: 'Test ship', speed: 42, hydrogen: 0.5, power: [true], ifcs: Array(20).fill(true) },
    },
  });
  await page.route('**/api/controls', (route) => route.fulfill({ json: {
    available: true, catalog: { maps: [{ actions: [...Object.values(groups).flat(),
      ['Main power', 'spaceship_power.v_power_toggle'], ['Ejection', 'seat_general.v_eject']]
      .filter(([label]) => !options.bindings || label !== 'Gravity compensation')
      .map(([label, id]) => ({
        id, label, keys: options.bindings && label === 'G-safe' ? null : ['f1'],
        sendable: !(options.bindings && label === 'ESP'), mode: options.hold ? 'hold' : 'press', plan: { holdMs: 50 },
      })) }] },
  } }));
  await page.goto('/#mandos');
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  return requests;
}

test('Combat circular pages persist across sections and reload independently of Ship without game inputs', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const requests = await setup(page);
  const next = page.getByRole('button', { name: 'Next MFD page' });
  const previous = page.getByRole('button', { name: 'Previous MFD page' });
  await next.click();
  await expect(page.getByRole('heading', { name: 'Configuration', exact: true })).toBeVisible();
  await next.click();
  await expect(page.getByRole('heading', { name: 'Energy', exact: true })).toBeVisible();
  await previous.click();
  await expect(page.getByRole('heading', { name: 'Configuration', exact: true })).toBeVisible();
  await previous.click();
  await expect(page.getByRole('heading', { name: 'Energy', exact: true })).toBeVisible();
  await next.click();
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Configuration', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Configuration', exact: true })).toBeVisible();
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Archive', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Recent sessions', exact: true })).toBeVisible();
  await page.goto('/#mandos');
  await expect(page.getByRole('heading', { name: 'Configuration', exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Ship', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Configuration', exact: true })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Flight', exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Sections' }).getByRole('button')).toHaveCount(10);
  expect(requests).toEqual([]);
  expect(errors).toEqual([]);
});

test('MFD uses catalog-localized names and official English fallback without clipping', async ({ page }) => {
  await setup(page);
  const labels = [
    ['spaceship_movement.v_ifcs_vector_decoupling_toggle', 'Modo desacoplado (alternar)'],
    ['spaceship_movement.v_ifcs_throttle_swap_mode', 'Throttle - Cruise / Standard (Toggle)'],
    ['spaceship_movement.v_atc_request', 'Request Landing / Takeoff Permissions'],
    ['spaceship_hud.v_starmap', 'Mapa estelar'],
    ['default.toggle_chat', 'Chat Window (Toggle)'],
  ];
  await page.route('**/api/controls', route => route.fulfill({ json: {
    available: true, catalog: { maps: [{ actions: labels.map(([id, label]) => ({
      id, label, keys: ['f1'], sendable: true, mode: 'press', plan: { holdMs: 50 },
    })) }] },
  } }));
  await page.reload();
  await page.getByRole('button', { name: 'Next MFD page' }).click();
  const config = page.getByRole('region', { name: 'Configuration MFD page' });
  await expect(config.getByRole('button', { name: 'Modo desacoplado', exact: true })).toBeVisible();
  await expect(config.getByRole('button', { name: 'Throttle - Cruise / Standard', exact: true })).toBeVisible();
  await expect(config.getByRole('button', { name: 'Gravity compensation, Unavailable', exact: true })).toBeDisabled();
  const side = page.getByRole('complementary', { name: 'Game shortcuts' });
  await expect(side.getByRole('button', { name: 'Mapa estelar', exact: true })).toBeVisible();
  await expect(side.getByRole('button', { name: 'Chat Window', exact: true })).toBeVisible();
  await expect(side.getByRole('button', { name: 'Request Landing / Takeoff Permissions', exact: true })).toBeVisible();
  for (const panel of [config, side]) {
    expect(await panel.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    for (const label of await panel.locator('.mpad-label').all()) {
      expect(await label.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
      expect(await label.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    }
  }
  await expect(page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Map', exact: true })).toBeVisible();
});

test('Configuration groups send catalog actions without inventing state from IFCS', async ({ page }) => {
  const requests = await setup(page);
  await page.getByRole('button', { name: 'Next MFD page' }).click();
  const configuration = page.getByRole('region', { name: 'Configuration MFD page' });
  const expected: unknown[] = [];
  await expect(page.getByRole('complementary', { name: 'Game shortcuts' }).getByText('State unknown', { exact: true })).toHaveCount(3);
  for (const [tab, actions] of Object.entries(groups)) {
    await configuration.getByRole('tab', { name: tab, exact: true }).click();
    await expect(configuration.getByText('State unknown', { exact: true })).toHaveCount(actions.length);
    for (const [label, id] of actions) {
      const button = configuration.getByRole('button', { name: label, exact: true });
      await button.click();
      expected.push({ id, phase: 'tap', confirm: false });
      await expect.poll(() => requests).toEqual(expected);
      await expect(page.getByRole('status')).toContainText('Input sent');
      await expect(configuration.getByText('State unknown', { exact: true })).toHaveCount(actions.length);
      await expect(button).not.toHaveAttribute('aria-pressed');
    }
  }
});

test('missing, unbound and mouse-only settings stay visible with reasons', async ({ page }) => {
  const requests = await setup(page, { bindings: true });
  await page.getByRole('button', { name: 'Next MFD page' }).click();
  const configuration = page.getByRole('region', { name: 'Configuration MFD page' });
  for (const [label, reason] of [['Gravity compensation', 'Unavailable'], ['G-safe', 'Unbound'], ['ESP', 'Mouse only']]) {
    const button = configuration.getByRole('button', { name: `${label}, ${reason}`, exact: true });
    await expect(button).toBeDisabled();
    await expect(button).toContainText(reason);
  }
  await configuration.getByRole('button', { name: 'Coupled mode', exact: true }).click();
  await expect.poll(() => requests).toEqual([
    { id: 'spaceship_movement.v_ifcs_vector_decoupling_toggle', phase: 'tap', confirm: false },
  ]);
});

test('held settings release on tab, page, mode and section changes', async ({ page }) => {
  const requests = await setup(page, { hold: true });
  await page.getByRole('button', { name: 'Next MFD page' }).click();
  const configuration = page.getByRole('region', { name: 'Configuration MFD page' });
  const expected: unknown[] = [];
  const cases = [
    { label: 'Coupled mode', id: 'spaceship_movement.v_ifcs_vector_decoupling_toggle', leave: () => configuration.getByRole('tab', { name: 'Weapons', exact: true }).click() },
    { label: 'Gimbals', id: 'spaceship_weapons.v_weapon_gimbals_state_toggle', leave: () => page.getByRole('button', { name: 'Next MFD page' }).click() },
    { label: 'Coupled mode', id: 'spaceship_movement.v_ifcs_vector_decoupling_toggle', leave: () => page.getByRole('tab', { name: 'Ship', exact: true }).click() },
    { label: 'Coupled mode', id: 'spaceship_movement.v_ifcs_vector_decoupling_toggle', leave: () => page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Archive', exact: true }).click() },
  ];
  for (const [index, entry] of cases.entries()) {
    if (index === 2) await page.getByRole('button', { name: 'Next MFD page' }).click();
    if (index === 3) await page.getByRole('tab', { name: 'Combat', exact: true }).click();
    await configuration.getByRole('button', { name: `${entry.label}, While held`, exact: true }).dispatchEvent('pointerdown');
    expected.push({ id: entry.id, phase: 'down', confirm: false });
    await expect.poll(() => requests).toEqual(expected);
    await entry.leave();
    expected.push({ id: entry.id, phase: 'up', confirm: false });
    await expect.poll(() => requests).toEqual(expected);
  }
});

for (const outcome of ['success', 'failure', 'disconnect']) {
  test(`navigation releases a pending hold after down settles (${outcome})`, async ({ page }) => {
    await setup(page, { hold: true });
    const phases: string[] = [];
    let finish!: () => void;
    const pending = new Promise<void>(resolve => { finish = resolve; });
    await page.route('**/api/controls/send', async route => {
      const { phase } = route.request().postDataJSON();
      phases.push(phase);
      if (phase === 'down') {
        await pending;
        if (outcome === 'disconnect') return route.abort();
        return route.fulfill({ json: outcome === 'success' ? { ok: true } : { ok: false, message: 'Partial input' } });
      }
      return route.fulfill({ json: { ok: true } });
    });
    await page.getByRole('complementary', { name: 'Game shortcuts' })
      .getByRole('button', { name: 'Coupled mode, While held', exact: true }).dispatchEvent('pointerdown');
    await expect.poll(() => phases).toEqual(['down']);
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Archive', exact: true }).click();
    await page.waitForTimeout(300);
    expect(phases).toEqual(['down']);
    finish();
    await expect.poll(() => phases).toEqual(['down', 'up']);
  });
}

for (const stall of ['response', 'body'] as const) {
  test(`an accepted down with stalled ${stall} times out, releases on navigation and permits another hold`, async ({ page }) => {
    let aborted = false;
    await page.exposeFunction('recordSendAbort', () => { aborted = true; });
    await page.addInitScript(({ stall }) => {
      const original = window.fetch;
      let first = true;
      window.fetch = async (input, init) => {
        if (input !== '/api/controls/send' || !first) return original(input, init);
        first = false;
        init?.signal?.addEventListener('abort', () => {
          void (window as unknown as { recordSendAbort: () => Promise<void> }).recordSendAbort();
        }, { once: true });
        const response = await original(input, init);
        if (stall !== 'body') return response;
        // Headers arrived and the mock accepted down; JSON starts but never ends.
        return new Response(new ReadableStream({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('{"ok":'));
            init?.signal?.addEventListener('abort', () => {
              controller.error(new DOMException('Aborted', 'AbortError'));
            }, { once: true });
          },
        }), { headers: response.headers });
      };
    }, { stall });
    await setup(page, { hold: true });
    await page.clock.install();
    const phases: string[] = [];
    await page.route('**/api/controls/send', async route => {
      const { phase } = route.request().postDataJSON();
      phases.push(phase);
      // The mock accepted the first down, but never sends its response.
      if (phases.length === 1 && stall === 'response') return;
      await route.fulfill({ json: { ok: true } });
    });
    const hold = page.getByRole('complementary', { name: 'Game shortcuts' })
      .getByRole('button', { name: 'Coupled mode, While held', exact: true });
    await hold.dispatchEvent('pointerdown');
    await expect.poll(() => phases).toEqual(['down']);
    await page.getByRole('button', { name: 'Next MFD page' }).click();
    expect(phases).toEqual(['down']);
    await page.clock.fastForward(8_001);
    await expect.poll(() => phases).toEqual(['down', 'up']);
    await expect.poll(() => aborted).toBe(true);
    await hold.dispatchEvent('pointerdown');
    await expect.poll(() => phases).toEqual(['down', 'up', 'down']);
    await hold.dispatchEvent('pointerup');
    await expect.poll(() => phases).toEqual(['down', 'up', 'down', 'up']);
  });
}

test('Configuration keeps themed touch targets, summary and ten sections within the 2560×720 viewport', async ({ page }) => {
  await setup(page, { bindings: true });
  await page.getByRole('button', { name: 'Next MFD page' }).click();
  const configuration = page.getByRole('region', { name: 'Configuration MFD page' });
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
  for (const tab of ['Flight', 'Weapons', 'HUD']) {
    await configuration.getByRole('tab', { name: tab, exact: true }).click();
    const targets = [
      ...await configuration.getByRole('button').all(), ...await configuration.getByRole('tab').all(),
      ...await page.getByRole('navigation', { name: 'MFD pages' }).getByRole('button').all(),
      ...await page.getByRole('navigation', { name: 'Sections' }).getByRole('button').all(),
    ];
    for (const target of targets) {
      const box = (await target.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(48);
      expect(box.height).toBeGreaterThanOrEqual(48);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height).toBeLessThanOrEqual(720);
      expect(box.x + box.width).toBeLessThanOrEqual(2560);
    }
    await expect(page.getByRole('region', { name: 'Ship summary' })).toContainText('42 m/s');
    await expect(page.getByRole('region', { name: 'Ship summary' })).toContainText('50%');
    await expect(configuration.getByText('State unknown', { exact: true }).first()).toHaveCSS('font-size', '18px');
  }
});

test('page and tab navigation release held inputs in permanent side controls', async ({ page }) => {
  const requests = await setup(page, { hold: true });
  const side = page.getByRole('complementary', { name: 'Game shortcuts' });
  const id = 'spaceship_movement.v_ifcs_vector_decoupling_toggle';
  await side.getByRole('button', { name: 'Coupled mode, While held', exact: true }).dispatchEvent('pointerdown');
  await page.getByRole('button', { name: 'Next MFD page' }).click();
  await expect.poll(() => requests).toEqual([
    { id, phase: 'down', confirm: false }, { id, phase: 'up', confirm: false },
  ]);
  await side.getByRole('button', { name: 'Coupled mode, While held', exact: true }).dispatchEvent('pointerdown');
  await page.getByRole('region', { name: 'Configuration MFD page' }).getByRole('tab', { name: 'HUD', exact: true }).click();
  await expect.poll(() => requests).toEqual([
    { id, phase: 'down', confirm: false }, { id, phase: 'up', confirm: false },
    { id, phase: 'down', confirm: false }, { id, phase: 'up', confirm: false },
  ]);
  await expect(side.getByText('State unknown', { exact: true })).toHaveCount(3);
});

test('page and tab navigation cancel side emergency confirmations and release startup holds', async ({ page }) => {
  const requests = await setup(page, { hold: true });
  const left = page.getByRole('complementary', { name: 'Ship systems' });
  const id = 'spaceship_power.v_power_toggle';
  for (const change of [
    () => page.getByRole('button', { name: 'Next MFD page' }).click(),
    () => page.getByRole('region', { name: 'Configuration MFD page' }).getByRole('tab', { name: 'HUD', exact: true }).click(),
  ]) {
    await left.getByRole('button', { name: 'Ejection: lift the cover', exact: true }).click();
    await left.getByRole('button', { name: 'Ejection, Hold 1.5 s', exact: true }).dispatchEvent('pointerdown');
    await left.getByRole('button', { name: 'Main power, While held', exact: true }).dispatchEvent('pointerdown');
    await change();
    await expect(left.getByRole('button', { name: 'Ejection: lift the cover', exact: true })).toBeVisible();
    await page.waitForTimeout(1700);
    expect(requests).toEqual([
      { id, phase: 'down', confirm: false }, { id, phase: 'up', confirm: false },
    ]);
    requests.length = 0;
  }
});
