import { expect, test } from '@playwright/test';
import { controlsFixture, holdId, combatHoldId } from './mandos-fixture';
import { snapshot, setPreferences } from './edge-fixture';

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
    await expect(page.getByRole('button', { name: 'Increase Engines, While held', exact: true })).toBeVisible();
    const label = page.getByText(mode === 'Ship' ? 'ATC' : 'Flight Ready', { exact: true });
    expect(await label.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(20);
    expect(await label.evaluate(el => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const text = range.getBoundingClientRect();
      const button = el.closest('button')!.getBoundingClientRect();
      return text.left >= button.left && text.right <= button.right
        && text.top >= button.top && text.bottom <= button.bottom;
    })).toBe(true);
    await expect(page.getByText('Game ready', { exact: true })).toHaveCSS('font-size', '18px');
    await info.attach(mode, { body: await page.screenshot({ path: info.outputPath(`${mode}.png`) }), contentType: 'image/png' });
  }
});

test('tap, hold/release and emergency confirmation preserve the action protocol', async ({ page }) => {
  const sent = await controlsFixture(page);
  await page.clock.install();
  await page.goto('/#mandos');
  await page.getByRole('button', { name: 'ATC', exact: true }).tap();
  await expect.poll(() => sent).toEqual([{ id: 'spaceship_movement.v_atc_request', phase: 'tap', confirm: false }]);
  for (const [mode, name, id] of [['Ship', 'Increase Engines', holdId], ['Combat', 'Increase Weapons', combatHoldId]]) {
    await page.getByRole('tab', { name: new RegExp(`^${mode}`) }).tap();
    const button = page.getByRole('button', { name: `${name}, While held`, exact: true });
    const box = (await button.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await expect.poll(() => sent.at(-1)).toEqual({ id, phase: 'down', confirm: false });
    await page.mouse.up();
    await expect.poll(() => sent.at(-1)).toEqual({ id, phase: 'up', confirm: false });
  }
  await page.getByRole('button', { name: 'Ejection: lift the cover' }).tap();
  const eject = page.getByRole('button', { name: 'Ejection, Hold 1.5 s', exact: true });
  const count = sent.length;
  const energy = page.getByRole('region', { name: 'Energy MFD page' });
  const beforeWarning = await energy.boundingBox();
  await eject.dispatchEvent('pointerdown');
  await page.clock.runFor(1000);
  await eject.dispatchEvent('pointercancel');
  await page.clock.runFor(600);
  expect(sent).toHaveLength(count);
  await expect(page.getByRole('status')).toHaveText('Released too early: nothing was sent.');
  expect(await energy.boundingBox()).toEqual(beforeWarning);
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
  const ping = page.getByRole('button', { name: 'Increase Engines, While held', exact: true });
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
  await page.getByRole('button', { name: 'Increase Engines, While held', exact: true }).dispatchEvent('pointerdown');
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
  await setPreferences(page, { theme: 'Anvil', lang: 'es' });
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
  await expect(page.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
});

test('held actions release on pointer cancellation, mode and section changes', async ({ page }) => {
  const sent = await controlsFixture(page);
  await page.goto('/#mandos');
  // Initial focus resolution is itself a context change that releases held actions.
  await expect(page.getByText('Game ready', { exact: true })).toBeVisible();
  const ping = page.getByRole('button', { name: 'Increase Engines, While held', exact: true });
  await ping.dispatchEvent('pointerdown');
  await expect.poll(() => sent.map(x => x.phase)).toEqual(['down']);
  await ping.dispatchEvent('pointercancel');
  await expect.poll(() => sent.map(x => x.phase)).toEqual(['down', 'up']);
  await ping.dispatchEvent('pointerdown');
  await page.getByRole('tab', { name: 'Combat', exact: true }).tap();
  await expect.poll(() => sent.map(x => [x.id, x.phase])).toEqual([
    [holdId, 'down'], [holdId, 'up'], [holdId, 'down'], [holdId, 'up'],
  ]);
  await page.getByRole('button', { name: 'Increase Weapons, While held', exact: true }).dispatchEvent('pointerdown');
  await page.getByRole('navigation').getByRole('button', { name: 'Now', exact: true }).tap();
  await expect.poll(() => sent.slice(-2).map(x => [x.id, x.phase])).toEqual([[combatHoldId, 'down'], [combatHoldId, 'up']]);
});
