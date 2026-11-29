import type { Balance, BalanceUnavailable } from '../balance/index.ts';
import type { TradeMarket } from './market.ts';
import { bestRoutes, terminalsAt, vehicleByName } from './routes.ts';

export interface TradeState {
  location: { name: string; system: string | null; since: string } | null;
  ship: { name: string } | null;
}

export interface TradeContext {
  current: TradeState | null;
  /** Most recent first; these are log observations, not the active telemetry vehicle. */
  recent: TradeState[];
}

export interface TradeRequest {
  budget?: 'wallet';
  scu?: number;
  illegal?: boolean;
}

export interface TradeDependencies {
  market: TradeMarket;
  balance: { snapshot(): Balance };
  acquireBalance(): void;
  context(): TradeContext;
  channel: string;
}

export class Trade {
  private readonly deps: TradeDependencies;

  constructor(deps: TradeDependencies) {
    this.deps = deps;
  }

  async calculate(request: TradeRequest = {}) {
    const { market, balance, channel } = this.deps;
    this.deps.acquireBalance();
    const useBalance = request.budget === 'wallet';
    const unavailable = (reading: Balance): Omit<BalanceUnavailable, 'error'> => ({
      code: 'balance_unavailable' as const,
      balance: reading, budget: null, routesHere: [], routesSystem: [],
    });
    const initialBalance = balance.snapshot();
    if (useBalance && initialBalance.status !== 'fresh') return unavailable(initialBalance);
    const base = { configured: market.configured, channel, source: 'UEX', sourceUrl: 'https://uexcorp.space' };
    if (!market.configured) return { ...base, balance: initialBalance };
    const [terminals, commodities, vehicles, prices] = await Promise.all([
      market.terminals(), market.commodities(), market.vehicles(), market.prices(),
    ]);
    const currentBalance = balance.snapshot();
    if (useBalance && currentBalance.status !== 'fresh') return unavailable(currentBalance);
    const context = this.deps.context();
    const states = [context.current, ...context.recent];
    const loc = states.find((s) => s?.location)?.location ?? null;
    const shipState = states.find((s) => s?.ship)?.ship ?? null;
    const vehicle = shipState ? vehicleByName(vehicles, shipState.name) : null;
    const scuParam = request.scu ?? 0;
    const scu = Number.isFinite(scuParam) && scuParam > 0 ? Math.min(Math.round(scuParam), 100_000) : (vehicle?.scu ?? 0);
    const budget = useBalance ? currentBalance.amount : null;
    const system = loc?.system ?? null;
    const here = loc ? terminalsAt(terminals, loc.name, system) : [];
    const hereIds = new Set(here.map((t) => t.id));
    const comName = new Map(commodities.map((c) => [c.id, c]));
    const herePrices = prices
      .filter((p) => hereIds.has(p.id_terminal) && (p.price_buy > 0 || p.price_sell > 0))
      .map((p) => ({
        commodity: p.commodity_name,
        commodityId: p.id_commodity,
        illegal: Boolean(comName.get(p.id_commodity)?.is_illegal),
        terminal: p.terminal_name,
        buy: p.price_buy,
        sell: p.price_sell,
        scuBuy: p.scu_buy,
        updated: new Date(1000 * p.date_modified).toISOString(),
      }))
      .sort((a, b) => a.commodity.localeCompare(b.commodity));
    const opts = { scu: scu || 1, budget, illegal: request.illegal ?? false };
    return {
      ...base,
      error: market.lastError,
      fetchedAt: market.fetchedAt('commodities_prices_all'),
      place: loc ? { name: loc.name, system, since: loc.since, live: Boolean(context.current?.location) } : null,
      terminals: here.map((t) => ({ id: t.id, name: t.name })),
      here: herePrices,
      ship: shipState ? { name: shipState.name, uex: vehicle?.name_full ?? null, scu: vehicle?.scu ?? null } : null,
      scu,
      balance: currentBalance,
      budget,
      routesHere: here.length && scu ? bestRoutes(prices, terminals, commodities, { ...opts, from: [...hereIds], limit: 8 }) : [],
      routesSystem: system && scu ? bestRoutes(prices, terminals, commodities, { ...opts, system, limit: 10 }) : [],
      commodities: [...new Map(prices.map((p) => [p.id_commodity, p.commodity_name])).entries()]
        .map(([id, name]) => ({ id, name }))
        .sort((a, b) => a.name.localeCompare(b.name)),
    };
  }
}
