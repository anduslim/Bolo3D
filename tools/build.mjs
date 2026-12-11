// Build Bolo 3D into one self-contained page: index.html (three.js and all code inlined).
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'dist'), { recursive: true });
await build({
  entryPoints: [join(root, 'src/main.js')], bundle: true, minify: true, format: 'iife', target: 'es2020',
  outfile: join(root, 'dist/bundle.js'), logLevel: 'warning', loader: { '.json': 'json' }
});
const b = readFileSync(join(root, 'dist/bundle.js'), 'utf8');
if (b.toLowerCase().includes('</script')) throw new Error('bundle contains </script, which would break the inline page');
const t = readFileSync(join(root, 'src/template.html'), 'utf8');
if (!t.includes('/*BUNDLE*/')) throw new Error('template.html is missing the /*BUNDLE*/ marker');
const html = t.replace('/*BUNDLE*/', () => '/* three.js r170 (MIT) bundled */\n' + b);
writeFileSync(join(root, 'index.html'), html);
writeFileSync(join(root, 'dist/index.html'), html);
console.log(`bundle ${b.length} bytes, index.html ${html.length} bytes`);
