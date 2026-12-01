import { BrowserWindow, dialog, ipcMain, type IpcMainInvokeEvent } from 'electron';
import { writeFile } from 'node:fs/promises';
import type { WorkerRequests } from './worker-requests.ts';

export function registerPlannerIpc(requests: WorkerRequests, allowed: (event: IpcMainInvokeEvent) => boolean) {
  const denied = { status: 403, body: { error: 'Not allowed' } };
  ipcMain.handle('cg:planner-read', (e, ...args) =>
    allowed(e) && !args.length ? requests.request('planner') : denied);
  ipcMain.handle('cg:planner-choose', async (e, kind, ...args) => {
    if (!allowed(e) || args.length || (kind !== 'citizen' && kind !== 'gremlin')) return denied;
    const owner = BrowserWindow.fromWebContents(e.sender)!;
    const lifetime = requests.disconnected;
    const file = await dialog.showOpenDialog(owner, {
      properties: ['openFile'], filters: [{ name: kind === 'citizen' ? 'Star Citizen XML' : 'Joystick Gremlin XML', extensions: ['xml'] }],
    });
    if (file.canceled) return { status: 204, body: null };
    if (owner.isDestroyed() || !allowed(e) || lifetime.aborted) return denied;
    return requests.request('planner', { kind, path: file.filePaths[0] });
  });
  ipcMain.handle('cg:planner-export', async (e, ...args) => {
    if (!allowed(e) || args.length) return denied;
    const owner = BrowserWindow.fromWebContents(e.sender)!;
    const image = await e.sender.capturePage();
    if (owner.isDestroyed() || !allowed(e)) return denied;
    const file = await dialog.showSaveDialog(owner, {
      defaultPath: 'CommandGlass-Planner.png', filters: [{ name: 'PNG', extensions: ['png'] }],
    });
    if (file.canceled || !file.filePath) return { status: 204, body: null };
    if (owner.isDestroyed() || !allowed(e) || !/\.png$/i.test(file.filePath)) return denied;
    await writeFile(file.filePath, image.toPNG());
    return { status: 200, body: null };
  });
}
