import { useState, type ComponentType, type ReactNode } from 'react';
import { Lock, Power, Rocket, TriangleAlert, ArrowUpFromLine } from 'lucide-react';
import { useLang } from '../lang.tsx';
import { POWER_INDEX } from '../telemetry.ts';
import { useObservedShip } from './Mfd.tsx';
import './mfd-left.css';

type Action = ComponentType<{ btn: { id: string; danger?: boolean }; label?: string; children?: ReactNode }>;

/** Permanent startup controls; observations never follow input-delivery feedback. */
export function MfdLeft({ action: Action }: { action: Action }) {
  const { t } = useLang();
  const { vehicle } = useObservedShip();
  const enginePower = vehicle?.power[POWER_INDEX.engines];
  return (
    <div className="mfd-left">
      <h2>{t('Arranque de nave', 'Ship Startup')}</h2>
      <div className="mfd-left-inset">
        <section className="mfd-left-engine" aria-label={t('Alimentación de motores', 'Engine power')}>
          <Action btn={{ id: 'spaceship_power.v_power_toggle_thrusters' }} label={t('Alimentación de motores', 'Engine power')}>
            <span className="mfd-left-switch" data-observed={enginePower === undefined ? 'unknown' : enginePower ? 'on' : 'off'} aria-hidden><span /></span>
            <span className="mpad-label">{t('Motor', 'Engine')}</span>
          </Action>
          <StartupState index={POWER_INDEX.engines} />
        </section>
        <section className="mfd-left-power" aria-label={t('Alimentación general', 'Main power')}>
          <Action btn={{ id: 'spaceship_power.v_power_toggle' }} label={t('Alimentación general', 'Main power')}>
            <Power size={64} strokeWidth={1.5} aria-hidden />
            <span className="mpad-label">{t('Energía', 'Power')}</span>
          </Action>
          <StartupState index={POWER_INDEX.plant} />
        </section>
        <div className="mfd-left-ready">
          <Action btn={{ id: 'spaceship_general.v_flightready' }} label="Flight Ready">
            <Rocket size={32} aria-hidden /><span className="mpad-label">Flight Ready</span>
          </Action>
        </div>
      </div>
      <div className="mfd-left-emergencies">
        <CoveredAction action={Action} id="seat_general.v_eject" label={t('Eyección', 'Ejection')} />
        <CoveredAction action={Action} id="spaceship_general.v_self_destruct" label={t('Autodestrucción', 'Self-destruct')} />
      </div>
    </div>
  );
}

function StartupState({ index }: { index: number }) {
  const { vehicle, freshness } = useObservedShip();
  const { t } = useLang();
  const power = vehicle?.power[index];
  return <div className={`mfd-left-observed ${freshness}`}>
    <strong><span aria-hidden>{power === undefined ? '?' : power ? '●' : '○'}</span> {power === undefined ? t('Sin datos', 'No data') : power ? t('Con energía', 'Powered') : t('Sin energía', 'Unpowered')}</strong>
    {power !== undefined && freshness === 'stale' && <span>{t('Desactualizado', 'Outdated')}</span>}
  </div>;
}

function CoveredAction({ action: Action, id, label }: { action: Action; id: string; label: string }) {
  const [open, setOpen] = useState(false);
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
