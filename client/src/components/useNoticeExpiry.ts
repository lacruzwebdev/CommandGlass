import { useLayoutEffect, useRef, useState, type FocusEvent } from 'react';

/** A fresh reading window after arrival or after both pointer and focus leave. */
export function useNoticeExpiry(content: unknown, active: boolean, duration: number, expire: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const onExpire = useRef(expire);
  onExpire.current = expire;

  // Removing a focused action need not dispatch blur. Read the committed DOM.
  useLayoutEffect(() => {
    setFocused(ref.current?.contains(document.activeElement) ?? false);
  }, [content]);

  // Arm/clear expiry in the same commit as focus removal, before paint.
  useLayoutEffect(() => {
    if (!active) {
      setHovered(false);
      setFocused(false);
    }
    if (!active || hovered || focused) return;
    const timer = window.setTimeout(() => onExpire.current(), duration);
    return () => window.clearTimeout(timer);
  }, [content, active, duration, hovered, focused]);

  return {
    ref,
    onFocusCapture: () => setFocused(true),
    onBlurCapture: (event: FocusEvent<HTMLDivElement>) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
    },
    onPointerEnter: () => setHovered(true),
    onPointerLeave: () => setHovered(false),
  };
}
