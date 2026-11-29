import { Heading, FlightReadings, SpeedReading, VerticalReading } from '../views/Telemetria.tsx';
import { useState, type ReactNode } from 'react';
import { Zap, Navigation, PanelsTopLeft, Monitor, TriangleAlert, type LucideIcon } from 'lucide-react';
import { Mfd, useObservedShip, type MfdAction } from './Mfd.tsx';
import { useLang } from '../lang.tsx';
import { CoveredAction } from './MfdLeft.tsx';
import { ShipPower } from './ShipPower.tsx';
import { ShipFlight } from './ShipFlight.tsx';
import { ShipSystems } from './ShipSystems.tsx';
import { ShipPages } from './ShipPages.tsx';
import './ship-console.css';
import { BlockHeader } from './BlockHeader.tsx';

/** Ship owns its composition; telemetry and action delivery remain shared. */
export function ShipControls({ action, inert, onContextChange, status }: { action: MfdAction; inert?: boolean; onContextChange?: () => void; status?: ReactNode }) {
  const [flightTabsHost, setFlightTabsHost] = useState<HTMLDivElement | null>(null);
  const [context, setContext] = useState(0);
  const { t } = useLang();
  return (
    <Mfd inert={inert} action={action}
      summary={<div className="ship-summary-row">{status}</div>}
      zones={<div className="ship-console">
        <ShipColumn title={t('Energía', 'Power')} icon={Zap}><ShipPower key={context} action={action} /></ShipColumn>
        <ShipColumn title={t('Vuelo', 'Flight')} icon={Navigation} headerSlot={<div className="flight-tabs-host" ref={setFlightTabsHost} />}><ShipFlightInstruments /><ShipFlight tabsHost={flightTabsHost} context={context} action={action} onContextChange={() => { setContext(value => value + 1); onContextChange?.(); }} /></ShipColumn>
        <ShipColumn title={t('Sistemas de nave', 'Ship Systems')} icon={PanelsTopLeft}><ShipSystems key={context} action={action} /></ShipColumn>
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

function ShipColumn({ title, icon: Icon, children, emergency, headerSlot }: { title: string; icon: LucideIcon; children: ReactNode; emergency?: boolean; headerSlot?: ReactNode }) {
  return <section className={`ship-column${emergency ? ' ship-emergency' : ''}`} aria-label={title}>
    {headerSlot ? <header className="ship-flight-header"><BlockHeader icon={Icon}><span>{title}</span></BlockHeader>{headerSlot}</header> : <BlockHeader icon={Icon}><span>{title}</span></BlockHeader>}
    <div className="ship-column-content">{children}</div>
  </section>;
}

/** Observed instruments, independent of the selected local MFD page. */
export function ShipFlightInstruments() {
  const { vehicle, freshness } = useObservedShip();
  const { t } = useLang();
  return (
    <div className="tl ship-instrument-scope"><div className="tl-nave"><strong className="tl-class">{vehicle?.className || vehicle?.name || t('Sin datos de nave', 'No ship data')}</strong><section className={`tl-hero ${freshness}`} aria-label={t('Instrumentos de vuelo', 'Flight instruments')}>
      <SpeedReading t={t} speed={vehicle?.speed ?? null} />
      <Heading t={t} deg={vehicle?.heading ?? null} />
      <VerticalReading t={t} speed={vehicle?.verticalSpeed ?? null} />
    </section><FlightReadings t={t} v={vehicle} /></div></div>
  );
}
