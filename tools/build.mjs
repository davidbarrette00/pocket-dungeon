// Stamps sw.js with a hash of the game's files and the release number from js/version.js. Run after any change.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url), old = readFileSync(new URL('sw.js', root), 'utf8');
const release = readFileSync(new URL('js/version.js', root), 'utf8').match(/RELEASE = (\d+)/)[1], sw = old.replace(/RELEASE = \d+/, `RELEASE = ${release}`);
const files = [...sw.match(/FILES = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]).filter(f => f !== './');
const h = createHash('sha256'); for (const f of files) h.update(f).update(readFileSync(new URL(f, root)));
h.update(sw.replace(/VERSION = '.*'/, ''));
const v = h.digest('hex').slice(0, 10), out = sw.replace(/VERSION = '.*'/, `VERSION = '${v}'`);
if (process.argv.includes('--check')) { if (out !== old) { console.error('sw.js is out of date: run npm run build'); process.exit(1); } }
else writeFileSync(new URL('sw.js', root), out);
console.log('release', release, 'version', v);
