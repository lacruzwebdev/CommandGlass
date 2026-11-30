import { createContext, useContext, type ComponentType, type ReactNode } from 'react';
import { blockFresh, useTelemetry, type Vehicle } from '../telemetry.ts';
import './mfd.css';
import './mfd-energy.css';

export interface MfdActionProps { btn: { id: string; longPressId?: string }; label?: string; fallbackLabel?: string; children?: ReactNode }
export type MfdAction = ComponentType<MfdActionProps>;
export interface ObservedShip { vehicle: Vehicle | null; freshness: 'missing' | 'stale' | 'live' }
const ShipContext = createContext<ObservedShip>({ vehicle: null, freshness: 'missing' });
export const useObservedShip = () => useContext(ShipContext);

/** A single observation shared by Ship's instruments and controls. */
export function Mfd({ inert, summary, zones }: {
  inert?: boolean; summary?: ReactNode; zones: ReactNode;
}) {
  const { snap, failed } = useTelemetry(true, false, true);
  const vehicle = snap?.vehicle ?? null;
  const freshness = !vehicle ? 'missing' : failed || snap?.link !== 'live' || !blockFresh(snap, 'vehicle') ? 'stale' : 'live';
  const observed: ObservedShip = { vehicle, freshness };
  return (
    <ShipContext.Provider value={observed}>
      <div className="mfd" inert={inert}>
        {summary}
        {zones}
      </div>
    </ShipContext.Provider>
  );
}
