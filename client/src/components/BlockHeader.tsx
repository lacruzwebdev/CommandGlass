import type { ReactNode, ButtonHTMLAttributes, HTMLAttributes } from 'react';
import type { LucideIcon } from 'lucide-react';
import './block-header.css';

/** POWER's header, with an optional action slot outside the heading semantics. */
export function BlockHeader({ children, icon: Icon, actions, className = '' }: {
  children: ReactNode; icon?: LucideIcon; actions?: ReactNode; className?: string;
}) {
  const heading = <h2 className={`block-header ${className}`}>
    {Icon && <Icon size={24} aria-hidden />}{children}
  </h2>;
  return actions ? <header className="block-header-row">{heading}{actions}</header> : heading;
}

export function BlockHeaderButton({ className = '', decoration = 'striped', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & {
  decoration?: 'striped' | 'plain';
}) {
  return <button {...props} className={`block-header ${decoration === 'plain' ? 'block-header-plain' : ''} ${className}`} />;
}

export function BlockHeaderNavigation({ className = '', ...props }: HTMLAttributes<HTMLElement>) {
  return <header {...props} className={`block-header ${className}`} />;
}
