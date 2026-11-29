import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import type { WorkerRequests } from './worker-requests.ts';
import { validTradeRequest } from '../shared/application-ipc.ts';

/** Both console and settings use the same broker; only registered top-level windows may call it. */
export function registerApplicationIpc(requests: WorkerRequests, allowed: (event: IpcMainInvokeEvent) => boolean) {
  for (const [channel, operation] of [['cg:telemetry', 'telemetry'], ['cg:telemetry-debug', 'telemetryDebug']] as const) {
    ipcMain.handle(channel, e => {
      if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
      return requests.request(operation);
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
