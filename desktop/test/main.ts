import { consoleUrl, settingsUrl, isApplicationPage } from '../app-origin.ts';
import { servePackagedAssets } from '../app-protocol.ts';
import { app, BrowserWindow, ipcMain, utilityProcess } from 'electron';
import { once } from 'node:events';
import { join } from 'node:path';
import { WorkerRequests } from '../worker-requests.ts';
import { registerApplicationIpc } from '../application-ipc.ts';
import { registerPlannerIpc } from '../planner-ipc.ts';
import { WorkerLive } from '../worker-live.ts';
import { registerLiveIpc } from '../live-ipc.ts';
import { WorkerKeyboard } from '../worker-keyboard.ts';
import { simulatedKeyboard } from './controls.ts';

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
  const requests = new WorkerRequests();
  const keyboard = new WorkerKeyboard();
  const live = new WorkerLive();
  servePackagedAssets(process.env.CG_CLIENT_DIST!);
  let opened = false;
  let late: (() => void) | undefined;
  registerLiveIpc(live, e =>
    e.senderFrame === e.sender.mainFrame && isApplicationPage(e.senderFrame.url)
    && BrowserWindow.fromWebContents(e.sender) !== null);
  registerApplicationIpc(requests, e =>
    e.senderFrame === e.sender.mainFrame && isApplicationPage(e.senderFrame.url)
    && BrowserWindow.fromWebContents(e.sender) !== null, keyboard);
  let sequence = 0;
  registerPlannerIpc(requests, e => e.senderFrame === e.sender.mainFrame && e.senderFrame.url === settingsUrl);
  const controls = new Map<number, () => void>();
  let lastLiveMessage: Record<string, unknown> | undefined;
  let deferredResult: unknown;
  let worker = launch();
  Object.assign(globalThis, {
    fixtureDirectory: directory,
    fixtureWorkerRequest: requests.request.bind(requests),
    fixtureControl: (args: unknown) => new Promise<void>(resolve => {
      const id = ++sequence;
      controls.set(id, resolve);
      worker.postMessage({ type: 'fixture', id, args });
    }),
    fixtureKill: () => worker.kill(),
    fixtureRestart: async (pauseBeforeLaunch = false) => {
      const old = worker;
      const callbacks = old.listeners('message');
      const captured = lastLiveMessage;
      const retired = deferredResult;
      late = () => {
        for (const callback of callbacks) callback({ ...captured, message: { event: 'state', data: 'retired' } });
        if (retired) for (const callback of callbacks) callback(retired);
      };
      const exited = once(old, 'exit');
      old.kill();
      await exited;
      if (pauseBeforeLaunch) await new Promise<void>(resolve => {
        Object.assign(globalThis, { fixtureResumeRestart: resolve });
      });
      worker = launch();
      await new Promise<void>(resolve => {
        const ready = (m: any) => {
          if (m.type === 'ready') { worker.removeListener('message', ready); resolve(); }
        };
        worker.on('message', ready);
      });
    },
    fixtureLate: () => late?.(),
  });
  function launch() {
    const child = utilityProcess.fork(join(import.meta.dirname, 'worker.mjs'), [], {
      env: { ...process.env, CG_DATA_DIR: directory, CG_SHARED_DIR: directory, CG_LOCALE: 'en' },
      stdio: 'pipe',
    });
    child.stdout?.on('data', data => process.stdout.write(data));
    child.stderr?.on('data', data => process.stderr.write(data));
    requests.attach(child);
    keyboard.attach(child, simulatedKeyboard(directory!));
    live.attach(child);
    child.on('message', async message => {
      if (message.type === 'fixture:retired-reply') deferredResult = message.result;
      if (message.type === 'live:message') lastLiveMessage = message;
      if (message.type === 'fixture:done') {
        controls.get(message.id)?.();
        controls.delete(message.id);
      }
      if (message.type !== 'ready') return;
      if (opened) return;
      opened = true;
      for (const [path, preload] of [[consoleUrl, 'screen-preload.cjs'], [settingsUrl, 'preload.cjs']]) {
        const window = new BrowserWindow({
          width: 1920, height: 1080, show: true,
          webPreferences: {
            preload: join(import.meta.dirname, '..', 'dist', preload!),
            sandbox: true, contextIsolation: true, nodeIntegration: false,
          },
        });
        await window.loadURL(path!);
      }
    });
    return child;
  }
  app.on('before-quit', event => {
    requests.detach();
    live.detach();
    worker.kill();
    const released = keyboard.stop();
    if (released) { event.preventDefault(); void released.then(() => app.quit()); }
  });
}
