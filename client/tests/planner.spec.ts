import { expect, test } from '@playwright/test';
import type { PlannerRow } from '../../modules/planner/consult';
import type { PlannerSnapshot } from '../../shared/planner-ipc';

function input(number: number, values: Partial<PlannerRow>): PlannerRow {
  return { key: `example/button/${number}`, deviceId: 'example', device: 'VKB L SEM', kind: 'button', number,
    mode: 'Base', sourceMode: 'Base', layer: 'normal', side: 'L', zone: 'unplaced', locationSource: 'unplaced',
    semCandidate: true, gesture: [], direction: '', output: '', action: '', actionLabel: '', context: '',
    state: 'empty', hint: '', trace: [], ...values };
}
const snapshot: PlannerSnapshot = {
  paths: { gremlin: 'controls.xml' }, errors: {}, modes: [{ name: 'Base', modifier: false }, { name: 'Modifier', modifier: true }],
  rows: [
    input(3, { side: 'SEM', zone: 'b1', locationSource: 'profile-label', semCandidate: false, state: 'resolved',
      context: 'eva', action: 'v_space_brake', actionLabel: 'Freno espacial' }),
    input(81, {}),
    input(82, { state: 'disabled', output: 'Desactivada: map-to-vjoy' }),
    input(99, { mode: 'Modifier', layer: 'modifier', state: 'unresolved-game-action', context: 'Ratón', output: 'Ratón: movimiento' }),
    input(83, { mode: 'Modifier', layer: 'modifier', state: 'unresolved-game-action', context: 'Teclado',
      output: 'F4', gesture: [{ kind: 'macro' }] }),
  ],
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript(data => {
    window.commandglassPlanner = {
      read: async () => ({ status: 200, body: data }),
      choose: async () => ({ status: 400, body: { error: 'Expected profile XML' } }),
      exportPng: async () => ({ status: 204, body: null }),
    };
  }, snapshot);
  await page.goto('/desktop.html');
  await page.getByRole('button', { name: 'Explore bindings' }).click();
});

test('opening a combined input reveals the SEM control that owns the displayed action', async ({ page }) => {
  await page.getByLabel('Search action or input').fill('Space brake');
  await page.getByRole('button', { name: /BUTTON 3 .*B1/ }).click();
  await expect(page.getByRole('button', { name: 'SEM', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('heading', { name: 'Space brake' })).toBeVisible();
  await page.getByRole('button', { name: 'Angled' }).click();
  await page.getByRole('button', { name: '← Profile inputs' }).click();
  await page.getByRole('button', { name: /BUTTON 3 .*B1/ }).click();
  await expect(page.getByRole('button', { name: 'Angled' })).toHaveAttribute('aria-pressed', 'true');
});

test('manual context survives selecting a mode with no matches', async ({ page }) => {
  const context = page.getByLabel('Context', { exact: true });
  await context.selectOption('eva');
  await page.getByLabel('Gremlin mode').selectOption('Modifier');
  await expect(context).toHaveValue('eva');
  await expect(page.getByText('No matching actions.')).toBeVisible();
  await context.selectOption({ label: 'Mouse' });
  await page.getByLabel('Search action or input').fill('button 99');
  await page.getByRole('button', { name: /BUTTON 99/ }).click();
  await expect(page.getByRole('article')).toContainText('· Mouse');
  await context.selectOption({ label: 'Keyboard' });
  await page.getByLabel('Search action or input').fill('button 83');
  await page.getByRole('button', { name: /BUTTON 83/ }).click();
  await expect(page.getByRole('article')).toContainText('Macro · Keyboard');
});

test('disabled chains remain inspectable without counting as pending', async ({ page }) => {
  await page.getByLabel('Compare +MOD').uncheck();
  await page.getByLabel('Search action or input').fill('button 82');
  await page.getByRole('button', { name: /BUTTON 82/ }).click();
  await expect(page.getByRole('article')).toContainText('Disabled');
  await expect(page.locator('footer')).toContainText('1 chains · 0 pending');
});

test('empty physical inputs can be opened without inventing assignments', async ({ page }) => {
  await page.getByLabel('Search action or input').fill('button 81');
  await page.getByRole('button', { name: /BUTTON 81/ }).click();
  await expect(page.getByRole('heading', { name: 'BUTTON 81' })).toBeVisible();
  await expect(page.getByText('No matching actions.')).toBeVisible();
  await expect(page.locator('footer')).toContainText('0 chains · 0 pending');
});

test('import error appears and clears without moving the pilot’s controls', async ({ page }) => {
  const controls = ['Import Gremlin', 'Photo: A1', 'Zoom in'].map(name => page.getByRole('button', { name, exact: true }));
  for (const control of controls) await expect(control).toBeVisible();
  const bounds = () => Promise.all(controls.map(c => c.boundingBox()));
  const before = await bounds();
  await controls[0]!.click();
  await expect(page.getByRole('alert')).toContainText('Expected profile XML');
  expect(await bounds()).toEqual(before);
  await page.getByRole('button', { name: 'Reload' }).click();
  await expect(page.getByRole('alert')).toBeHidden();
  expect(await bounds()).toEqual(before);
});
