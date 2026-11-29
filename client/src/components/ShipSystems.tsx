import { useState } from 'react';
import { Power } from 'lucide-react';
import { useLang } from '../lang.tsx';
import { ElectricalState, useObservedShip, type MfdAction } from './Mfd.tsx';
import './ship-systems.css';

/** Observations remain visible while secondary game shortcuts change. */
export function ShipSystems({ action: Action, context, onContextChange }: {
  action: MfdAction; context: number; onContextChange?: () => void;
}) {
  const { t } = useLang();
  const { freshness } = useObservedShip();
  const [page, setPage] = useState(0);
  // Protocol order: plant, engines, weapons, coolers, life support, gravity,
  // sensors, shield generators, shield emitters. Shields share one native input.
  const modules = [
    { index: 2, label: t('Armas', 'Weapons'), action: 'weapons', control: t('Alimentar armas', 'Weapons power') },
    { index: 3, label: t('Refrigeradores', 'Coolers') },
    { index: 4, label: t('Soporte vital', 'Life support') },
    { index: 5, label: t('Gravedad', 'Gravity') },
    { index: 6, label: t('Sensores', 'Sensors') },
  ];
  const pages = [t('Pantallas', 'Screens'), t('Utilidades', 'Utilities'), t('Visión', 'Vision')];
  return <div className="ship-systems">
    <section key={`modules-${page}-${context}`} className={`ship-systems-modules ${freshness}`} aria-label={t('Alimentación de módulos', 'Module power')}>
      {modules.map(module => <section className="ship-system-row" aria-label={module.label} key={module.index}>
        <ElectricalState index={module.index} label={module.label} />
        {module.action && <div className="ship-system-switch"><Power aria-hidden size={24} />
          <Action btn={{ id: `spaceship_power.v_power_toggle_${module.action}` }} label={module.control} />
        </div>}
      </section>)}
      <section className="ship-system-row" aria-label={t('Escudos', 'Shields')}>
        <div>
          <ElectricalState index={7} label={t('Generadores escudo', 'Shield generators')} />
          <ElectricalState index={8} label={t('Emisores escudo', 'Shield emitters')} />
        </div>
        <div className="ship-system-switch"><Power aria-hidden size={24} />
          <Action btn={{ id: 'spaceship_power.v_power_toggle_shields' }} label={t('Alimentar escudos', 'Shield power')} />
        </div>
      </section>
      {freshness === 'stale' && <span className="ship-systems-freshness">{t('Desactualizado', 'Outdated')}</span>}
    </section>
    <div role="tablist" aria-label={t('Accesos de sistemas', 'Systems shortcuts')} className="ship-systems-tabs">
      {pages.map((label, index) => <button type="button" role="tab" key={index} aria-selected={page === index}
        id={`ship-systems-tab-${index}`} aria-controls="ship-systems-shortcuts" onClick={() => {
          if (index === page) return;
          setPage(index);
          onContextChange?.();
        }}>{label}</button>)}
    </div>
    <div className="ship-action-grid" role="tabpanel" id="ship-systems-shortcuts" aria-labelledby={`ship-systems-tab-${page}`} key={`shortcuts-${page}-${context}`}>
      {page === 0 && <>
        <Action btn={{ id: 'vehicle_mfd.v_mfd_interact_cycle_backwards_short' }} fallbackLabel={t('MFD juego anterior', 'Previous game MFD')} />
        <Action btn={{ id: 'vehicle_mfd.v_mfd_interact_cycle_forwards_short' }} fallbackLabel={t('MFD juego siguiente', 'Next game MFD')} />
        <Action btn={{ id: 'spaceship_hud.mobiglas' }} fallbackLabel="mobiGlas" />
        <Action btn={{ id: 'spaceship_hud.v_starmap' }} fallbackLabel={t('Mapa del juego', 'Game map')} />
      </>}
      {page === 1 && <>
        <Action btn={{ id: 'player.thirdperson' }} fallbackLabel={t('Cámara exterior', 'External camera')} />
        <Action btn={{ id: 'spaceship_radar.v_invoke_ping' }} fallbackLabel="Ping" />
        <Action btn={{ id: 'seat_general.v_toggle_scan_mode' }} fallbackLabel={t('Escáner', 'Scanner')} />
        <Action btn={{ id: 'lights_controller.v_lights' }} fallbackLabel={t('Luces', 'Lights')} />
      </>}
      {page === 2 && <>
        <Action btn={{ id: 'seat_general.v_light_amplification_toggle' }} fallbackLabel={t('Amplificación de luz', 'Light amplification')} />
        <Action btn={{ id: 'player_input_optical_tracking.headtrack_enabled' }} fallbackLabel={t('Seguimiento de cabeza', 'Head tracking')} />
      </>}
    </div>
  </div>;
}
