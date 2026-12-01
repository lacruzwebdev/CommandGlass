import { _electron as electron, expect, test, type ElectronApplication } from '@playwright/test';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

function workerPid(application: ElectronApplication) {
  return application.evaluate(({ app }) => app.getAppMetrics()
    .find(p => p.type === 'Utility' && p.name?.startsWith('CommandGlass'))?.pid);
}

async function settingsWindow(application: ElectronApplication) {
  const url = 'commandglass://app/desktop.html';
  // The hidden migration document also uses the settings URL, but has no application root.
  const findSettings = async () => {
    for (const page of application.windows()) {
      if (page.url() === url && await page.locator('#root').isVisible().catch(() => false)) return page;
    }
  };
  let settings: Awaited<ReturnType<typeof findSettings>>;
  await expect.poll(async () => Boolean(settings = await findSettings()), { timeout: 25_000 }).toBe(true);
  return settings!;
}

function expectNoListener(pid: number) {
  for (const protocol of ['tcp', 'tcpv6']) {
    const sockets = execFileSync('netstat.exe', ['-ano', '-p', protocol], { encoding: 'utf8' });
    // Windows localizes LISTENING; a listener always has an unspecified peer on port zero.
    expect(sockets).not.toMatch(new RegExp(`(?:0\\.0\\.0\\.0|\\[::\\]):0\\s+\\S+\\s+${pid}\\s*$`, 'm'));
  }
}

test('installed worker includes a loadable Windows HID backend', () => {
  const install = resolve('../release/win-unpacked');
  const backend = join(install, 'resources/server/node_modules/node-hid');
  const result = execFileSync(join(install, 'CommandGlass.exe'), [
    '-e', 'console.log(require(process.argv[1]).getHidapiVersion())', backend,
  ], { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, encoding: 'utf8' });
  expect(result.trim()).toMatch(/^\d+\.\d+\.\d+$/);
});

