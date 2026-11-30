import type { ApplicationOperation, ApplicationResult } from '../shared/application-ipc.ts';
import { unavailable } from '../shared/application-ipc.ts';

interface Worker {
  postMessage(message: unknown): void;
  on(event: 'message' | 'exit', listener: (...args: any[]) => void): unknown;
  removeListener(event: 'message' | 'exit', listener: (...args: any[]) => void): unknown;
}

/** One broker per supervisor. Never replay requests across worker generations. */
export class WorkerRequests {
  private worker: Worker | null = null;
  private lifetime = new AbortController();
  get disconnected() { return this.lifetime.signal; }
  private sequence = 0;
  private pending = new Map<number, (result: ApplicationResult) => void>();
  private timeout: number;
  constructor(timeout = 30_000) { this.timeout = timeout; }
  private message = (message: any) => {
    if (message?.type === 'application:result') this.pending.get(message.id)?.(message.result);
  };
  private exit?: () => void;
  attach(worker: Worker) {
    this.detach();
    this.lifetime = new AbortController();
    this.worker = worker;
    this.exit = () => { if (this.worker === worker) this.detach(); };
    worker.on('message', this.message);
    worker.on('exit', this.exit);
  }
  detach() {
    this.lifetime.abort();
    this.worker?.removeListener('message', this.message);
    if (this.exit) this.worker?.removeListener('exit', this.exit);
    this.worker = null;
    for (const settle of this.pending.values()) settle(unavailable());
  }
  request(operation: ApplicationOperation, request?: unknown): Promise<ApplicationResult> {
    const worker = this.worker;
    if (!worker || this.pending.size >= 256) return Promise.resolve(unavailable());
    return new Promise(resolve => {
      const id = ++this.sequence;
      const timer = setTimeout(() => settle(unavailable()), this.timeout);
      const settle = (result: ApplicationResult) => {
        clearTimeout(timer);
        this.pending.delete(id);
        resolve(result);
      };
      this.pending.set(id, settle);
      try { worker.postMessage({ type: 'application:request', id, operation, request }); }
      catch { settle(unavailable()); }
    });
  }
}
