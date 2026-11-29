import { useState, type ReactNode } from 'react';
import { Zap, Navigation, PanelsTopLeft, Monitor, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Mfd, ShipSummary, useObservedShip, type MfdAction } from './Mfd.tsx';
import { useLang } from '../lang.tsx';
import { CoveredAction } from './MfdLeft.tsx';
import { ShipPower } from './ShipPower.tsx';
import { ShipFlight } from './ShipFlight.tsx';
import { ShipSystems } from './ShipSystems.tsx';
import { ShipPages } from './ShipPages.tsx';
import './ship-console.css';

/** Ship owns its composition; telemetry and action delivery remain shared. */
export function ShipControls({ action, inert, onContextChange, status }: { action: MfdAction; inert?: boolean; onContextChange?: () => void; status?: ReactNode }) {
  const [context, setContext] = useState(0);
  const { t } = useLang();
  return (
    <Mfd inert={inert} action={action}
      summary={<div className="ship-summary-row"><ShipSummary compact />{status}</div>}
      zones={<div className="ship-console">
        <ShipColumn title={t('Energía', 'Power')} icon={Zap}><ShipPower key={context} action={action} /></ShipColumn>
        <ShipColumn title={t('Vuelo', 'Flight')} icon={Navigation}><ShipFlightInstruments /><ShipFlight context={context} action={action} onContextChange={() => { setContext(value => value + 1); onContextChange?.(); }} /></ShipColumn>
        <ShipColumn title={t('Sistemas de nave', 'Ship Systems')} icon={PanelsTopLeft}><ShipSystems context={context} action={action} onContextChange={() => { setContext(value => value + 1); onContextChange?.(); }} /></ShipColumn>
        <ShipColumn title="MFD" icon={Monitor}><ShipPages context={context} action={action} onContextChange={() => { setContext(value => value + 1); onContextChange?.(); }} /></ShipColumn>
        <ShipColumn title={t('Emergencia', 'Emergency')} icon={TriangleAlert} emergency>
          <div key={context} className="ship-emergencies">
            <CoveredAction action={action} id="seat_general.v_eject" label={t('Eyección', 'Ejection')} />
            <CoveredAction action={action} id="spaceship_general.v_self_destruct" label={t('Autodestrucción', 'Self-destruct')} />
          </div>
        </ShipColumn>
      </div>} />
  );
}

function ShipColumn({ title, icon: Icon, children, emergency }: { title: string; icon: LucideIcon; children: ReactNode; emergency?: boolean }) {
  return <section className={`ship-column${emergency ? ' ship-emergency' : ''}`} aria-label={title}>
    <h2><Icon size={24} aria-hidden /><span>{title}</span></h2>
    <div className="ship-column-content">{children}</div>
  </section>;
}

/** Observed instruments, independent of the selected local MFD page. */
export function ShipFlightInstruments() {
  const { vehicle, freshness } = useObservedShip();
  const { t } = useLang();
  const reading = (value: number | null | undefined, unit: string) => value == null ? '—' : `${Math.round(value)}${unit}`;
  return (
    <section className={`mfd-summary ${freshness}`} aria-label={t('Instrumentos de vuelo', 'Flight instruments')}>
      <strong>{t('Vuelo', 'Flight')}</strong>
      <span>{t('Velocidad', 'Speed')}: {reading(vehicle?.speed, ' m/s')}</span>
      <span>{t('Rumbo', 'Heading')}: {reading(vehicle?.heading, '°')}</span>
      <span>{t('Altitud', 'Altitude')}: {reading(vehicle?.altitude, ' m')}</span>
    </section>
  );
}
