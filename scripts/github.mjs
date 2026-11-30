import { execFileSync, spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const repository = 'lacruzwebdev/CommandGlass';

/** Scope every supported operation explicitly; never inherit gh's default. */
export function githubArgs(args) {
  if (args.some(arg => /^(?:--repo(?:=|$)|-R|--hostname(?:=|$))/.test(arg) || /^https?:\/\//i.test(arg))) {
    throw new Error(`El destino está fijado a ${repository}; usa números de incidencia y rutas API relativas.`);
  }
  const [command, action, ...rest] = args;
  if (command === 'api') {
    const prefix = `repos/${repository}/`;
    const commitComparison = /^compare\/[0-9a-f]{40}\.\.\.[0-9a-f]{40}$/.test(action?.slice(prefix.length));
    if (!action?.startsWith(prefix) || (action.includes('..') && !commitComparison) || action.includes('%') || action.includes('\\')) {
      throw new Error(`Solo se permiten rutas API de repos/${repository}/.`);
    }
    const methodIndex = rest.findIndex(arg => arg === '--method' || arg === '-X');
    if (rest.filter(arg => arg === '--method' || arg === '-X').length > 1) throw new Error('Usa un único método API.');
    const method = methodIndex >= 0 ? rest[methodIndex + 1] : rest.some(arg => /^(-[fF]|--(raw-)?field)/.test(arg)) ? 'POST' : 'GET';
    if (rest.some(arg => /^--(method|input)=/.test(arg) || arg === '--input' || /^-X.+/.test(arg))) {
      throw new Error('Usa --method GET o --method POST explícito, sin cuerpos opacos.');
    }
    if (method !== 'GET' && !(method === 'POST' && /^repos\/lacruzwebdev\/CommandGlass\/issues\/\d+\/sub_issues$/.test(action))) {
      throw new Error('Mutación API no admitida. Usa issue/label; POST solo para subincidencias.');
    }
    return args;
  }
  const allowed = {
    issue: ['view', 'list', 'create', 'edit', 'comment', 'close', 'reopen'],
    label: ['list', 'create', 'edit'],
    run: ['list', 'view', 'watch', 'download'],
  };
  if (command === 'repo' && action === 'view') {
    if (rest.some(arg => arg === repository || /^[^-\s]+\/[^/\s]+$/.test(arg))) {
      throw new Error('repo view ya selecciona el fork.');
    }
    return ['repo', 'view', repository, ...rest];
  }
  if (!allowed[command]?.includes(action)) throw new Error('Operación no admitida por el acceso al fork.');
  return [...args, '--repo', repository];
}

const githubEnv = { ...process.env, GH_HOST: 'github.com' };
const read = (command, args) => execFileSync(command, args, { encoding: 'utf8', env: githubEnv }).trim();

function successorHint(run, latest) {
  if (!latest.headBranch) return '';
  const [next] = JSON.parse(run('gh', githubArgs(['run', 'list', '--workflow', 'checks.yml',
    '--branch', latest.headBranch, '--limit', '1', '--json', 'headSha,url'])));
  if (!next || next.headSha === latest.headSha) return '';
  const status = run('gh', githubArgs(['api', `repos/${repository}/compare/${latest.headSha}...${next.headSha}`, '--jq', '.status']));
  return status === 'ahead' ? ` Ejecución sucesora (${next.headSha}): ${next.url}` : '';
}

export function requireSuccessfulChecks(run = read) {
  if (run('git', ['status', '--porcelain'])) throw new Error('Guarda los cambios en un commit antes de verificar el cierre.');
  const sha = run('git', ['rev-parse', 'HEAD']);
  const runs = JSON.parse(run('gh', githubArgs([
    'run', 'list', '--workflow', 'checks.yml', '--commit', sha, '--limit', '1',
    '--json', 'headSha,headBranch,status,conclusion,url',
  ])));
  const latest = runs[0];
  if (!latest || latest.headSha !== sha) throw new Error(`Sin ejecución de Checks para HEAD ${sha}.`);
  if (latest.status !== 'completed') throw new Error(`Checks pendiente para ${sha} (${latest.status}): ${latest.url}`);
  if (latest.conclusion === 'cancelled') {
    let hint;
    try { hint = successorHint(run, latest); }
    catch { hint = ' No se pudo consultar la ejecución sucesora.'; }
    throw new Error(`Checks cancelado para ${sha}: ${latest.url}.${hint}`);
  }
  if (latest.conclusion !== 'success') throw new Error(`Checks sin éxito para ${sha} (${latest.conclusion}): ${latest.url}`);
  return latest;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const args = process.argv.slice(2);
    if (args[0] === 'verify') {
      console.log(`Checks correcto: ${requireSuccessfulChecks().url}`);
    } else {
      const scoped = githubArgs(args);
      if (args[0] === 'issue' && args[1] === 'close' && !args.includes('not planned')) requireSuccessfulChecks();
      const result = spawnSync('gh', scoped, { stdio: 'inherit', env: githubEnv });
      if (result.error) throw result.error;
      process.exitCode = result.status ?? 1;
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
