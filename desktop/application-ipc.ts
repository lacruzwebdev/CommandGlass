import { ipcMain, type IpcMainInvokeEvent, type WebContents } from 'electron';
import type { WorkerRequests } from './worker-requests.ts';
import type { WorkerKeyboard } from './worker-keyboard.ts';
import type { ApplicationOperation } from '../shared/application-ipc.ts';
import { operations, validArguments, validApplicationRequest } from '../shared/application-validation.ts';
import { registerDiagnosticsIpc } from './diagnostics-ipc.ts';

/** Both console and settings use the same broker; only registered top-level windows may call it. */
export function registerApplicationIpc(requests: WorkerRequests, allowed: (event: IpcMainInvokeEvent) => boolean, keyboard: WorkerKeyboard, diagnosticsTitle?: () => string) {
  registerDiagnosticsIpc(requests, allowed, diagnosticsTitle);
  // A renderer can disappear before acknowledging down or sending up. The
  // main process retains its release until up, window destruction or worker
  // exit (where the independent helper releases on EOF instead).
  type Result = Awaited<ReturnType<WorkerRequests['request']>>;
  type Owner = { sender: WebContents; release: () => Promise<Result> };
  const holds = new Map<string, Owner>();
  ipcMain.handle('cg:controlSend', async (e, ...args: unknown[]) => {
    if (!allowed(e)) return { status: 403, body: { error: 'Not allowed' } };
    const message = { operation: 'controlSend' as const, request: args[0] };
    if (args.length !== 1 || !validApplicationRequest(message)) return { status: 400, body: { error: 'Invalid control request' } };
    const { request } = message;
    const { id, phase } = request;
    const disconnected = requests.disconnected;
    if (disconnected.aborted) return indeterminate(503);
    const current = holds.get(id);
    const sender = e.sender;
    if (phase === 'up') {
      if (!current || current.sender !== sender) return { status: 200, body: { ok: true } };
      return current.release();
    }
    if (current) return { status: 409, body: { ok: false, reason: 'busy', message: 'Action already in progress.' } };
    let releasing: Promise<Result> | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const owner = { sender, release };
    function stopWatchingWindow() {
      sender.off('destroyed', cancel);
      sender.off('render-process-gone', cancel);
      sender.off('did-start-navigation', navigate);
    }
    function forget() {
      if (holds.get(id) !== owner) return;
      holds.delete(id);
      clearTimeout(retry);
      stopWatchingWindow();
      disconnected.removeEventListener('abort', forget);
    }
    function release() {
      if (phase === 'tap') return Promise.resolve({ status: 200, body: { ok: true } });
      releasing ??= requests.request('controlSend', { id, phase: 'up' }).then(result => {
        if ((result.body as { ok?: boolean })?.ok) forget();
        else if (holds.get(id) === owner) {
          // An unacknowledged up must not unlock the action for another
          // window. Only retry the idempotent release on this generation.
          releasing = undefined;
          keyboard.release(id);
          clearTimeout(retry);
          retry = setTimeout(cancel, 1000);
        }
        return result.status >= 500 ? indeterminate(result.status) : result;
      });
      return releasing;
    }
    function cancel() {
      if (holds.get(id) !== owner) return;
      stopWatchingWindow();
      keyboard.release(id);
      void release();
    }
    function navigate(_event: Electron.Event, _url: string, inPlace: boolean, mainFrame: boolean) {
      if (mainFrame && !inPlace) cancel();
    }
    holds.set(id, owner);
    disconnected.addEventListener('abort', forget, { once: true });
    if (phase === 'down') {
      sender.once('destroyed', cancel);
      sender.once('render-process-gone', cancel);
      sender.on('did-start-navigation', navigate);
    }
    const result = await requests.request('controlSend', request);
    const delivered = result.status === 200 && (result.body as { ok?: boolean })?.ok === true;
    if (phase === 'tap' || (!delivered && result.status < 500 && !releasing) || disconnected.aborted) forget();
    else if (!delivered && !releasing) cancel();
    if (result.status >= 500) return indeterminate(result.status);
    return result;
  });
  const channels: Partial<Record<ApplicationOperation, string>> = {
    archiveHistory: 'archive-history', archiveSummary: 'archive-summary', archiveYear: 'archive-year',
    telemetryDebug: 'telemetry-debug', desktopInfo: 'desktop-info', clientReport: 'client-report',
  };
  for (const operation of operations) {
    if (operation === 'controlSend' || operation === 'diagnostics') continue;
    ipcMain.handle('cg:' + (channels[operation] ?? operation), (event, ...args: unknown[]) => {
      if (!allowed(event)) return { status: 403, body: { error: 'Not allowed' } };
      if (!validArguments(operation, args)) return { status: 400, body: { error: 'Invalid application request' } };
      return requests.request(operation, args[0]);
    });
  }
}

function indeterminate(status: number) {
  return { status, body: { ok: false, reason: 'indeterminate', message: 'Input delivery was not confirmed.' } };
}
