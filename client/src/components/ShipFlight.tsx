import { createPortal } from 'react-dom';
import { useState } from 'react';
import { useLang } from '../lang.tsx';
import type { MfdAction } from './Mfd.tsx';
import { ArrowDownToLine, RadioTower, ArrowUpFromLine, LockKeyhole, SlidersHorizontal, Orbit, Shield, ScanLine, Radar } from 'lucide-react';
import { useObservedShip } from './Mfd.tsx';
import './ship-flight.css';

/** Instruments stay in the permanent shell; pagination only replaces operations. */
export function ShipFlight({ action: Action, context, onContextChange, tabsHost }: {
  tabsHost: HTMLDivElement | null; action: MfdAction; context: number; onContextChange: () => void;
}) {
  const [selected, setSelected] = useState('operations');
  const { t } = useLang();
  const { vehicle, freshness } = useObservedShip();
  const glyphs = selected === 'operations' ? [ArrowDownToLine, RadioTower, ArrowUpFromLine, LockKeyhole] : [SlidersHorizontal, Orbit, Shield, ScanLine, Radar];
  const pages = [
    { id: 'operations', label: t('Operaciones', 'Operations'), actions: [
      ['spaceship_movement.v_toggle_landing_system', t('Tren', 'Landing gear')],
      ['spaceship_movement.v_atc_request', 'ATC'],
      ['spaceship_movement.v_vtol_toggle', 'VTOL'],
      ['spaceship_general.v_toggle_all_portlocks', t('Bloqueo de puertos', 'Port locks')],
    ] },
    { id: 'assists', label: t('Asistencias', 'Assists'), actions: [
      ['spaceship_movement.v_ifcs_speed_limiter_toggle', t('Limitador', 'Limiter')],
      ['spaceship_movement.v_ifcs_gravity_compensation_toggle', t('Gravedad', 'Gravity')],
      ['spaceship_movement.v_ifcs_toggle_gforce_safety', 'G-safe'],
      ['spaceship_movement.v_ifcs_toggle_esp', 'ESP'],
      ['spaceship_movement.v_ifcs_proximity_assist_toggle', t('Proximidad', 'Proximity')],
    ] },
  ];
  return <div className="ship-flight">
    {tabsHost && createPortal(<div className="ship-flight-tabs" role="tablist" aria-label={t('Controles de vuelo', 'Flight controls')}>
      {pages.map(page => <button type="button" role="tab" key={page.id} id={`ship-flight-${page.id}`}
        aria-selected={selected === page.id} aria-controls="ship-flight-panel" onClick={() => {
          if (selected === page.id) return;
          onContextChange();
          setSelected(page.id);
        }}>{page.label}</button>)}
    </div>, tabsHost)}
    <div className="ship-flight-actions" role="tabpanel" id="ship-flight-panel"
      aria-labelledby={`ship-flight-${selected}`} key={`${selected}-${context}`}>
      {pages.find(page => page.id === selected)!.actions.map(([id, label], index) => {
        const Icon = glyphs[index]!;
        const toggle = id !== 'spaceship_movement.v_atc_request';
        const observation = selected === 'operations'
          ? id === 'spaceship_movement.v_toggle_landing_system' ? vehicle?.gear : id === 'spaceship_movement.v_vtol_toggle' ? vehicle?.vtol : undefined : undefined;
        const position = observation === 1 ? 'off' : observation === 3 ? 'on' : observation === 2 ? 'deploying' : observation === 4 ? 'retracting' : 'unknown';
        const stateLabel = { on: t('Desplegado', 'Deployed'), off: t('Recogido', 'Retracted'), deploying: t('Desplegando', 'Deploying'), retracting: t('Recogiendo', 'Retracting'), unknown: t('Sin lectura', 'No reading') }[position];
        const stale = freshness === 'stale' && position !== 'unknown';
        const description = stateLabel + (stale ? ' · ' + t('Lectura desactualizada', 'Stale reading') : '');
        return <div key={id}><Action btn={{ id: id! }} label={toggle ? label + ', ' + description : label}>
          <span className="cg-flight-key" data-state={toggle ? position : undefined} data-stale={stale || undefined}><Icon size={22} aria-hidden /><strong>{label}{stale && <small className="observation-stale">{t('Desactualizado', 'Stale')}</small>}</strong>
            {toggle && <i className="cg-lever" data-position={position} aria-hidden>{position === 'unknown' ? '—' : position === 'deploying' ? '↓' : position === 'retracting' ? '↑' : ''}</i>}
          </span>
        </Action></div>;
      })}
    </div>
  </div>;
}
