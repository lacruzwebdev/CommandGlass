import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import { validCatalogClass } from '../shared/application-ipc.ts';
import type { WorkerRequests } from './worker-requests.ts';

export function registerShipsIpc(requests: WorkerRequests, allowed: (event: IpcMainInvokeEvent) => boolean) {
  for (const operation of ['ships', 'shipNames', 'shipDetail', 'catalogItemName'] as const) {
    ipcMain.handle(`cg:${operation}`, (event, request: unknown) => {
      if (!allowed(event)) return { status: 403, body: { error: 'Not allowed' } };
      const valid = operation === 'ships' || operation === 'shipNames' ? request === undefined : validCatalogClass(request);
      if (!valid) return { status: 400, body: { error: 'Invalid ship request' } };
      return requests.request(operation, request);
    });
  }
}
