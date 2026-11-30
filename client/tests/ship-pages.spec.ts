import { expect, test, type Page } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';

const inventory = {
  Configuration: [
    ['Gimbals', 'spaceship_weapons.v_weapon_gimbals_state_toggle'],
    ['Aim mode', 'spaceship_weapons.v_weapon_aim_type_cycle'],
    ['Staggered fire', 'spaceship_weapons.v_weapon_staggered_fire_toggle'],
    ['Lead/lag PIP', 'spaceship_weapons.v_weapon_pip_toggle_lead_lag'],
    ['Look Ahead', 'spaceship_targeting.v_look_ahead_enable'],
    ['Advanced HUD', 'spaceship_movement.v_flight_advanced_hud_toggle'],
  ],
  Mining: [
    ['Industrial mode', 'seat_general.v_cycle_industrial_mode'],
    ['Laser type', 'spaceship_mining.v_toggle_mining_laser_type'],
    ['Consumable 1', 'spaceship_mining.v_mining_use_consumable1'],
    ['Consumable 2', 'spaceship_mining.v_mining_use_consumable2'],
    ['Consumable 3', 'spaceship_mining.v_mining_use_consumable3'],
    ['Permanent modifier', 'spaceship_mining.v_mining_use_permanent_modifier'],
  ],
  Salvage: [
    ['Industrial mode', 'seat_general.v_cycle_industrial_mode'],
    ['All heads', 'spaceship_salvage.v_salvage_focus_all_heads'],
    ['Left head', 'spaceship_salvage.v_salvage_focus_left'],
    ['Right head', 'spaceship_salvage.v_salvage_focus_right'],
    ['Gimbal mode', 'spaceship_salvage.v_salvage_toggle_gimbal_mode'],
    ['Reset gimbal', 'spaceship_salvage.v_salvage_reset_gimbal'],
    ['Decrease spacing', 'spaceship_salvage.v_salvage_decrease_beam_spacing'],
    ['Increase spacing', 'spaceship_salvage.v_salvage_increase_beam_spacing'],
    ['Spacing axis', 'spaceship_salvage.v_salvage_toggle_beam_spacing_axis'],
  ],
};

async function setup(page: Page, hold = false) {
  const state = { requests: [] as unknown[], telemetry: { link: 'live', blocks: { vehicle: 0 },
    vehicle: { name: 'Aurora', speed: 42, hydrogen: .5, power: [true] } } };
  await mockMfd(page, state);
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions:
    [...Object.values(inventory).flat(), ['Main power', 'spaceship_power.v_power_toggle']].map(([label, id]) => ({
      id, label, keys: ['f1'], sendable: true, mode: hold ? 'hold' : 'press', plan: { holdMs: 50 },
    })),
  }] } } }));
  await page.goto('/#mandos');
  return state;
}

test('Ship local pages start at Configuration and persist independently of Combat', async ({ page }) => {
  const state = await setup(page);
  const pages = page.getByRole('navigation', { name: 'Ship MFD pages', exact: true });
  await expect(page.getByRole('heading', { name: 'Configuration', exact: true })).toBeVisible();
  await pages.getByRole('button', { name: 'Mining', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Mining', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Mining', exact: true })).toBeVisible();
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Combat', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Combat', exact: true })).toBeVisible();
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Controls', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Mining', exact: true })).toBeVisible();
  await pages.getByRole('button', { name: 'Salvage', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Salvage', exact: true })).toBeVisible();
  expect(state.requests).toEqual([]);
});

test('local pages expose only approved settings and send their native actions', async ({ page }) => {
  const state = await setup(page);
  const local = page.getByRole('region', { name: 'Ship local MFD', exact: true });
  const expected: unknown[] = [];
  for (const [name, entries] of Object.entries(inventory)) {
    await local.getByRole('navigation').getByRole('button', { name, exact: true }).click();
    for (const [index, [label, id]] of entries.entries()) {
      if (name === 'Salvage' && index === 6) await local.getByRole('button', { name: 'Next settings', exact: true }).click();
      await local.getByRole('button', { name: label, exact: true }).click();
      expected.push({ id, phase: 'tap', confirm: false });
      await expect.poll(() => state.requests).toEqual(expected);
      await page.getByRole('button', { name: 'Dismiss alert', exact: true }).click();
    }
    await expect(local).not.toContainText(/Fire laser|Fracture|Disintegrate|Missile|Countermeasure|Coupled mode|Light amplification/);
    await expect(page.getByRole('region', { name: 'Flight instruments' })).toContainText(/42\s*m\/s/);
    await expect(page.getByRole('region', { name: 'Flight', exact: true })).toContainText('Aurora');
    await expect(page.getByRole('region', { name: 'Emergency', exact: true })).toBeVisible();
  }
});

