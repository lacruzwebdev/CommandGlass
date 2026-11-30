import { Rocket, Power } from 'lucide-react';
import { useLang } from '../lang.tsx';
import { POWER_INDEX } from '../telemetry.ts';
import { useObservedShip, type MfdAction } from './Mfd.tsx';

function PowerChevron({ down = false }: { down?: boolean }) {
  return <svg className="power-chevron" width="32" height="32" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
    <g transform={down ? 'rotate(180 16 16)' : undefined} fill="currentColor">
      <path d="M4 15 16 2l12 13-4 3-8-9-8 9z" />
      <path className="power-chevron-trail" d="M5 25 16 13l11 12-4 3-7-8-7 8z" />

    </g>
  </svg>;
}

/** Native inputs only: allocations have no observed numeric value. */
export function ShipPower({ action: Action }: { action: MfdAction }) {
  const { t } = useLang();
  const { vehicle, freshness } = useObservedShip();
  const tracks = [
    { label: t('Armas', 'Weapons'), icon: 'weapons', toggle: 'spaceship_power.v_power_toggle_weapons', index: POWER_INDEX.weapons, plus: 'spaceship_power.v_engineering_assignment_weapons_increase', minus: 'spaceship_power.v_engineering_assignment_weapons_decrease' },
    { label: t('Motores', 'Engines'), icon: 'engines', toggle: 'spaceship_power.v_power_toggle_thrusters', index: POWER_INDEX.engines, plus: 'spaceship_power.v_engineering_assignment_engine_increase', minus: 'spaceship_power.v_engineering_assignment_engine_decrease' },
    { label: t('Escudos', 'Shields'), icon: 'shields', toggle: 'spaceship_power.v_power_toggle_shields', index: POWER_INDEX.shieldGenerator, plus: 'spaceship_power.v_engineering_assignment_shields_increase', minus: 'spaceship_power.v_engineering_assignment_shields_decrease' },
  ];
  return <div className="ship-power">
    <div className="ship-power-tracks">
      {tracks.map(({ label, icon, plus, minus, toggle, index }) => {
        const powered = vehicle?.power[index];
        const state = powered == null ? 'unknown' : powered ? 'powered' : 'off';
        const stale = freshness === 'stale' && powered != null;
        const description = {
          powered: t('Con energía', 'Powered'), off: t('Sin energía', 'Unpowered'),
          unknown: t('Sin datos', 'No data'),
        }[state] + (stale ? ' · ' + t('Lectura desactualizada', 'Stale reading') : '');
        return <div className="ship-power-track" key={plus}>
        <div className="ship-power-step"><Action btn={{ id: plus, longPressId: plus.replace(/_increase$/, '_max') }} label={t(`Aumentar ${label}`, `Increase ${label}`)} /><PowerChevron /></div>
        <div className="ship-power-step"><Action btn={{ id: minus, longPressId: minus.replace(/_decrease$/, '_min') }} label={t(`Disminuir ${label}`, `Decrease ${label}`)} /><PowerChevron down /></div>
        <Action btn={{ id: toggle }} label={t(`Alternar alimentación: ${label}`, `Toggle power: ${label}`) + " · " + description}><span className="channel-toggle-face" data-state={state} data-stale={stale || undefined}><span className="power-channel-glyph" role="img" aria-label={label} style={{ maskImage: `url(/icons/power/${icon}.png)` }} />{stale && <small className="observation-stale">{t('Desactualizado', 'Stale')}</small>}</span></Action>
      </div>; })}
    </div>
    <div className="ship-flight-ready"><Action btn={{ id: 'spaceship_general.v_flightready' }} label="Flight Ready"><span className="startup-face"><Rocket aria-hidden /><strong>{t('Arranque de nave', 'Ship startup')}</strong></span></Action></div>
    <div className="ship-power-supply">
      <section aria-label={t('Alimentación general', 'Main power')}>
        <Action btn={{ id: 'spaceship_power.v_power_toggle' }} label={t('Alimentación general', 'Main power')}><span className='cg-ignition'><Power size={26} aria-hidden />PWR</span></Action>
      </section>
      <section><Action btn={{ id: 'spaceship_power.v_engineering_assignment_reset' }} label={t('Restablecer reparto', 'Reset allocation')}><span>RESET</span></Action></section>
    </div>
    <div className="power-readings">
      {[
        { icon: 'coolers', label: t('Refrigeradores', 'Coolers'), value: vehicle?.power[3] },
        { icon: 'life-support', label: t('Soporte vital', 'Life support'), value: vehicle?.power[4] },
        { icon: 'radars', label: t('Radar (sensores)', 'Radar (sensors)'), value: vehicle?.power[6] },
        { icon: 'quantum-drives', label: t('Motor cuántico', 'Quantum drive'), value: undefined },
      ].map(({ icon, label, value }) => {
        const state = value == null ? 'unknown' : value ? 'powered' : 'off';
        const stale = freshness === 'stale' && value != null;
        const caption = { powered: t('Con energía', 'Powered'), off: t('Sin energía', 'Unpowered'),
          unknown: t('Sin datos', 'No data') }[state] + (stale ? ' · ' + t('Lectura desactualizada', 'Stale reading') : '');
        return <span key={icon} role="img" className="power-reading" data-state={state} data-stale={stale || undefined}
          aria-label={label + ' · ' + caption}>
          <i aria-hidden style={{ maskImage: `url(/icons/power/${icon}.png)` }} />
          {stale && <small className="observation-stale">{t('Desactualizado', 'Stale')}</small>}
        </span>;
      })}
    </div>  </div>;
}
