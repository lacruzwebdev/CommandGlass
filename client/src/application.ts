import type { ApplicationBridge, ApplicationResult } from '../../shared/application-ipc.ts';

declare global { interface Window { commandglassApplication: ApplicationBridge } }

export async function applicationBody<T>(pending: Promise<ApplicationResult>): Promise<T> {
  const result = await pending;
  if (result.status >= 400) throw new Error((result.body as { error?: string })?.error ?? String(result.status));
  return result.body as T;
}

/** Cancel the consumer's wait; a late reply cannot replace its next selection. */
export function untilAborted<T>(pending: Promise<T>, signal: AbortSignal): Promise<T> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    pending.then(resolve, reject).finally(() => signal.removeEventListener('abort', abort));
  });
}
