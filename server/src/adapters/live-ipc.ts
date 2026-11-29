import type { LiveFeed } from '../../../modules/live/index.ts';
import type { ApplicationPort } from './application.ts';

/** One worker subscription per renderer cycle; replacement and cancellation are idempotent. */
export function serveLive(port: ApplicationPort & {
  removeListener?(event: 'message', listener: (event: { data: unknown }) => void): unknown;
}, live: LiveFeed) {
  const subscriptions = new Map<number, () => void>();
  let disposed = false;
  const receive = ({ data }: { data: unknown }) => {
    if (disposed) return;
    const m = data as { type?: string; id?: number };
    if (!Number.isSafeInteger(m?.id)) return;
    const id = m.id!;
    if (m.type === 'live:subscribe') {
      subscriptions.get(id)?.();
      subscriptions.set(id, live.subscribe(message => port.postMessage({ type: 'live:message', id, message })));
    } else if (m.type === 'live:unsubscribe') {
      subscriptions.get(id)?.();
      subscriptions.delete(id);
    }
  };
  port.on('message', receive);
  return () => {
    disposed = true;
    port.removeListener?.('message', receive);
    for (const release of subscriptions.values()) release();
    subscriptions.clear();
  };
}
