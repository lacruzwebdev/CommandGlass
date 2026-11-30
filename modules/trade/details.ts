import type { UexTerminal, UexPrice } from './market.ts';

export interface MarketDetailsDependencies {
  terminals(): Promise<UexTerminal[]>;
  prices(): Promise<UexPrice[]>;
  check(token: string): Promise<boolean>;
  save(token: string): void;
  forget(): void;
}

export class MarketDetails {
  private readonly deps: MarketDetailsDependencies;
  constructor(deps: MarketDetailsDependencies) { this.deps = deps; }

  async commodity(id: number) {
    const [terminals, prices] = await Promise.all([this.deps.terminals(), this.deps.prices()]);
    const term = new Map(terminals.filter(t => t.is_available_live && t.is_visible).map(t => [t.id, t]));
    const rows = prices.filter(p => p.id_commodity === id && term.has(p.id_terminal)).map(p => {
      const t = term.get(p.id_terminal)!;
      return {
        terminal: t.name, system: t.star_system_name, body: t.moon_name ?? t.planet_name,
        buy: p.price_buy, sell: p.price_sell, scuBuy: p.scu_buy,
        updated: new Date(1000 * p.date_modified).toISOString(),
      };
    });
    return {
      name: prices.find(p => p.id_commodity === id)?.commodity_name ?? null,
      buy: rows.filter(r => r.buy > 0).sort((a, b) => a.buy - b.buy).slice(0, 10),
      sell: rows.filter(r => r.sell > 0).sort((a, b) => b.sell - a.sell).slice(0, 10),
    };
  }

  async saveToken(value: unknown) {
    const token = typeof value === 'string' ? value.trim() : '';
    if (!/^[A-Za-z0-9]{20,128}$/.test(token)) return { code: 'invalid_token_format' as const };
    let valid: boolean;
    try { valid = await this.deps.check(token); }
    catch { return { code: 'market_unavailable' as const }; }
    if (!valid) return { code: 'invalid_token' as const };
    this.deps.save(token);
    this.deps.forget();
    return { ok: true, configured: true };
  }
}
