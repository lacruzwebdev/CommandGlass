import { briefingFor, factionStats, kindStats, type Mission } from './history.ts';
export * from './history.ts';

export interface WikiIntel {
  faction: string | null;
  giver: string | null;
  rankRequired: string | null;
  reputation: { faction: string; amount: number; scope: string | null }[];
  rewardMin: number | null;
  rewardMax: number | null;
  illegal: boolean;
}
export interface CommunityIntel {
  reputationValue: number | null;
  cooldown: string | null;
  hasBlueprints: boolean;
  hostiles: unknown[];
}
interface Source<T, Info> {
  lookup(contract: string | null, title: string | null): T | null;
  readonly info: Info;
}
interface Dependencies<W extends WikiIntel, C extends CommunityIntel, WI, CI> {
    missions(): Mission[];
    blueprints(): { name: string; ts: string }[];
    language(): 'en' | 'es';
    wiki: Source<W, WI>;
    community: Source<C, CI>;
}
export class Contracts<W extends WikiIntel, C extends CommunityIntel, WI, CI> {
  private readonly deps: Dependencies<W, C, WI, CI>;
  constructor(deps: Dependencies<W, C, WI, CI>) { this.deps = deps; }

  list(limit = 400) {
    const missions = this.deps.missions().map(m => ({ ...m, faction: this.deps.wiki.lookup(m.contract, m.title)?.faction ?? null }));
    const done = missions.filter(m => m.outcome !== 'open');
    return {
      missions: missions.slice(0, limit),
      kinds: kindStats(missions, this.deps.language()),
      factions: factionStats(missions, m => this.deps.wiki.lookup(m.contract, m.title)),
      wiki: this.deps.wiki.info,
      totals: {
        total: missions.length,
        completed: missions.filter(m => m.outcome === 'completed').length,
        failed: missions.filter(m => m.outcome === 'failed').length,
        abandoned: missions.filter(m => m.outcome === 'abandoned').length,
        successRate: done.length ? Math.round(100 * done.filter(m => m.outcome === 'completed').length / done.length) : null,
      },
    };
  }
  detail(id: string) {
    const all = this.deps.missions();
    const mission = all.find(m => m.id === id);
    if (!mission) return null;
    return {
      mission, briefing: briefingFor(mission, all, this.deps.language()),
      intel: this.deps.wiki.lookup(mission.contract, mission.title), wiki: this.deps.wiki.info,
      community: this.deps.community.lookup(mission.contract, mission.title), communityInfo: this.deps.community.info,
    };
  }
  blueprints() {
    const first = new Map<string, string>();
    for (const row of this.deps.blueprints()) {
      const previous = first.get(row.name);
      if (!previous || row.ts < previous) first.set(row.name, row.ts);
    }
    return { received: [...first].map(([name, ts]) => ({ name, ts })).sort((a, b) => b.ts.localeCompare(a.ts)) };
  }
}

/** Preserve the live projection: community reputation takes precedence when supplied. */
export function enrichContract<M>(mission: M, wiki: WikiIntel | null | undefined, community: CommunityIntel | null | undefined, reputationLabel: string) {
  const reputation = community?.reputationValue
    ? [{ faction: wiki?.faction ?? wiki?.giver ?? reputationLabel, amount: community.reputationValue, scope: null }]
    : (wiki?.reputation ?? []);
  return { ...mission, intel: wiki || community ? {
    faction: wiki?.faction ?? null, giver: wiki?.giver ?? null, rankRequired: wiki?.rankRequired ?? null,
    reputation, rewardMin: wiki?.rewardMin ?? null, rewardMax: wiki?.rewardMax ?? null,
    illegal: wiki?.illegal ?? false, cooldown: community?.cooldown ?? null,
    blueprints: community?.hasBlueprints ?? false, waves: community?.hostiles.length ?? 0,
  } : null };
}
