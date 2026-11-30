import { test, expect } from '@playwright/test';
import { startDesktop } from './harness';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { inflateRawSync } from 'node:zlib';

function readZip(path: string) {
  const bytes = readFileSync(path);
  const files: Record<string, string> = {};
  let offset = 0;
  while (bytes.readUInt32LE(offset) === 0x04034b50) {
    const size = bytes.readUInt32LE(offset + 18);
    const nameSize = bytes.readUInt16LE(offset + 26);
    const start = offset + 30 + nameSize + bytes.readUInt16LE(offset + 28);
    files[bytes.subarray(offset + 30, offset + 30 + nameSize).toString()] =
      inflateRawSync(bytes.subarray(start, start + size)).toString();
    offset = start + size;
  }
  return files;
}

test('settings reads installation information through restricted IPC', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const settings = desktop.app.windows().find(p => p.url().includes('desktop.html'))!;
    const httpRequests: string[] = [];
    settings.on('request', request => {
      if (/\/api\/(desktop|client-log|diagnostics)(?:\?|$)/.test(request.url())) httpRequests.push(request.url());
    });
    await settings.route('**/api/desktop', route => route.abort());
    await settings.reload();
    await settings.waitForFunction(() => Boolean(window.commandglassApplication));
    expect(await settings.evaluate(() => window.commandglassApplication!.desktopInfo()))
      .toMatchObject({ status: 200, body: { gameDirFound: false, uexConfigured: true } });
    expect(await settings.evaluate(() => typeof (window.commandglassApplication as any).invoke)).toBe('undefined');
    await expect(settings.getByText("Can't find Star Citizen", { exact: true })).toBeVisible();
    expect(httpRequests).toEqual([]);
  } finally { await desktop.close(); }
});

test('native diagnostics saves bounded reports and optional game log, handles cancellation and errors', async () => {
  const desktop = await startDesktop();
  try {
    await expect.poll(() => desktop.app.windows().length).toBe(2);
    const settings = desktop.app.windows().find(p => p.url().includes('desktop.html'))!;
    await settings.waitForFunction(() => Boolean(window.commandglassApplication));
    const directory = await desktop.app.evaluate(() => (globalThis as any).fixtureDirectory as string);
    const output = join(directory, 'report.zip');
    writeFileSync(join(directory, 'Game.log'), 'Temporary game log evidence\n');
    await settings.route('**/api/diagnostics**', route => route.abort());
    await settings.route('**/api/client-log', route => route.abort());
    const choose = async (filePath: string, canceled = false) => desktop.app.evaluate(({ dialog, shell }, args) => {
      dialog.showSaveDialog = async () => ({ canceled: args.canceled, filePath: args.filePath });
      shell.showItemInFolder = () => {};
    }, { filePath, canceled });
    await choose(output, true);
    await settings.getByRole('button', { name: 'Save diagnostic report' }).click();
    await expect(settings.getByRole('status').filter({ hasText: 'Save canceled' })).toBeVisible();
    const initialButton = await settings.getByRole('button', { name: 'Save diagnostic report' }).boundingBox();
    expect(existsSync(output)).toBe(false);
    expect(await settings.evaluate(() => window.commandglassApplication!.clientReport({ kind: 'error', message: 'IPC error evidence', detail: 'x'.repeat(2100) })))
      .toMatchObject({ status: 200 });
    expect(await settings.evaluate(() => window.commandglassApplication!.clientReport({ message: 'x'.repeat(8193) })))
      .toMatchObject({ status: 400 });
    expect(await settings.evaluate(() => window.commandglassApplication!.saveDiagnostics({ gameLog: true, path: 'arbitrary' } as any)))
      .toMatchObject({ status: 400 });
    await choose(output);
    await settings.getByLabel('Include Game.log').uncheck();
    await settings.getByRole('button', { name: 'Save diagnostic report' }).click();
    await expect(settings.getByRole('status').filter({ hasText: 'Report saved' })).toBeVisible();
    const files = readZip(output);
    expect(files['informe.txt']).toContain('IPC error evidence');
    expect(files['informe.txt']).toContain('x'.repeat(2000));
    expect(files['informe.txt']).not.toContain('x'.repeat(2001));
    expect(files['Game.log']).toBeUndefined();
    await settings.getByLabel('Include Game.log').check();
    await settings.getByRole('button', { name: 'Save diagnostic report' }).click();
    await expect(settings.getByRole('status').filter({ hasText: 'Report saved' })).toBeVisible();
    expect(readZip(output)['Game.log']).toContain('Temporary game log evidence');
    const statuses = await settings.evaluate(async () => {
      const results = [];
      for (let i = 0; i < 31; i++) results.push((await window.commandglassApplication!.clientReport({ message: `report ${i}` })).status);
      return results;
    });
    expect(statuses).toContain(429);
    await choose(directory);
    await settings.getByRole('button', { name: 'Save diagnostic report' }).click();
    await expect(settings.getByRole('status').filter({ hasText: 'Could not save diagnostic report' })).toBeVisible();
    expect(await settings.getByRole('button', { name: 'Save diagnostic report' }).boundingBox()).toEqual(initialButton);
    await desktop.app.evaluate(({ dialog }) => { dialog.showSaveDialog = async () => { throw new Error('Dialog unavailable'); }; });
    expect(await settings.evaluate(() => window.commandglassApplication!.saveDiagnostics({ gameLog: false })))
      .toMatchObject({ status: 500 });
    await choose(output);
    await desktop.app.evaluate(() => (globalThis as any).fixtureKill());
    expect(await settings.evaluate(() => window.commandglassApplication!.saveDiagnostics({ gameLog: false })))
      .toMatchObject({ status: 503 });
    await settings.goto('data:text/html,Untrusted');
    expect(await settings.evaluate(() => window.commandglassApplication!.saveDiagnostics({ gameLog: false })))
      .toMatchObject({ status: 403 });
  } finally { await desktop.close(); }
});
