import type { ShipUse, VehicleName } from './types.ts';
export type { ShipUse, VehicleName } from './types.ts';
export type ComponentType = 'Shield' | 'PowerPlant' | 'Cooler' | 'QuantumDrive';
export interface StockItem { slot: string; type: string; size: number | null; name: string; className: string }
export interface ShipSpec {
  className: string; name: string; manufacturer: string | null; role: string | null; size: number | null;
  crew: { min: number | null; max: number | null }; cargo: number | null; medicalTier: number | null;
  speed: { scm: number | null; max: number | null };
  quantum: { speed: number | null; range: number | null; fuel: number | null; spool: number | null };
  hull: number | null; shield: { hp: number | null; faces: string | null };
  weapons: { turretDps: number | null; missiles: number | null; missileDamage: number | null };
  insurance: { claim: number | null; expedite: number | null; expediteCost: number | null };
  image: string | null; description: string | null; webUrl: string | null; stock: StockItem[]; version: string | null;
}
export interface Upgrade {
  name: string; className: string; manufacturer: string | null; grade: string | null; klass: string | null;
  stat: number | null; statLabel: string; price: number | null; shop: string | null;
}
export const COMPONENT_LABEL = {
  Shield: { es: 'Escudo', en: 'Shield' },
  PowerPlant: { es: 'Planta de energía', en: 'Power Plant' },
  Cooler: { es: 'Refrigerador', en: 'Cooler' },
  QuantumDrive: { es: 'Motor cuántico', en: 'Quantum Drive' },
};
export const STAT_LABEL = {
  Shield: { es: 'Vida del escudo', en: 'Shield HP' },
  PowerPlant: { es: 'Segmentos de energía', en: 'Power segments' },
  Cooler: { es: 'Segmentos de refrigeración', en: 'Cooling segments' },
  QuantumDrive: { es: 'Velocidad (Mm/s)', en: 'Speed (Mm/s)' },
};
export interface Catalog {
  vehicleNames(): Promise<VehicleName[]>;
  itemName(className: string): Promise<string | null>;
  ship(className: string): Promise<ShipSpec | null>;
  upgrades(type: ComponentType, size: number): Promise<Upgrade[]>;
}
export interface ShipHistoryState {
  fleet: { total: number; entitlements: number; at: string } | null;
  loadout: Record<string, { cls: string; at: string }>;
  lastEventAt: string | null;
}
export interface ShipsDependencies {
  catalog: Catalog;
  history: { states(): ShipHistoryState[]; list(resolve: (display: string) => VehicleName | null): ShipUse[] };
  localItemName(className: string): string | null;
  language(): 'en' | 'es';
}
/** Read-only historical queries. Deliberately has no telemetry or preference-writing port. */
export class Ships {
  private deps: ShipsDependencies;
  constructor(deps: ShipsDependencies) { this.deps = deps; }
  names() { return this.deps.catalog.vehicleNames(); }
  async resolver() { return nameIndex(await this.names()); }
  async itemName(className: string) {
    return this.deps.localItemName(className) ?? await this.deps.catalog.itemName(className) ?? className;
  }
  async list() {
    const ships = this.deps.history.list(await this.resolver());
    const states = this.deps.history.states();
    const fleet = states.find(s => s.fleet)?.fleet ?? null;
    const withGear = states.find(s => s.loadout && Object.keys(s.loadout).length > 0);
    const loadout = await Promise.all(Object.entries(withGear?.loadout ?? {}).map(async ([port, v]) => ({
      port, ...v, name: await this.itemName(v.cls),
    })));
    return { ships, fleet, loadout, loadoutAt: withGear?.lastEventAt ?? null };
  }
  async detail(className: string) {
    const spec = await this.deps.catalog.ship(className);
    if (!spec) return null;
    const slots = new Map<string, { type: ComponentType; size: number; stock: string[] }>();
    for (const s of spec.stock) {
      if (!Object.hasOwn(COMPONENT_LABEL, s.type) || s.size === null) continue;
      const key = `${s.type}-${s.size}`;
      const slot = slots.get(key) ?? { type: s.type as ComponentType, size: s.size, stock: [] };
      slot.stock.push(s.name);
      slots.set(key, slot);
    }
    const lang = this.deps.language();
    const upgrades = await Promise.all([...slots.values()].map(async s => ({
      ...s, label: COMPONENT_LABEL[s.type][lang],
      options: (await this.deps.catalog.upgrades(s.type, s.size)).slice(0, 8).map(o => ({ ...o, statLabel: STAT_LABEL[s.type][lang] })),
    })));
    return { spec, upgrades };
  }
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/** Resolve display names and translated game keys without changing the active telemetry vehicle. */
export function nameIndex(vehicles: VehicleName[]) {
  const exact = new Map<string, VehicleName>();
  const bag = new Map<string, VehicleName>();
  const key = (s: string) => norm(s).split(' ').sort().join(' ');
  const put = (m: Map<string, VehicleName>, k: string, v: VehicleName) => {
    const old = m.get(k);
    if (!old || v.className.length < old.className.length) m.set(k, v);
  };
  for (const v of vehicles) {
    for (const n of [v.gameName, v.name, `${v.className.split('_')[0]} ${v.name}`]) {
      if (!n) continue;
      put(exact, norm(n), v);
      put(bag, key(n), v);
    }
    exact.set(norm(v.className), v);
  }
  return (display: string): VehicleName | null => {
    const clean = display.replace(/^@vehicle_name/i, '');
    return exact.get(norm(clean)) ?? bag.get(key(clean)) ?? null;
  };
}
export { foldShips, type ShipEventRow } from './history.ts';
