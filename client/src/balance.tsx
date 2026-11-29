import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { balanceFreshnessRemaining, type Balance } from '../../modules/balance/index.ts';
import { applicationRead } from './application.ts';

const unavailable: Balance = { amount: null, receivedAt: null, status: 'unavailable' };
const BalanceContext = createContext<Balance>(unavailable);

/** Both views acquire the same authoritative reading, independently of telemetry UI. */
export function BalanceProvider({ children }: { children: ReactNode }) {
  const [balance, setBalance] = useState<Balance>(unavailable);
  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    let expiry: ReturnType<typeof setTimeout>;
    let request: AbortController;
    const stale = () => setBalance((b) => b.status === 'fresh' ? { ...b, status: 'stale' } : b);
    const poll = async () => {
      if (!document.hidden) {
        request = new AbortController();
        const timeout = setTimeout(() => request.abort(), 3000);
        try {
          const res = await applicationRead('balance', {}, request.signal);
          if (!res.ok) throw new Error(String(res.status));
          const next: Balance = await res.json();
          if (alive) {
            clearTimeout(expiry);
            const remaining = next.receivedAt ? balanceFreshnessRemaining(next.receivedAt, Date.now()) : 0;
            setBalance(next.status === 'fresh' && remaining <= 0 ? { ...next, status: 'stale' } : next);
            if (next.status === 'fresh' && remaining > 0) {
              expiry = setTimeout(stale, remaining);
            }
          }
        } catch {
          if (alive) stale();
        } finally {
          clearTimeout(timeout);
        }
      }
      if (alive) timer = setTimeout(poll, 250);
    };
    void poll();
    return () => {
      alive = false;
      clearTimeout(timer);
      clearTimeout(expiry);
      request?.abort();
    };
  }, []);
  return <BalanceContext.Provider value={balance}>{children}</BalanceContext.Provider>;
}

export const useBalance = () => useContext(BalanceContext);
