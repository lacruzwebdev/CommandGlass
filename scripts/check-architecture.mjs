import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';

const root = resolve(process.argv[2] ?? '.');
const paths = [];
function walk(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (['node_modules', 'dist', 'build'].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (['desktop/test', 'desktop/test-dist'].includes(relative(root, path).replaceAll('\\', '/'))) continue;
    if (entry.isDirectory()) walk(path);
    else if (/\.(?:ts|tsx|mjs|js)$/.test(path)) paths.push(path);
  }
}
for (const scope of ['modules', 'server/src', 'client/src', 'desktop', 'shared']) walk(join(root, scope));
const name = path => relative(root, path).replaceAll('\\', '/');
const capability = path => /^modules\/([^/]+)\//.exec(name(path))?.[1];
const errors = [];
const inventoryPath = join(root, 'docs/agents/legacy-architecture.json');
const inventory = existsSync(inventoryPath) ? JSON.parse(readFileSync(inventoryPath, 'utf8')) : {};
const legacy = new Set(Object.entries(inventory).flatMap(([dir, files]) => files.map(file => `${dir}/${file}`)));
const migrated = new Set([
  'server/src/main.ts', 'client/src/balance.tsx', 'shared/balance.ts',
  'client/src/application.ts', 'shared/application-ipc.ts',
  'desktop/worker-requests.ts', 'desktop/application-ipc.ts', 'desktop/application-preload.ts',
  'desktop/main.ts', 'desktop/preload.ts', 'desktop/screen-preload.ts',
  'client/src/components/Mercado.tsx',
  'client/src/live.tsx', 'client/src/stream.ts',
  'client/src/preferences.ts', 'client/src/lang.tsx', 'client/src/theme.ts',
  'desktop/worker-live.ts', 'desktop/live-ipc.ts',
  'client/src/controls/cancellation.tsx', 'client/src/views/Mandos.tsx',
  'client/src/controls/transport.ts', 'client/src/components/GameFocus.tsx', 'desktop/worker-keyboard.ts',
  'client/src/components/ShipControls.tsx', 'client/src/components/ShipFlight.tsx',
  'client/src/components/ShipPages.tsx', 'client/src/components/MfdLeft.tsx',
  'desktop/ships-ipc.ts', 'client/src/ships.ts',
  'server/src/game/catalog.ts', 'server/src/store/hangar.ts',
  'desktop/history-ipc.ts', 'shared/history-ipc.ts', 'client/src/history.ts',
  'client/src/views/Bitacora.tsx',
  'client/src/combat.ts', 'client/src/views/Combate.tsx', 'client/src/views/Comercio.tsx',
  'client/src/economy.ts',
  'shared/archive-ipc.ts', 'client/src/archive.ts', 'client/src/views/Archivo.tsx',
  'client/src/components/SessionSummary.tsx',
  'client/src/clientLog.ts', 'client/src/desktop.tsx', 'client/src/components/Diagnostics.tsx',
  'shared/diagnostics-ipc.ts', 'desktop/diagnostics-ipc.ts',
  'client/src/contacts.ts', 'client/src/views/Contactos.tsx', 'shared/contacts-ipc.ts',
  'client/src/contracts.ts', 'client/src/views/Contratos.tsx', 'shared/contracts-ipc.ts',
  'client/src/components/ContractGains.tsx',
  'client/src/telemetry.ts', 'client/src/telemetry-read.ts', 'client/src/telemetry-types.ts',
  'client/src/components/Mfd.tsx', 'client/src/views/Telemetria.tsx',
  'client/src/map-read.ts', 'client/src/views/Mapa.tsx',
]);
const graph = new Map(paths.map(path => [path, []]));
for (const file of paths) {
  if (!capability(file) && !name(file).startsWith('server/src/adapters/') && !migrated.has(name(file)) && !legacy.has(name(file))) {
    errors.push(`${name(file)}: unclassified runtime source; migrate or inventory explicitly`);
  }
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  function visit(node) {
    let specifier;
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) specifier = node.moduleSpecifier;
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) specifier = node.argument.literal;
    if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) specifier = node.moduleReference.expression;
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText(source) === 'require')) specifier = node.arguments[0];
    if (specifier && ts.isStringLiteralLike(specifier)) {
      const value = specifier.text;
      const target = value.startsWith('.') ? resolve(dirname(file), value) : null;
      if (migrated.has(name(file)) && name(file).startsWith('client/') &&
          (value === 'electron' || value.startsWith('node:') || target && /^(server|desktop)\//.test(name(target)))) {
        errors.push(`${name(file)}: presentation transport bypass ${value}`);
      }
      const resolved = target && [target, `${target}.ts`, `${target}.tsx`, join(target, 'index.ts')].find(path => graph.has(path));
      if (resolved) graph.get(file).push(resolved);
      if (capability(file) && (!target || !capability(target))) {
        errors.push(`${name(file)}: forbidden dependency ${value}`);
      }
      if (target && capability(target) && capability(target) !== capability(file) && name(target) !== `modules/${capability(target)}/index.ts`) {
        errors.push(`${name(file)}: private module access ${value}`);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
}
const complete = new Set();
function cycles(file, stack = []) {
  if (stack.includes(file)) {
    errors.push(`dependency cycle: ${[...stack.slice(stack.indexOf(file)), file].map(name).join(' -> ')}`);
    return;
  }
  if (complete.has(file)) return;
  for (const target of graph.get(file)) cycles(target, [...stack, file]);
  complete.add(file);
}
for (const file of paths) cycles(file);
const capabilities = new Map();
for (const [file, targets] of graph) {
  const from = capability(file);
  if (!from) continue;
  if (!capabilities.has(from)) capabilities.set(from, new Set());
  for (const target of targets) {
    const to = capability(target);
    if (to && to !== from) capabilities.get(from).add(to);
  }
}
function capabilityCycles(from, stack = []) {
  if (stack.includes(from)) {
    errors.push(`capability cycle: ${[...stack, from].join(' -> ')}`);
    return;
  }
  for (const to of capabilities.get(from) ?? []) capabilityCycles(to, [...stack, from]);
}
for (const from of capabilities.keys()) capabilityCycles(from);
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else console.log(`Architecture OK (${paths.length} source files)`);
