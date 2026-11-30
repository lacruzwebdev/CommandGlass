import type { Store } from './db.ts';
import { foldShips, type ShipUse, type VehicleName, type ShipEventRow } from '../../../modules/ships/index.ts';
export { foldShips, nameIndex, type ShipUse, type VehicleName } from '../../../modules/ships/index.ts';

/** SQLite adapter; historical aggregation and catalog name rules belong to Ships. */
export function loadShips(store: Store, resolve: (display: string) => VehicleName | null): ShipUse[] {
  const rows = store.db
    .prepare(`SELECT session_id, ts, type, data FROM events WHERE type IN ('ship.boarded', 'travel.qt_arrived', 'combat.vehicle_destroyed') ORDER BY id`)
    .all() as unknown as ShipEventRow[];
  return foldShips(rows, resolve);
}
