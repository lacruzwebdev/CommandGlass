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
