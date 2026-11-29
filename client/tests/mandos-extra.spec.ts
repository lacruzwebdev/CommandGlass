import { expect, test } from '@playwright/test';
import { controlsFixture, holdId } from './mandos-fixture';

test.use({ viewport: { width: 2560, height: 720 }, hasTouch: true });

for (const mode of ['combate', 'mineria', 'chatarreo', 'social']) {
  test(`saved ${mode} opens Ship and removes every catalogue entry point`, async ({ page }) => {
    await controlsFixture(page);
    await page.addInitScript(mode => localStorage.setItem('cg-mandos', JSON.stringify({ mode })), mode);
    await page.goto('/#mandos');
    await expect(page.getByRole('heading', { name: 'Power', exact: true })).toBeVisible();
    await expect(page.getByRole('tablist', { name: 'Mode', exact: true })).toHaveCount(0);
    await expect(page.getByRole('searchbox')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Search any action|Unbound in Controls/ })).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('cg-mandos')!).mode)).toBe('nave');
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('searchbox')).toHaveCount(0);
  });
}

test('loading and catalogue errors retain the complete Ship console', async ({ page }) => {
  await controlsFixture(page);
  let finish!: () => void;
  const gate = new Promise<void>(resolve => { finish = resolve; });
  await page.route('**/api/controls', async route => {
    await gate;
    await route.fulfill({ status: 503, json: {} });
  });
  await page.goto('/#mandos');
  await expect(page.getByText('Loading controls…', { exact: true })).toBeVisible();
  finish();
  await expect(page.getByRole('alert')).toContainText("Couldn't load");
  await expect(page.getByRole('heading', { name: 'Power', exact: true })).toBeVisible();
});

test('keyboard holds release on keyup, focus loss and navigation; emergency remains guarded', async ({ page }) => {
  const sent = await controlsFixture(page);
  await page.clock.install();
  await page.goto('/#mandos');
  const hold = page.getByRole('button', { name: 'Increase Engines, While held', exact: true });
  await hold.focus();
  await page.keyboard.down('Space');
  await page.keyboard.up('Space');
  await expect.poll(() => sent).toEqual(['down', 'up'].map(phase => ({ id: holdId, phase, confirm: false })));
  await hold.focus();
  await page.keyboard.down('Enter');
  await page.keyboard.press('Tab');
  await page.keyboard.up('Enter');
  await expect.poll(() => sent.map(x => x.phase)).toEqual(['down', 'up', 'down', 'up']);
  const cover = page.getByRole('button', { name: 'Ejection: lift the cover' });
  await cover.click();
  const eject = page.getByRole('button', { name: 'Ejection, Hold 1.5 s', exact: true });
  await eject.focus();
  await page.keyboard.down('Space');
  await page.clock.runFor(1000);
  await page.keyboard.up('Space');
  await page.clock.runFor(600);
  expect(sent).toHaveLength(4);
  await expect(page.getByRole('alert', { name: 'Notice' })).toContainText('Released too early');
  // The open emergency cover deliberately paints above the notice.
  await page.getByRole('button', { name: 'Dismiss alert' }).focus();
  await page.keyboard.press('Enter');
  await eject.focus();
  await page.keyboard.down('Enter');
  await page.clock.runFor(1500);
  await page.keyboard.up('Enter');
  await expect.poll(() => sent.at(-1)).toEqual({ id: 'seat_general.v_eject', phase: 'tap', confirm: true });
});
