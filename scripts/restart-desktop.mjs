import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, openSync, closeSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { desktopReadiness } from './desktop-readiness.mjs';

// Resolve the requested tree before stopping anything. Build failures leave the app running.
const args = process.argv.slice(2);
const checkOnly = args.includes('--check');
const positional = args.filter((arg) => arg !== '--check');
if (process.platform !== 'win32' || positional.length > 1) {
  throw new Error('Windows: npm run desktop:restart -- [worktree] [--check]');
}
const root = realpathSync(resolve(positional[0] ?? join(dirname(fileURLToPath(import.meta.url)), '..')));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
if (pkg.productName !== 'CommandGlass') throw new Error('El destino no es CommandGlass.');
const env = { ...process.env };
const inheritedPath = Object.entries(env).find(([key]) => key.toLowerCase() === 'path')?.[1] ?? '';
for (const key of Object.keys(env)) if (key.toLowerCase() === 'path') delete env[key];
const system32 = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32');
env.PATH = [
  dirname(process.execPath),
  join(process.env.ProgramFiles ?? 'C:\\Program Files', 'Git', 'cmd'),
  system32,
  join(system32, 'WindowsPowerShell', 'v1.0'),
  inheritedPath,
].join(';');
delete env.ELECTRON_RUN_AS_NODE;

function run(command, commandArgs, options = {}) {
  const result = spawnSync(command, commandArgs, { cwd: root, env, encoding: 'utf8', ...options });
  if (result.error || result.status !== 0) {
    throw new Error(`${command} falló: ${result.error?.message ?? result.stderr ?? result.status}`);
  }
  return result.stdout?.trim();
}
function powershell(script) {
  return run('powershell.exe', ['-NoProfile', '-EncodedCommand', Buffer.from(script, 'utf16le').toString('base64')]);
}
const branch = run('git.exe', ['branch', '--show-current']) || '(detached)';
const commit = run('git.exe', ['rev-parse', '--short', 'HEAD']);
const dirty = Boolean(run('git.exe', ['status', '--porcelain', '--untracked-files=no']));
const data = join(root, 'data');
const channelFile = join(env.APPDATA, 'CommandGlass', 'channel.json');
console.log(`Worktree: ${root}\nVersión: ${branch} @ ${commit}${dirty ? ' + cambios locales' : ''}`);
console.log(`Datos LIVE/compartidos: ${existsSync(data) ? realpathSync(data) : data}`);
console.log(`Canal configurado: ${existsSync(channelFile) ? readFileSync(channelFile, 'utf8').trim() : 'LIVE'}`);
console.log(`Datos de otros canales: ${data}-<canal>\nConfiguración de pantallas: ${join(env.APPDATA, 'CommandGlass', 'screens.json')}`);
const configuredChannel = existsSync(channelFile) ? JSON.parse(readFileSync(channelFile, 'utf8')) : 'LIVE';
const channel = typeof configuredChannel === 'string' ? configuredChannel : configuredChannel.channel ?? 'LIVE';
const readiness = desktopReadiness(root, channel);
for (const item of readiness.data) console.log(`${item.name} resuelto: ${item.target ?? 'NO DISPONIBLE'}`);
if (!readiness.ready) {
  console.error(`No listo para arrancar:\n${readiness.issues.join('\n')}`);
  process.exit(1);
}

const raw = powershell("Get-CimInstance Win32_Process | Where-Object { $_.Name -eq 'electron.exe' -and $_.CommandLine -notmatch '--type=' } | Select-Object ProcessId,ExecutablePath,CommandLine | ConvertTo-Json -Compress");
const processes = raw ? JSON.parse(raw) : [];
const targets = (Array.isArray(processes) ? processes : [processes]).filter((process) => {
  // Recognize an explicit app directory, or `electron .` from that runtime's project.
  const match = process.CommandLine?.match(/^(?:"[^"]+"|\S+)\s+(?:"([^"]+)"|(\S+))/);
  const argument = match?.[1] ?? match?.[2];
  const candidate = argument === '.'
    ? resolve(dirname(process.ExecutablePath), '..', '..', '..')
    : argument && isAbsolute(argument) ? argument : null;
  if (!candidate) return false;
  try {
    const manifest = JSON.parse(readFileSync(join(candidate, 'package.json'), 'utf8'));
    return manifest.productName === 'CommandGlass' && manifest.main === 'desktop/dist/main.mjs';
  } catch {
    return false;
  }
});
console.log(`Instancias de desarrollo identificadas: ${targets.map((p) => p.ProcessId).join(', ') || 'ninguna'}`);
if (checkOnly) {
  console.log('Listo para compilar y arrancar; aplicación sin modificar.');
  process.exit(0);
}

// Invoke npm through Node: avoids PowerShell execution policy and npm.cmd quoting.
const npm = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
// desktop:build recreates dist; logs must live outside its output directory.
const logDir = join(root, 'desktop', 'logs');
mkdirSync(logDir, { recursive: true });
const buildLog = join(logDir, 'restart.build.log');
const buildOutput = openSync(buildLog, 'w');
try {
  run(process.execPath, [npm, 'run', 'desktop:build'], { stdio: ['ignore', buildOutput, buildOutput] });
  console.log(`Build correcto. Log: ${buildLog}`);
} catch {
  console.error(readFileSync(buildLog, 'utf8').split(/\r?\n/).slice(-25).join('\n'));
  throw new Error(`Build fallido. Log completo: ${buildLog}`);
} finally {
  closeSync(buildOutput);
}
const electron = join(root, 'node_modules', 'electron', 'dist', 'electron.exe');
if (!existsSync(electron)) {
  run(process.execPath, [join(root, 'node_modules', 'electron', 'install.js')], { stdio: 'inherit' });
}
if (!existsSync(electron)) throw new Error('Electron no está disponible. La instancia anterior sigue abierta.');

for (const target of targets) run('taskkill.exe', ['/PID', String(target.ProcessId), '/T', '/F']);
const port = Number(env.PORT ?? 8777);
const url = `http://127.0.0.1:${port}/`;
// An unrelated listener must not be mistaken for the newly launched worktree.
try {
  await fetch(url, { signal: AbortSignal.timeout(1500) });
  throw new Error(`El puerto ${port} sigue ocupado. No se arrancó otra instancia.`);
} catch (error) {
  if (error.message.includes('sigue ocupado')) throw error;
}
const stdout = openSync(join(logDir, 'restart.stdout.log'), 'a');
const stderr = openSync(join(logDir, 'restart.stderr.log'), 'a');
const app = spawn(electron, [root], { cwd: root, env, detached: true, stdio: ['ignore', stdout, stderr] });
closeSync(stdout);
closeSync(stderr);
let launchError;
app.on('error', (error) => { launchError = error; });
app.unref();
const expected = readFileSync(join(root, 'client', 'dist', 'index.html'), 'utf8');
for (let attempt = 0; attempt < 60; attempt++) {
  await delay(1000);
  if (launchError) throw launchError;
  if (app.exitCode !== null) throw new Error(`Electron terminó (${app.exitCode}). Logs: ${logDir}`);
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(1000) });
    if (response.ok && (await response.text()).trim() === expected.trim()) {
      console.log(`CommandGlass reiniciado: PID ${app.pid}, ${url}\nBuild servido verificado contra ${root}\nLogs de arranque: ${logDir}`);
      process.exit(0);
    }
  } catch {
    // The server is still starting; bounded readiness check.
  }
}
throw new Error(`No se pudo verificar el build servido en ${url}. Logs: ${logDir}`);
