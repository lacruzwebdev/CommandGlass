import type { ControlRequest } from '../../../modules/controls/index.ts';
import { tr } from '../lang.tsx';
import type { ControlsResponse, SendResult } from '../types.ts';

export interface Focus { focused: boolean | null; foreground: string | null; available?: boolean }

export function readControls(operation: 'controlFocus'): Promise<Focus>;
export function readControls(operation: 'controlCatalog'): Promise<ControlsResponse>;
export async function readControls(operation: 'controlFocus' | 'controlCatalog') {
  const bridge = window.commandglassApplication;
  if (bridge) {
    const result = await bridge[operation]();
    if (result.status !== 200) throw new Error('Controls unavailable');
    return result.body as ControlsResponse | Focus;
  }
  const response = await fetch(operation === 'controlFocus' ? '/api/controls/focus' : '/api/controls');
  if (!response.ok) throw new Error('Controls unavailable');
  return response.json();
}

async function deliver(request: ControlRequest): Promise<SendResult> {
  const bridge = window.commandglassApplication;
  const controller = new AbortController();
  let timer: number | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = window.setTimeout(() => { controller.abort(); reject(new Error('Timed out')); }, 8_000);
  });
  try {
    const pending = bridge ? bridge.controlSend(request).then(result => result.body)
      : fetch('/api/controls/send', {
        signal: controller.signal, method: 'POST', credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request),
      }).then(response => response.json());
    const body = await Promise.race([pending, timeout]);
    if (body?.ok === true || (body?.ok === false && body.reason !== 'indeterminate')) return body;
  } catch {
    // Lost acknowledgements must not become successes or trigger retries.
  } finally {
    window.clearTimeout(timer);
  }
  return { ok: false, reason: 'indeterminate', message: tr('Entrega no confirmada.', 'Input delivery was not confirmed.') };
}

// Keep ordering across remounts and duplicate controls for the same action.
const sends = new Map<string, Promise<SendResult>>();
export function send(id: string, phase: ControlRequest['phase'], confirm = false, untilCancelled?: AbortSignal): Promise<SendResult> {
  const previous = sends.get(id);
  const run = (): Promise<SendResult> => untilCancelled?.aborted
    ? Promise.resolve({ ok: false, reason: 'cancelled', message: tr('Entrada cancelada.', 'Input cancelled.') })
    : deliver({ id, phase, confirm });
  const next = previous ? previous.then(run) : run();
  sends.set(id, next);
  void next.then(() => { if (sends.get(id) === next) sends.delete(id); });
  return next;
}
