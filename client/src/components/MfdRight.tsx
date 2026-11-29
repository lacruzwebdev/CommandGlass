import { useLang } from '../lang.tsx';
import { ArrowUpFromLine, PlaneLanding, RadioTower, Camera, Lightbulb, Radio, Link, Orbit, Sparkles, Map, Tablet, MessagesSquare } from 'lucide-react';
import { GEAR, VTOL } from '../telemetry.ts';
import { useObservedShip, type MfdAction } from './Mfd.tsx';
import './mfd-right.css';

/** Permanent shortcuts use the same catalog-backed action surface as the MFD pages. */
export function MfdRight({ action: Action }: { action: MfdAction }) {
  const { t } = useLang();
  const shortcuts = [
    ['spaceship_movement.v_vtol_toggle', 'VTOL', 'VTOL', ArrowUpFromLine],
    ['spaceship_movement.v_toggle_landing_system', t('Tren de aterrizaje', 'Landing gear'), t('Tren', 'Gear'), PlaneLanding],
    ['spaceship_movement.v_atc_request', t('Solicitar aterrizaje', 'Request landing'), t('Aterrizaje', 'Landing'), RadioTower],
    ['player.thirdperson', t('Cámara exterior', 'External camera'), t('Cámara', 'Camera'), Camera],
    ['lights_controller.v_lights', t('Luces', 'Lights'), t('Luces', 'Lights'), Lightbulb],
    ['spaceship_target_hailing.v_target_hail', t('Llamar al objetivo', 'Hail target'), t('Llamar', 'Hail'), Radio],
    ['spaceship_movement.v_ifcs_vector_decoupling_toggle', t('Modo acoplado', 'Coupled mode'), t('Acoplado', 'Coupled'), Link],
    ['spaceship_quantum.v_toggle_qdrive_engagement', 'Quantum', 'Quantum', Orbit],
    ['spaceship_defensive.v_weapon_countermeasure_decoy_launch', t('Señuelos', 'Decoys'), t('Señuelos', 'Decoys'), Sparkles],
    ['spaceship_hud.v_starmap', t('Mapa del juego', 'Game map'), t('Mapa', 'Map'), Map],
    ['spaceship_hud.mobiglas', 'mobiGlas', 'mobiGlas', Tablet],
    ['default.toggle_chat', t('Comunicaciones del juego', 'Game communications'), t('Comms', 'Comms'), MessagesSquare],
  ] as const;
  return (
    <div className="mfd-right">
      <h2>{t('General', 'General')}</h2>
      <div className="mfd-right-grid">
        {shortcuts.map(([id, label, caption, Icon]) => (
          <div className="mfd-right-shortcut" key={id}>
            <Action btn={{ id }} fallbackLabel={label}>
              <Icon className="mfd-right-icon" aria-hidden="true" strokeWidth={1.5} />
              <span className="mpad-label">{caption}</span>
            </Action>
            <ShortcutState id={id} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ShortcutState({ id }: { id: string }) {
  const { vehicle, freshness } = useObservedShip();
  const { t } = useLang();
  // Unknown IFCS flags cannot identify coupled mode.
  const coupled = id === 'spaceship_movement.v_ifcs_vector_decoupling_toggle';
  const kind = id === 'spaceship_movement.v_vtol_toggle' ? 'vtol'
    : id === 'spaceship_movement.v_toggle_landing_system' ? 'gear' : null;
  if (!kind && !coupled) return null;
  const value = kind ? vehicle?.[kind] : undefined;
  const state = value === undefined ? undefined : (kind === 'gear' ? GEAR : VTOL)[value];
  const label = value === undefined ? t('Sin datos', 'No data')
    : state ? t(...state) : t('Estado desconocido', 'State unknown');
  return (
    <div className={`mfd-right-state ${freshness}`}>
      <span>{coupled ? t('Estado desconocido', 'State unknown') : label}</span>
      {!coupled && value !== undefined && freshness === 'stale' && <span>{t('Desactualizado', 'Outdated')}</span>}
    </div>
  );
}
