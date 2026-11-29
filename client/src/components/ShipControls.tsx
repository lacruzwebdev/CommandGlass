import { useState } from 'react';
import { Mfd, ShipSummary, useObservedShip, type MfdAction } from './Mfd.tsx';
import { useLang } from '../lang.tsx';
import { MfdLeft } from './MfdLeft.tsx';
import { MfdPages } from './MfdPages.tsx';
import { MfdRight } from './MfdRight.tsx';

/** Ship owns its composition; telemetry and action delivery remain shared. */
export function ShipControls({ action, inert }: { action: MfdAction; inert?: boolean }) {
  const [context, setContext] = useState(0);
  return (
    <Mfd inert={inert} action={action}
      summary={<div className="ship-observations"><ShipSummary compact /><ShipFlightInstruments /></div>}
      left={<MfdLeft key={context} action={action} />} right={<MfdRight key={context} action={action} />}>
      <MfdPages action={action} onContextChange={() => setContext(value => value + 1)} />
    </Mfd>
  );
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
