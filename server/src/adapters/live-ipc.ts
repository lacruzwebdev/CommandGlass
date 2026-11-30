import type { LiveFeed } from '../../../modules/live/index.ts';
import type { ApplicationPort } from './application.ts';

/** One worker subscription per renderer cycle; replacement and cancellation are idempotent. */
export function serveLive(port: ApplicationPort & {
  removeListener?(event: 'message', listener: (event: { data: unknown }) => void): unknown;
}, live: LiveFeed) {
  const subscriptions = new Map<number, { since: string; release: () => void }>();
  let disposed = false;
  const receive = ({ data }: { data: unknown }) => {
    if (disposed) return;
    const m = data as { type?: string; id?: number };
    if (!Number.isSafeInteger(m?.id)) return;
    const id = m.id!;
    if (m.type === 'live:subscribe') {
      subscriptions.get(id)?.release();
      subscriptions.set(id, { since: new Date().toISOString(), release: live.subscribe(message => port.postMessage({ type: 'live:message', id, message })) });
    } else if (m.type === 'live:unsubscribe') {
      subscriptions.get(id)?.release();
      subscriptions.delete(id);
    }
  };
  port.on('message', receive);
  return {
    devices: () => [...subscriptions.values()].map(({ since }) => ({ agent: 'CommandGlass', since })),
    dispose() {
      disposed = true;
      port.removeListener?.('message', receive);
      for (const subscription of subscriptions.values()) subscription.release();
      subscriptions.clear();
    },
  };
}
