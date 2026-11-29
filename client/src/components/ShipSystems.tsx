import { useLang } from '../lang.tsx';
import type { MfdAction } from './Mfd.tsx';

/** Systems integration point (#46), retaining existing non-combat shortcuts. */
export function ShipSystems({ action: Action }: { action: MfdAction }) {
  const { t } = useLang();
  return <div className="ship-action-grid">
    <Action btn={{ id: 'player.thirdperson' }} fallbackLabel={t('Cámara exterior', 'External camera')} />
    <Action btn={{ id: 'lights_controller.v_lights' }} fallbackLabel={t('Luces', 'Lights')} />
    <Action btn={{ id: 'spaceship_target_hailing.v_target_hail' }} fallbackLabel={t('Llamar al objetivo', 'Hail target')} />
    <Action btn={{ id: 'spaceship_hud.v_starmap' }} fallbackLabel={t('Mapa del juego', 'Game map')} />
    <Action btn={{ id: 'spaceship_hud.mobiglas' }} fallbackLabel="mobiGlas" />
    <Action btn={{ id: 'default.toggle_chat' }} fallbackLabel={t('Comunicaciones del juego', 'Game communications')} />
  </div>;
}
