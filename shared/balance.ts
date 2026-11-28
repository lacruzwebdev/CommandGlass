export const BALANCE_FRESHNESS_MS = 3000;

/** Fresh through the boundary millisecond; expires only after three seconds. */
export function balanceFreshnessRemaining(receivedAt: string, now: number): number {
  const remaining = BALANCE_FRESHNESS_MS + 1 - (now - Date.parse(receivedAt));
  return Number.isFinite(remaining) ? Math.max(0, remaining) : 0;
}

/** Último saldo comunicado por el juego; nunca una estimación del historial. */
export type Balance =
  | { amount: null; receivedAt: null; status: 'unavailable' }
  | { amount: number; receivedAt: string; status: 'fresh' | 'stale' };

/** HTTP 409 en /api/trade?budget=wallet. No contiene recomendaciones financiables. */
export interface BalanceUnavailable {
  code: 'balance_unavailable';
  error: string;
  balance: Balance;
  budget: null;
  routesHere: [];
  routesSystem: [];
}
