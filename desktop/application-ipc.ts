import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import type { WorkerRequests } from './worker-requests.ts';
import { validTradeRequest } from '../shared/application-ipc.ts';
import { validArchiveSession, validArchiveYear } from '../shared/archive-ipc.ts';
import { validContactName, validContactNote } from '../shared/contacts-ipc.ts';

/** Both console and settings use the same broker; only registered top-level windows may call it. */
export function registerApplicationIpc(requests: WorkerRequests, allowed: (event: IpcMainInvokeEvent) => boolean) {
  ipcMain.handle('cg:archive-history', e => {
    if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
    return requests.request('archiveHistory');
  });
  ipcMain.handle('cg:archive-summary', (e, id: unknown) => {
    if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
    if (!validArchiveSession(id)) return { status: 400, body: { error: 'Invalid session' } };
    return requests.request('archiveSummary', id);
  });
  ipcMain.handle('cg:archive-year', (e, year: unknown) => {
    if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
    if (!validArchiveYear(year)) return { status: 400, body: { error: 'Invalid year' } };
    return requests.request('archiveYear', year);
  });
  for (const operation of ['contacts', 'contact', 'contactNote'] as const) {
    ipcMain.handle(`cg:${operation}`, (e, request: unknown) => {
      if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
      const valid = operation === 'contacts' ? request === undefined
        : operation === 'contact' ? validContactName(request) : validContactNote(request);
      if (!valid) return { status: 400, body: { error: 'Invalid contacts request' } };
      return requests.request(operation, request);
    });
  }
  ipcMain.handle('cg:balance', e => {
    if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
    return requests.request('balance');
  });
  ipcMain.handle('cg:trade', (e, request: unknown) => {
    if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
    if (!validTradeRequest(request)) return { status: 400, body: { error: 'Invalid trade request' } };
    return requests.request('trade', request);
  });
}
