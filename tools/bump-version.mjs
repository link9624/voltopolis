// Set the app version everywhere it appears (meta tag, cache-busting ?v= links, fallback text) in docs/index.html.
// Usage (from tools/): node bump-version.mjs 0.3.0   — then add a CHANGELOG.md entry, commit, and tag v0.3.0.
import { readFileSync, writeFileSync } from 'fs';
const v = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(v || '')) { console.error('usage: node bump-version.mjs X.Y.Z'); process.exit(1); }
const f = '../docs/index.html'; let h = readFileSync(f, 'utf8'); const before = h;
h = h.replace(/(<meta name="app-version" content=")[^"]*(")/, `$1${v}$2`)
  .replace(/\?v=\d+\.\d+\.\d+/g, `?v=${v}`)
  .replace(/(data-version[^>]*>)v\d+\.\d+\.\d+/g, `$1v${v}`);
if (h === before) { console.error('nothing changed'); process.exit(1); }
writeFileSync(f, h); console.log('version ->', v);
