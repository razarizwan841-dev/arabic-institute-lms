import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = process.cwd();
const pagesDir = path.join(root, 'src', 'pages');

function walk(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full));
    else if (entry.isFile() && /\.(jsx|tsx)$/.test(entry.name)) out.push(full);
  }
  return out;
}

const files = walk(pagesDir).sort();
const results = [];

let createServer;
try {
  ({ createServer } = await import('vite'));
} catch (err) {
  console.error('SMOKE_FAIL: vite not available');
  console.error(err?.message || err);
  process.exit(2);
}

const server = await createServer({
  root,
  configFile: path.join(root, 'vite.config.js'),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});

try {
  for (const file of files) {
    const rel = path.relative(root, file).replace(/\\/g, '/');
    try {
      await server.ssrLoadModule('/' + rel);
      results.push({ file: rel, ok: true });
    } catch (err) {
      const msg = String(err?.message || err);
      const stack = String(err?.stack || '');
      const isRef = /ReferenceError|is not defined/.test(msg + '\n' + stack);
      results.push({ file: rel, ok: false, error: msg.split('\n')[0], referenceError: isRef });
    }
  }
} finally {
  await server.close();
}

const fails = results.filter(r => !r.ok);
const refFails = fails.filter(r => r.referenceError);
for (const r of results) {
  const status = r.ok ? 'PASS' : (r.referenceError ? 'FAIL(ReferenceError)' : 'FAIL(import)');
  console.log(`${status} ${r.file}${r.error ? ` :: ${r.error}` : ''}`);
}
console.log(`\nSUMMARY total=${results.length} pass=${results.length - fails.length} fail=${fails.length} referenceErrors=${refFails.length}`);
if (refFails.length > 0) process.exit(1);
process.exit(0);
