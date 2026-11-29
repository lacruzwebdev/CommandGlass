import { balanceFreshnessRemaining, type Balance } from './contract.ts';

export type Context = { gameDir?: string; build?: string; accountId?: string; geid?: string; name?: string };
export type Reading = { amount: number; receivedAt: string };
export interface BalancePersistence {
  load(): { last: Reading | null; context: Context };
  save(last: Reading | null, context: Context): void;
  loginForSession(sessionId: number): Record<string, unknown> | null;
}

export class GameBalance {
  private last: { amount: number; receivedAt: string } | null = null;
  private live = false;
  private readonly now: () => number;
  private readonly persistence: BalancePersistence;
  private context: Context;

  constructor(persistence: BalancePersistence, now: () => number, gameDir: string) {
    this.persistence = persistence;
    this.now = now;
    const saved = persistence.load();
    this.last = saved.last;
    this.context = saved.context;
    this.observe({ gameDir: gameDir.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase() });
  }

  /** El tailer puede haber leído el login antes de arrancar el servidor HTTP. */
  session(sessionId: number | null, build: string | null): void {
    this.observe({ build: build ?? undefined });
    if (sessionId === null) return;
    const login = this.persistence.loginForSession(sessionId);
    if (login) this.login(login);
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
      this.persistence.save(null, this.context);
    }
  }

  receive(amount: number | null): void {
    this.live = amount !== null && Number.isSafeInteger(amount) && amount >= 0;
    if (this.live) {
      this.last = { amount: amount!, receivedAt: new Date(this.now()).toISOString() };
      this.persistence.save(this.last, this.context);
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
