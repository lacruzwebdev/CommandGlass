import { useLang } from '../lang.tsx';
import type { MfdAction } from './Mfd.tsx';
import { ShortcutState } from './MfdRight.tsx';

/** Flight integration point (#45); instruments are owned by the permanent shell. */
export function ShipFlight({ action: Action }: { action: MfdAction }) {
  const { t } = useLang();
  return <div className="ship-action-grid">
    <div><Action btn={{ id: 'spaceship_movement.v_vtol_toggle' }} fallbackLabel="VTOL" /><ShortcutState id="spaceship_movement.v_vtol_toggle" /></div>
    <div><Action btn={{ id: 'spaceship_movement.v_toggle_landing_system' }} fallbackLabel={t('Tren', 'Landing gear')} /><ShortcutState id="spaceship_movement.v_toggle_landing_system" /></div>
    <Action btn={{ id: 'spaceship_movement.v_atc_request' }} fallbackLabel={t('Solicitar aterrizaje', 'Request landing')} />
    <Action btn={{ id: 'spaceship_movement.v_ifcs_vector_decoupling_toggle' }} fallbackLabel={t('Modo acoplado', 'Coupled mode')} />
    <Action btn={{ id: 'spaceship_quantum.v_toggle_qdrive_engagement' }} fallbackLabel="Quantum" />
  </div>;
}
