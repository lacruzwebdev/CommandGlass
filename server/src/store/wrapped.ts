import { buildWrapped as aggregate, type ArchiveSession, type ArchiveEvent } from '../../../modules/archive/index.ts';
import { pick } from '../i18n.ts';
import type { Store } from './db.ts';
import { loadEconomy } from './economy.ts';
import { foldShips, type VehicleName } from './hangar.ts';
import { KIND_LABEL, loadMissions, type Kind } from './missions.ts';
import { foldPlaces } from './places.ts';
export type { Wrapped } from '../../../modules/archive/index.ts';

export function buildWrapped(store: Store, year: number, resolve: (display: string) => VehicleName | null) {
  const years = (store.db.prepare("SELECT DISTINCT substr(started_at, 1, 4) AS y FROM sessions WHERE started_at IS NOT NULL ORDER BY y DESC").all() as { y: string }[]).map(r => Number(r.y)).filter(Boolean);
  const sessions = store.db.prepare('SELECT id, started_at, ended_at, state FROM sessions WHERE started_at LIKE ? AND ended_at IS NOT NULL').all(`${year}%`) as unknown as ArchiveSession[];
  const rows = store.db.prepare('SELECT session_id, ts, type, data FROM events WHERE ts LIKE ? ORDER BY id').all(`${year}%`) as unknown as ArchiveEvent[];
  const companions = store.db.prepare(`SELECT m.name AS name, COUNT(DISTINCT e.session_id) AS sessions FROM mentions m JOIN events e ON e.id = m.event_id
    WHERE m.role IN ('party', 'crew', 'host') AND e.ts LIKE ? GROUP BY m.name COLLATE NOCASE ORDER BY sessions DESC LIMIT 5`).all(`${year}%`) as { name: string; sessions: number }[];
  const nemeses = store.db.prepare(`SELECT m.name AS name, COUNT(*) AS times FROM mentions m JOIN events e ON e.id = m.event_id
    WHERE m.role = 'nemesis' AND e.ts LIKE ? GROUP BY m.name COLLATE NOCASE ORDER BY times DESC LIMIT 3`).all(`${year}%`) as { name: string; times: number }[];
  return aggregate({ years, sessions, missions: loadMissions(store), kindLabel: kind => pick(KIND_LABEL[kind as Kind]),
    ships: foldShips(rows.filter(r => ['ship.boarded', 'travel.qt_arrived', 'combat.vehicle_destroyed'].includes(r.type)), resolve),
    places: foldPlaces(rows.filter(r => r.type === 'travel.location')),
    companions: companions.map(row => ({ ...row })), nemeses: nemeses.map(row => ({ ...row })), ...loadEconomy(store) }, year);
}
