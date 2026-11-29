import { expect, test } from '@playwright/test';
import { controlsFixture, holdId } from './mandos-fixture';
import { checkShipGeometry } from './fixtures/ship-geometry';

test.use({ viewport: { width: 2560, height: 720 }, hasTouch: true });

test('Ship preserves touch targets, tap delivery and hold release across navigation', async ({ page }) => {
  const sent = await controlsFixture(page);
  await page.goto('/#mandos');
  await page.evaluate(() => document.fonts.ready);
  await checkShipGeometry(page);
  await page.getByRole('button', { name: 'ATC', exact: true }).tap();
  await expect.poll(() => sent.at(-1)).toEqual({ id: 'spaceship_movement.v_atc_request', phase: 'tap', confirm: false });
  const hold = page.getByRole('button', { name: 'Increase Engines, While held', exact: true });
  for (const cancel of ['pointerup', 'pointercancel', 'section']) {
    await hold.dispatchEvent('pointerdown');
    await expect.poll(() => sent.at(-1)?.phase).toBe('down');
    if (cancel === 'section') await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Now', exact: true }).click();
    else await hold.dispatchEvent(cancel);
    await expect.poll(() => sent.slice(-2)).toEqual(['down', 'up'].map(phase => ({ id: holdId, phase, confirm: false })));
  }
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Controls', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Power', exact: true })).toBeVisible();
});

for (const response of [{ focused: false, available: true }, { focused: true, available: false }, { focused: null, available: true }]) {
  test(`loss of game readiness releases held actions: ${JSON.stringify(response)}`, async ({ page }) => {
    const sent = await controlsFixture(page);
    await page.goto('/#mandos');
    await expect(page.getByRole('img', { name: 'Game ready' })).toBeVisible();
    await page.getByRole('button', { name: 'Increase Engines, While held', exact: true }).dispatchEvent('pointerdown');
    await expect.poll(() => sent.at(-1)?.phase).toBe('down');
    await page.route('**/api/controls/focus', route => route.fulfill({ json: response }));
    await expect.poll(() => sent).toEqual(['down', 'up'].map(phase => ({ id: holdId, phase, confirm: false })));
  });
}
