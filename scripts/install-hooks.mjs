import { execFileSync } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const git = args => execFileSync('git', args, { encoding: 'utf8' }).trim();
const configured = git(['config', '--get', '--default', '', 'core.hooksPath']);
const source = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', '.githooks', 'pre-push'), 'utf8').replaceAll('\r\n', '\n');
const common = resolve(git(['rev-parse', '--git-common-dir']));
const directory = join(common, 'hooks');
if (configured && configured !== '.githooks' && resolve(configured) !== directory) {
  throw new Error(`Ya existe core.hooksPath=${configured}. Integra el hook existente antes de instalar.`);
}
const target = join(directory, 'pre-push');
if (existsSync(target) && readFileSync(target, 'utf8').replaceAll('\r\n', '\n') !== source) {
  throw new Error(`Ya existe ${target}. Integra su comportamiento antes de instalar.`);
}
mkdirSync(directory, { recursive: true });
writeFileSync(target, source);
chmodSync(target, 0o755);
git(['config', '--local', 'core.hooksPath', directory]);
console.log(`Protección de push instalada para todos los worktrees: ${target}`);
