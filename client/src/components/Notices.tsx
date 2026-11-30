import { createContext, useCallback, useContext, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { createPortal } from 'react-dom';
import { useLang } from '../lang.tsx';
import './notices.css';

type Level = 'info' | 'good' | 'warn' | 'danger';
interface Notice {
  id: string;
  level: Level;
  remaining: number;
  content: (dismiss: () => void) => ReactNode;
}
type Input = Omit<Notice, 'remaining'> & { duration?: number };
const NoticeContext = createContext<(notice: Input) => void>(() => {});
export const useNotices = () => useContext(NoticeContext);

/** The stack belongs to the application, not to any of its navigable views. */
export function NoticeProvider({ children }: { children: ReactNode }) {
  const [stack, setStack] = useState<Notice[]>([]);
  const push = useCallback((input: Input) => {
    const remaining = input.duration ?? (input.level === 'danger' ? Infinity : input.level === 'warn' ? 8000 : 4000);
    setStack(items => [...items, { ...input, remaining }]);
  }, []);
  const dismiss = useCallback((id: string) => setStack(items => items.filter(item => item.id !== id)), []);
  const visible = stack.at(-1);
  return <NoticeContext.Provider value={push}>
    {children}
    {visible && <VisibleNotice key={visible.id} notice={visible} dismiss={() => dismiss(visible.id)} />}
  </NoticeContext.Provider>;
}

function VisibleNotice({ notice, dismiss }: { notice: Notice; dismiss: () => void }) {
  const { t } = useLang();
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(document.hidden);
  const ref = useRef<HTMLDivElement>(null);
  const onDismiss = useRef(dismiss);
  onDismiss.current = dismiss;
  useLayoutEffect(() => {
    const syncVisibility = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', syncVisibility);
    return () => document.removeEventListener('visibilitychange', syncVisibility);
  }, []);
  useLayoutEffect(() => {
    // A replacement can appear under a stationary pointer.
    setHovered(ref.current?.matches(':hover') ?? false);
  }, []);
  // Removing a focused action need not dispatch blur. Read the committed DOM.
  useLayoutEffect(() => {
    setFocused(ref.current?.contains(document.activeElement) ?? false);
  });
  // Arm/clear expiry in the same commit as focus removal, before paint.
  useLayoutEffect(() => {
    if (hidden || hovered || focused || !Number.isFinite(notice.remaining)) return;
    const start = performance.now();
    const timer = window.setTimeout(() => onDismiss.current(), notice.remaining);
    return () => {
      window.clearTimeout(timer);
      notice.remaining = Math.max(0, notice.remaining - (performance.now() - start));
    };
  }, [notice, hidden, hovered, focused]);
  // Share the shell's stacking context with SHIP's raised emergency covers.
  // The provider (and remaining-time state) stays outside navigable views.
  return createPortal(<div ref={ref} className={`toast unified-notice ${notice.level}`}
    role={notice.level === 'danger' || notice.level === 'warn' ? 'alert' : 'status'}
    aria-label={t('Aviso', 'Notice')}
    onPointerEnter={() => setHovered(true)} onPointerLeave={() => setHovered(false)}
    onFocusCapture={() => setFocused(true)}
    onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
    <button className="toast-close" onClick={dismiss} aria-label={t('Cerrar aviso', 'Dismiss alert')}><X size={20} aria-hidden /></button>
    {notice.content(dismiss)}
  </div>, document.querySelector('.app') ?? document.body);
}
