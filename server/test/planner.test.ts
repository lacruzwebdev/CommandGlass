import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { plannerCatalog, readGremlin, readCitizen, resolvePlanner, findPlannerRows } from "../../modules/planner/index.ts";

test("the installed physical map is available offline, including mirrored views", () => {
  const [left, right, sem] = plannerCatalog;
  assert.deepEqual(left!.views.map(view => view.id), ["thumb", "face", "index", "trigger"]);
  assert.equal(left!.mirrored, true);
  assert.equal(right!.mirrored, false);
  assert.ok(sem!.zones.includes("flaps"));
  for (const device of plannerCatalog) for (const view of device.views) {
    assert.ok(existsSync(new URL(`../../client/public/${view.image}`, import.meta.url)));
    for (const spot of view.hotspots) assert.ok(device.zones.includes(spot.zone));
  }
});

const fixture = (kind: string) => readFileSync(new URL(`fixtures/planner-${kind}.xml`, import.meta.url), "utf8");

test("physical inputs remain searchable without an action chain", () => {
  const xml = fixture("gremlin").replace("</inputs>", `<input><device-id>example</device-id><input-type>button</input-type>
    <input-id>81</input-id><mode>Base</mode></input></inputs>`)
    .replace("</library>", '<action id="unknown" type="description"/></library>');
  const rows = resolvePlanner(readGremlin(xml), null, "Flight");
  for (const number of [81, 99]) {
    assert.deepEqual(findPlannerRows(rows, { search: `button ${number}` }).map(r => [r.state, r.action]), [["empty", ""]]);
  }
});

test("invalid XML, swapped file types and cyclic mode inheritance are import errors", () => {
  assert.throws(() => readCitizen(fixture("gremlin")));
  assert.throws(() => readGremlin(fixture("citizen")));
  assert.throws(() => readCitizen("<ActionMaps>"));
  assert.throws(() => readCitizen("<!DOCTYPE ActionMaps><ActionMaps/>"));
  assert.throws(() => readGremlin(fixture("gremlin").replace("<mode>Base", '<mode parent="Flight">Base')));
  assert.throws(() => readGremlin(fixture("gremlin").replace('version="14"', 'version="13"')));
});

test("search includes unplaced SEM candidates without assigning them to a photo zone", () => {
  const rows = resolvePlanner(readGremlin(fixture("gremlin")), readCitizen(fixture("citizen")), "Flight");
  assert.deepEqual(findPlannerRows(rows, { side: "SEM", search: "button 99" }).map(row => row.zone), ["unplaced"]);
  assert.equal(findPlannerRows(rows, { side: "SEM", zone: "b1", search: "99" }).length, 0);
  assert.equal(findPlannerRows(rows, { side: "L", zone: "a3", context: "eva", search: "EVA_USE" }).length, 1);
});

test("replacing a profile preserves the installed right stick map without confirming the virtual route", () => {
  const key = "2fc6ea90-ed4f-11f0-8001-444553540000";
  const xml = fixture("gremlin").replaceAll(">example<", `>${key}<`).replace("VKB L SEM", "VKB R")
    .replace("L-A3.up", "new label").replace("<input-id>99", "<input-id>2");
  const rows = resolvePlanner(readGremlin(xml), readCitizen(fixture("citizen")), "Base", false, { 1: { js: 2, confirmed: false } });
  assert.equal(rows.find(row => row.number === 2)?.locationSource, "saved-placement");
  assert.equal(rows.find(row => row.number === 2)?.zone, "trigger");
  const proposed = rows.find(row => row.number === 3)!;
  assert.equal(proposed.zone, "a2");
  assert.equal(proposed.locationSource, "bundled-profile-label");
  assert.equal(proposed.state, "proposed-equivalence");
});

test("a mixed macro keeps its vJoy match, keyboard output, partial step and ordered trace", () => {
  const xml = fixture("gremlin").replace("</library>", `<action id="unknown" type="macro">
    <macro-action type="vjoy"><property><name>vjoy-id</name><value>1</value></property>
    <property><name>input-type</name><value>button</value></property><property><name>input-id</name><value>7</value></property></macro-action>
    <macro-action type="key"><property><name>scan-code</name><value>62</value></property>
    <property><name>is-pressed</name><value>True</value></property></macro-action>
    <macro-action type="custom"/></action></library>`);
  const rows = resolvePlanner(readGremlin(xml), readCitizen(fixture("citizen")), "Base").filter(row => row.number === 99);
  assert.deepEqual(rows.map(row => row.state), ["resolved", "resolved", "unresolved-game-action", "partial-macro"]);
  assert.equal(rows[2]!.output, "F4");
  assert.match(rows[0]!.trace.join("\n"), /vjoy:.*key:.*custom:/s);
});

test("Flight inherits both contexts and tempo branches, while +MOD replaces the entire physical input", () => {
  const rows = resolvePlanner(readGremlin(fixture("gremlin")), readCitizen(fixture("citizen")), "Flight", true);
  const flight = rows.filter(row => row.mode === "Flight" && row.number === 3);
  assert.deepEqual(flight.map(row => [row.action, row.context]), [["v_boost", "flight"], ["eva_use", "eva"], ["v_brake", "flight"]]);
  assert.ok(flight.every(row => row.sourceMode === "Base" && row.zone === "a3" && row.direction === "up"));
  assert.deepEqual(flight[0]!.gesture, [{ kind: "press-also-held" }]);
  assert.deepEqual(flight[2]!.gesture, [{ kind: "hold", threshold: "0.5" }, { kind: "direction", value: "up" }, { kind: "double-tap" }]);
  const modified = rows.filter(row => row.mode === "Modifier" && row.number === 3);
  assert.deepEqual(modified.map(row => row.state), ["local-action"]);
  assert.equal(modified[0]!.layer, "modifier");
  assert.equal(resolvePlanner(readGremlin(fixture("gremlin")), null, "Modifier").find(r => r.number === 3)?.zone, "a3");
  const partial = rows.find(row => row.number === 99)!;
  assert.equal(partial.semCandidate, true);
  assert.equal(partial.state, "invalid-reference");
});
