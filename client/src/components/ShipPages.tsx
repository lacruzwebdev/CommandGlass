import type { MfdAction } from './Mfd.tsx';
import { MfdConfiguration } from './MfdConfiguration.tsx';

/** Local pages integration point (#47); independent of Combat's Energy selection. */
export function ShipPages({ action, onContextChange }: { action: MfdAction; onContextChange: () => void }) {
  return <MfdConfiguration action={action} onContextChange={onContextChange} />;
}
