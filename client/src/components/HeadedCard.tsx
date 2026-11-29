import { createElement, type ComponentPropsWithRef, type ReactNode } from 'react';

type HeadedCardProps = ComponentPropsWithRef<'section'> & {
  as?: 'section' | 'article' | 'div';
  header: ReactNode;
};

/** A flush header and padded body, retaining the caller's native card semantics. */
export function HeadedCard({ as = 'section', header, children, className = '', ...props }: HeadedCardProps) {
  return createElement(as, { ...props, className: `panel headed-panel ${className}`.trim() },
    header,
    <div className="panel-body">{children}</div>,
  );
}
