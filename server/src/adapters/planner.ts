import { existsSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readCitizen, readGremlin, resolvePlanner } from '../../../modules/planner/index.ts';
import type { PlannerImport, PlannerSnapshot } from '../../../shared/planner-ipc.ts';

function xml(path: string) {
  const stat = statSync(path);
  if (!stat.isFile() || stat.size > 20_000_000) throw new Error('Expected XML file under 20 MB');
  const bytes = readFileSync(path);
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return bytes.subarray(2).toString('utf16le');
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return bytes.subarray(2).swap16().toString('utf16le');
  return bytes.toString('utf8');
}

/** Processes one complete transaction synchronously inside the isolated worker. */
export function plannerSnapshot(directory: string, selection?: PlannerImport): PlannerSnapshot {
  const file = join(directory, 'planner-profiles.json');
  const saved: PlannerSnapshot['paths'] = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  const paths = { ...saved };
  if (selection) paths[selection.kind] = selection.path;
  const errors: PlannerSnapshot['errors'] = {};
  function load<T>(kind: 'citizen' | 'gremlin', parse: (text: string) => T) {
    const path = paths[kind];
    if (!path) return null;
    try { return parse(xml(path)); }
    catch (error) { errors[kind] = String(error); return null; }
  }
  const gremlin = load('gremlin', readGremlin);
  const citizen = load('citizen', readCitizen);
  const rows = gremlin ? resolvePlanner(gremlin, citizen, null) : [];
  if (selection) {
    if (errors[selection.kind]) throw new Error(errors[selection.kind]);
    writeFileSync(file + '.tmp', JSON.stringify(paths), 'utf8');
    renameSync(file + '.tmp', file);
  }
  const contexts = [...new Set(citizen?.bindings.map(binding => binding.context))];
  return { paths, errors, contexts, modes: gremlin?.modes.map(({ name, modifier }) => ({ name, modifier })) ?? [], rows };
}
