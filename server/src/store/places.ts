import { historyPlaces, type PlaceRow } from '../../../modules/map/index.ts';
import type { Store } from './db.ts';
export { foldPlaces, jumpVisits, placeInfo, placeLocator, MOON_OF } from '../../../modules/map/index.ts';
export type { Place, RouteStop, PlaceAt } from '../../../modules/map/index.ts';

export function loadPlaces(store: Store) {
  const rows = store.db.prepare(`SELECT session_id, ts, data FROM events WHERE type = 'travel.location' ORDER BY id`).all() as unknown as PlaceRow[];
  return historyPlaces(rows);
}
