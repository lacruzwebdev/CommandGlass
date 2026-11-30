import { BrowserWindow } from 'electron';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { settingsUrl } from './app-origin.ts';

/** Chromium keys localStorage by origin. Use inert documents without preloads
 * to copy only CommandGlass preferences. Neither document requests a URL. */
export async function migrateStorage(profile: string, data: string) {
  const marker = join(profile, 'packaged-origin-v1');
  if (existsSync(marker) || !existsSync(join(profile, 'Local Storage'))) return;
  let port = 8777;
  try {
    const config = JSON.parse(readFileSync(join(data, 'config.json'), 'utf8'));
    if (Number.isInteger(config.port) && config.port > 0 && config.port <= 65535) port = config.port;
  } catch { /* default legacy installation */ }
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } });
  const blank = 'data:text/html,<meta charset=utf-8>';
  try {
    await win.loadURL(blank, { baseURLForDataURL: `http://localhost:${port}/` });
    const values = await win.webContents.executeJavaScript(`Object.fromEntries(
      ['cg-lang', 'cg-theme', 'cg-pending-preferences', 'cg-alert-sound', 'cg-mandos', 'cg-ship-mfd-page']
        .map(key => [key, localStorage.getItem(key)]).filter(([, value]) => value !== null))`);
    await win.loadURL(blank, { baseURLForDataURL: settingsUrl });
    await win.webContents.executeJavaScript(`for (const [key, value] of Object.entries(${JSON.stringify(values)})) {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    }`);
    win.webContents.session.flushStorageData();
    writeFileSync(marker, '1');
  } finally {
    win.destroy();
  }
}
