import layouts from "./layouts.ts";
import proposed from "./placements.ts";

// Anchor coordinates are normalized image coordinates. For a mirrored view
// flip the photograph and display its anchors at 1 - x.
export const plannerCatalog = [
  { side: "L", mirrored: true, ...layouts[0]! },
  { side: "R", mirrored: false, ...layouts[0]! },
  { side: "SEM", mirrored: false, ...layouts[1]! },
] as const;

export type PlannerSide = typeof plannerCatalog[number]["side"];
type Placements = Readonly<Record<string, { side: PlannerSide; zone: string }>>;
export const proposedPlacements: Placements = proposed;

// Independently saved decisions in SC Control Planner's installed map.
export const savedPlacements: Placements = {
  "2fc6ea90-ed4f-11f0-8001-444553540000/button/2": { side: "R", zone: "trigger" },
};
export const vjoyBindings: Readonly<Record<number, { js: number; confirmed: boolean }>> = {
  1: { js: 2, confirmed: true }, 2: { js: 1, confirmed: true },
};

export function locate(key: string, device: string, kind: string, hint: string) {
  const sem = /SEM/i.test(device);
  const side: PlannerSide = sem || /\bL\b/i.test(device) ? "L" : "R";
  const saved = savedPlacements[key.toLowerCase()];
  if (saved) return { ...saved, locationSource: "saved-placement", semCandidate: false } as const;
  const moduleZone = sem && /^(?:SEM[- .])?(A[12]|B[123]|C1|SW[12]|START|FLAPS|GEAR|MODE-SELECTOR)$/i.exec(hint.trim());
  if (moduleZone) return { side: "SEM", zone: moduleZone[1]!.toLowerCase(), locationSource: "profile-label", semCandidate: false } as const;
  const trigger = /\b(MAIN|RAPID)-TRIG-([LR])\.(?:stage-[12]|up|down)\b/i.exec(hint);
  if (trigger) return {
    side: trigger[2]!.toUpperCase() as PlannerSide, zone: trigger[1]!.toUpperCase() === "MAIN" ? "trigger" : "rapid-fire",
    locationSource: "profile-label", semCandidate: false,
  } as const;
  const part = /[LR]-(A[1-4]|B1|C1|D1|[XYZ]-Axis)\b/.exec(hint)?.[1]?.toLowerCase();
  const bundled = proposedPlacements[key.toLowerCase()];
  if (!part && bundled) return { ...bundled, locationSource: "bundled-profile-label", semCandidate: false } as const;
  return { side, zone: part === "z-axis" ? "twist" : part ?? "unplaced",
    locationSource: part ? "profile-label" : "unplaced",
    semCandidate: !part && sem && kind === "button" && !/\b[LR]-[a-z0-9]+/i.test(hint),
  } as const;
}
