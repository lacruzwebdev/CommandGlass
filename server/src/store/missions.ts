import { getLang } from '../i18n.ts';
import type { Store } from './db.ts';
import { foldMissions, MISSION_EVENT_TYPES, briefingFor as briefing, kindStats as kinds, type Mission, type MissionRow } from '../../../modules/contracts/index.ts';

// Compatibility for history/report consumers during the incremental migration.
export { foldMissions, missionKind, factionStats, KIND_LABEL } from '../../../modules/contracts/index.ts';
export type { Mission, Kind, Outcome, Objective, KindStats, FactionStats, Briefing } from '../../../modules/contracts/index.ts';
export const kindStats = (missions: Mission[]) => kinds(missions, getLang());
export const briefingFor = (mission: Mission, all: Mission[]) => briefing(mission, all, getLang());
export function loadMissions(store: Store): Mission[] {
  const rows = store.db
    .prepare(`SELECT session_id, ts, type, data FROM events WHERE type IN (${MISSION_EVENT_TYPES.map(() => '?').join(',')}) ORDER BY id`)
    .all(...MISSION_EVENT_TYPES) as unknown as MissionRow[];
  return foldMissions(rows);
}
