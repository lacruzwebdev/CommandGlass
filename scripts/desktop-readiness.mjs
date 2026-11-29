import { existsSync, realpathSync, statSync } from 'node:fs';
import { join } from 'node:path';

export function desktopReadiness(root, channel = 'LIVE') {
  const issues = [];
  for (const [file, command] of [
    ['node_modules/esbuild/package.json', 'npm ci'],
    ['node_modules/electron/package.json', 'npm ci'],
    ['client/node_modules/vite/package.json', 'npm ci --prefix client'],
  ]) {
    if (!existsSync(join(root, file))) issues.push(`Falta ${file}: ejecuta ${command}.`);
  }
  const names = channel === 'LIVE' ? ['data'] : ['data', `data-${channel}`];
  const data = names.map(name => {
    const path = join(root, name);
    try {
      const target = realpathSync(path);
      if (!statSync(target).isDirectory()) throw new Error('no es directorio');
      return { name, target };
    } catch {
      issues.push(`${name}: carpeta ausente o junction rota. Selecciona explícitamente los datos antes de arrancar.`);
      return { name, target: null };
    }
  });
  return { ready: issues.length === 0, issues, data };
}
