import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { startDesktop } from './harness';

test('Settings consults a Gremlin profile and recovers pending reads without moving the pilot', { tag: '@ipc-lifecycle' }, async () => {
  const desktop = await startDesktop();
  const directory = mkdtempSync(resolve(tmpdir(), 'planner-recovery-'));
  const citizen = resolve(directory, 'flight.xml');
  copyFileSync(resolve('../server/test/fixtures/planner-citizen.xml'), citizen);
  try {
    const page = desktop.app.windows().find(p => p.url().includes('desktop.html'))!;
    const consolePage = desktop.app.windows().find(p => p !== page)!;
    expect(await consolePage.evaluate(() => typeof window.commandglassPlanner)).toBe('undefined');
    await page.getByRole('button', { name: 'Explore bindings' }).click();
    await desktop.app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
    }, resolve('../server/test/fixtures/planner-gremlin.xml'));
    await page.getByRole('button', { name: 'Import Gremlin' }).click();
    await expect(page.getByText(/planner-gremlin\.xml/)).toBeVisible();
    await desktop.app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
    }, citizen);
    await page.getByRole('button', { name: 'Import SC' }).click();
    await page.getByLabel('Gremlin mode').selectOption('Flight');
    await page.getByRole('button', { name: 'Photo: A3', exact: true }).click();
    const detail = page.getByRole('region', { name: 'Assignments' });
    await expect(detail).toContainText('Base');
    await expect(detail.getByRole('heading', { name: 'Boost', exact: true })).toBeVisible();
    await desktop.control('planner-delay');
    await page.getByRole('button', { name: 'Reload' }).click();
    await desktop.control('planner-waiting');
    writeFileSync(citizen, readFileSync(citizen, 'utf8').replace('v_boost', 'updated_boost'));
    await desktop.app.evaluate(() => (globalThis as any).fixtureRestart());
    await expect(page.getByLabel('Gremlin mode')).toHaveValue('Flight');
    await expect(detail.getByRole('heading', { name: 'A3', exact: true })).toBeVisible();
    await expect(detail).toContainText('Base');
    await expect(detail.getByRole('heading', { name: 'updated boost' })).toBeVisible();
    await desktop.app.evaluate(() => (globalThis as any).fixtureLate());
    await expect(detail.getByRole('heading', { name: 'Boost', exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Reload' })).toBeEnabled();
  } finally { await desktop.close(); rmSync(directory, { recursive: true, force: true }); }
});

test('pilot finds an unplaced input across devices and inspects its partial chain in all modes', async () => {
  const desktop = await startDesktop();
  try {
    const page = desktop.app.windows().find(p => p.url().includes('desktop.html'))!;
    await page.getByRole('button', { name: 'Explore bindings' }).click();
    await desktop.app.evaluate(({ dialog }, file) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
    }, resolve('../server/test/fixtures/planner-gremlin.xml'));
    await page.getByRole('button', { name: 'Import Gremlin' }).click();
    await page.getByLabel('Gremlin mode').selectOption({ label: 'All modes' }, { timeout: 3000 });
    await expect(page.getByLabel('Compare +MOD')).toBeDisabled();
    await page.getByRole('button', { name: 'Right', exact: true }).click();
    await page.getByLabel('Search action or input').fill('button 99');
    const detail = page.getByRole('region', { name: 'Assignments' });
    await detail.getByRole('button', { name: /BUTTON 99/ }).click();
    await expect(detail).toContainText('SEM candidate');
    await detail.getByText('Chain and original name').first().click();
    await expect(detail.locator('code').first()).toContainText('unknown');
    const photo = page.locator('.planner-photo img');
    const original = (await photo.boundingBox())!.width;
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect.poll(async () => (await photo.boundingBox())!.width).toBeGreaterThan(original);
    await page.locator('.planner-photo').hover();
    await page.mouse.wheel(0, 120);
    await expect.poll(async () => (await photo.boundingBox())!.width).toBeCloseTo(original, 0);
  } finally { await desktop.close(); }
});