test('packaged Planner consults both profiles offline and keeps independent selections across restarts', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'cg-packaged-planner-'));
  const profile = join(directory, 'profile');
  const game = join(directory, 'LIVE');
  mkdirSync(game);
  writeFileSync(join(game, 'Game.log'), '');
  const launch = () => electron.launch({
    executablePath: resolve('../release/win-unpacked/CommandGlass.exe'),
    args: [`--user-data-dir=${profile}`, '--lang=en-US', '--host-resolver-rules=MAP * ~NOTFOUND'],
    env: { ...process.env, SC_GAME_DIR: game },
  });
  const citizen = resolve('../server/test/fixtures/planner-citizen.xml');
  const gremlin = resolve('../server/test/fixtures/planner-gremlin.xml');
  const updated = join(directory, 'updated.xml');
  let app: ElectronApplication | undefined;
  try {
    app = await launch();
    let page = await settingsWindow(app);
    async function open() {
      await page.evaluate(() => window.commandglassApplication.updatePreferences({ lang: 'en', theme: 'Anvil' }));
      await page.getByRole('button', { name: 'Explore bindings' }).click();
    }
    async function choose(file: string, button: string) {
      await app!.evaluate(({ dialog }, chosen) => {
        dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [chosen] });
      }, file);
      await page.getByRole('button', { name: button, exact: true }).click();
    }
    async function capture(state: string) {
      const output = process.env.CG_EVIDENCE;
      if (!output) return;
      mkdirSync(output, { recursive: true });
      const name = `packaged-planner-${state}`;
      await page.screenshot({ path: join(output, `${name}.png`), animations: 'disabled' });
      const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
      writeFileSync(join(output, `${name}.json`), JSON.stringify({ state, commit: git('rev-parse', 'HEAD'),
        branch: git('branch', '--show-current'), workingTree: git('status', '--porcelain'),
        viewport: await page.evaluate(() => ({ width: innerWidth, height: innerHeight })), theme: 'Anvil', lang: 'en',
        simulated: true, data: 'server/test/fixtures/planner-{citizen,gremlin}.xml', files: [`${name}.png`],
      }, null, 2));
    }
    await open();
    const photo = () => page.locator('.planner-photo img');
    await expect.poll(() => photo().evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(540);
    await expect(page.getByRole('button', { name: 'Photo: A1' })).toBeVisible();
    await capture('clean-map');
    await choose(citizen, 'Import SC');
    await expect(page.getByText(`SC: ${citizen}`, { exact: true })).toBeVisible();
    await app.close();
    app = await launch();
    page = await settingsWindow(app);
    await open();
    await expect(page.getByText(`SC: ${citizen}`, { exact: true })).toBeVisible();
    await choose(gremlin, 'Import Gremlin');
    await page.getByLabel('Gremlin mode').selectOption('Flight');
    const detail = page.getByRole('region', { name: 'Assignments' });
    const controls = page.getByRole('region', { name: 'Controls', exact: true });
    await controls.getByRole('button', { name: /^D1 / }).click();
    await expect(page.getByRole('button', { name: 'Trigger', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await controls.getByRole('button', { name: /^A3 / }).click();
    await expect(detail).toContainText('Inherited from Base');
    await expect(detail).toContainText('Hold');
    await expect(detail).toContainText('Double tap');
    await expect(detail).toContainText('up');
    await expect(detail).toContainText('+MOD');
    await page.getByLabel('Compare +MOD').uncheck();
    await expect(detail).not.toContainText('+MOD');
    await page.getByLabel('Compare +MOD').check();
    await page.getByLabel('Context', { exact: true }).selectOption('Gremlin');
    await expect(detail).toContainText('Local action');
    await expect(detail).toContainText('+MOD');
    await capture('modifier-local');
    await page.getByLabel('Context', { exact: true }).selectOption('');
    await page.getByRole('button', { name: 'Photo: A1' }).click();
    await page.getByRole('button', { name: 'Photo: A3' }).click();
    await expect(detail.getByRole('heading', { name: 'Boost', exact: true })).toBeVisible();
    await page.getByLabel('Context', { exact: true }).selectOption('eva');
    await expect(detail.getByRole('heading', { name: 'eva use' })).toBeVisible();
    await expect(detail.getByRole('heading', { name: 'Boost', exact: true })).toHaveCount(0);
    await page.getByLabel('Context', { exact: true }).selectOption('');
    await detail.getByText('Chain and original name').first().click();
    await expect(detail.locator('code').first()).toContainText('js2_button7');
    await expect(detail.locator('code').first()).toContainText('v_boost');
    await capture('inherited-a3-chain');
    const visible = await page.screenshot({ animations: 'disabled' });
    const png = join(directory, 'selection.png');
    await app.evaluate(({ dialog }, path) => { dialog.showSaveDialog = async () => ({ canceled: false, filePath: path }); }, png);
    await page.getByRole('button', { name: 'PNG' }).click();
    await expect.poll(() => existsSync(png)).toBe(true);
    const exported = readFileSync(png);
    expect(exported.subarray(1, 4).toString()).toBe('PNG');
    expect(exported.readUInt32BE(16)).toBeGreaterThan(600);
    expect(exported.length).toBeGreaterThan(30_000);
    // Compare the actual rendered photo and expanded chain, allowing for the
    // PNG button gaining hover/focus between the screenshot and the export.
    const difference = await app.evaluate(({ nativeImage }, [before, after]) => {
      const pixels = (png: string) => nativeImage.createFromBuffer(Buffer.from(png, 'base64'))
        .resize({ width: 240, height: 150 }).toBitmap();
      const a = pixels(before!), b = pixels(after!);
      return a.reduce((sum, value, i) => sum + Math.abs(value - b[i]!), 0) / a.length;
    }, [visible.toString('base64'), exported.toString('base64')]);
    expect(difference).toBeLessThan(3);
    await page.getByRole('button', { name: 'SEM', exact: true }).click();
    await expect(detail).toContainText('SEM candidate');
    await capture('sem-candidates');
    await page.getByRole('button', { name: 'Right', exact: true }).click();
    await page.getByRole('button', { name: 'Side', exact: true }).click();
    await capture('right-side');
    const controlBounds = () => Promise.all(['Side', 'Import Gremlin', 'Zoom in'].map(name =>
      page.getByRole('button', { name, exact: true }).boundingBox()));
    const beforeAlert = await controlBounds();
    expect(beforeAlert.every(Boolean)).toBe(true);
    await choose(citizen, 'Import Gremlin');
    await expect(page.getByRole('alert')).toContainText('Expected profile XML');
    expect(await controlBounds()).toEqual(beforeAlert);
    await expect(page.getByText(`Gremlin: ${gremlin}`, { exact: true })).toBeVisible();
    await capture('invalid-import');
    await page.getByRole('button', { name: 'Reload' }).click();
    await expect(page.getByRole('alert')).toBeHidden();
    expect(await controlBounds()).toEqual(beforeAlert);
    writeFileSync(updated, readFileSync(citizen, 'utf8').replace('v_boost', 'new_boost'));
    await choose(updated, 'Import SC');
    await page.getByRole('button', { name: 'Left', exact: true }).click();
    await page.getByRole('button', { name: 'Photo: A3' }).click();
    await expect(detail.getByRole('heading', { name: 'new boost' })).toBeVisible();
    writeFileSync(updated, readFileSync(citizen, 'utf8').replace('v_boost', 'latest_boost'));
    await page.getByRole('button', { name: 'Reload' }).click();
    await expect(detail.getByRole('heading', { name: 'latest boost' })).toBeVisible();
    rmSync(updated);
    await page.getByRole('button', { name: 'Reload' }).click();
    await expect(page.getByRole('alert')).toContainText('updated.xml');
    await expect(detail.getByRole('heading', { name: 'latest boost' })).toHaveCount(0);
    await page.getByRole('button', { name: /← Settings/ }).click();
    await expect(page.getByRole('button', { name: 'Explore bindings' })).toBeVisible();
    writeFileSync(updated, readFileSync(citizen, 'utf8').replace('v_boost', 'latest_boost'));
    await app.close();
    app = await launch();
    page = await settingsWindow(app);
    await open();
    await expect(page.getByText(`SC: ${updated}`, { exact: true })).toBeVisible();
    await expect(page.getByText(`Gremlin: ${gremlin}`, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Photo: A3' }).click();
    await expect(page.getByRole('heading', { name: 'Latest boost', exact: true })).toBeVisible();
  } finally {
    try { await app?.close(); } finally { rmSync(directory, { recursive: true, force: true, maxRetries: 5 }); }
  }
});

test('installed layout opens both sandboxed pages and shares preferences without an application listener', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'cg-package-'));
  const game = join(dir, 'LIVE');
  mkdirSync(game);
  writeFileSync(join(game, 'Game.log'), '');
  mkdirSync(join(dir, 'PTU'));
  writeFileSync(join(dir, 'PTU', 'Data.p4k'), '');
  const blocker = createServer();
  await new Promise<void>(resolve => blocker.listen(0, '127.0.0.1', resolve));
  const address = blocker.address();
  if (!address || typeof address === 'string') throw new Error('Expected a reserved port');
  let app;
  try {
    execFileSync(resolve('../node_modules/electron/dist/electron.exe'), [
      resolve('packaged-tests/legacy-profile.cjs'), `--user-data-dir=${join(dir, 'profile')}`,
    ], { timeout: 15_000, env: { ...process.env, LEGACY_PORT: String(address.port) } });
    app = await electron.launch({
      executablePath: resolve('../release/win-unpacked/CommandGlass.exe'),
      args: [`--user-data-dir=${join(dir, 'profile')}`, '--host-resolver-rules=MAP * ~NOTFOUND'],
      env: { ...process.env, PORT: String(address.port), SC_GAME_DIR: game },
    });
    expect(await app.evaluate(({ app }) => app.isPackaged)).toBe(true);
    const settings = await settingsWindow(app);
    await expect(settings.locator('#root')).not.toBeEmpty();
    expect(await settings.evaluate(() => localStorage.getItem('cg-alert-sound'))).toBe('1');
    await expect.poll(() => settings.evaluate(async () => (await window.commandglassApplication.preferences()).body))
      .toEqual({ lang: 'en', theme: 'Grey' });
    expect(await settings.evaluate(async () => (await window.commandglassApplication.historyEvents({ session: 42 })).body))
      .toMatchObject([{ sessionId: 42, summary: 'Pre-upgrade expedition' }]);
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
    await consolePage.getByRole('button', { name: 'Controls', exact: true }).click();
    await expect(consolePage.getByRole('heading', { name: 'Salvage', exact: true })).toBeVisible();
    expect(await consolePage.evaluate(() => JSON.parse(localStorage.getItem('cg-mandos')!))).toEqual({ mode: 'nave' });
    await settings.evaluate(() => window.commandglassApplication.updatePreferences({ theme: 'Anvil' }));
    await expect(consolePage.locator('.app')).toHaveAttribute('data-theme', 'Anvil');
    const output = process.env.CG_EVIDENCE;
    if (output) {
      mkdirSync(output, { recursive: true });
      await expect(settings.locator('.desk')).toHaveAttribute('data-theme', 'Anvil');
      const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
      const metadata = { commit: git('rev-parse', 'HEAD'), branch: git('branch', '--show-current'),
        workingTree: git('status', '--porcelain'), lang: 'en', simulated: true, profile: 'packaged-tests/legacy-profile.cjs' };
      for (const state of ['setup-error', 'configured']) {
        if (state === 'configured') {
          // This is a synthetic configured profile, not verification of a real UEX account.
          writeFileSync(join(dir, 'profile', 'uex-token.json'), JSON.stringify({ token: 'synthetic-profile' }));
          await expect(settings.getByRole('region', { name: 'Displays and touch controls' })).toBeVisible();
        }
        for (const theme of ['Anvil', 'RSI', 'Grey', 'Drake'] as const) {
          await settings.evaluate(theme => window.commandglassApplication.updatePreferences({ theme }), theme);
          await expect(settings.locator('.desk')).toHaveAttribute('data-theme', theme);
          const name = `packaged-settings-${state}-${theme}`;
          await settings.screenshot({ path: join(output, `${name}.png`), animations: 'disabled', fullPage: true });
          writeFileSync(join(output, `${name}.json`), JSON.stringify({ ...metadata, theme, state,
            viewport: await settings.evaluate(() => ({ width: innerWidth, height: innerHeight })), files: [`${name}.png`],
          }, null, 2));
        }
      }
    }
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
    const worker = await workerPid(app);
    expect(worker).toBeTruthy();
    expectNoListener(worker!);
    // A new session schedules a backup import on the running worker. Make that
    // import fail once, then restore the filesystem before the replacement starts.
    const backups = join(game, 'logbackups');
    writeFileSync(backups, 'not a directory');
    writeFileSync(join(game, 'Game.log'), 'BackupNameAttachment="Build(5100) recovery"\n');
    const log = join(dir, 'profile', 'data', 'logs', 'commandglass.log');
    await expect.poll(() => readFileSync(log, 'utf8'), { timeout: 12_000, intervals: [100] }).toContain('ENOTDIR');
    rmSync(backups);
    await expect.poll(async () => {
      const pid = await workerPid(app!);
      return pid !== undefined && pid !== worker;
    }, { timeout: 15_000 }).toBe(true);
    await expect.poll(() => settings.evaluate(() => window.commandglassApplication.balance().then(r => r.status)),
      { timeout: 15_000 }).toBe(200);
    await expect(consolePage.getByRole('heading', { name: 'Salvage', exact: true })).toBeVisible();
    writeFileSync(join(dir, 'profile', 'uex-token.json'), JSON.stringify({ token: 'synthetic-profile' }));
    await consolePage.evaluate(() => { location.hash = 'archivo'; });
    const sessions = consolePage.locator('.archive-layout').getByRole('region', { name: /Recent sessions|Sesiones recientes/ });
    await expect(sessions.getByRole('button').first()).toBeVisible();
    const liveCount = await sessions.getByRole('button').count();
    for (const [channel, count] of [['PTU', 0], ['LIVE', liveCount]] as const) {
      const button = settings.getByRole('button', { name: channel, exact: true });
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(settings.getByText(/Switching to|Cambiando a/)).toHaveCount(0);
      await expect(sessions).toBeVisible();
      await expect(sessions.getByRole('button')).toHaveCount(count);
    }
    const lastWorker = await workerPid(app);
    expect(lastWorker).toBeTruthy();
    const closed = app.waitForEvent('close');
    await app.evaluate(({ app }) => { setImmediate(() => app.quit()); });
    await closed;
    app = undefined;
    expect(readFileSync(log, 'utf8')).toContain(`[desktop] worker stopped pid=${lastWorker}`);
  } finally {
    try { await app?.close(); } finally {
      blocker.close();
      rmSync(dir, { recursive: true, force: true, maxRetries: 5 });
    }
  }
});

