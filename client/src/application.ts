import type { ApplicationBridge } from '../../shared/application-ipc.ts';
import type { TradeRequest } from '../../modules/trade/index.ts';

declare global { interface Window { commandglassApplication?: ApplicationBridge } }

/** HTTP is retained only as the transitional/browser adapter. IPC failures never fall back. */
export async function applicationRead(operation: 'balance' | 'trade' | 'combat', request: TradeRequest = {}, signal?: AbortSignal): Promise<Response> {
  const bridge = window.commandglassApplication;
  if (!bridge) {
    const query = new URLSearchParams();
    if (request.budget) query.set('budget', request.budget);
    if (request.scu !== undefined) query.set('scu', String(request.scu));
    if (request.illegal) query.set('illegal', '1');
    const suffix = operation === 'trade' ? `?${query}` : '';
    return fetch(`/api/${operation}${suffix}`, { credentials: 'same-origin', signal });
  }
  signal?.throwIfAborted();
  const pending = operation === 'balance' ? bridge.balance() : operation === 'combat' ? bridge.combat() : bridge.trade(request);
  const result = await new Promise<Awaited<typeof pending>>((resolve, reject) => {
    const abort = () => reject(signal?.reason);
    signal?.addEventListener('abort', abort, { once: true });
    pending.then(resolve, reject).finally(() => signal?.removeEventListener('abort', abort));
  });
  return new Response(JSON.stringify(result.body), { status: result.status, headers: { 'Content-Type': 'application/json' } });
}
