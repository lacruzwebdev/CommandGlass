/** Application live feed. Transport adapters share this projection and one source subscription. */
export { projectLiveState } from './projection.ts';
export interface LiveMessage {
  event: 'state' | 'status' | 'events' | 'alerts' | 'settings' | 'connection';
  data: unknown;
}
export interface LiveFeed {
  subscribe(listener: (message: LiveMessage) => void): () => void;
}
export interface LiveSource<State, Event> {
  state(): State;
  status(): unknown;
  subscribe(events: (events: Event[], state: State) => void, session: (state: State) => void): () => void;
}

export class LiveData<State, Event extends { id: number; ts: string }, Snapshot> implements LiveFeed {
  private listeners = new Set<(message: LiveMessage) => void>();
  private release: (() => void) | undefined;
  private recent: Event[] = [];
  private disposed = false;
  private deps;
  constructor(deps: {
    source: LiveSource<State, Event>;
    project(state: State): Snapshot;
    localize(event: Event): Event;
    alerts(events: Event[]): unknown[];
    settings(): unknown;
    now(): number;
    heartbeat(callback: () => void): () => void;
  }) { this.deps = deps; }

  snapshot(): Snapshot { return this.deps.project(this.deps.source.state()); }
  subscribe(listener: (message: LiveMessage) => void): () => void {
    if (this.disposed) return () => {};
    if (!this.release) {
      const stopSource = this.deps.source.subscribe((raw, state) => {
        const events = raw.map(this.deps.localize);
        this.recent = [...this.recent, ...events].slice(-300);
        this.publish({ event: 'events', data: events });
        this.publish({ event: 'state', data: this.deps.project(state) });
        // Catch-up/history must never become a recent notification.
        const fresh = events.filter(e => this.deps.now() - Date.parse(e.ts) < 120_000);
        const alerts = fresh.length ? this.deps.alerts(fresh) : [];
        if (alerts.length) this.publish({ event: 'alerts', data: alerts });
      }, state => {
        this.recent = [];
        this.publish({ event: 'state', data: this.deps.project(state) });
      });
      const stopHeartbeat = this.deps.heartbeat(() =>
        this.publish({ event: 'status', data: this.deps.source.status() }));
      this.release = () => { stopSource(); stopHeartbeat(); };
    }
    this.listeners.add(listener);
    listener({ event: 'state', data: this.snapshot() });
    listener({ event: 'status', data: this.deps.source.status() });
    listener({ event: 'events', data: this.recent.map(this.deps.localize) });
    // Notices are transient, not replayed on reconnect or when opening another window.
    listener({ event: 'alerts', data: [] });
    listener({ event: 'settings', data: this.deps.settings() });
    listener({ event: 'connection', data: true });
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      this.listeners.delete(listener);
      if (!this.listeners.size) {
        this.release?.();
        this.release = undefined;
        this.recent = [];
      }
    };
  }
  refresh() {
    this.publish({ event: 'state', data: this.snapshot() });
    this.publish({ event: 'settings', data: this.deps.settings() });
  }
  private publish(message: LiveMessage) {
    for (const listener of this.listeners) listener(message);
  }
  dispose() {
    this.disposed = true;
    this.release?.();
    this.release = undefined;
    this.listeners.clear();
    this.recent = [];
  }
}
