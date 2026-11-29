import { expect, test } from '@playwright/test';
import { controlsFixture } from './mandos-fixture';

test('Ship shortcuts retain native delivery, keyboard access and independent Combat navigation', async ({ page }) => {
  const sent = await controlsFixture(page);
  await page.goto('/#mandos');
  const systems = page.getByRole('region', { name: 'Ship Systems', exact: true });
  for (const [label, id] of [['Headlights · No reading', 'lights_controller.v_lights'], ['Light amplification · No reading', 'seat_general.v_light_amplification_toggle']]) {
    const button = systems.getByRole('button', { name: label, exact: true });
    await button.focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => sent.at(-1)).toEqual({ id, phase: 'tap', confirm: false });
  }
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Combat', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Combat', exact: true })).toBeVisible();
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('button', { name: 'Controls', exact: true }).click();
  await expect(systems).toBeVisible();
});
