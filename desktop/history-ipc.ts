import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import type { WorkerRequests } from './worker-requests.ts';
import { validHistoryRequest } from '../shared/history-ipc.ts';

export function registerHistoryIpc(requests: WorkerRequests, allowed: (event: IpcMainInvokeEvent) => boolean) {
  for (const operation of ['historySessions', 'historyOverview', 'historyEvents'] as const) {
    ipcMain.handle(`cg:${operation}`, (event, request: unknown) => {
      if (!allowed(event)) return { status: 403, body: { error: 'Not allowed' } };
      if (!validHistoryRequest(operation, request)) return { status: 400, body: { error: 'Invalid history request' } };
      return requests.request(operation, request);
    });
  }
}
