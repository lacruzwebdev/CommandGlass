import type { Store } from '../../server/src/store/db.ts';
import { sqliteArchive } from '../../server/src/adapters/archive.ts';

/** Historical fixture only: never imported by the production composition. */
export function fixtureArchive(store: Store) {
  store.db.exec(`INSERT OR IGNORE INTO sessions(id,key,started_at,ended_at,event_count)
    VALUES(1,'archive-old','2025-01-02T10:00:00Z','2025-01-02T11:30:00Z',3),
    (2,'archive-recent','2026-01-02T10:00:00Z','2026-01-02T10:30:00Z',1);`);
  if (!store.db.prepare('SELECT id FROM events LIMIT 1').get()) store.db.exec(`
    INSERT INTO events(session_id,ts,type,category,importance,summary,data) VALUES
    (1,'2025-01-02T10:01:00Z','travel.location','travel',1,'Arrived','{"code":"Stanton2_Area18","name":"Area18"}'),
    (1,'2025-01-02T10:02:00Z','economy.reward','economy',1,'Reward','{"amount":4500}'),
    (1,'2025-01-02T10:03:00Z','ship.boarded','ship',1,'Boarded','{"ship":"ANVL_Carrack","own":true}'),
    (2,'2026-01-02T10:02:00Z','economy.reward','economy',1,'Reward','{"amount":100}');`);
  return sqliteArchive(store, { lookup: () => null }, async () => [
    { className: 'ANVL_Carrack', name: 'Carrack', gameName: 'Anvil Carrack' },
  ]);
}
