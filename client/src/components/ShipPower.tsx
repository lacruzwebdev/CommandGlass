import { Crosshair, Fan, Rocket, Shield, Power, Minus, Plus } from 'lucide-react';
import { useLang } from '../lang.tsx';
import { POWER_INDEX } from '../telemetry.ts';
import { ElectricalState, type MfdAction } from './Mfd.tsx';

/** Native inputs only: allocation and cooler rate have no observed numeric value. */
export function ShipPower({ action: Action }: { action: MfdAction }) {
  const { t } = useLang();
  const tracks = [
    { label: t('Armas', 'Weapons'), icon: Crosshair, plus: 'spaceship_power.v_engineering_assignment_weapons_increase', minus: 'spaceship_power.v_engineering_assignment_weapons_decrease' },
    { label: t('Motores', 'Engines'), icon: Rocket, plus: 'spaceship_power.v_engineering_assignment_engine_increase', minus: 'spaceship_power.v_engineering_assignment_engine_decrease' },
    { label: t('Escudos', 'Shields'), icon: Shield, plus: 'spaceship_power.v_engineering_assignment_shields_increase', minus: 'spaceship_power.v_engineering_assignment_shields_decrease' },
    { label: t('Refrigeración', 'Cooling'), icon: Fan, plus: 'spaceship_general.v_cooler_throttle_up', minus: 'spaceship_general.v_cooler_throttle_down' },
  ];
  return <div className="ship-power">
    <div className="ship-power-tracks">
      {tracks.map(({ label, icon: Icon, plus, minus }) => <div className="ship-power-track" key={plus}>
        <span><Icon size={24} aria-hidden />{label}</span>
        <div className="ship-power-step"><Action btn={{ id: minus }} label={t(`Disminuir ${label}`, `Decrease ${label}`)} /><Minus aria-hidden /></div>
        <div className="ship-power-step"><Action btn={{ id: plus }} label={t(`Aumentar ${label}`, `Increase ${label}`)} /><Plus aria-hidden /></div>
      </div>)}
    </div>
    <Action btn={{ id: 'spaceship_power.v_engineering_assignment_reset' }} fallbackLabel={t('Restablecer reparto', 'Reset allocation')} />
    <div className="ship-power-supply">
      <section aria-label={t('Alimentación general', 'Main power')}>
        <Action btn={{ id: 'spaceship_power.v_power_toggle' }} fallbackLabel={t('Alimentación general', 'Main power')} />
        <ElectricalState index={POWER_INDEX.plant} label={t('Central observada', 'Observed plant')} />
      </section>
      <section aria-label={t('Alimentación de motores', 'Engine power')}>
        <Action btn={{ id: 'spaceship_power.v_power_toggle_thrusters' }} fallbackLabel={t('Alimentación de motores', 'Engine power')} />
        <ElectricalState index={POWER_INDEX.engines} label={t('Motores observados', 'Observed engines')} />
      </section>
    </div>
    <div className="ship-flight-ready"><Power size={28} aria-hidden /><Action btn={{ id: 'spaceship_general.v_flightready' }} fallbackLabel="Flight Ready" /></div>
  </div>;
}
