import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { readCitizen, readGremlin, resolvePlanner } from '../../modules/planner';

const fixture = (kind: string) => readFileSync(`../server/test/fixtures/planner-${kind}.xml`, 'utf8');
function input(number: number, root?: string) {
  const action = root ? `<action-configuration><root-action>${root}</root-action></action-configuration>` : '';
  return `<input><device-id>example</device-id><input-type>button</input-type><input-id>${number}</input-id><mode>Base</mode>${action}</input>`;
}
const gremlin = readGremlin(fixture('gremlin').replace('L-A3.up', 'SEM-B1')
  .replace('</inputs>', `${input(81)}${input(82, 'inactive')}${input(83, 'keyboard')}</inputs>`)
  .replace('</library>', `<action id="unknown" type="map-to-mouse"/>
    <action id="inactive" type="map-to-vjoy"><property><name>activation-mode</name><value>deactivated</value></property></action>
    <action id="keyboard" type="macro"><macro-action type="key"><property><name>scan-code</name><value>62</value></property>
      <property><name>is-pressed</name><value>True</value></property></macro-action></action>
    </library>`));
const citizen = readCitizen(fixture('citizen').replace('v_boost', 'v_space_brake'));
const snapshot = { paths: { gremlin: 'controls.xml' }, errors: {}, rows: resolvePlanner(gremlin, citizen, null), modes: gremlin.modes };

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
