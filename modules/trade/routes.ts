import type { UexTerminal, UexCommodity, UexPrice, UexVehicle } from './market.ts';

export const normName = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '');

/** Terminales de mercancías del sitio donde estás. Para las estaciones de salto, la del sistema en el que estás. */
export function terminalsAt(terminals: UexTerminal[], place: string, system: string | null): UexTerminal[] {
  const n = normName(place);
  if (n.length < 3) return [];
  const live = terminals.filter((t) => t.is_available_live && t.is_visible && (!system || !t.star_system_name || t.star_system_name === system));
  const names = (t: UexTerminal) => [t.displayname, t.space_station_name, t.city_name, t.outpost_name, t.nickname].filter(Boolean).map((x) => normName(x!));
  const exact = live.filter((t) => names(t).includes(n));
  if (exact.length) return exact;
  // "Seraphim Station" ↔ "Seraphim", "Arc Corp Mining Area 048" ↔ "ArcCorp Mining Area 048"…
  return live.filter((t) => names(t).some((k) => k.length > 4 && (n.includes(k) || k.includes(n))));
}

/** Nave de UEX por el nombre que da el juego ("Cutlass Black", "Drake Cutlass Black"…). */
export function vehicleByName(vehicles: UexVehicle[], name: string): UexVehicle | null {
  const n = normName(name);
  if (!n) return null;
  const exact = vehicles.find((v) => normName(v.name) === n || normName(v.name_full) === n);
  if (exact) return exact;
  // El nombre más largo que esté contenido en el del juego: "Drake Cutlass Black LTI" → "Cutlass Black".
  return (
    vehicles
      .filter((v) => normName(v.name).length > 3 && n.includes(normName(v.name)))
      .sort((a, b) => b.name.length - a.name.length)[0] ?? null
  );
}

export interface Route {
  commodity: string;
  commodityId: number;
  illegal: boolean;
  from: { id: number; name: string; system: string | null };
  to: { id: number; name: string; system: string | null };
  buy: number;
  sell: number;
  /** SCU que llevas: lo que cabe en la nave, lo que hay en la terminal y lo que te puedes permitir. */
  scu: number;
  investment: number;
  profit: number;
  /** Fecha del dato más antiguo de los dos precios. */
  updated: string;
}

/**
 * Mejores rutas de compra y venta: compras donde se vende más barato y vendes donde más pagan, dentro del mismo sistema.
 * `from`: terminales de origen (donde estás); si no, cualquiera del sistema.
 */
export function bestRoutes(
  prices: UexPrice[],
  terminals: UexTerminal[],
  commodities: UexCommodity[],
  opts: { from?: number[]; system?: string | null; scu: number; budget?: number | null; illegal?: boolean; limit?: number },
): Route[] {
  const term = new Map(terminals.filter((t) => t.is_available_live && t.is_visible).map((t) => [t.id, t]));
  const com = new Map(commodities.map((c) => [c.id, c]));
  const from = opts.from?.length ? new Set(opts.from) : null;
  const byCommodity = new Map<number, { buys: UexPrice[]; sells: UexPrice[] }>();
  for (const p of prices) {
    const t = term.get(p.id_terminal);
    if (!t) continue;
    if (opts.system && t.star_system_name !== opts.system) continue;
    const g = byCommodity.get(p.id_commodity) ?? { buys: [], sells: [] };
    if (p.price_buy > 0 && (!from || from.has(p.id_terminal))) g.buys.push(p);
    if (p.price_sell > 0) g.sells.push(p);
    byCommodity.set(p.id_commodity, g);
  }
  const out: Route[] = [];
  for (const [id, { buys, sells }] of byCommodity) {
    const c = com.get(id);
    if (c?.is_illegal && !opts.illegal) continue;
    for (const b of buys) {
      const tb = term.get(b.id_terminal)!;
      // La mejor venta de esta mercancía desde esta compra, en el mismo sistema.
      let best: UexPrice | null = null;
      for (const s of sells) {
        if (s.id_terminal === b.id_terminal) continue;
        if (term.get(s.id_terminal)!.star_system_name !== tb.star_system_name) continue;
        if (!best || s.price_sell > best.price_sell) best = s;
      }
      if (!best || best.price_sell <= b.price_buy) continue;
      let scu = opts.scu;
      if (b.scu_buy > 0) scu = Math.min(scu, b.scu_buy);
      if (opts.budget != null) scu = Math.min(scu, Math.floor(opts.budget / b.price_buy));
      if (scu <= 0) continue;
      const ts = term.get(best.id_terminal)!;
      out.push({
        commodity: c?.name ?? b.commodity_name,
        commodityId: id,
        illegal: Boolean(c?.is_illegal),
        from: { id: tb.id, name: tb.name, system: tb.star_system_name },
        to: { id: ts.id, name: ts.name, system: ts.star_system_name },
        buy: b.price_buy,
        sell: best.price_sell,
        scu,
        investment: scu * b.price_buy,
        profit: scu * (best.price_sell - b.price_buy),
        updated: new Date(1000 * Math.min(b.date_modified, best.date_modified)).toISOString(),
      });
    }
  }
  return out.sort((a, b) => b.profit - a.profit).slice(0, opts.limit ?? 12);
}
