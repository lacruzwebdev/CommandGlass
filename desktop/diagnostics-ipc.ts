import { app, BrowserWindow, dialog, ipcMain, shell, type IpcMainInvokeEvent } from 'electron';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { validClientReport, validDiagnosticsOptions } from '../shared/diagnostics-ipc.ts';
import type { WorkerRequests } from './worker-requests.ts';

/** Native save owns the destination; renderer supplies only the game-log choice. */
export function registerDiagnosticsIpc(requests: WorkerRequests, allowed: (event: IpcMainInvokeEvent) => boolean,
  title: () => string = () => app.getLocale().startsWith('es') ? 'Guardar informe de diagnóstico' : 'Save diagnostic report') {
  let saving = false;
  ipcMain.handle('cg:desktop-info', e => allowed(e)
    ? requests.request('desktopInfo') : { status: 403, body: { error: 'Not allowed' } });
  ipcMain.handle('cg:client-report', (e, input: unknown) => {
    if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
    if (!validClientReport(input)) return { status: 400, body: { ok: false } };
    return requests.request('clientReport', input);
  });
  ipcMain.handle('cg:save-diagnostics', async (e, input: unknown) => {
    if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
    if (!validDiagnosticsOptions(input)) return { status: 400, body: { error: 'Invalid options' } };
    if (saving) return { status: 409, body: { error: 'Save already in progress' } };
    saving = true;
    try {
      const owner = BrowserWindow.fromWebContents(e.sender)!;
      const chosen = await dialog.showSaveDialog(owner, {
        title: title(),
        defaultPath: join(app.getPath('downloads'), 'CommandGlass-informe.zip'),
        filters: [{ name: 'ZIP', extensions: ['zip'] }],
      });
      if (chosen.canceled || !chosen.filePath) return { status: 200, body: { canceled: true } };
      if (owner.isDestroyed() || !allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
      const result = await requests.request('diagnostics', input);
      if (result.status !== 200) return result;
      const { zip } = result.body as { zip: Uint8Array };
      await writeFile(chosen.filePath, zip);
      shell.showItemInFolder(chosen.filePath);
      return { status: 200, body: { saved: true } };
    } catch {
      return { status: 500, body: { error: 'Could not save diagnostic report' } };
    } finally { saving = false; }
  });
}
