import { enrichContract, type WikiIntel, type CommunityIntel } from '../contracts/index.ts';

interface Mission {
  contract: string | null;
  title: string;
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
    return enrichContract(m, i, c, enrichment.reputationLabel());
  });
  return { ...state, shard, missions };
}
