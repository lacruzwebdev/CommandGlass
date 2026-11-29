import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import type { WorkerRequests } from './worker-requests.ts';
import { validTradeRequest, validCommodityId, validMarketToken } from '../shared/application-ipc.ts';
import { validContactName, validContactNote } from '../shared/contacts-ipc.ts';

/** Both console and settings use the same broker; only registered top-level windows may call it. */
export function registerApplicationIpc(requests: WorkerRequests, allowed: (event: IpcMainInvokeEvent) => boolean) {
  ipcMain.handle('cg:economy', e => {
    if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
    return requests.request('economy');
  });
  ipcMain.handle('cg:commodity', (e, id: unknown) => {
    if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
    if (!validCommodityId(id)) return { status: 400, body: { error: 'Invalid commodity' } };
    return requests.request('commodity', id);
  });
  ipcMain.handle('cg:marketToken', (e, token: unknown) => {
    if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
    if (!validMarketToken(token)) return { status: 400, body: { error: 'Invalid token' } };
    return requests.request('marketToken', token);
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
