import { child, children, property, type GremlinProfile, type CitizenProfile } from "./profiles.ts";
import { locate, vjoyBindings, type PlannerSide } from "./catalog.ts";
import labels from "./labels-es.ts";

type Action = NonNullable<ReturnType<GremlinProfile["actions"]["get"]>>;
type Input = GremlinProfile["inputs"][number];
type Mode = GremlinProfile["modes"][number];
export type Gesture = { kind: "press" | "release" | "press-also-held" | "double-tap" | "macro" }
  | { kind: "tap" | "hold"; threshold: string }
  | { kind: "direction" | "activation"; value: string };
const translations: Readonly<Record<string, string>> = labels;

type ResolutionState = "resolved" | "proposed-equivalence" | "missing-equivalence" | "missing-profile" |
  "missing-binding" | "unsupported-output" | "invalid-reference" | "local-action" |
  "unresolved-game-action" | "partial-macro" | "unsupported-action" | "disabled" | "empty";

export interface PlannerRow {
  key: string; deviceId: string; device: string; kind: string; number: number;
  mode: string; sourceMode: string; layer: "normal" | "modifier";
  side: PlannerSide; zone: string; locationSource: ReturnType<typeof locate>["locationSource"]; semCandidate: boolean;
  gesture: Gesture[]; direction: string; output: string; action: string; actionLabel: string; context: string;
  state: ResolutionState; hint: string; trace: string[];
}

/** null mode selects all modes. A missing Citizen profile still permits partial Gremlin chains. */
export function resolvePlanner(profile: GremlinProfile, citizen: CitizenProfile | null,
  modeName: string | null, compareModifier = false, equivalences = vjoyBindings): PlannerRow[] {
  if (modeName !== null && !profile.modes.some(m => m.name === modeName)) throw new Error("Unknown Gremlin mode");
  const selected = profile.modes.find(m => m.name === modeName);
  const result: PlannerRow[] = [];
  let visitedActions = 0;
  for (const mode of profile.modes) {
    const effective = new Map<string, Input>();
    for (const ancestor of mode.lineage) for (const input of profile.inputs) {
      if (input.mode === ancestor && !effective.has(input.key)) effective.set(input.key, input);
    }
    for (const input of effective.values()) resolveInput(mode, input);
  }
  return withKnownLocations(result).filter(r => includesMode(selected, compareModifier, r));

  function resolveInput(mode: Mode, input: Input) {
    const unique = new Set<string>();
    let emptyHint = "";
    for (const root of input.roots) walk(root, "", [], [], new Set());
    if (!unique.size) emit("empty", emptyHint, [], [], "");

    function emit(state: ResolutionState, hint: string, gesture: Gesture[], trace: string[], output: string, action = "", context = "") {
      const direction = /\b[LR]-(?:A[134]|C1)\.(up|right|down|left|press-in)\b/i.exec(hint)?.[1] ??
        (input.kind === "hat" ? gesture.flatMap(g => g.kind === "direction" ? [g.value] : [])[0] : "");
      const row: PlannerRow = {
        key: input.key, kind: input.kind, number: input.number, device: input.device, deviceId: input.deviceId,
        mode: mode.name, sourceMode: input.mode, layer: mode.modifier ? "modifier" : "normal",
        ...locate(input.key, input.device, input.kind, hint), hint, gesture, direction: direction?.toLowerCase() ?? "",
        state, trace, output, action, actionLabel: Object.hasOwn(translations, action) ? translations[action]! : action.replaceAll("_", " "), context,
      };
      const identity = JSON.stringify(row);
      if (!unique.has(identity)) result.push(row);
      unique.add(identity);
    }

    function map(vjoy: number, kind: string, number: number, hint: string, gesture: Gesture[], trace: string[]) {
      const output = `vJoy ${vjoy} / ${kind} ${number}`;
      const equivalence = equivalences[vjoy];
      if (!equivalence) return emit("missing-equivalence", hint, gesture, trace, output);
      const axes = ["x", "y", "z", "rotx", "roty", "rotz", "slider1", "slider2"];
      const suffix = kind === "button" ? `button${number}` : kind === "hat" ? `hat${number}_` : kind === "axis" ? axes[number - 1] : null;
      if (!suffix) return emit("unsupported-output", hint, gesture, trace, output);
      const token = `js${equivalence.js}_${suffix}`;
      const matches = citizen?.bindings.filter(b => kind === "hat" ? b.input.startsWith(token) : b.input === token);
      if (!matches?.length) return emit(citizen ? "missing-binding" : "missing-profile", hint, gesture, trace, `${output} → ${token}`);
      for (const binding of matches) {
        const direction = kind === "hat" ? binding.input.slice(token.length) : "";
        const parts = [...gesture];
        if (direction) parts.push({ kind: "direction", value: direction });
        if (binding.activation === "double_tap") parts.push({ kind: "double-tap" });
        else if (binding.activation) parts.push({ kind: "activation", value: binding.activation });
        emit(equivalence.confirmed ? "resolved" : "proposed-equivalence", hint, parts,
          trace, `${output} → ${binding.input}`, binding.action, binding.context);
      }
    }

    function walk(id: string, inheritedHint: string, gesture: Gesture[], trace: string[], path: Set<string>) {
      if (++visitedActions > 250_000) throw new Error("Gremlin action graph is too large");
      const node = profile.actions.get(id);
      if (!node || path.has(id) || path.size >= 64) return emit("invalid-reference", inheritedHint, gesture, trace, id);
      const type = node.getAttribute("type") ?? "";
      const label = property(node, "action-label");
      const hint = !label || label === "None" || label === "Root" ? inheritedHint : label;
      const chain = [...trace, `${type} [${id}] ${properties(node)}`.trim()];
      const activation = property(node, "activation-mode");
      if (activation === "deactivated") return emit("disabled", hint, gesture, [...chain, node.toString()], `Desactivada: ${type}`, "", "Gremlin");
      const conditioned = [...gesture];
      if (activation === "press" || activation === "release") conditioned.push({ kind: activation });
      function sequence(name: string, branch: Gesture[]) {
        let steps = chain;
        for (const ref of children(child(node!, name), "action-id")) {
          const next = ref.textContent?.trim() ?? "";
          const action = profile.actions.get(next);
          if (action?.getAttribute("type") === "response-curve") steps = [...steps, action.toString()];
          walk(next, hint, branch, steps, new Set(path).add(id));
        }
      }
      switch (type) {
        case "root": return sequence("actions", conditioned);
        case "tempo": {
          const raw = property(node, "threshold");
          const threshold = raw && Number.isFinite(Number(raw)) ? String(Number(Number(raw).toFixed(3))) : raw;
          const tap: Gesture = property(node, "activate-on") === "press" ? { kind: "press-also-held" } : { kind: "tap", threshold };
          sequence("short-actions", [...conditioned, tap]);
          return sequence("long-actions", [...conditioned, { kind: "hold", threshold }]);
        }
        case "map-to-vjoy": return map(Number(property(node, "vjoy-device-id")), property(node, "vjoy-input-type"),
          Number(property(node, "vjoy-input-id")), hint, conditioned, chain);
        case "change-mode": {
          const targets = children(node, "target-mode").map(target => property(target, "name")).join(", ");
          return emit("local-action", hint, conditioned, chain, `Modo: ${property(node, "change-type")} ${targets}`, "", "Gremlin");
        }
        case "description":
        case "response-curve": emptyHint ||= hint; return;
        case "map-to-mouse": return emit("unresolved-game-action", hint, conditioned, chain,
          `Ratón: ${property(node, "mode")} · dirección ${property(node, "direction")}°`, "", "Ratón");
        case "macro": {
          const steps = children(node, "macro-action");
          const macroTrace = [...chain, ...steps.map(step => `${step.getAttribute("type")}: ${properties(step)}`)];
          const macroGesture: Gesture[] = [...conditioned, { kind: "macro" }];
          const keys = [];
          let partial = false;
          for (const step of steps) {
            switch (step.getAttribute("type")) {
              case "vjoy":
                if (property(step, "value") !== "False") map(Number(property(step, "vjoy-id")), property(step, "input-type"),
                  Number(property(step, "input-id")), hint, macroGesture, macroTrace);
                break;
              case "key":
                if (property(step, "is-pressed") === "True") keys.push(keyName(step));
                break;
              case "pause": break;
              default: partial = true;
            }
          }
          if (keys.length) emit("unresolved-game-action", hint, macroGesture, macroTrace, keys.join(" + "), "", "Teclado");
          if (partial) emit("partial-macro", hint, conditioned, macroTrace, "Macro");
          return;
        }
        default: return emit("unsupported-action", hint, conditioned, chain, type);
      }
    }
  }
}

