export { plannerCatalog, savedPlacements, proposedPlacements, vjoyBindings, type PlannerSide } from "./catalog.ts";
export { readGremlin, readCitizen, type GremlinProfile, type CitizenProfile } from "./profiles.ts";
export { resolvePlanner, includesMode, type PlannerRow, type Gesture } from "./resolve.ts";

import type { PlannerSide } from "./catalog.ts";
import type { PlannerRow } from "./resolve.ts";

export interface PlannerFilter {
  side?: PlannerSide;
  zone?: string;
  context?: string;
  search?: string;
}

export function actionName(id: string) {
  const words = id.replace(/^v_/, '').replaceAll('_', ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\beva\b/gi, 'EVA');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function findPlannerRows(rows: readonly PlannerRow[], filter: PlannerFilter) {
  const search = filter.search?.trim().toLocaleLowerCase();
  return rows.filter(row => {
    if (filter.context && row.context !== filter.context) return false;
    if (filter.zone && row.zone !== filter.zone) return false;
    if (filter.side && row.side !== filter.side) {
      const candidate = filter.side === "SEM" && row.semCandidate;
      const combinedDevice = !filter.zone && filter.side === "L" && row.side === "SEM" && /SEM/i.test(row.device);
      if (!candidate && !combinedDevice) return false;
    }
    return !search || [row.key, row.device, `${row.kind} ${row.number}`, row.hint, row.action, row.actionLabel,
      actionName(row.action), row.output, row.context].join(" ").toLocaleLowerCase().includes(search);
  });
}
