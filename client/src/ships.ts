import type { ApplicationBridge } from '../../shared/application-ipc.ts';

/** Transitional URL mapping for existing ship queries; an IPC failure never retries over HTTP. */
export async function shipRead(url: string, signal?: AbortSignal): Promise<Response | null> {
  let read: ((bridge: ApplicationBridge) => ReturnType<ApplicationBridge['ships']>) | undefined;
  if (url === '/api/hangar') read = bridge => bridge.ships();
  const match = /^\/api\/hangar\/ship\/([^/?]+)$/.exec(url);
  if (match) read = bridge => bridge.shipDetail(decodeURIComponent(match[1]!));
  if (!read) return null;
  const bridge = window.commandglassApplication;
  if (!bridge) return fetch(url, { credentials: 'same-origin', signal });
  signal?.throwIfAborted();
  const pending = read(bridge);
  const result = await new Promise<Awaited<typeof pending>>((resolve, reject) => {
    const abort = () => reject(signal?.reason);
    signal?.addEventListener('abort', abort, { once: true });
    pending.then(resolve, reject).finally(() => signal?.removeEventListener('abort', abort));
  });
  return new Response(JSON.stringify(result.body), { status: result.status, headers: { 'Content-Type': 'application/json' } });
}
