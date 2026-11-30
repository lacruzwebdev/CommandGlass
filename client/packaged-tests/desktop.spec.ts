import { _electron as electron, expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

test('installed layout opens both sandboxed pages and shares preferences without an application listener', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cg-package-'));
  const game = join(dir, 'LIVE');
  mkdirSync(game);
  writeFileSync(join(game, 'Game.log'), '');
  const blocker = createServer();
  await new Promise<void>(resolve => blocker.listen(0, '127.0.0.1', resolve));
  const address = blocker.address();
  if (!address || typeof address === 'string') throw new Error('Expected a reserved port');
  let app;
  try {
    execFileSync(resolve('../node_modules/electron/dist/electron.exe'), [
      resolve('packaged-tests/legacy-profile.cjs'), `--user-data-dir=${join(dir, 'profile')}`,
    ], { timeout: 15_000 });
    app = await electron.launch({
      executablePath: resolve('../release/win-unpacked/CommandGlass.exe'),
      args: [`--user-data-dir=${join(dir, 'profile')}`, '--host-resolver-rules=MAP * ~NOTFOUND'],
      env: { ...process.env, PORT: String(address.port), SC_GAME_DIR: game },
    });
    expect(await app.evaluate(({ app }) => app.isPackaged)).toBe(true);
    await expect.poll(() => app!.windows().some(page => page.url() === 'commandglass://app/desktop.html'), { timeout: 25_000 }).toBe(true);
    const settings = app.windows().find(page => page.url() === 'commandglass://app/desktop.html')!;
    await expect(settings).toHaveURL('commandglass://app/desktop.html');
    await expect(settings.locator('#root')).not.toBeEmpty();
    expect(await settings.evaluate(() => localStorage.getItem('cg-alert-sound'))).toBe('1');
    await settings.getByLabel(/^(UEX token|Token de UEX)$/i).fill('bad');
    await settings.getByRole('button', { name: /Check and save|Comprobar y guardar/ }).click();
    await expect(settings.getByRole('alert')).toContainText(/letters and numbers|letras y números/);
    const opened = await settings.evaluate(async () => {
      const screens = await window.commandglass!.getScreens();
      return window.commandglass!.toggleScreen(screens!.screens[0]!.id);
    });
    expect(opened).toMatchObject({ ok: true });
    await expect.poll(() => app!.windows().length).toBe(2);
    const consolePage = app.windows().find(p => p !== settings)!;
    await expect(consolePage).toHaveURL('commandglass://app/index.html');
    await settings.evaluate(() => window.commandglassApplication.updatePreferences({ theme: 'Anvil' }));
    await expect(consolePage.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
    for (const page of [settings, consolePage]) {
      const assets = await page.evaluate(async () => {
        await document.fonts.ready;
        return {
          font: [...document.fonts].some(font => font.status === 'loaded'),
          logo: [...document.images].some(img => img.complete && img.naturalWidth > 0),
          node: typeof (globalThis as any).require,
          balance: await window.commandglassApplication.balance(),
        };
      });
      expect(assets).toMatchObject({ font: true, logo: true, node: 'undefined', balance: { status: 200 } });
    }
    const worker = await app.evaluate(({ app }) => app.getAppMetrics().find(p => p.type === 'Utility' && p.name?.startsWith('CommandGlass'))?.pid);
    expect(worker).toBeTruthy();
    const sockets = execFileSync('netstat.exe', ['-ano', '-p', 'tcp'], { encoding: 'utf8' });
    // Windows localizes LISTENING; a TCP listener always has an unspecified peer on port zero.
    expect(sockets).not.toMatch(new RegExp(`(?:0\\.0\\.0\\.0|\\[::\\]):0\\s+\\S+\\s+${worker}\\s*$`, 'm'));
  } finally {
    try { await app?.close(); } finally {
      blocker.close();
      rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
    }
  }
});
