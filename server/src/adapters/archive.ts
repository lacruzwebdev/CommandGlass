import { Archive } from '../../../modules/archive/index.ts';
import type { Store } from '../store/db.ts';
import type { CommunityContracts } from '../game/starstrings.ts';
import { buildSessionSummary } from '../store/sessionSummary.ts';
import { buildWrapped } from '../store/wrapped.ts';
import { nameIndex, type VehicleName } from '../store/hangar.ts';
import { tx, fmtN } from '../i18n.ts';

export function sqliteArchive(store: Store, community: Pick<CommunityContracts, 'lookup'>, vehicleNames: () => Promise<VehicleName[]>) {
  return new Archive({
    history: () => ({ overview: store.overview(), sessions: store.listSessions(60) }),
    latest: () => store.listSessions(1)[0]?.id ?? null,
    summary: id => buildSessionSummary(store, id, community),
    year: async year => buildWrapped(store, year, nameIndex(await vehicleNames())),
  }, { tx, fmtN });
}
