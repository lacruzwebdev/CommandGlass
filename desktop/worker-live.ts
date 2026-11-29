import type { LiveFeed, LiveMessage } from '../modules/live/index.ts';

interface Worker {
  postMessage(message: unknown): void;
  on(event: 'message' | 'exit', listener: (...args: any[]) => void): unknown;
  removeListener(event: 'message' | 'exit', listener: (...args: any[]) => void): unknown;
}

/** Retain consumers, never worker state, across generations. Only subscriptions are replayed. */
export class WorkerLive implements LiveFeed {
  private worker: Worker | null = null;
  private ready = false;
  private sequence = 0;
  private listeners = new Map<number, (message: LiveMessage) => void>();
  private disconnect: (() => void) | undefined;
  attach(worker: Worker) {
    this.detach();
    this.worker = worker;
    const message = (m: any) => {
      if (this.worker !== worker) return;
      if (m?.type === 'ready' && !this.ready) {
        this.ready = true;
        for (const id of this.listeners.keys()) this.send({ type: 'live:subscribe', id });
      } else if (m?.type === 'live:message' && this.ready) {
        this.listeners.get(m.id)?.(m.message);
      }
    };
    const exit = () => { if (this.worker === worker) this.detach(); };
    worker.on('message', message);
    worker.on('exit', exit);
    this.disconnect = () => {
      worker.removeListener('message', message);
      worker.removeListener('exit', exit);
    };
  }
  detach() {
    if (!this.worker) return;
    if (this.ready) for (const id of this.listeners.keys()) this.send({ type: 'live:unsubscribe', id });
    this.disconnect?.();
    this.disconnect = undefined;
    this.worker = null;
    this.ready = false;
    for (const listener of this.listeners.values()) listener({ event: 'connection', data: false });
  }
  subscribe(listener: (message: LiveMessage) => void) {
    const id = ++this.sequence;
    this.listeners.set(id, listener);
    if (this.ready) this.send({ type: 'live:subscribe', id });
    else listener({ event: 'connection', data: false });
    return () => {
      if (!this.listeners.delete(id)) return;
      if (this.ready) this.send({ type: 'live:unsubscribe', id });
    };
  }
  private send(message: unknown) {
    try { this.worker?.postMessage(message); } catch { /* exit settles connection state */ }
  }
}
