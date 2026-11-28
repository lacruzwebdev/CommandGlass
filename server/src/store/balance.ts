import { balanceFreshnessRemaining, type Balance } from '../../../shared/balance.ts';
import type { Store } from './db.ts';
import { getSetting, setSetting } from './economy.ts';

type Context = { gameDir?: string; build?: string; accountId?: string; geid?: string; name?: string };

export class GameBalance {
  private last: { amount: number; receivedAt: string } | null = null;
  private live = false;
  private readonly now: () => number;
  private readonly store: Store;
  private context: Context;

  constructor(store: Store, now: () => number, gameDir: string) {
    this.store = store;
    this.now = now;
    this.last = getSetting(store, 'gameBalance');
    this.context = getSetting(store, 'gameBalanceContext') ?? {};
    this.observe({ gameDir: gameDir.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase() });
  }

  /** El tailer puede haber leído el login antes de arrancar el servidor HTTP. */
  session(sessionId: number | null, build: string | null): void {
    this.observe({ build: build ?? undefined });
    if (sessionId === null) return;
    const row = this.store.db.prepare("SELECT data FROM events WHERE session_id = ? AND type = 'session.login' ORDER BY id DESC LIMIT 1")
      .get(sessionId) as { data: string } | undefined;
    if (row) this.login(JSON.parse(row.data) as Record<string, unknown>);
  }

  /** Solo el login verifica la identidad: LiveState puede heredar el jugador anterior. */
  login(data: Record<string, unknown>): void {
    const value = (key: string) => typeof data[key] === 'string' ? data[key] : undefined;
    this.observe({ accountId: value('accountId'), geid: value('geid'), name: value('name') });
  }

  observe(signals: Context): void {
    const entries = Object.entries(signals).filter((entry): entry is [keyof Context, string] => Boolean(entry[1]));
    // Una identidad recién conocida tampoco puede apropiarse de un saldo sin verificar.
    if (entries.some(([key, value]) => this.context[key] !== value)) {
      this.last = null;
      this.live = false;
      Object.assign(this.context, Object.fromEntries(entries));
      this.store.transaction(() => {
        setSetting(this.store, 'gameBalance', null);
        setSetting(this.store, 'gameBalanceContext', this.context);
      });
    }
  }

  receive(amount: number | null): void {
    this.live = amount !== null && Number.isSafeInteger(amount) && amount >= 0;
    if (this.live) {
      this.last = { amount: amount!, receivedAt: new Date(this.now()).toISOString() };
      setSetting(this.store, 'gameBalance', this.last);
    }
  }

  disconnect(): void {
    this.live = false;
  }

  snapshot(): Balance {
    if (!this.last) return { amount: null, receivedAt: null, status: 'unavailable' };
    const fresh = this.live && balanceFreshnessRemaining(this.last.receivedAt, this.now()) > 0;
    return { ...this.last, status: fresh ? 'fresh' : 'stale' };
  }
}
