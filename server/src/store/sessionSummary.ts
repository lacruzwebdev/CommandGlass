import { buildSessionSummary as summarize, summaryText as text, type SessionSummary } from '../../../modules/archive/index.ts';
import type { CommunityContracts } from '../game/starstrings.ts';
import { fmtN, tx } from '../i18n.ts';
import { shardInfo } from '../parser/names.ts';
import type { Store } from './db.ts';
import { foldMissions } from './missions.ts';
export type { SessionSummary } from '../../../modules/archive/index.ts';

export function buildSessionSummary(store: Store, id: number, community: Pick<CommunityContracts, 'lookup'> | null) {
  const session = store.getSessionById(id);
  if (!session) return null;
  const rows = store.db.prepare('SELECT session_id, ts, type, data FROM events WHERE session_id = ? ORDER BY id').all(id) as { session_id: number; ts: string; type: string; data: string }[];
  const companions = store.db.prepare(`SELECT m.name AS name, COUNT(*) AS n FROM mentions m JOIN events e ON e.id = m.event_id
    WHERE e.session_id = ? AND m.role IN ('party', 'crew', 'host') GROUP BY m.name COLLATE NOCASE ORDER BY n DESC LIMIT 8`).all(id) as { name: string }[];
  const state = session.state ? JSON.parse(session.state) : null;
  return summarize(session, rows, foldMissions(rows.filter(r => r.type.startsWith('mission.'))), companions.map(r => r.name),
    state?.shard ? shardInfo(state.shard.id).label : null,
    m => community?.lookup(m.contract, m.title)?.reputationValue ?? 0, { tx, fmtN });
}
export function summaryText(summary: SessionSummary) { return text(summary, { tx, fmtN }); }
