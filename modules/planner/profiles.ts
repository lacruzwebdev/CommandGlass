import { DOMParser, type Element } from "@xmldom/xmldom";

function parse(xml: string, rootName: string) {
  if (xml.length > 20_000_000 || /<!DOCTYPE/i.test(xml)) throw new Error("Unsupported XML document");
  const root = new DOMParser({ onError: (_level, message) => { throw new Error(message); } })
    .parseFromString(xml, "application/xml").documentElement;
  if (!root || root.tagName !== rootName) throw new Error(`Expected ${rootName} XML`);
  return root;
}

export function children(node: Element | undefined, name: string): Element[] {
  return Array.from(node?.childNodes ?? []).filter((child): child is Element => child.nodeType === 1 && child.nodeName === name);
}
export const child = (node: Element, name: string) => children(node, name)[0];
const text = (node: Element, name: string) => child(node, name)?.textContent?.trim() ?? "";
function required(node: Element, name: string) {
  const value = text(node, name);
  if (!value) throw new Error(`Missing ${name} in ${node.tagName}`);
  return value;
}
export function property(node: Element, name: string) {
  const found = children(node, "property").find(prop => text(prop, "name") === name);
  return found ? text(found, "value") : "";
}

export function readCitizen(xml: string) {
  const root = parse(xml, "ActionMaps");
  const bindings = children(root, "actionmap").flatMap(map => children(map, "action").flatMap(action =>
    children(action, "rebind").flatMap(bind => {
      const input = bind.getAttribute("input")?.trim().toLowerCase();
      if (!input || /^js\d+_$/.test(input)) return [];
      const activation = bind.getAttribute("activationMode") ?? action.getAttribute("activationMode") ?? "";
      const gesture = bind.getAttribute("multiTap") === "2" || activation === "double_tap" ? "Doble pulsación" : activation;
      return [{ input, gesture, action: action.getAttribute("name") ?? "", context: map.getAttribute("name") ?? "" }];
    })));
  return { name: root.getAttribute("profileName") ?? "Star Citizen", bindings };
}

export function readGremlin(xml: string) {
  const root = parse(xml, "profile");
  if (root.getAttribute("version") !== "14") throw new Error("Expected Joystick Gremlin v14");
  const devices = new Map<string, string>();
  for (const node of children(child(root, "devices"), "device")) {
    const id = required(node, "device-id");
    if (devices.has(id)) throw new Error("Duplicate device");
    devices.set(id, required(node, "device-name"));
  }
  const parents = new Map<string, string>();
  for (const node of children(child(root, "modes"), "mode")) {
    const mode = node.textContent?.trim();
    if (!mode || parents.has(mode)) throw new Error("Invalid mode");
    parents.set(mode, node.getAttribute("parent")?.trim() ?? "");
  }
  const modes = [...parents.keys()].map(name => {
    const lineage = new Set<string>();
    for (let mode = name; mode; mode = parents.get(mode)!) {
      if (!parents.has(mode) || lineage.has(mode)) throw new Error("Invalid mode hierarchy");
      lineage.add(mode);
    }
    return { name, lineage: [...lineage], modifier: [...lineage].some(m => /\b(modifier|modificador|shift)\b/i.test(m)) };
  });
  const actions = new Map<string, Element>();
  for (const node of children(child(root, "library"), "action")) {
    const id = node.getAttribute("id");
    if (!id || actions.has(id)) throw new Error("Invalid action ID");
    actions.set(id, node);
  }
  const inputs = children(child(root, "inputs"), "input").map(node => {
    const mode = required(node, "mode");
    const deviceId = required(node, "device-id");
    const kind = required(node, "input-type");
    const number = Number(required(node, "input-id"));
    if (!parents.has(mode) || !Number.isSafeInteger(number)) throw new Error("Invalid physical input");
    return { key: `${deviceId}/${kind}/${number}`, kind, number, deviceId, device: devices.get(deviceId) ?? deviceId, mode,
      roots: children(node, "action-configuration").map(config => required(config, "root-action")) };
  });
  if (!inputs.length || !modes.length) throw new Error("Missing modes or inputs");
  return { modes, actions, inputs };
}
export type GremlinProfile = ReturnType<typeof readGremlin>;
export type CitizenProfile = ReturnType<typeof readCitizen>;
