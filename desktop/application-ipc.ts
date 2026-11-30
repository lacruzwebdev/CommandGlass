import { ipcMain, type IpcMainInvokeEvent } from 'electron';
import type { WorkerRequests } from './worker-requests.ts';
import type { WorkerKeyboard } from './worker-keyboard.ts';
import { validControlRequest, validTradeRequest, validCommodityId, validMarketToken } from '../shared/application-ipc.ts';
import { registerShipsIpc } from './ships-ipc.ts';
import { validArchiveSession, validArchiveYear } from '../shared/archive-ipc.ts';
import { registerDiagnosticsIpc } from './diagnostics-ipc.ts';
import { validContactName, validContactNote } from '../shared/contacts-ipc.ts';
import { validContractsRequest } from '../shared/contracts-ipc.ts';
import { registerHistoryIpc } from './history-ipc.ts';
import { validPreferenceChange } from '../modules/preferences/index.ts';

/** Both console and settings use the same broker; only registered top-level windows may call it. */
export function registerApplicationIpc(requests: WorkerRequests, allowed: (event: IpcMainInvokeEvent) => boolean, keyboard: WorkerKeyboard, diagnosticsTitle?: () => string) {
  registerDiagnosticsIpc(requests, allowed, diagnosticsTitle);
  // A renderer can disappear before acknowledging down or sending up. The
  // main process retains its release until up, window destruction or worker
  // exit (where the independent helper releases on EOF instead).
  const holds = new Map<string, () => void>();
  ipcMain.handle('cg:controlSend', async (e, request: unknown) => {
    if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
    if (!validControlRequest(request)) return { status: 400, body: { error: 'Invalid control request' } };
    const { id, phase } = request;
    let forgetHold = holds.get(id);
    if (phase === 'down') {
      forgetHold?.();
      const { sender } = e;
      const disconnected = requests.disconnected;
      const release = () => {
        if (holds.get(id) !== forget) return;
        forget();
        // Release locally even if the worker is blocked. The ordered up also
        // covers a down still in transit to the helper; KeySender joins both.
        keyboard.release(id);
        void requests.request('controlSend', { id, phase: 'up' });
      };
      function forget() {
        if (holds.get(id) !== forget) return;
        holds.delete(id);
        sender.removeListener('destroyed', release);
        disconnected.removeEventListener('abort', forget);
      }
      forgetHold = forget;
      holds.set(id, forget);
      sender.once('destroyed', release);
      disconnected.addEventListener('abort', forget, { once: true });
    }
    const result = await requests.request('controlSend', request);
    const delivered = result.status === 200 && (result.body as { ok?: boolean })?.ok === true;
    if ((phase === 'up' && delivered) || (phase === 'down' && !delivered)) forgetHold?.();
    if (result.status >= 500) return { status: result.status, body: { ok: false, reason: 'indeterminate', message: 'Input delivery was not confirmed.' } };
    return result;
  });
  for (const operation of ['controlCatalog', 'controlFocus'] as const) {
    ipcMain.handle(`cg:${operation}`, (e, ...args) => {
      if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
      if (args.length) return { status: 400, body: { error: 'Unexpected arguments' } };
      return requests.request(operation);
    });
  }
  for (const operation of ['preferences', 'updatePreferences'] as const) {
    ipcMain.handle(`cg:${operation}`, (e, request: unknown) => {
      if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
      if (operation === 'preferences' ? request !== undefined : !validPreferenceChange(request))
        return { status: 400, body: { error: 'Invalid settings' } };
      return requests.request(operation, request);
    });
  }
  registerShipsIpc(requests, allowed);
  registerHistoryIpc(requests, allowed);
  for (const operation of ['contracts', 'contract', 'blueprints'] as const) {
    ipcMain.handle(`cg:${operation}`, (e, request: unknown) => {
      if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
      if (!validContractsRequest(operation, request)) return { status: 400, body: { error: 'Invalid contracts request' } };
      return requests.request(operation, request);
    });
  }
  ipcMain.handle('cg:combat', (e, request: unknown) => {
    if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
    if (request !== undefined) return { status: 400, body: { error: 'Invalid combat request' } };
    return requests.request('combat');
  });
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
  ipcMain.handle('cg:map', (e, request: unknown) => {
    if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
    if (request !== undefined) return { status: 400, body: { error: 'Invalid map request' } };
    return requests.request('map');
  });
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
