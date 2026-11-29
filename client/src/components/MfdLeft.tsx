import { useState, type ComponentType, type ReactNode } from 'react';
import { Lock, TriangleAlert, ArrowUpFromLine } from 'lucide-react';
import { useLang } from '../lang.tsx';
import './mfd-left.css';
import { useControlsCancellation } from '../controls/cancellation.tsx';

type Action = ComponentType<{ btn: { id: string; danger?: boolean }; label?: string; children?: ReactNode }>;

export function CoveredAction({ action: Action, id, label }: { action: Action; id: string; label: string }) {
  const [open, setOpen] = useState(false);
  // Preserve the established policy: navigation closes covers; focus/log
  // changes cancel the guarded pad but leave the cover available to the user.
  useControlsCancellation(reason => { if (reason === 'navigation') setOpen(false); });
  const { t } = useLang();
  const Icon = id === 'seat_general.v_eject' ? ArrowUpFromLine : TriangleAlert;
  return (
    <div className="mfd-left-emergency">
      <button type="button" className="mfd-left-cover" aria-expanded={open}
        aria-label={open ? t(`${label}: cerrar la tapa`, `${label}: close the cover`) : t(`${label}: levantar la tapa`, `${label}: lift the cover`)}
        onClick={() => setOpen(value => !value)}>
        <Icon size={28} aria-hidden />
        <span>{open ? t('Cerrar la tapa', 'Close the cover') : label}</span>
        <Lock size={16} aria-hidden />
      </button>
      {open && <Action btn={{ id, danger: true }} label={label}>
        <Icon size={28} aria-hidden /><span className="mpad-label">{label}</span>
      </Action>}
    </div>
  );
}
