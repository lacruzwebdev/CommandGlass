import { History } from '../../../modules/history/index.ts';
import type { Store } from '../store/db.ts';

/** SQLite stays behind this adapter; import and tailing retain SessionIngestor continuity. */
export function createHistory(store: Store, currentSession: () => number | null) {
  return new History({
    sessions: limit => store.listSessions(limit),
    events: query => store.queryEvents(query),
    overview: () => store.overview(),
  }, currentSession);
}
