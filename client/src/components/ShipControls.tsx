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
import { useControlsNavigation } from '../controls/cancellation.tsx';

/** Ship owns its composition; telemetry and action delivery remain shared. */
export function ShipControls({ action, inert, status }: { action: MfdAction; inert?: boolean; status?: ReactNode }) {
  const [flightTabsHost, setFlightTabsHost] = useState<HTMLDivElement | null>(null);
  const navigate = useControlsNavigation();
  const { t } = useLang();
  return (
    <Mfd inert={inert}
      summary={<div className="ship-summary-row">{status}</div>}
      zones={<div className="ship-console">
        <ShipColumn title={t('Energía', 'Power')} icon={Zap}><ShipPower action={action} /></ShipColumn>
        <ShipColumn title={t('Vuelo', 'Flight')} icon={Navigation} headerSlot={<div className="flight-tabs-host" ref={setFlightTabsHost} />}><ShipFlightInstruments /><ShipFlight tabsHost={flightTabsHost} action={action} onContextChange={navigate} /></ShipColumn>
        <ShipColumn title={t('Sistemas de nave', 'Ship Systems')} icon={PanelsTopLeft}><ShipSystems action={action} /></ShipColumn>
        <ShipColumn title="MFD" icon={Monitor}><ShipPages action={action} onContextChange={navigate} /></ShipColumn>
        <ShipColumn title={t('Emergencia', 'Emergency')} icon={TriangleAlert} emergency>
          <div className="ship-emergencies">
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
