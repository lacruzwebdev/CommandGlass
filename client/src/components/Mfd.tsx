import { createContext, useContext, type ComponentType, type ReactNode } from 'react';
import { useLang } from '../lang.tsx';
import { blockFresh, POWER_INDEX, useTelemetry, type Vehicle } from '../telemetry.ts';
import './mfd.css';

export interface MfdActionProps { btn: { id: string }; label?: string; fallbackLabel?: string }
export type MfdAction = ComponentType<MfdActionProps>;
export interface ObservedShip { vehicle: Vehicle | null; freshness: 'missing' | 'stale' | 'live' }
const ShipContext = createContext<ObservedShip>({ vehicle: null, freshness: 'missing' });
export const useObservedShip = () => useContext(ShipContext);

/** One telemetry subscription for all three zones; later pages and side panels share this observation. */
export function Mfd({ action: Action, left, right, children, inert, summary, zones }: {
  action: MfdAction; left?: ReactNode; right?: ReactNode; children?: ReactNode; inert?: boolean; summary?: ReactNode; zones?: ReactNode;
}) {
  const { snap, failed } = useTelemetry(true, false, true);
  const vehicle = snap?.vehicle ?? null;
  const freshness = !vehicle ? 'missing' : failed || snap?.link !== 'live' || !blockFresh(snap, 'vehicle') ? 'stale' : 'live';
  const observed: ObservedShip = { vehicle, freshness };
  const { t } = useLang();
  return (
    <ShipContext.Provider value={observed}>
      <div className="mfd" inert={inert}>
        {summary ?? <ShipSummary />}
        {zones ?? <div className="mfd-zones">
          <aside className="mfd-side" aria-label={t('Sistemas de nave', 'Ship systems')}>{left ?? <h2>{t('Sistemas de nave', 'Ship systems')}</h2>}</aside>
          <div className="mfd-page">{children ?? <EnergyPage action={Action} />}</div>
          <aside className="mfd-side" aria-label={t('Accesos del juego', 'Game shortcuts')}>{right ?? <h2>{t('Accesos del juego', 'Game shortcuts')}</h2>}</aside>
        </div>}
      </div>
    </ShipContext.Provider>
  );
}

export function ShipSummary({ compact = false }: { compact?: boolean }) {
  const { vehicle: v, freshness } = useObservedShip();
  const { t } = useLang();
  return (
    <section className={`mfd-summary ${freshness}`} aria-label={t('Resumen de nave', 'Ship summary')}>
      <strong>{v?.className || v?.name || t('Sin datos de nave', 'No ship data')}</strong>
      {!compact && <span>{t('Velocidad', 'Speed')}: {v?.speed != null ? `${Math.round(v.speed)} m/s` : '—'}</span>}
      <span>{t('Hidrógeno', 'Hydrogen')}: {v?.hydrogen != null ? `${Math.round(v.hydrogen * 100)}%` : '—'}</span>
      <span>{t('Telemetría', 'Telemetry')}: <Freshness /></span>
    </section>
  );
}

function Freshness() {
  const { freshness } = useObservedShip();
  const { t } = useLang();
  return <span>{freshness === 'live' ? t('Vigente', 'Live') : freshness === 'stale' ? t('Desactualizado', 'Outdated') : t('Sin datos', 'No data')}</span>;
}

export function ElectricalState({ index, label }: { index: number; label?: string }) {
  const { vehicle, freshness } = useObservedShip();
  const { t } = useLang();
  const power = vehicle?.power[index];
  return (
    <div className={`mfd-electrical ${freshness}`}>
      <span>{label ?? t('Alimentación', 'Electrical power')}</span>
      <strong>{power == null ? t('Sin datos', 'No data') : power ? t('Con energía', 'Powered') : t('Sin energía', 'Unpowered')}</strong>
      {power != null && freshness === 'stale' && <Freshness />}
    </div>
  );
}

export function EnergyPage({ action: Action }: { action: MfdAction }) {
  const { t } = useLang();
  const systems = [
    { name: t('Armas', 'Weapons'), id: 'weapons', index: POWER_INDEX.weapons },
    { name: t('Motores', 'Engines'), id: 'engine', index: POWER_INDEX.engines },
    { name: t('Escudos', 'Shields'), id: 'shields', index: POWER_INDEX.shieldGenerator },
  ];
  return (
    <section className="mfd-energy" aria-label={t('Página del MFD Energía', 'Energy MFD page')}>
      <h1>{t('Energía', 'Energy')}</h1>
      <div className="mfd-energy-columns">
        {systems.map((system) => (
          <section key={system.id} aria-label={system.name} className="mfd-energy-system">
            <h2>{system.name}</h2>
            <ElectricalState index={system.index} label={system.id === 'shields' ? t('Alimentación · generador', 'Electrical power · generator') : undefined} />
            {system.id === 'shields' && <ElectricalState index={POWER_INDEX.shieldEmitter} label={t('Alimentación · emisor', 'Electrical power · emitter')} />}
            <div className="mfd-allocation">
              <Action btn={{ id: `spaceship_power.v_engineering_assignment_${system.id}_increase` }} label={t(`Aumentar ${system.name}`, `Increase ${system.name}`)} />
              <Action btn={{ id: `spaceship_power.v_engineering_assignment_${system.id}_decrease` }} label={t(`Disminuir ${system.name}`, `Decrease ${system.name}`)} />
            </div>
          </section>
        ))}
      </div>
      <Action btn={{ id: 'spaceship_power.v_engineering_assignment_reset' }} label={t('Restablecer reparto', 'Reset allocation')} />
    </section>
  );
}
