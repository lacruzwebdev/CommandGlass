import { useState } from 'react';
import { Mfd, type MfdAction } from './Mfd.tsx';
import { MfdLeft } from './MfdLeft.tsx';
import { MfdPages } from './MfdPages.tsx';
import { MfdRight } from './MfdRight.tsx';

/** Ship owns its composition; telemetry and action delivery remain shared. */
export function ShipControls({ action, inert }: { action: MfdAction; inert?: boolean }) {
  const [context, setContext] = useState(0);
  return (
    <Mfd inert={inert} action={action} left={<MfdLeft key={context} action={action} />} right={<MfdRight key={context} action={action} />}>
      <MfdPages action={action} onContextChange={() => setContext(value => value + 1)} />
    </Mfd>
  );
}
