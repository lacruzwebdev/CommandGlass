import { createContext, useContext, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';

type Reason = 'navigation' | 'context' | 'blur' | 'unmount';
type Cancel = (reason: Reason) => void;

function createCancellation() {
  const listeners = new Set<Cancel>();
  return {
    cancel(reason: Reason) {
      for (const listener of listeners) listener(reason);
    },
    subscribe(listener: Cancel) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

const Cancellation = createContext<ReturnType<typeof createCancellation> | null>(null);

/** One window-local owner. Presentation selections are never cancellation state. */
export function ControlsCancellation({ context, children }: { context: string; children: ReactNode }) {
  const owner = useMemo(createCancellation, []);
  useLayoutEffect(() => { owner.cancel('context'); }, [owner, context]);
  useLayoutEffect(() => {
    const blur = () => owner.cancel('blur');
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('blur', blur);
      owner.cancel('unmount');
    };
  }, [owner]);
  return <Cancellation.Provider value={owner}>{children}</Cancellation.Provider>;
}

export function useControlsNavigation() {
  const owner = useContext(Cancellation);
  return () => owner?.cancel('navigation');
}

/** Cleanup also invalidates completions when a page removes an individual pad. */
export function useControlsCancellation(cancel: Cancel, identity?: string) {
  const owner = useContext(Cancellation);
  const latest = useRef(cancel);
  useLayoutEffect(() => { latest.current = cancel; });
  useLayoutEffect(() => {
    const unsubscribe = owner?.subscribe(reason => latest.current(reason));
    const cleanup = cancel;
    return () => {
      unsubscribe?.();
      cleanup('unmount');
    };
  }, [owner, identity]);
}