function keyName(step: Action) {
  const code = Number(property(step, "scan-code"));
  const extended = property(step, "is-extended");
  switch (code) {
    case 62: return "F4";
    case 49: return "N";
    case 56: return extended === "True" ? "Alt derecho" : "Alt izquierdo";
    default: return `Tecla scan-code ${code} (extended=${extended})`;
  }
}

function properties(node: Action) {
  return children(node, "property").map(p => `${child(p, "name")?.textContent}=${child(p, "value")?.textContent}`).join("; ");
}

export function includesMode(selected: Pick<Mode, "name" | "modifier"> | undefined, compare: boolean, row: PlannerRow) {
  return !selected || row.mode === selected.name || (compare && !selected.modifier && row.layer === "modifier");
}

// Only an unambiguous placement belongs to the physical key across modes.
function withKnownLocations(rows: PlannerRow[]) {
  const locations = new Map<string, PlannerRow | null>();
  for (const r of rows) {
    if (r.zone === 'unplaced') continue;
    const previous = locations.get(r.key);
    if (previous === undefined) locations.set(r.key, r);
    else if (previous && (previous.side !== r.side || previous.zone !== r.zone)) locations.set(r.key, null);
  }
  return rows.map(r => {
    const known = r.zone === 'unplaced' && locations.get(r.key);
    return known ? { ...r, side: known.side, zone: known.zone, locationSource: known.locationSource, semCandidate: false } : r;
  });
}
