// Builds the Olares app package: gzips dist/index.html into the chart and writes dist/bolo-<version>.tgz
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
const root = new URL('..', import.meta.url).pathname;
const chart = root + 'olares/bolo/';
if (!existsSync(root + 'dist/index.html')) execFileSync('node', [root + 'tools/build.mjs'], { stdio: 'inherit' });
const html = readFileSync(root + 'dist/index.html');
const b64 = gzipSync(html, { level: 9 }).toString('base64');
if (b64.length > 900000) throw new Error(`the app is too big for one ConfigMap (${b64.length} bytes)`);
mkdirSync(chart + 'app', { recursive: true }); writeFileSync(chart + 'app/index.html.gz.b64', b64);
const ver = readFileSync(chart + 'Chart.yaml', 'utf8').match(/^version:\s*(\S+)/m)[1];
const man = readFileSync(chart + 'OlaresManifest.yaml', 'utf8');
const mver = man.match(/^\s+version:\s*(\S+)/m)[1];
if (mver !== ver) throw new Error(`Chart.yaml version ${ver} and OlaresManifest metadata.version ${mver} must match`);
mkdirSync(root + 'dist', { recursive: true });
const out = `dist/bolo-${ver}.tgz`;
execFileSync('tar', ['-czf', root + out, '-C', root + 'olares', '--exclude=README.md', 'bolo']);
console.log(`${out}: app ${html.length} bytes, gzipped ${Math.round(b64.length * 3 / 4)} bytes`);
