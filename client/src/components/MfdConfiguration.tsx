import { useState } from 'react';
import { useLang } from '../lang.tsx';
import type { MfdAction } from './Mfd.tsx';
import './mfd-configuration.css';

const tabs = [
  { id: 'flight', es: 'Vuelo', en: 'Flight', actions: [
    { id: 'spaceship_movement.v_ifcs_vector_decoupling_toggle', es: 'Modo acoplado', en: 'Coupled mode' },
    { id: 'spaceship_movement.v_ifcs_throttle_swap_mode', es: 'Crucero', en: 'Cruise' },
    { id: 'spaceship_movement.v_master_mode_cycle_long', es: 'Modo maestro', en: 'Master mode' },
    { id: 'spaceship_movement.v_ifcs_speed_limiter_toggle', es: 'Limitador de velocidad', en: 'Speed limiter' },
    { id: 'spaceship_movement.v_ifcs_gravity_compensation_toggle', es: 'Compensación de gravedad', en: 'Gravity compensation' },
    { id: 'spaceship_movement.v_ifcs_toggle_gforce_safety', es: 'G-safe', en: 'G-safe' },
    { id: 'spaceship_movement.v_ifcs_toggle_esp', es: 'ESP', en: 'ESP' },
    { id: 'spaceship_movement.v_ifcs_proximity_assist_toggle', es: 'Asistencia de proximidad', en: 'Proximity assist' },
  ] },
  { id: 'weapons', es: 'Armas', en: 'Weapons', actions: [
    { id: 'spaceship_weapons.v_weapon_gimbals_state_toggle', es: 'Gimbals', en: 'Gimbals' },
    { id: 'spaceship_weapons.v_weapon_aim_type_cycle', es: 'Modo de apuntado', en: 'Aim mode' },
    { id: 'spaceship_weapons.v_weapon_staggered_fire_toggle', es: 'Disparo escalonado', en: 'Staggered fire' },
    { id: 'spaceship_weapons.v_weapon_pip_toggle_lead_lag', es: 'PIP adelantado/atrasado', en: 'Lead/lag PIP' },
  ] },
  { id: 'hud', es: 'HUD', en: 'HUD', actions: [
    { id: 'seat_general.v_light_amplification_toggle', es: 'Amplificación de luz', en: 'Light amplification' },
    { id: 'spaceship_targeting.v_look_ahead_enable', es: 'Look Ahead', en: 'Look Ahead' },
    { id: 'spaceship_movement.v_flight_advanced_hud_toggle', es: 'HUD avanzado', en: 'Advanced HUD' },
  ] },
];

export function MfdConfiguration({ action: Action, onContextChange }: { action: MfdAction; onContextChange: () => void }) {
  const [selected, setSelected] = useState('flight');
  const { t } = useLang();
  const tab = tabs.find((entry) => entry.id === selected)!;
  return (
    <section className="mfd-configuration" aria-label={t('Página del MFD Configuración', 'Configuration MFD page')}>
      <h1>{t('Configuración', 'Configuration')}</h1>
      <div className="mfd-configuration-tabs" role="tablist" aria-label={t('Ajustes', 'Settings')}>
        {tabs.map((entry) => (
          <button type="button" role="tab" key={entry.id} id={`mfd-tab-${entry.id}`}
            aria-controls="mfd-settings-panel" aria-selected={selected === entry.id} onClick={() => {
              if (selected === entry.id) return;
              onContextChange();
              setSelected(entry.id);
            }}>
            {t(entry)}
          </button>
        ))}
      </div>
      <div className="mfd-configuration-actions" role="tabpanel" id="mfd-settings-panel" aria-labelledby={`mfd-tab-${selected}`} key={selected}>
        {tab.actions.map((entry) => (
          <div className="mfd-setting" key={entry.id}>
            <Action btn={{ id: entry.id }} fallbackLabel={t(entry)} />
            <span>{t('Estado desconocido', 'State unknown')}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
