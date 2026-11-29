interface Mission {
  contract: string | null;
  title: string;
}
interface WikiIntel {
  faction: string | null;
  giver: string | null;
  rankRequired: string | null;
  reputation: { faction: string; amount: number; scope: string | null }[];
  rewardMin: number | null;
  rewardMax: number | null;
  illegal: boolean;
}
interface CommunityIntel {
  reputationValue: number | null;
  cooldown: string | null;
  hasBlueprints: boolean;
  hostiles: unknown[];
}
export interface LiveEnrichment {
  shardLabel(id: string): string;
  wiki(contract: string | null, title: string): WikiIntel | null | undefined;
  community(contract: string | null, title: string): CommunityIntel | null | undefined;
  reputationLabel(): string;
}

/** One projection for every transport, including the community-over-wiki reputation rule. */
export function projectLiveState<State extends { shard: { id: string; label: string } | null; missions: Mission[] }>(
  state: State | null, enrichment: LiveEnrichment,
) {
  if (!state) return null;
  const shard = state.shard ? { ...state.shard, label: enrichment.shardLabel(state.shard.id) } : null;
  const missions = state.missions.map(m => {
    const i = enrichment.wiki(m.contract, m.title);
    const c = enrichment.community(m.contract, m.title);
    const reputation = c?.reputationValue
      ? [{ faction: i?.faction ?? i?.giver ?? enrichment.reputationLabel(), amount: c.reputationValue, scope: null }]
      : (i?.reputation ?? []);
    return { ...m, intel: i || c ? {
      faction: i?.faction ?? null, giver: i?.giver ?? null, rankRequired: i?.rankRequired ?? null,
      reputation, rewardMin: i?.rewardMin ?? null, rewardMax: i?.rewardMax ?? null,
      illegal: i?.illegal ?? false, cooldown: c?.cooldown ?? null,
      blueprints: c?.hasBlueprints ?? false, waves: c?.hostiles.length ?? 0,
    } : null };
  });
  return { ...state, shard, missions };
}
