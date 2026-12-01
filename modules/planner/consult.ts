export { plannerCatalog, type PlannerSide } from "./catalog.ts";

import type { locate, PlannerSide } from "./catalog.ts";

export type Gesture = { kind: "press" | "release" | "press-also-held" | "double-tap" | "macro" }
  | { kind: "tap" | "hold"; threshold: string }
  | { kind: "direction" | "activation"; value: string };

export type ResolutionState = "resolved" | "proposed-equivalence" | "missing-equivalence" | "missing-profile" |
  "missing-binding" | "unsupported-output" | "invalid-reference" | "local-action" |
  "unresolved-game-action" | "partial-macro" | "unsupported-action" | "disabled" | "empty";

export interface PlannerRow {
  key: string; deviceId: string; device: string; kind: string; number: number;
  mode: string; sourceMode: string; layer: "normal" | "modifier";
  side: PlannerSide; zone: string; locationSource: ReturnType<typeof locate>["locationSource"]; semCandidate: boolean;
  gesture: Gesture[]; direction: string; output: string; action: string; actionLabel: string; context: string;
  state: ResolutionState; hint: string; trace: string[];
}

export function includesMode(selected: { name: string; modifier: boolean } | undefined, compare: boolean, row: PlannerRow) {
  return !selected || row.mode === selected.name || (compare && !selected.modifier && row.layer === "modifier");
}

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
