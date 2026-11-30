import type { Delivery, Keyboard, SendPlan } from '../../../modules/controls/index.ts';
import type { ApplicationPort } from './application.ts';
import { getLang } from '../i18n.ts';

export type KeyboardCommand =
  | { method: 'foreground' }
  | { method: 'down'; id: string; keys: string[] }
  | { method: 'up'; id: string }
  | { method: 'tap'; keys: string[]; plan: SendPlan };

/** Worker-to-supervisor only. Renderers never receive this resolved-key interface. */
export function workerKeyboard(port: ApplicationPort): Keyboard {
  const pending = new Map<number, (value: unknown) => void>();
  let sequence = 0;
  port.on('message', ({ data }) => {
    const m = data as { type?: string; id: number; value?: unknown };
    if (m?.type === 'keyboard:result') pending.get(m.id)?.(m.value);
  });
  function request<T>(command: KeyboardCommand): Promise<T> {
    const id = ++sequence;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { pending.delete(id); reject(new Error('Keyboard acknowledgement timed out')); }, 8_000);
      pending.set(id, value => { clearTimeout(timer); pending.delete(id); resolve(value as T); });
      port.postMessage({ type: 'keyboard:request', id, command, lang: getLang() });
    });
  }
  return {
    available: process.platform === 'win32',
    foreground: () => request<string | null>({ method: 'foreground' }).catch(() => null),
    tap: (keys, plan) => request<Delivery>({ method: 'tap', keys, plan }),
    down: (id, keys) => request<Delivery>({ method: 'down', id, keys }),
    up: id => request<Delivery>({ method: 'up', id }),
  };
}
