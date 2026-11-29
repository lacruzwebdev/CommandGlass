import { useState, type ComponentType } from 'react';
import { Lock } from 'lucide-react';
import { useLang } from '../lang.tsx';
import { POWER_INDEX } from '../telemetry.ts';
import { ElectricalState } from './Mfd.tsx';
import './mfd-left.css';

type Action = ComponentType<{ btn: { id: string; danger?: boolean }; label?: string }>;

/** Permanent startup controls; observations never follow input-delivery feedback. */
export function MfdLeft({ action: Action }: { action: Action }) {
  const { t } = useLang();
  return (
    <div className="mfd-left">
      <h2>{t('Sistemas de nave', 'Ship systems')}</h2>
      <section className="mfd-left-power" aria-label={t('Alimentación general', 'Main power')}>
        <Action btn={{ id: 'spaceship_power.v_power_toggle' }} label={t('Alimentación general', 'Main power')} />
        <ElectricalState index={POWER_INDEX.plant} label={t('Central eléctrica observada', 'Observed power plant')} />
      </section>
      <section className="mfd-left-power" aria-label={t('Alimentación de motores', 'Engine power')}>
        <Action btn={{ id: 'spaceship_power.v_power_toggle_thrusters' }} label={t('Alimentación de motores', 'Engine power')} />
        <ElectricalState index={POWER_INDEX.engines} label={t('Motores observados', 'Observed engines')} />
      </section>
      <Action btn={{ id: 'spaceship_general.v_flightready' }} label="Flight Ready" />
      <CoveredAction action={Action} id="seat_general.v_eject" label={t('Eyección', 'Ejection')} />
      <CoveredAction action={Action} id="spaceship_general.v_self_destruct" label={t('Autodestrucción', 'Self-destruct')} />
    </div>
  );
}

export function CoveredAction({ action: Action, id, label }: { action: Action; id: string; label: string }) {
  const [open, setOpen] = useState(false);
  const { t } = useLang();
  return (
    <div className="mfd-left-emergency">
      <button type="button" className="mfd-left-cover" aria-expanded={open}
        aria-label={open ? t(`${label}: cerrar la tapa`, `${label}: close the cover`) : t(`${label}: levantar la tapa`, `${label}: lift the cover`)}
        onClick={() => setOpen(value => !value)}>
        <Lock size={20} aria-hidden />
        <span>{open ? t('Cerrar la tapa', 'Close the cover') : label}</span>
      </button>
      {open && <Action btn={{ id, danger: true }} label={label} />}
    </div>
  );
}
