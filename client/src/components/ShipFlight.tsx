import { useState } from 'react';
import { useLang } from '../lang.tsx';
import type { MfdAction } from './Mfd.tsx';
import { ShortcutState } from './MfdRight.tsx';
import './ship-flight.css';

/** Instruments stay in the permanent shell; pagination only replaces operations. */
export function ShipFlight({ action: Action, context, onContextChange }: {
  action: MfdAction; context: number; onContextChange: () => void;
}) {
  const [selected, setSelected] = useState('operations');
  const { t } = useLang();
  const pages = [
    { id: 'operations', label: t('Operaciones', 'Operations'), actions: [
      ['spaceship_movement.v_toggle_landing_system', t('Tren', 'Landing gear')],
      ['spaceship_movement.v_autoland', t('Aterrizaje automático', 'Auto land')],
      ['spaceship_movement.v_atc_request', t('Solicitar hangar / ATC', 'Request hangar / ATC')],
      ['spaceship_movement.v_vtol_toggle', 'VTOL'],
      ['spaceship_general.v_toggle_all_portlocks', t('Bloqueo de puertos', 'Port locks')],
    ] },
    { id: 'assists', label: t('Asistencias', 'Assists'), actions: [
      ['spaceship_movement.v_ifcs_vector_decoupling_toggle', t('Modo acoplado', 'Coupled mode')],
      ['spaceship_movement.v_ifcs_throttle_swap_mode', t('Crucero', 'Cruise')],
      ['spaceship_movement.v_ifcs_speed_limiter_toggle', t('Limitador de velocidad', 'Speed limiter')],
      ['spaceship_movement.v_ifcs_gravity_compensation_toggle', t('Compensación de gravedad', 'Gravity compensation')],
      ['spaceship_movement.v_ifcs_toggle_gforce_safety', 'G-safe'],
      ['spaceship_movement.v_ifcs_toggle_esp', 'ESP'],
      ['spaceship_movement.v_ifcs_proximity_assist_toggle', t('Asistencia de proximidad', 'Proximity assist')],
    ] },
  ];
  return <div className="ship-flight">
    <div className="ship-flight-tabs" role="tablist" aria-label={t('Controles de vuelo', 'Flight controls')}>
      {pages.map(page => <button type="button" role="tab" key={page.id} id={`ship-flight-${page.id}`}
        aria-selected={selected === page.id} aria-controls="ship-flight-panel" onClick={() => {
          if (selected === page.id) return;
          onContextChange();
          setSelected(page.id);
        }}>{page.label}</button>)}
    </div>
    <div className="ship-flight-actions" role="tabpanel" id="ship-flight-panel"
      aria-labelledby={`ship-flight-${selected}`} key={`${selected}-${context}`}>
      {pages.find(page => page.id === selected)!.actions.map(([id, label]) => <div key={id}>
        <Action btn={{ id: id! }} fallbackLabel={label} />
        {(id === 'spaceship_movement.v_toggle_landing_system' || id === 'spaceship_movement.v_vtol_toggle')
          && <ShortcutState id={id} />}
      </div>)}
    </div>
  </div>;
}
