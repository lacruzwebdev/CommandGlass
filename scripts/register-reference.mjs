import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { extname, join, resolve } from 'node:path';

const [slug, source] = process.argv.slice(2);
const extension = source && extname(source).toLowerCase();
if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug ?? '') || !['.png', '.jpg', '.jpeg', '.webp'].includes(extension)) {
  throw new Error('Uso: node scripts/register-reference.mjs <slug> <imagen.png|jpg|webp>');
}
const bytes = readFileSync(source);
const sha256 = createHash('sha256').update(bytes).digest('hex');
const directory = resolve('docs', 'references', slug);
mkdirSync(directory, { recursive: true });
const filename = `original-${sha256.slice(0, 12)}${extension}`;
copyFileSync(source, join(directory, filename));
writeFileSync(join(directory, 'reference.json'), `${JSON.stringify({
  image: filename, sha256, provenance: 'Imagen proporcionada por el usuario; comparar el archivo original, no una descripción.',
}, null, 2)}\n`);
console.log(`Referencia compartida: ${join(directory, 'reference.json')}`);
