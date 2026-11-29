import { expect, test, type Page } from '@playwright/test';
import { mockMfd } from './fixtures/mfd';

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
  await mockMfd(page, state);
  await page.route('**/api/controls', route => route.fulfill({ json: {
    available: true, catalog: { maps: [{ actions: shortcuts.filter(([label]) => !unavailable || label !== 'Lights').map(([label, id]) => ({
      id, label, keys: unavailable && label === 'Hail target' ? null : ['f1'],
      sendable: !(unavailable && label === 'Quantum'), mode: hold && label === 'Decoys' ? 'hold' : 'press', plan: { holdMs: 50 },
    })) }] },
  } }));
  await page.goto('/#mandos');
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  return state;
}

test('Combat retains twelve permanent game shortcuts after the Ship Systems redesign', async ({ page }) => {
  const state = await setup(page);
  const panel = page.getByRole('complementary', { name: 'Game shortcuts' });
  await expect(panel.getByRole('button')).toHaveCount(12);
  for (const mode of ['Combat']) {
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
  expect(state.requests).toHaveLength(12);
  await expect(page.getByRole('region', { name: 'Ship summary' })).toContainText('ANVL Arrow');
  await expect(page.getByRole('navigation', { name: 'Sections' }).getByRole('button')).toHaveCount(10);
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
});

test('GENERAL presents a row-major 3 by 4 grid with brief captions and keyboard access', async ({ page }) => {
  const state = await setup(page);
  const panel = page.getByRole('complementary', { name: 'Game shortcuts' });
  await expect(panel.getByRole('heading', { name: 'General', exact: true })).toBeVisible();
  const captions = ['VTOL', 'Gear', 'Landing', 'Camera', 'Lights', 'Hail', 'Coupled', 'Quantum', 'Decoys', 'Map', 'mobiGlas', 'Comms'];
  const boxes = [];
  for (const [index, [label]] of shortcuts.entries()) {
    const button = panel.getByRole('button').nth(index);
    await expect(button).toHaveAccessibleName(label);
    await expect(button).toContainText(captions[index]!);
    boxes.push((await button.boundingBox())!);
  }
  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i]!;
    expect(box.width).toBeGreaterThanOrEqual(48);
    expect(box.height).toBeGreaterThanOrEqual(48);
    expect(box.y).toBeCloseTo(boxes[Math.floor(i / 3) * 3]!.y);
    expect(box.x).toBeCloseTo(boxes[i % 3]!.x);
    if (i >= 3) expect(box.y).toBeGreaterThanOrEqual(boxes[i - 3]!.y + boxes[i - 3]!.height);
  }
  const first = panel.getByRole('button').first();
  await first.focus();
  await page.keyboard.press('Tab');
  await expect(panel.getByRole('button').nth(1)).toBeFocused();
  await expect(panel.getByRole('button').nth(1)).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect.poll(() => state.requests.at(-1)).toEqual({ id: shortcuts[1][1], phase: 'tap', confirm: false });
});

for (const theme of ['RSI', 'Anvil', 'Grey', 'Drake']) {
  test(`right grid stays readable in ${theme} across target and smaller viewports`, async ({ page }, testInfo) => {
    await setup(page, true);
    await page.route('**/api/settings', route => route.fulfill({ json: { lang: 'es', theme } }));
    await page.route('**/api/stream', route => route.fulfill({
      contentType: 'text/event-stream', body: `event: settings\ndata: ${JSON.stringify({ lang: 'es', theme })}\n\n`,
    }));
    await page.reload();
    const panel = page.getByRole('complementary', { name: 'Accesos del juego' });
    await expect(panel.getByRole('button').first()).toBeVisible();
    for (const [width, height] of [[2560, 720], [2048, 576], [1707, 480]]) {
      await page.setViewportSize({ width: width!, height: height! });
      const buttons = panel.getByRole('button');
      for (let i = 0; i < 12; i++) {
        const button = buttons.nth(i);
        await button.scrollIntoViewIfNeeded();
        const box = (await button.boundingBox())!;
        expect(box.width).toBeGreaterThanOrEqual(48);
        expect(box.height).toBeGreaterThanOrEqual(48);
        const bounds = (await panel.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(bounds.x);
        expect(box.x + box.width).toBeLessThanOrEqual(bounds.x + bounds.width);
        expect(await button.evaluate(el => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
        if (width === 2560) expect(box.y + box.height).toBeLessThanOrEqual(height!);
      }
      if (width === 2560) await page.screenshot({ path: testInfo.outputPath(`right-${theme}-2560.png`) });
    }
  });
}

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
  await expect(panel.getByText('State unknown', { exact: true })).toHaveCount(3);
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
  await page.getByRole('tab', { name: 'Ship', exact: true }).click();
  await expect.poll(() => state.requests.length).toBe(4);
  expect(state.requests.at(-1)).toEqual({ id: 'spaceship_defensive.v_weapon_countermeasure_decoy_launch', phase: 'up', confirm: false });
  await page.getByRole('tab', { name: 'Combat', exact: true }).click();
  await decoys.dispatchEvent('pointerdown');
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Archive', exact: true }).click();
  await expect.poll(() => state.requests.length).toBe(6);
  expect(state.requests.at(-1)).toEqual({ id: 'spaceship_defensive.v_weapon_countermeasure_decoy_launch', phase: 'up', confirm: false });
});
