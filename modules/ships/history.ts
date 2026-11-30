import type { ShipUse, VehicleName } from './types.ts';

export interface ShipEventRow { session_id: number; ts: string; type: string; data: string }

/** Historical observations are folded independently from the active telemetry vehicle. */
export function foldShips(rows: ShipEventRow[], resolve: (display: string) => VehicleName | null): ShipUse[] {
  const map = new Map<string, ShipUse & { sessionSet: Set<number> }>();
  const touch = (className: string | null, name: string, r: ShipEventRow) => {
    const k = (className ?? name).toLowerCase();
    let s = map.get(k);
    if (!s) {
      s = { className, name, own: false, boarded: 0, qtJumps: 0, lost: 0, sessions: 0, firstUsed: r.ts, lastUsed: r.ts, sessionSet: new Set() };
      map.set(k, s);
    }
    if (className && !s.className) s.className = className;
    s.lastUsed = r.ts > s.lastUsed ? r.ts : s.lastUsed;
    s.firstUsed = r.ts < s.firstUsed ? r.ts : s.firstUsed;
    s.sessionSet.add(r.session_id);
    return s;
  };
  for (const r of rows) {
    const d = JSON.parse(r.data) as Record<string, unknown>;
    if (r.type === 'ship.boarded') {
      const display = String(d.ship ?? '');
      if (!display) continue;
      const v = resolve(display);
      const s = touch(v?.className ?? null, v?.gameName ?? v?.name ?? display.replace(/^@vehicle_name/i, '').replace(/_/g, ' '), r);
      s.boarded++;
      if (d.own === true) s.own = true;
    } else if (r.type === 'travel.qt_arrived') {
      const cls = String(d.ship ?? '');
      if (!cls || /_PU_AI_/i.test(cls)) continue;
      const v = resolve(cls);
      touch(v?.className ?? cls, v?.gameName ?? v?.name ?? String(d.shipName ?? cls), r).qtJumps++;
    } else if (r.type === 'combat.vehicle_destroyed') {
      if (d.mine !== true || d.destroyed !== true) continue;
      const cls = String(d.cls ?? '');
      const v = resolve(cls);
      const s = touch(v?.className ?? cls, v?.gameName ?? v?.name ?? String(d.ship ?? cls), r);
      s.lost++;
      s.own = true;
    }
  }
  return [...map.values()]
    .map(({ sessionSet, ...s }) => ({ ...s, sessions: sessionSet.size }))
    .sort((a, b) => Number(b.own) - Number(a.own) || b.lastUsed.localeCompare(a.lastUsed));
}
