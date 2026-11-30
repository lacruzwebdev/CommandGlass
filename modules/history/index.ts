/** History reads share the existing ingestion store; no transport or persistence ownership. */
export interface HistoryQuery {
  session?: number | 'current';
  beforeId?: number;
  limit?: number;
  minImportance?: number;
  categories?: string[];
  search?: string;
  mention?: string;
}
export interface HistoryStore<Session, Event, Overview> {
  sessions(limit: number): Session[];
  events(query: Omit<HistoryQuery, 'session'> & { sessionId?: number }): Event[];
  overview(): Overview;
}

export class History<Session = unknown, Event = unknown, Overview = unknown> {
  private store;
  private currentSession;
  constructor(store: HistoryStore<Session, Event, Overview>, currentSession: () => number | null) {
    this.store = store;
    this.currentSession = currentSession;
  }
  sessions(limit = 50): Session[] { return this.store.sessions(Math.max(1, Math.min(limit, 500))); }
  overview(): Overview { return this.store.overview(); }
  events(query: HistoryQuery = {}): Event[] {
    const { session, ...filters } = query;
    const sessionId = session === 'current' ? this.currentSession() : session;
    // No active session is not permission to silently query all historical sessions.
    if (sessionId === null) return [];
    return this.store.events({ ...filters, sessionId, limit: Math.max(1, Math.min(query.limit ?? 100, 500)) });
  }
}
