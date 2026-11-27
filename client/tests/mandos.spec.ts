import { expect, test } from '@playwright/test';
import { controlsFixture, longLabel, holdId, combatHoldId } from './mandos-fixture';
import { snapshot } from './edge-fixture';

test.use({ viewport: { width: 2560, height: 720 }, hasTouch: true, reducedMotion: 'reduce' });

test('Ship and Combat show legible actions and separated touch targets', async ({ page }, info) => {
  await controlsFixture(page);
  await page.goto('/#mandos');
  for (const mode of ['Ship', 'Combat']) {
    await page.getByRole('tab', { name: new RegExp(`^${mode}`) }).tap();
    const buttons = page.getByRole('button').filter({ visible: true });
    const boxes = [];
    for (const button of await buttons.all()) {
      await expect(button).toBeInViewport({ ratio: 1 });
      const box = (await button.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(48);
      expect(box.height).toBeGreaterThanOrEqual(48);
      boxes.push(box);
    }
    for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i], b = boxes[j];
      expect(a.x + a.width <= b.x + 1 || b.x + b.width <= a.x + 1 || a.y + a.height <= b.y + 1 || b.y + b.height <= a.y + 1).toBe(true);
    }
    const label = page.getByText(mode === 'Ship' ? longLabel : 'weapon countermeasure decoy burst increase', { exact: true });
    expect(await label.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20);
    expect(await label.evaluate(el => el.scrollHeight <= el.clientHeight + 1 && el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await expect(page.getByText('Game ready', { exact: true })).toHaveCSS('font-size', '18px');
    if (mode === 'Combat') {
      const auto = await page.getByRole('button', { name: 'auto targeting toggle long', exact: true }).boundingBox();
      expect(auto!.width).toBeGreaterThan(600);
    }
    await info.attach(mode, { body: await page.screenshot({ path: info.outputPath(`${mode}.png`) }), contentType: 'image/png' });
  }
});

test('tap, hold/release and emergency confirmation preserve the action protocol', async ({ page }) => {
  const sent = await controlsFixture(page);
  await page.clock.install();
  await page.goto('/#mandos');
  await page.getByRole('button', { name: 'atc request', exact: true }).tap();
  await expect.poll(() => sent).toEqual([{ id: 'spaceship_movement.v_atc_request', phase: 'tap', confirm: false }]);
  for (const [mode, name, id] of [['Ship', 'invoke ping', holdId], ['Combat', 'weapon countermeasure noise launch', combatHoldId]]) {
    await page.getByRole('tab', { name: new RegExp(`^${mode}`) }).tap();
    const button = page.getByRole('button', { name: `${name}, While held`, exact: true });
    const box = (await button.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await expect.poll(() => sent.at(-1)).toEqual({ id, phase: 'down', confirm: false });
    await page.mouse.up();
    await expect.poll(() => sent.at(-1)).toEqual({ id, phase: 'up', confirm: false });
  }
  await page.getByRole('button', { name: 'Emergency: lift the cover' }).tap();
  const eject = page.getByRole('button', { name: 'eject, Hold 1.5 s', exact: true });
  const count = sent.length;
  await eject.dispatchEvent('pointerdown');
  await page.clock.runFor(1000);
  await eject.dispatchEvent('pointercancel');
  await page.clock.runFor(600);
  expect(sent).toHaveLength(count);
  await expect(page.getByRole('status')).toHaveText('Released too early: nothing was sent.');
  await eject.dispatchEvent('pointerdown');
  await page.clock.runFor(1500);
  await expect.poll(() => sent.at(-1)).toEqual({ id: 'seat_general.v_eject', phase: 'tap', confirm: true });
  await eject.dispatchEvent('pointerup');
  expect(sent).toHaveLength(count + 1);
});

test('losing game focus releases a held action even before the finger is lifted', async ({ page }) => {
  const sent = await controlsFixture(page);
  await page.goto('/#mandos');
  await expect(page.getByText('Game ready', { exact: true })).toBeVisible();
  const ping = page.getByRole('button', { name: 'invoke ping, While held', exact: true });
  await ping.dispatchEvent('pointerdown');
  await page.route('**/api/controls/focus', route => route.fulfill({ json: { focused: false, foreground: 'Other window' } }));
  await expect(page.getByText('Game not focused', { exact: true })).toBeVisible();
  await expect.poll(() => sent.map(x => x.phase)).toEqual(['down', 'up']);
  await ping.dispatchEvent('pointerup');
  expect(sent).toHaveLength(2);
});

test('leaving the ship releases held controls and keeps Ship selected', async ({ page }) => {
  const sent = await controlsFixture(page);
  await page.goto('/#mandos');
  await page.getByRole('button', { name: 'invoke ping, While held', exact: true }).dispatchEvent('pointerdown');
  const onFoot = structuredClone(snapshot);
  onFoot.state!.ship = null;
  await page.evaluate(value => window.dispatchEvent(new CustomEvent('fixture-state', { detail: value })), onFoot);
  await expect(page.getByRole('tab', { name: /^On foot/ })).toHaveCount(0);
  await expect(page.getByRole('tab', { name: /^Ship/ })).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => sent.map(x => [x.id, x.phase])).toEqual([[holdId, 'down'], [holdId, 'up']]);
});

test('language, manufacturer theme, keyboard focus and the other three modes survive navigation', async ({ page }) => {
  await controlsFixture(page);
  await page.goto('/');
  await page.getByRole('combobox', { name: 'Manufacturer theme' }).selectOption('Anvil');
  await page.getByRole('button', { name: 'ES', exact: true }).tap();
  await page.getByRole('navigation').getByRole('button', { name: 'Mandos', exact: true }).tap();
  for (const mode of ['Combate', 'Minería', 'Chatarreo', 'Social', 'Nave']) {
    const tab = page.getByRole('tab', { name: new RegExp(`^${mode}`) });
    await tab.tap();
    await expect(tab).toHaveAttribute('aria-selected', 'true');
  }
  const combat = page.getByRole('tab', { name: 'Combate', exact: true });
  await page.keyboard.press('Tab');
  await combat.focus();
  await expect(combat).toBeFocused();
  await expect(combat).toHaveCSS('outline-style', 'solid');
  await page.keyboard.press('Enter');
  await expect(combat).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('navigation').getByRole('button', { name: 'Ahora', exact: true }).tap();
  await expect(page.getByRole('combobox', { name: 'Tema de fabricante' })).toHaveValue('Anvil');
});

test('held actions release on pointer cancellation, mode and section changes', async ({ page }) => {
  const sent = await controlsFixture(page);
  await page.goto('/#mandos');
  // Initial focus resolution is itself a context change that releases held actions.
  await expect(page.getByText('Game ready', { exact: true })).toBeVisible();
  const ping = page.getByRole('button', { name: 'invoke ping, While held', exact: true });
  await ping.dispatchEvent('pointerdown');
  await expect.poll(() => sent.map(x => x.phase)).toEqual(['down']);
  await ping.dispatchEvent('pointercancel');
  await expect.poll(() => sent.map(x => x.phase)).toEqual(['down', 'up']);
  await ping.dispatchEvent('pointerdown');
  await page.getByRole('tab', { name: 'Combat', exact: true }).tap();
  await expect.poll(() => sent.map(x => [x.id, x.phase])).toEqual([
    [holdId, 'down'], [holdId, 'up'], [holdId, 'down'], [holdId, 'up'],
  ]);
  await page.getByRole('button', { name: 'weapon countermeasure noise launch, While held', exact: true }).dispatchEvent('pointerdown');
  await page.getByRole('navigation').getByRole('button', { name: 'Now', exact: true }).tap();
  await expect.poll(() => sent.slice(-2).map(x => [x.id, x.phase])).toEqual([[combatHoldId, 'down'], [combatHoldId, 'up']]);
});
