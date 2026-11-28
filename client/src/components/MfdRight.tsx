import { useLang } from '../lang.tsx';
import { useObservedShip, type MfdAction } from './Mfd.tsx';
import './mfd-right.css';

/** Permanent shortcuts use the same catalog-backed action surface as the MFD pages. */
export function MfdRight({ action: Action }: { action: MfdAction }) {
  const { t } = useLang();
  const shortcuts = [
    ['spaceship_movement.v_vtol_toggle', t('VTOL', 'VTOL')],
    ['spaceship_movement.v_toggle_landing_system', t('Tren', 'Landing gear')],
    ['spaceship_movement.v_atc_request', t('Solicitar aterrizaje', 'Request landing')],
    ['player.thirdperson', t('Cámara exterior', 'External camera')],
    ['lights_controller.v_lights', t('Luces', 'Lights')],
    ['spaceship_target_hailing.v_target_hail', t('Llamar al objetivo', 'Hail target')],
    ['spaceship_movement.v_ifcs_vector_decoupling_toggle', t('Modo acoplado', 'Coupled mode')],
    ['spaceship_quantum.v_toggle_qdrive_engagement', t('Quantum', 'Quantum')],
    ['spaceship_defensive.v_weapon_countermeasure_decoy_launch', t('Señuelos', 'Decoys')],
    ['spaceship_hud.v_starmap', t('Mapa del juego', 'Game map')],
    ['spaceship_hud.mobiglas', 'mobiGlas'],
    ['default.toggle_chat', t('Comunicaciones del juego', 'Game communications')],
  ];
  return (
    <div className="mfd-right">
      <h2>{t('Accesos del juego', 'Game shortcuts')}</h2>
      <div className="mfd-right-grid">
        {shortcuts.map(([id, label]) => (
          <div className="mfd-right-shortcut" key={id}>
            <Action btn={{ id: id! }} label={label} />
            <ShortcutState id={id!} />
          </div>
        ))}
      </div>
    </div>
  );
}

function ShortcutState({ id }: { id: string }) {
  const { vehicle, freshness } = useObservedShip();
  const { t } = useLang();
  // Same confirmed enums as Telemetria; unknown IFCS flags cannot identify coupled mode.
  const gear = [
    '', t('Tren recogido', 'Gear up'), t('Tren bajando', 'Gear lowering'),
    t('Tren fuera', 'Gear down'), t('Tren subiendo', 'Gear raising'),
  ];
  const vtol = [
    '', t('VTOL recogida', 'VTOL retracted'), t('VTOL desplegándose', 'VTOL deploying'),
    t('VTOL desplegada', 'VTOL deployed'), t('VTOL recogiéndose', 'VTOL retracting'),
  ];
  const coupled = id === 'spaceship_movement.v_ifcs_vector_decoupling_toggle';
  const kind = id === 'spaceship_movement.v_vtol_toggle' ? 'vtol'
    : id === 'spaceship_movement.v_toggle_landing_system' ? 'gear' : null;
  if (!kind && !coupled) return null;
  const value = kind ? vehicle?.[kind] : undefined;
  const label = value === undefined ? t('Sin datos', 'No data')
    : (kind === 'gear' ? gear : vtol)[value] || t('Estado desconocido', 'State unknown');
  return (
    <div className={`mfd-right-state ${freshness}`}>
      <span>{coupled ? t('Estado desconocido', 'State unknown') : label}</span>
      {!coupled && value !== undefined && freshness === 'stale' && <span>{t('Desactualizado', 'Outdated')}</span>}
    </div>
  );
}
