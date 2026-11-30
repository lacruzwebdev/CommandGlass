import type { MissionsResponse, MissionIntel, Mission, Briefing, WikiInfo, CommunityContract } from './types.ts';
import { applicationBody } from './application.ts';

export interface ContractDetail {
  mission: Mission;
  briefing: Briefing;
  intel: MissionIntel | null;
  wiki: WikiInfo;
  community: CommunityContract | null;
  communityInfo: { source: string; fetchedAt: string | null; channel: string; count: number; error: string | null };
}
export const listContracts = (): Promise<MissionsResponse> => applicationBody(window.commandglassApplication.contracts());
export const contractDetail = (id: string): Promise<ContractDetail> => applicationBody(window.commandglassApplication.contract(id));
export const receivedBlueprints = (): Promise<{ received: { name: string; ts: string }[] }> => applicationBody(window.commandglassApplication.blueprints());
