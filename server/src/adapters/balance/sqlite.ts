import type { BalancePersistence, Context, Reading } from '../../../../modules/balance/index.ts';
import type { Store } from '../../store/db.ts';
import { getSetting, setSetting } from '../../store/economy.ts';

/** Keeps the installed settings schema and commits context invalidation atomically. */
export function sqliteBalance(store: Store): BalancePersistence {
  return {
    load: () => ({
      last: getSetting<Reading>(store, 'gameBalance'),
      context: getSetting<Context>(store, 'gameBalanceContext') ?? {},
    }),
    save: (last, context) => store.transaction(() => {
      setSetting(store, 'gameBalance', last);
      setSetting(store, 'gameBalanceContext', context);
    }),
    loginForSession: (sessionId) => {
      const row = store.db.prepare("SELECT data FROM events WHERE session_id = ? AND type = 'session.login' ORDER BY id DESC LIMIT 1")
        .get(sessionId) as { data: string } | undefined;
      return row ? JSON.parse(row.data) as Record<string, unknown> : null;
    },
  };
}
