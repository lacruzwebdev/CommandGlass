import { Flashlight, ScanEye } from 'lucide-react';
import { useLang } from '../lang.tsx';
import { WarningLights } from '../views/Telemetria.tsx';
import { useObservedShip, type MfdAction } from './Mfd.tsx';
import './ship-systems.css';

export function ShipSystems({ action: Action }: { action: MfdAction }) {
  const { t } = useLang();
  const { vehicle, freshness } = useObservedShip();
  return <div className="ship-systems">
    <section className="tl ship-warning-lights">
      <WarningLights t={t} v={vehicle} showTitle={false} />
      {freshness === 'stale' && <small>{t('Lectura desactualizada', 'Stale reading')}</small>}
    </section>
    <div className="ship-flight-actions ship-light-controls">
      {[
        { id: 'lights_controller.v_lights', label: t('Faros', 'Headlights'), Icon: Flashlight },
        { id: 'seat_general.v_light_amplification_toggle', label: t('Amplificación de luz', 'Light amplification'), Icon: ScanEye },
      ].map(({ id, label, Icon }) => <div key={id}>
        <Action btn={{ id }} label={label + ' · ' + t('Sin lectura', 'No reading')}>
          <span className="cg-flight-key" data-state="unknown">
            <Icon size={22} aria-hidden /><strong>{label}</strong>
            <i className="cg-lever" data-position="unknown" aria-hidden>—</i>
          </span>
        </Action>
      </div>)}
    </div>
  </div>;
}
