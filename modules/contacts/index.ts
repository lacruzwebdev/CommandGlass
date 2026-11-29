export type Mark = 'ally' | 'neutral' | 'hostile';
export interface Contact {
  name: string;
  geid: string | null;
  events: number;
  sessions: number;
  firstSeen: string;
  lastSeen: string;
  counts: { party: number; groupSessions: number; crew: number; friend: number; nemesis: number; victim: number; combat: number; nearby: number };
  inSession: number;
  presence: { inParty: boolean; online: boolean; aboard: boolean } | null;
  mark: Mark | null;
  note: string | null;
}
export interface ContactDetail extends Contact {
  ships: { ship: string; owner: string; own: boolean; times: number; last: string }[];
  recentSessions: { id: number; startedAt: string | null; endedAt: string | null; events: number }[];
}
export interface ContactNote { mark: Mark | null; note: string | null }
export interface ContactsStore {
  list(sessionId: number | null): Contact[];
  detail(name: string, sessionId: number | null): ContactDetail | null;
  saveNote(name: string, note: ContactNote): void;
}

/** Shared application policy; persistence and live-session ownership are injected. */
export class Contacts {
  private store: ContactsStore;
  private session: () => number | null;
  constructor(store: ContactsStore, session: () => number | null) {
    this.store = store;
    this.session = session;
  }
  list(): Contact[] { return this.store.list(this.session()); }
  detail(name: string): ContactDetail | null { return this.store.detail(name, this.session()); }
  saveNote(name: string, mark: unknown, note: unknown): ContactNote {
    const clean: ContactNote = {
      mark: mark === 'ally' || mark === 'neutral' || mark === 'hostile' ? mark : null,
      note: typeof note === 'string' && note.trim() ? note.trim().slice(0, 2000) : null,
    };
    this.store.saveNote(name, clean);
    return clean;
  }
}
