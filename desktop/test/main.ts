import { app, BrowserWindow, ipcMain, utilityProcess } from 'electron';
import { join } from 'node:path';
import { WorkerRequests } from '../worker-requests.ts';
import { registerApplicationIpc } from '../application-ipc.ts';

// Test-only composition: real Electron windows, preloads and isolated worker.
// Simulation controls exist only in this entry point, never in the renderer bridge.
const directory = process.env.CG_DESKTOP_DIRECTORY;
if (!directory) throw new Error('Desktop fixture requires CG_DESKTOP_DIRECTORY');
app.setPath('userData', join(directory, 'user'));
app.whenReady().then(async () => {
  // Exercise launch returning before fixture initialization on fast/loaded hosts.
  const delay = Number(process.env.CG_DESKTOP_BOOT_DELAY_MS ?? 0);
  if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
  boot();
});
function boot() {
  for (const [channel, value] of Object.entries({
    'cg:get-update': null, 'cg:get-screens': { screens: [], max: 3 },
    'cg:get-open-at-login': false, 'cg:get-channels': { current: 'LIVE', available: ['LIVE'] },
    'cg:can-launch-telemetry': false,
  })) ipcMain.handle(channel, () => value);
  const spawnWorker = () => utilityProcess.fork(join(import.meta.dirname, 'worker.mjs'), [], {
    env: { ...process.env, CG_DATA_DIR: directory, CG_SHARED_DIR: directory, CG_LOCALE: 'en' },
    stdio: 'pipe',
  });
  let worker = spawnWorker();
  worker.stdout?.on('data', data => process.stdout.write(data));
  worker.stderr?.on('data', data => process.stderr.write(data));
  const requests = new WorkerRequests();
  requests.attach(worker);
  let origin = '';
  registerApplicationIpc(requests, e =>
    e.senderFrame === e.sender.mainFrame && e.senderFrame.url.startsWith(`${origin}/`)
    && BrowserWindow.fromWebContents(e.sender) !== null);
  let sequence = 0;
  const controls = new Map<number, () => void>();
  Object.assign(globalThis, {
    fixtureDirectory: directory,
    fixtureControl: (args: unknown) => new Promise<void>(resolve => {
      const id = ++sequence;
      controls.set(id, resolve);
      worker.postMessage({ type: 'fixture', id, args });
    }),
    fixtureKill: () => worker.kill(),
    fixtureRestart: async () => {
      requests.detach();
      await new Promise<void>(resolve => { worker.once('exit', () => resolve()); worker.kill(); });
      worker = spawnWorker();
      requests.attach(worker);
      await new Promise<void>(resolve => worker.on('message', async message => {
        if (message.type !== 'ready') return;
        origin = `http://127.0.0.1:${message.port}`;
        for (const window of BrowserWindow.getAllWindows()) {
          const url = new URL(window.webContents.getURL());
          await window.loadURL(origin + url.pathname + url.hash);
        }
        resolve();
      }));
    },
  });
  worker.on('message', async message => {
    if (message.type === 'fixture:done') {
      controls.get(message.id)?.();
      controls.delete(message.id);
    }
    if (message.type !== 'ready') return;
    origin = `http://127.0.0.1:${message.port}`;
    for (const [path, preload] of [['/', 'screen-preload.cjs'], ['/escritorio', 'preload.cjs']]) {
      const window = new BrowserWindow({
        width: 1920, height: 1080, show: true,
        webPreferences: {
          preload: join(import.meta.dirname, '..', 'dist', preload!),
          sandbox: true, contextIsolation: true, nodeIntegration: false,
        },
      });
      await window.loadURL(origin + path);
    }
  });
  app.on('before-quit', () => { requests.detach(); worker.kill(); });
}
