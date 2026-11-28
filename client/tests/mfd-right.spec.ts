import { expect, test, type Page } from '@playwright/test';

const shortcuts = [
  ['VTOL', 'spaceship_movement.v_vtol_toggle'],
  ['Landing gear', 'spaceship_movement.v_toggle_landing_system'],
  ['Request landing', 'spaceship_movement.v_atc_request'],
  ['External camera', 'player.thirdperson'],
  ['Lights', 'lights_controller.v_lights'],
  ['Hail target', 'spaceship_target_hailing.v_target_hail'],
  ['Coupled mode', 'spaceship_movement.v_ifcs_vector_decoupling_toggle'],
  ['Quantum', 'spaceship_quantum.v_toggle_qdrive_engagement'],
  ['Decoys', 'spaceship_defensive.v_weapon_countermeasure_decoy_launch'],
  ['Game map', 'spaceship_hud.v_starmap'],
  ['mobiGlas', 'spaceship_hud.mobiglas'],
  ['Game communications', 'default.toggle_chat'],
] as const;

async function setup(page: Page, unavailable = false, hold = false) {
  const state = {
    requests: [] as unknown[], error: '', focused: true, failed: false,
    telemetry: { link: 'live', blocks: { vehicle: 0 }, vehicle: {
      name: 'Arrow', className: 'ANVL Arrow', speed: 123, hydrogen: .75,
      power: [], gear: 3, vtol: 1, ifcs: [true, true, true],
    } as { name: string; className: string; speed: number; hydrogen: number; power: boolean[]; gear?: number; vtol?: number; ifcs: boolean[] } | null },
  };
  await page.setViewportSize({ width: 2560, height: 720 });
  await page.addInitScript(() => localStorage.setItem('cg-mandos', JSON.stringify({ mode: 'nave', auto: false })));
  await page.route('**/api/**', route => route.fulfill({ json: {} }));
  await page.route('**/api/settings', route => route.fulfill({ json: { lang: 'en', theme: 'Anvil' } }));
  await page.route('**/api/stream', route => route.fulfill({ contentType: 'text/event-stream', body: 'retry: 100\nevent: settings\ndata: {"lang":"en","theme":"Anvil"}\n\n' }));
  await page.route('**/api/controls', route => route.fulfill({ json: {
    available: true, catalog: { maps: [{ actions: shortcuts.filter(([label]) => !unavailable || label !== 'Lights').map(([label, id]) => ({
      id, label, keys: unavailable && label === 'Hail target' ? null : ['f1'],
      sendable: !(unavailable && label === 'Quantum'), mode: hold && label === 'Decoys' ? 'hold' : 'press', plan: { holdMs: 50 },
    })) }] },
  } }));
  await page.route('**/api/controls/focus', route => route.fulfill({ json: { focused: state.focused } }));
  await page.route('**/api/controls/send', route => {
    state.requests.push(route.request().postDataJSON());
    return route.fulfill({ json: state.error ? { ok: false, message: state.error } : { ok: true } });
  });
  await page.route('**/api/telemetry', route => state.failed ? route.abort() : route.fulfill({ json: state.telemetry }));
  await page.goto('/#mandos');
  return state;
}

test('twelve permanent game shortcuts send catalog actions in Ship and Combat', async ({ page }) => {
  const state = await setup(page);
  const panel = page.getByRole('complementary', { name: 'Game shortcuts' });
  await expect(panel.getByRole('button')).toHaveCount(12);
  for (const mode of ['Ship', 'Combat']) {
    await page.getByRole('tab', { name: mode, exact: true }).click();
    for (const [label, id] of shortcuts) {
      const button = panel.getByRole('button', { name: label, exact: true });
      await button.click();
      await expect.poll(() => state.requests.at(-1)).toEqual({ id, phase: 'tap', confirm: false });
      const box = (await button.boundingBox())!;
      expect(box.height).toBeGreaterThanOrEqual(48);
      expect(box.y + box.height).toBeLessThanOrEqual(720);
    }
  }
  expect(state.requests).toHaveLength(24);
  await expect(page.getByRole('region', { name: 'Ship summary' })).toContainText('ANVL Arrow');
  await expect(page.getByRole('navigation', { name: 'Sections' }).getByRole('button')).toHaveCount(10);
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
});

