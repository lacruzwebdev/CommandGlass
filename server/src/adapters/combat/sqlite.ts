import type { CombatHistory, CombatRow } from '../../../../modules/combat/index.ts';
import type { Store } from '../../store/db.ts';

export function sqliteCombat(store: Store): CombatHistory {
  return {
    read: () => store.db.prepare(
      `SELECT id, ts, type, summary, summary_en, data FROM events
       WHERE type IN ('combat.vehicle_destroyed', 'combat.actor_death', 'health.death', 'law.crime', 'economy.refinery') ORDER BY id`,
    ).all() as unknown as CombatRow[],
  };
}
