import { build } from 'esbuild';

for (const entry of ['main', 'worker']) await build({
  entryPoints: [`desktop/test/${entry}.ts`],
  outfile: `desktop/test-dist/${entry}.mjs`,
  bundle: true, platform: 'node', target: 'node24', format: 'esm',
  external: ['electron'],
  banner: { js: "import { createRequire as __cgRequire } from 'node:module'; const require = __cgRequire(import.meta.url);" },
});