test('observed gear and VTOL retain freshness without inventing coupled state or command effects', async ({ page }) => {
  const state = await setup(page);
  const panel = page.getByRole('complementary', { name: 'Game shortcuts' });
  await expect(panel).toContainText('Gear down');
  await expect(panel).toContainText('VTOL retracted');
  await expect(panel).toContainText('State unknown');
  await panel.getByRole('button', { name: 'Landing gear', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Input sent');
  await expect(panel).toContainText('Gear down');
  state.telemetry.blocks.vehicle = 9000;
  await expect(panel.getByText('Outdated', { exact: true })).toHaveCount(2);
  state.failed = true;
  await panel.getByRole('button', { name: 'VTOL', exact: true }).click();
  await expect.poll(() => state.requests.length).toBe(2);
  state.failed = false;
  state.telemetry.blocks.vehicle = 0;
  state.telemetry.vehicle!.gear = 4;
  state.telemetry.vehicle!.vtol = 2;
  await expect(panel).toContainText('Gear raising');
  await expect(panel).toContainText('VTOL deploying');
  await expect(panel.getByText('Outdated', { exact: true })).toHaveCount(0);
  state.telemetry.vehicle = null;
  await expect(panel.getByText('No data', { exact: true })).toHaveCount(2);
  state.telemetry.vehicle = { name: 'Partial', className: '', speed: 0, hydrogen: 0, power: [], ifcs: [false] };
  await expect(page.getByRole('region', { name: 'Ship summary' })).toContainText('Partial');
  await expect(panel.getByText('No data', { exact: true })).toHaveCount(2);
  await expect(panel).toContainText('State unknown');
});

test('missing actions, unbound actions and mouse Quantum keep their positions with reasons', async ({ page }) => {
  const state = await setup(page, true);
  const panel = page.getByRole('complementary', { name: 'Game shortcuts' });
  await expect(panel.getByRole('button')).toHaveCount(12);
  for (const [label, reason] of [['Lights', 'Unavailable'], ['Hail target', 'Unbound'], ['Quantum', 'Mouse only']]) {
    const button = panel.getByRole('button', { name: `${label}, ${reason}`, exact: true });
    await expect(button).toBeDisabled();
    await expect(button).toContainText(reason);
    // aria-disabled retains explanatory interaction, but never sends input.
    await button.dispatchEvent('click');
    await expect(page.getByRole('status')).toBeVisible();
  }
  expect(state.requests).toEqual([]);
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  await expect(panel.getByRole('button', { name: 'Quantum, Mouse only' })).toBeDisabled();
});

test('server focus refusal and failed sends are reported without changing observations', async ({ page }) => {
  const state = await setup(page);
  const panel = page.getByRole('complementary', { name: 'Game shortcuts' });
  state.focused = false;
  state.error = 'Star Citizen is not focused';
  await expect(page.getByText('Game not focused', { exact: true })).toBeVisible();
  await panel.getByRole('button', { name: 'Landing gear', exact: true }).click();
  await expect(page.getByRole('status')).toContainText(state.error);
  await expect(panel).toContainText('Gear down');
  state.error = 'Input could not be sent';
  await panel.getByRole('button', { name: 'VTOL', exact: true }).click();
  await expect(page.getByRole('status')).toContainText(state.error);
  await expect(panel).toContainText('VTOL retracted');
});

test('held Decoys use down/up and release on mode or section navigation', async ({ page }) => {
  const state = await setup(page, false, true);
  const decoys = page.getByRole('complementary', { name: 'Game shortcuts' }).getByRole('button', { name: 'Decoys, While held' });
  await decoys.dispatchEvent('pointerdown');
  await decoys.dispatchEvent('pointerup');
  await expect.poll(() => state.requests).toEqual([
    { id: 'spaceship_defensive.v_weapon_countermeasure_decoy_launch', phase: 'down', confirm: false },
    { id: 'spaceship_defensive.v_weapon_countermeasure_decoy_launch', phase: 'up', confirm: false },
  ]);
  await decoys.dispatchEvent('pointerdown');
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  await expect.poll(() => state.requests.length).toBe(4);
  expect(state.requests.at(-1)).toEqual({ id: 'spaceship_defensive.v_weapon_countermeasure_decoy_launch', phase: 'up', confirm: false });
  await decoys.dispatchEvent('pointerdown');
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Archive', exact: true }).click();
  await expect.poll(() => state.requests.length).toBe(6);
  expect(state.requests.at(-1)).toEqual({ id: 'spaceship_defensive.v_weapon_countermeasure_decoy_launch', phase: 'up', confirm: false });
});