test('quitting during a channel switch waits for the retiring worker to shut down', async () => {
  const profile = mkdtempSync(join(tmpdir(), 'cg-channel-quit-'));
  const game = join(profile, 'LIVE');
  mkdirSync(game);
  writeFileSync(join(game, 'Game.log'), '');
  mkdirSync(join(profile, 'PTU'));
  writeFileSync(join(profile, 'PTU', 'Data.p4k'), '');
  mkdirSync(join(profile, 'data'));
  writeFileSync(join(profile, 'data', 'config.json'), JSON.stringify({ gameDir: game }));
  let app;
  try {
    app = await electron.launch({
      executablePath: resolve('../release/win-unpacked/CommandGlass.exe'),
      args: [`--user-data-dir=${profile}`, '--host-resolver-rules=MAP * ~NOTFOUND'],
      env: { ...process.env, SC_GAME_DIR: game },
    });
    const settings = await settingsWindow(app);
    const retiring = await workerPid(app);
    expect(retiring).toBeTruthy();
    expect(await settings.evaluate(() => window.commandglass!.setChannel('PTU'))).toBe(true);
    await app.close();
    app = undefined;
    expect(readFileSync(join(profile, 'data/logs/commandglass.log'), 'utf8'))
      .toContain(`[desktop] worker stopped pid=${retiring}`);
    expect(existsSync(join(profile, 'data-PTU/logs/commandglass.log'))).toBe(false);
  } finally {
    try { await app?.close(); } finally {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
    }
  }
});

test('ordinary packaged startup has no main-process TCP listener', async () => {
  // Playwright's Electron driver opens debugging sockets in main. Start like the installed shortcut.
  const profile = mkdtempSync(join(tmpdir(), 'cg-shortcut-'));
  const game = join(profile, 'LIVE');
  mkdirSync(game);
  writeFileSync(join(game, 'Game.log'), '');
  const child = spawn(resolve('../release/win-unpacked/CommandGlass.exe'), [
    `--user-data-dir=${profile}`, '--host-resolver-rules=MAP * ~NOTFOUND',
  ], { env: { ...process.env, SC_GAME_DIR: game }, stdio: 'ignore' });
  try {
    const log = join(profile, 'logs', 'servidor.log');
    await expect.poll(() => existsSync(log) && readFileSync(log, 'utf8').includes(`[desktop] ready pid=${child.pid} `),
      { timeout: 25_000 }).toBe(true);
    expectNoListener(child.pid!);
  } finally {
    if (child.pid && child.exitCode === null) execFileSync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F']);
    rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
  }
});