for (const storage of ['invalid', 'unavailable']) {
  test(`Configuration is usable with ${storage} storage`, async ({ page }) => {
    await page.addInitScript(storage => {
      localStorage.setItem('cg-ship-mfd-page', 'energy');
      if (storage === 'unavailable') {
        const get = Storage.prototype.getItem;
        const set = Storage.prototype.setItem;
        Storage.prototype.getItem = function(key) {
          if (key === 'cg-ship-mfd-page') throw new Error('Storage denied');
          return get.call(this, key);
        };
        Storage.prototype.setItem = function(key, value) {
          if (key === 'cg-ship-mfd-page') throw new Error('Storage denied');
          return set.call(this, key, value);
        };
      }
    }, storage);
    await setup(page);
    await expect(page.getByRole('heading', { name: 'Configuration', exact: true })).toBeVisible();
    await page.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Mining', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Mining', exact: true })).toBeVisible();
  });
}

test('page and secondary navigation release local and permanent holds and cancel emergencies', async ({ page }) => {
  const state = await setup(page, true);
  const local = page.getByRole('region', { name: 'Ship local MFD', exact: true });
  const power = page.getByRole('region', { name: 'Power', exact: true });
  for (const [label, id, change] of [
    ['Gimbals', 'spaceship_weapons.v_weapon_gimbals_state_toggle', () => local.getByRole('navigation').getByRole('button', { name: 'Salvage', exact: true }).dispatchEvent('click')],
    ['Gimbal mode', 'spaceship_salvage.v_salvage_toggle_gimbal_mode', () => local.getByRole('button', { name: 'Next settings', exact: true }).dispatchEvent('click')],
  ] as const) {
    state.requests.length = 0;
    await page.getByRole('button', { name: 'Ejection: lift the cover' }).click();
    await local.getByRole('button', { name: `${label}, While held`, exact: true }).dispatchEvent('pointerdown');
    await power.getByRole('button', { name: 'Main power, While held', exact: true }).dispatchEvent('pointerdown');
    await expect.poll(() => state.requests.length).toBe(2);
    await change();
    await expect.poll(() => state.requests.length).toBe(4);
    for (const action of [id, 'spaceship_power.v_power_toggle']) {
      expect(state.requests).toContainEqual({ id: action, phase: 'down', confirm: false });
      expect(state.requests).toContainEqual({ id: action, phase: 'up', confirm: false });
    }
    await expect(page.getByRole('button', { name: 'Ejection: lift the cover' })).toBeVisible();
  }
});

test('unavailable settings retain their reasons and never send', async ({ page }) => {
  const state = await setup(page);
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions: [
    { id: inventory.Configuration[0][1], label: 'Gimbals', keys: null, sendable: false },
    { id: inventory.Configuration[1][1], label: 'Aim mode', keys: ['mouse1'], sendable: false },
  ].map(action => ({ ...action, mode: 'press', plan: { holdMs: 50 } })) }] } } }));
  await page.reload();
  const local = page.getByRole('region', { name: 'Ship local MFD', exact: true });
  for (const name of ['Gimbals, Unbound', 'Aim mode, Mouse only', 'Staggered fire, Unavailable']) {
    const button = local.getByRole('button', { name, exact: true });
    await expect(button).toBeDisabled();
    await button.dispatchEvent('click');
    await expect(page.getByRole('alert', { name: 'Notice' })).not.toBeEmpty();
  }
  expect(state.requests).toEqual([]);
});

test('a pending down is released when its Ship page disappears before delivery finishes', async ({ page }) => {
  await setup(page, true);
  const phases: string[] = [];
  let finish!: () => void;
  const pending = new Promise<void>(resolve => { finish = resolve; });
  await page.route('**/api/controls/send', async route => {
    const { phase } = route.request().postDataJSON();
    phases.push(phase);
    if (phase === 'down') await pending;
    await route.fulfill({ json: { ok: true } });
  });
  await page.getByRole('button', { name: 'Gimbals, While held', exact: true }).dispatchEvent('pointerdown');
  await expect.poll(() => phases).toEqual(['down']);
  await page.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Mining', exact: true }).click();
  finish();
  await expect.poll(() => phases).toEqual(['down', 'up']);
});

test('changing Flight releases an MFD hold while preserving its selected page and subpage', async ({ page }) => {
  const state = await setup(page, true);
  const local = page.getByRole('region', { name: 'Ship local MFD', exact: true });
  await local.getByRole('navigation').getByRole('button', { name: 'Salvage', exact: true }).click();
  await local.getByRole('button', { name: 'Next settings', exact: true }).click();
  await local.getByRole('button', { name: 'Spacing axis, While held', exact: true }).dispatchEvent('pointerdown');
  const id = 'spaceship_salvage.v_salvage_toggle_beam_spacing_axis';
  await expect.poll(() => state.requests).toEqual([{ id, phase: 'down', confirm: false }]);
  await page.getByRole('tab', { name: 'Assists', exact: true }).dispatchEvent('click');
  await expect.poll(() => state.requests).toEqual([
    { id, phase: 'down', confirm: false }, { id, phase: 'up', confirm: false },
  ]);
  await expect(local.getByRole('heading', { name: 'Salvage', exact: true })).toBeVisible();
  await expect(local.getByRole('button', { name: 'Spacing axis, While held', exact: true })).toBeVisible();
  await expect(local.getByText('2 / 2', { exact: true })).toBeVisible();
});

