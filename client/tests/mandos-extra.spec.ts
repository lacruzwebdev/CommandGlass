import { expect, test } from '@playwright/test';
import { extraFixture, tractorLabel, extraHoldId, extraActions } from './mandos-extra-fixture';
import { controlsFixture } from './mandos-fixture';
import { setPreferences } from './edge-fixture';

test.use({ viewport: { width: 2560, height: 720 }, hasTouch: true, reducedMotion: 'reduce' });

test('Mining, Salvage and Social retain readable actions without overlapping targets', async ({ page }, info) => {
  await extraFixture(page);
  await page.goto('/#mandos');
  for (const [mode, label] of [
    ['Mining', 'mining use permanent modifier'],
    ['Salvage', tractorLabel], ['Social', 'emote cs forward'],
  ]) {
    await page.getByRole('tab', { name: new RegExp(`^${mode}`) }).tap();
    const text = page.getByText(label, { exact: true });
    await expect(text).toHaveCSS('font-size', '20px');
    const boxes = [];
    for (const button of await page.getByRole('button').filter({ visible: true }).all()) {
      await expect(button).toBeInViewport({ ratio: 1 });
      const box = (await button.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(48);
      expect(box.height).toBeGreaterThanOrEqual(48);
      expect(await button.evaluate(el => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      boxes.push(box);
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      expect(a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1 || a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1).toBe(true);
    }
    await expect(page.getByText('Game ready', { exact: true })).toHaveCSS('font-size', '18px');
    await info.attach(mode, { body: await page.screenshot({ path: info.outputPath(`${mode}.png`) }), contentType: 'image/png' });
  }
});

test('representative actions in all three modes send only to the simulated API', async ({ page }) => {
  const sent = await extraFixture(page);
  await page.goto('/#mandos');
  for (const [mode, label, id] of [
    ['Mining', 'toggle mining laser fire', 'spaceship_mining.v_toggle_mining_laser_fire'],
    ['Salvage', 'salvage toggle fire right', 'spaceship_salvage.v_salvage_toggle_fire_right'],
    ['Social', 'emote salute', 'player_emotes.emote_salute'],
  ]) {
    await page.getByRole('tab', { name: new RegExp(`^${mode}`) }).tap();
    await page.getByRole('button', { name: label, exact: true }).tap();
    await expect.poll(() => sent.at(-1)).toEqual({ id, phase: 'tap', confirm: false });
  }
  expect(sent).toHaveLength(3);
});

test('unbound controls explain their state and the missing-key search remains usable', async ({ page }) => {
  await controlsFixture(page, extraActions.map(action =>
    action.id === 'spaceship_mining.v_toggle_mining_laser_fire'
      ? { ...action, keys: null, keyLabels: [], sendable: false } : action));
  await page.goto('/#mandos');
  await page.getByRole('tab', { name: 'Mining', exact: true }).tap();
  const missing = page.getByRole('button', { name: /^No keyboard key in your profile:/ });
  await expect(missing).toHaveCSS('font-size', '18px');
  await expect(missing).toBeInViewport({ ratio: 1 });
  await missing.tap();
  const unbound = page.getByRole('region', { name: 'Search action', exact: true }).getByRole('button', { name: 'toggle mining laser fire, Unbound', exact: true });
  await unbound.tap();
  await expect(page.getByRole('status')).toContainText('no key in your profile');
  await page.getByRole('button', { name: 'Dismiss message' }).tap();
  await page.getByRole('button', { name: 'Close', exact: true }).tap();
});

test('catalogue errors and unavailable sending remain readable across modes', async ({ page }) => {
  await extraFixture(page);
  await page.route('**/api/controls', route => route.fulfill({ json: { available: false, catalog: null, error: 'Control profile unavailable. Load a keyboard profile in the game.' } }));
  await page.goto('/#mandos');
  for (const mode of ['Mining', 'Salvage', 'Social']) {
    await page.getByRole('tab', { name: new RegExp(`^${mode}`) }).tap();
    await expect(page.getByRole('alert')).toHaveCSS('font-size', '18px');
    await expect(page.getByText('Sending unavailable', { exact: true })).toHaveCSS('font-size', '18px');
  }
  await page.getByRole('button', { name: 'Search any action' }).tap();
  await expect(page.getByText('Nothing matches your search.', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Close', exact: true }).tap();
});

test('Spanish overlays retain the chosen manufacturer theme and keyboard close', async ({ page }) => {
  await extraFixture(page);
  await page.goto('/');
  await setPreferences(page, { theme: 'Anvil', lang: 'es' });
  await page.getByRole('navigation').getByRole('button', { name: 'Mandos', exact: true }).tap();
  for (const mode of ['Minería', 'Chatarreo', 'Social']) {
    await page.getByRole('tab', { name: mode, exact: true }).tap();
    await page.getByRole('button', { name: 'Buscar cualquier acción' }).tap();
    await expect(page.getByRole('searchbox', { name: 'Buscar acción' })).toBeFocused();
    await page.getByRole('button', { name: 'Sin tecla en Mandos', exact: true }).tap();
    await expect(page.getByText('No falta ninguna tecla: todo Mandos funciona con tu perfil.', { exact: true })).toBeVisible();
    await page.keyboard.press('Escape');
  }
  await page.getByRole('button', { name: 'Emergencia: levantar la tapa' }).tap();
  await expect(page.getByRole('button', { name: 'Cerrar la tapa' })).toHaveCSS('font-size', '20px');
  await page.keyboard.press('Escape');
  await page.getByRole('navigation').getByRole('button', { name: 'Ahora', exact: true }).tap();
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
});

test('shorter stress viewports keep search closing and global navigation accessible', async ({ page }, info) => {
  await extraFixture(page);
  for (const viewport of [{ width: 2048, height: 576 }, { width: 1707, height: 480 }]) {
    await page.setViewportSize(viewport);
    await page.goto('/#mandos');
    await page.getByRole('tab', { name: 'Salvage', exact: true }).tap();
    await page.getByRole('button', { name: 'Search any action' }).tap();
    const search = page.getByRole('searchbox', { name: 'Search action' });
    await search.fill('expedition');
    await page.getByRole('region', { name: 'Search action', exact: true }).getByRole('button', { name: tractorLabel, exact: true }).tap();
    await page.getByRole('button', { name: 'Close', exact: true }).tap();
    for (const button of await page.getByRole('navigation').getByRole('button').all()) {
      await expect(button).toBeInViewport({ ratio: 1 });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await info.attach(`stress-${viewport.width}`, { body: await page.screenshot({ path: info.outputPath(`stress-${viewport.width}.png`) }), contentType: 'image/png' });
  }
});

test('searching an emergency action preserves its hold-to-confirm contract', async ({ page }) => {
  const sent = await extraFixture(page);
  await page.clock.install();
  await page.goto('/#mandos');
  await page.getByRole('button', { name: 'Search any action' }).tap();
  await page.getByRole('searchbox', { name: 'Search action' }).fill('eject');
  const eject = page.getByRole('button', { name: 'eject, Hold 1.5 s', exact: true });
  await eject.tap();
  expect(sent).toHaveLength(0);
  await eject.dispatchEvent('pointerdown');
  await page.clock.runFor(1500);
  await eject.dispatchEvent('pointerup');
  await expect.poll(() => sent).toEqual([{ id: 'seat_general.v_eject', phase: 'tap', confirm: true }]);
});

test('loading controls is explicit until the catalogue arrives', async ({ page }) => {
  await extraFixture(page);
  let resume!: () => void;
  const gate = new Promise<void>(resolve => { resume = resolve; });
  await page.route('**/api/controls', async route => { await gate; await route.fallback(); });
  await page.goto('/#mandos');
  await expect(page.getByText('Loading controls…', { exact: true })).toHaveCSS('font-size', '18px');
  resume();
  await expect(page.getByText('Loading controls…', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'ATC', exact: true })).toBeVisible();
});

test('send failures remain readable and dismissible without covering actions', async ({ page }, info) => {
  await extraFixture(page);
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await page.route('**/api/controls/send', route => route.fulfill({ json: {
    ok: false, reason: 'focus', message: 'Game not focused. Return to Star Citizen before sending another action.',
  } }));
  await page.goto('/#mandos');
  await page.getByRole('tab', { name: 'Salvage', exact: true }).tap();
  await page.getByRole('button', { name: 'salvage toggle fire left', exact: true }).tap();
  const status = page.getByRole('status');
  await expect(status).toContainText('Game not focused.');
  await expect(status).toHaveCSS('font-size', '20px');
  const dismiss = page.getByRole('button', { name: 'Dismiss message', exact: true });
  await expect(dismiss).toBeInViewport({ ratio: 1 });
  expect((await dismiss.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  const notice = (await status.boundingBox())!;
  await page.getByRole('button', { name: 'salvage focus all heads', exact: true }).scrollIntoViewIfNeeded();
  const action = (await page.getByRole('button', { name: 'salvage focus all heads', exact: true }).boundingBox())!;
  expect(action.x + action.width <= notice.x || notice.x + notice.width <= action.x
    || action.y + action.height <= notice.y || notice.y + notice.height <= action.y).toBe(true);
  await expect(page.getByRole('button', { name: 'Emergency: lift the cover' })).toBeInViewport({ ratio: 1 });
  await info.attach('feedback', { body: await page.screenshot({ path: info.outputPath('feedback.png') }), contentType: 'image/png' });
  await dismiss.tap();
  await expect(status).toHaveCount(0);
});

test('keyboard hold and confirmation release on keyup, blur, cancellation and overlay changes', async ({ page }) => {
  const sent = await extraFixture(page);
  await page.clock.install();
  await page.goto('/#mandos');
  await expect(page.getByText('Game ready', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Mining', exact: true }).tap();
  const hold = page.getByRole('button', { name: 'pc pit miningmode actions, While held', exact: true });
  await hold.focus();
  await page.keyboard.down('Space');
  await expect.poll(() => sent.at(-1)).toEqual({ id: extraHoldId, phase: 'down', confirm: false });
  await page.keyboard.up('Space');
  await expect.poll(() => sent.map(x => x.phase)).toEqual(['down', 'up']);
  await page.keyboard.down('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.up('Enter');
  await expect.poll(() => sent.map(x => x.phase)).toEqual(['down', 'up', 'down', 'up']);
  await hold.dispatchEvent('pointerdown');
  await page.getByRole('button', { name: 'Search any action' }).tap();
  await expect.poll(() => sent.slice(-2).map(x => x.phase)).toEqual(['down', 'up']);
  await page.keyboard.press('Escape');
  await page.getByRole('tab', { name: 'Mining', exact: true }).tap();
  const cargo = page.getByRole('button', { name: 'jettison volatile cargo, Hold 1.5 s', exact: true });
  await cargo.focus();
  const before = sent.length;
  await page.keyboard.down('Space');
  await page.clock.runFor(1000);
  await page.keyboard.up('Space');
  await page.clock.runFor(600);
  expect(sent).toHaveLength(before);
  await expect(page.getByRole('status')).toContainText('Released too early');
  await page.keyboard.down('Enter');
  await page.clock.runFor(1500);
  await page.keyboard.up('Enter');
  await expect.poll(() => sent.at(-1)).toEqual({ id: 'spaceship_mining.v_jettison_volatile_cargo', phase: 'tap', confirm: true });
  expect(sent).toHaveLength(before + 1);
});

test('keyboard opens, searches and closes overlays with focus returned to the opener', async ({ page }) => {
  await extraFixture(page);
  await page.goto('/#mandos');
  const opener = page.getByRole('button', { name: 'Search any action' });
  await opener.focus();
  await page.keyboard.press('Enter');
  const search = page.getByRole('searchbox', { name: 'Search action' });
  await expect(search).toBeFocused();
  await page.keyboard.type('expedition');
  await expect(page.getByRole('button', { name: tractorLabel, exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(search).toHaveCount(0);
  await expect(opener).toBeFocused();
  await page.getByRole('tab', { name: 'Mining', exact: true }).click();
  const cover = page.getByRole('button', { name: 'Emergency: lift the cover' });
  await cover.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Close the cover' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(cover).toBeFocused();
});

test('search and emergency surfaces keep large controls, long results and independent scrolling', async ({ page }, info) => {
  const sent = await extraFixture(page);
  await page.goto('/#mandos');
  await page.getByRole('button', { name: 'Search any action' }).tap();
  const search = page.getByRole('searchbox', { name: 'Search action' });
  await expect(search).toHaveCSS('font-size', '20px');
  expect((await search.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  await search.fill('expedition');
  const result = page.getByRole('button', { name: tractorLabel, exact: true });
  await expect(result).toBeInViewport({ ratio: 1 });
  await expect(result.getByText(tractorLabel)).toHaveCSS('font-size', '20px');
  await result.tap();
  await expect.poll(() => sent.at(-1)?.id).toBe('spaceship_salvage.tractor_beam_vehicle_increase_distance');
  await search.fill('does not exist');
  await expect(page.getByText('Nothing matches your search.', { exact: true })).toHaveCSS('font-size', '18px');
  await search.fill('');
  await page.getByRole('button', { name: 'weapon countermeasure decoy burst increase', exact: true }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: 'Close', exact: true })).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'Show keys', exact: true }).tap();
  await expect(page.getByText('K', { exact: true }).first()).toHaveCSS('font-size', '18px');
  const heldResult = page.getByRole('region', { name: 'Search action', exact: true }).getByRole('button', { name: 'weapon countermeasure noise launch, While held', exact: true });
  await heldResult.scrollIntoViewIfNeeded();
  expect(await heldResult.evaluate(el => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  await info.attach('search', { body: await page.screenshot({ path: info.outputPath('search.png') }), contentType: 'image/png' });
  await page.getByRole('button', { name: 'Close', exact: true }).tap();
  await page.getByRole('tab', { name: 'Mining', exact: true }).tap();
  await page.getByRole('button', { name: 'Emergency: lift the cover' }).tap();
  await expect(page.getByText('Cover lifted.', { exact: false })).toHaveCSS('font-size', '18px');
  await expect(page.getByRole('button', { name: 'Close the cover', exact: true })).toHaveCSS('font-size', '20px');
  for (const button of await page.getByRole('region', { name: 'Emergency', exact: true }).getByRole('button').all()) {
    await expect(button).toBeInViewport({ ratio: 1 });
    expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(48);
  }
  await info.attach('emergency', { body: await page.screenshot({ path: info.outputPath('emergency.png') }), contentType: 'image/png' });
});
