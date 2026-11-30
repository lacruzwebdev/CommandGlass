import type { MissionsResponse, MissionIntel, Mission, Briefing, WikiInfo, CommunityContract } from './types.ts';
import type { ApplicationResult } from '../../shared/application-ipc.ts';
import { getJson } from './live.tsx';

export interface ContractDetail {
  mission: Mission;
  briefing: Briefing;
  intel: MissionIntel | null;
  wiki: WikiInfo;
  community: CommunityContract | null;
  communityInfo: { source: string; fetchedAt: string | null; channel: string; count: number; error: string | null };
}
async function result<T>(pending: Promise<ApplicationResult>): Promise<T> {
  const response = await pending;
  if (response.status >= 400) throw new Error('Contracts request failed');
  return response.body as T;
}
export const listContracts = (): Promise<MissionsResponse> => window.commandglassApplication
  ? result(window.commandglassApplication.contracts()) : getJson('/api/missions');
export const contractDetail = (id: string): Promise<ContractDetail> => window.commandglassApplication
  ? result(window.commandglassApplication.contract(id)) : getJson(`/api/missions/${encodeURIComponent(id)}`);
export const receivedBlueprints = (): Promise<{ received: { name: string; ts: string }[] }> => window.commandglassApplication
  ? result(window.commandglassApplication.blueprints()) : getJson('/api/blueprints');