test.describe('touch pages', () => {
  test.use({ hasTouch: true });
  test('touch page navigation cancels confirmation and preserves standalone industrial modes', async ({ page }) => {
    const state = await setup(page);
    await page.getByRole('button', { name: 'Ejection: lift the cover' }).tap();
    await page.getByRole('navigation', { name: 'Ship MFD pages' }).getByRole('button', { name: 'Mining', exact: true }).tap();
    await expect(page.getByRole('button', { name: 'Ejection: lift the cover' })).toBeVisible();
    await expect(page.getByRole('tablist', { name: 'Mode', exact: true })).toHaveCount(0);
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Now', exact: true }).tap();
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Controls', exact: true }).tap();
    await expect(page.getByRole('heading', { name: 'Mining', exact: true })).toBeVisible();
    expect(state.requests).toEqual([]);
  });
});

test('catalog-localized long labels remain readable beside input delivery feedback', async ({ page }) => {
  await setup(page);
  const labels = ['Cambiar modo de apuntado de armas', 'Alternar disparo escalonado de armas',
    'Cambiar PIP adelantado / atrasado', 'Activar seguimiento de mirada Look Ahead',
    'Alternar modo avanzado del HUD', 'Cambiar modo de gimbals de armas'];
  await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [{ actions:
    inventory.Configuration.map(([, id], index) => ({
      id, label: labels[index], keys: ['f1'], sendable: true, mode: 'press', plan: { holdMs: 50 },
    })),
  }] } } }));
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  const local = page.getByRole('region', { name: 'Ship local MFD', exact: true });
  await local.getByRole('button', { name: labels[0], exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Input sent');
  const bounds = (await page.getByRole('region', { name: 'MFD', exact: true }).boundingBox())!;
  for (const label of labels) {
    const button = local.getByRole('button', { name: label, exact: true });
    const box = (await button.boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(bounds.y + bounds.height);
    const text = button.getByText(label, { exact: true });
    expect(await text.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    expect(await text.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
  }
});

for (const lang of ['en', 'es']) for (const theme of ['RSI', 'Anvil', 'Grey', 'Drake']) {
  test(`local pages fit Edge with unavailable bindings in ${lang}/${theme}`, async ({ page }) => {
    await setup(page);
    await page.route('**/api/controls', route => route.fulfill({ json: { available: true, catalog: { maps: [] } } }));
      await page.route('**/api/settings', route => route.fulfill({ json: { lang, theme } }));
      await page.route('**/api/stream', route => route.fulfill({ contentType: 'text/event-stream',
        body: `event: settings\ndata: ${JSON.stringify({ lang, theme })}\n\n` }));
      await page.reload();
      await page.evaluate(() => document.fonts.ready);
      const local = page.getByRole('region', { name: lang === 'en' ? 'Ship local MFD' : 'MFD local de nave', exact: true });
      const nav = local.getByRole('navigation', { name: lang === 'en' ? 'Ship MFD pages' : 'Páginas del MFD de nave' });
      for (const name of lang === 'en' ? ['Configuration', 'Mining', 'Salvage'] : ['Configuración', 'Minería', 'Chatarreo']) {
        await nav.getByRole('button', { name, exact: true }).click();
        for (let part = 0; part < (name === 'Salvage' || name === 'Chatarreo' ? 2 : 1); part++) {
          if (part) await local.getByRole('button', { name: lang === 'en' ? 'Next settings' : 'Ajustes siguientes' }).click();
          const bounds = (await page.getByRole('region', { name: 'MFD', exact: true }).boundingBox())!;
          for (const button of await local.getByRole('button').all()) {
            const box = (await button.boundingBox())!;
            expect(box.width).toBeGreaterThanOrEqual(48);
            expect(box.height).toBeGreaterThanOrEqual(48);
            expect(box.y + box.height).toBeLessThanOrEqual(bounds.y + bounds.height);
            expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width);
            for (const span of await button.locator('span').all()) {
              if (!(await span.innerText())) continue;
              const metrics = await span.evaluate(el => ({ size: parseFloat(getComputedStyle(el).fontSize),
                width: el.scrollWidth - el.clientWidth, height: el.scrollHeight - el.clientHeight }));
              expect(metrics.size).toBeGreaterThanOrEqual(18);
              expect(metrics.width).toBeLessThanOrEqual(1);
              expect(metrics.height).toBeLessThanOrEqual(1);
            }
          }
        }
      }
  });
}
