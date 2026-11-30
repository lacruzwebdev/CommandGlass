import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { readControls, type Focus } from '../controls/transport.ts';
import { useLang } from '../lang.tsx';

const unknown: Focus = { focused: null, foreground: null };
const FocusContext = createContext<Focus>(unknown);
export const useGameFocus = () => useContext(FocusContext);

export function GameFocusProvider({ children }: { children: ReactNode }) {
  const [focus, setFocus] = useState<Focus>(unknown);
  useEffect(() => {
    let alive = true;
    let pending = false;
    const tick = async () => {
      if (pending) return;
      pending = true;
      try {
        const next = await readControls('controlFocus');
        if (alive) setFocus(next);
      } catch {
        if (alive) setFocus(unknown);
      } finally { pending = false; }
    };
    void tick();
    const timer = window.setInterval(tick, 3000);
    return () => { alive = false; window.clearInterval(timer); };
  }, []);
  return <FocusContext.Provider value={focus}>{children}</FocusContext.Provider>;
}

export function GameFocusDot() {
  const focus = useGameFocus();
  const { t } = useLang();
  const state = focus.available === false ? 'off' : focus.focused == null ? 'wait' : focus.focused ? 'live' : 'warn';
  const label = {
    off: t('Envío no disponible', 'Sending unavailable'),
    wait: t('Estado del juego desconocido', 'Game status unknown'),
    live: t('Juego listo', 'Game ready'),
    warn: t('Juego sin foco', 'Game not focused'),
  }[state];
  return <span role="img" aria-label={label} className={`game-focus-dot ${state}`} />;
}
