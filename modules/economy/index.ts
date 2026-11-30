import type { Balance } from '../balance/index.ts';

export interface Purchase {
  ts: string; item: string; quantity: number; price: number;
  shop: string; shopName: string; kind: string;
}
export interface Reward { ts: string; amount: number }
export interface EconomyDependencies {
  history(): { purchases: Purchase[]; rewards: Reward[] };
  balance(): Balance;
  acquireBalance(): void;
  itemName(item: string): Promise<string | null>;
}

/** Recorded movements are independent of the game's authoritative Balance. */
export class Economy {
  private readonly deps: EconomyDependencies;
  constructor(deps: EconomyDependencies) { this.deps = deps; }

  async movements() {
    const { purchases, rewards } = this.deps.history();
    this.deps.acquireBalance();
    const group = (key: (p: Purchase) => string) => {
      const groups = new Map<string, { spent: number; count: number }>();
      for (const p of purchases) {
        const value = groups.get(key(p)) ?? { spent: 0, count: 0 };
        value.spent += p.price;
        value.count++;
        groups.set(key(p), value);
      }
      return [...groups].map(([key, value]) => ({ key, ...value })).sort((a, b) => b.spent - a.spent);
    };
    const recent = purchases.slice(-60).reverse();
    const names = new Map<string, string>();
    await Promise.all([...new Set(recent.map(p => p.item))].map(async item =>
      names.set(item, await this.deps.itemName(item) ?? item)));
    return {
      balance: this.deps.balance(),
      totals: { spent: purchases.reduce((a, p) => a + p.price, 0), rewards: rewards.reduce((a, r) => a + r.amount, 0), purchases: purchases.length },
      byKind: group(p => p.kind), byShop: group(p => p.shopName).slice(0, 10),
      recent: recent.map(p => ({ ...p, name: names.get(p.item) ?? p.item })),
      rewards: rewards.slice(-30).reverse(),
    };
  }
}
