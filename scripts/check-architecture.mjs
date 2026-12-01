import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { isBuiltin } from 'node:module';
import ts from 'typescript';

const root = resolve(process.argv[2] ?? '.');
const paths = [];
function walk(dir) {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (['desktop/test', 'desktop/test-dist', 'desktop/build', 'desktop/dist'].includes(relative(root, path).replaceAll('\\', '/'))) continue;
    if (entry.isDirectory()) walk(path);
    else if (/\.(?:[cm]?[tj]s|[tj]sx)$/.test(path)) paths.push(path);
  }
}
for (const scope of ['modules', 'server/src', 'client/src', 'desktop', 'shared']) walk(join(root, scope));
const name = path => relative(root, path).replaceAll('\\', '/');
const capability = path => /^modules\/([^/]+)\//.exec(name(path))?.[1];
const errors = [];
const graph = new Map(paths.map(path => [path, []]));
const renderPackage = /^(?:react|react-dom|lucide-react|three|@fontsource\/[^/]+)(?:\/|$)/;
const workerRule = /^server\/src\/(?:parser\/|state\/|(?:alerts|i18n)\.ts$)/;
const native = 'server/src/native/';
const nativeEntry = `${native}index.ts`;
const nativePackages = new Set(['node:child_process', 'node:fs', 'node:path', 'node:readline']);
const workerAdapter = /^server\/src\/(?:(?:adapters|cli|game|ingest|store)\/|(?:main|config|log|zip|diagnostics)\.ts$)/;
const transports = new Set(['fetch', 'EventSource', 'XMLHttpRequest', 'WebSocket']);
for (const file of paths) {
  const origin = name(file);
  if (origin.startsWith('modules/') && !capability(file)) errors.push(`${origin}: unclassified runtime source; assign a capability`);
  const worker = origin.startsWith('server/src/');
  if (worker && !workerRule.test(origin) && !workerAdapter.test(origin) && !origin.startsWith(native)) {
    errors.push(`${origin}: unclassified runtime source; assign a worker role`);
  }
  const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
  function visit(node) {
    if (!workerAdapter.test(origin) && !origin.startsWith('desktop/') && (ts.isCallExpression(node) || ts.isNewExpression(node))) {
      const api = node.expression.getText(source).replace(/^(?:window|globalThis)\./, '');
      if (transports.has(api)) errors.push(`${origin}: forbidden transport ${api}`);
    }
    let specifier;
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) specifier = node.moduleSpecifier;
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) specifier = node.argument.literal;
    if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) specifier = node.moduleReference.expression;
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText(source) === 'require')) specifier = node.arguments[0];
    if (specifier && !ts.isStringLiteralLike(specifier)) errors.push(`${name(file)}: non-static dependency`);
    if (specifier && ts.isStringLiteralLike(specifier)) {
      const value = specifier.text;
      const target = value.startsWith('.') ? resolve(dirname(file), value) : null;
      const resolution = target && ts.resolveModuleName(value, file, { moduleResolution: ts.ModuleResolutionKind.Bundler, allowJs: true }, ts.sys).resolvedModule;
      const resolved = resolution && resolve(resolution.resolvedFileName);
      const destination = resolved ? name(resolved) : target ? name(target) : '';
      if (origin.startsWith('desktop/') && destination.startsWith('server/') && destination !== nativeEntry) {
        errors.push(`${origin}: private worker access ${value}`);
      }
      if (origin.startsWith('desktop/') && (destination.startsWith('client/') || ['sqlite', 'node:sqlite', 'better-sqlite3', 'sqlite3'].includes(value))) {
        errors.push(`${origin}: forbidden dependency ${value}`);
      }
      if (destination.startsWith(native) && !origin.startsWith(native) && destination !== nativeEntry) {
        errors.push(`${origin}: private native access ${value}`);
      }
      if (origin.startsWith(native) && !(destination.startsWith(native) || destination.startsWith('modules/') ||
          destination === 'server/src/i18n.ts' || nativePackages.has(value))) {
        errors.push(`${origin}: forbidden native dependency ${value}`);
      }
      if (name(file).startsWith('client/') && !(target ? /^(client\/src|shared|modules)\//.test(destination) : renderPackage.test(value))) {
        errors.push(`${name(file)}: presentation transport bypass ${value}`);
      }
      if (resolved && graph.has(resolved)) graph.get(file).push(resolved);
      else if (target && !(name(file).startsWith('client/') && (/\.(?:css|svg|png)$/.test(value) || destination === 'client/src/assets/holograms.json'))) {
        errors.push(`${name(file)}: dependency outside runtime graph ${value}`);
      }
      const publicLayers = /^(shared|modules)\//.test(destination);
      const workerDependency = target ? destination.startsWith('server/src/') || publicLayers :
        isBuiltin(value) || (origin === 'server/src/adapters/vkb-hid.ts' && value === 'node-hid');
      if ((worker && !workerDependency) ||
          (capability(file) && !destination.startsWith('modules/') &&
            !(origin === 'modules/planner/profiles.ts' && value === '@xmldom/xmldom')) ||
          (origin.startsWith('shared/') && !publicLayers) ||
          (workerRule.test(origin) && !(workerRule.test(destination) || destination.startsWith('modules/')))) {
        errors.push(`${name(file)}: forbidden dependency ${value}`);
      }
      // Planner exposes resolved data for consultation separately from worker-only XML import.
      if (resolved && capability(resolved) && capability(resolved) !== capability(file) &&
          destination !== `modules/${capability(resolved)}/index.ts` && destination !== 'modules/planner/consult.ts') {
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
