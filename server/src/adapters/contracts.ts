import { Contracts } from '../../../modules/contracts/index.ts';
import type { Store } from '../store/db.ts';
import { loadMissions } from '../store/missions.ts';
import type { WikiMissions } from '../game/wiki.ts';
import type { CommunityContracts } from '../game/starstrings.ts';
import { getLang, tx } from '../i18n.ts';
import type { ApplicationRequest } from '../../../shared/application-validation.ts';
import type { ApplicationResult } from '../../../shared/application-ipc.ts';

export function createContracts(store: Store, wiki: WikiMissions, community: CommunityContracts) {
  return new Contracts({
    missions: () => loadMissions(store), wiki, community, language: getLang,
    blueprints: () => store.db.prepare(
      "SELECT ts, json_extract(data, '$.name') AS name FROM events WHERE type = 'blueprint.received' ORDER BY id DESC",
    ).all() as { ts: string; name: string }[],
  });
}
export type ContractsApplication = ReturnType<typeof createContracts>;

export function contractsOperation(contracts: ContractsApplication,
  { operation, request }: Extract<ApplicationRequest, { operation: 'contracts' | 'contract' | 'blueprints' }>): ApplicationResult {
  if (operation === 'contracts') return { status: 200, body: contracts.list(request) };
  if (operation === 'blueprints') return { status: 200, body: contracts.blueprints() };
  const detail = contracts.detail(request);
  return detail ? { status: 200, body: detail }
    : { status: 404, body: { error: tx('No encuentro ese contrato', 'Contract not found') } };
}
