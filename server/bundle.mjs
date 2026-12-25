// Builds the page the renderer films (engine/ + workspace/custom/) with esbuild; rebuilt only when a source file changed.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { build } from 'esbuild';
import { CACHE_DIR, ROOT, WORKSPACE } from '../shared/store.mjs';

export const BUNDLE_DIR = path.join(CACHE_DIR, 'bundle');
const CUSTOM = path.join(WORKSPACE, 'custom');

/** Fingerprint of every source file: same sources → same scenes, also after a restart or a `git pull`. */
function fingerprint() {
  const h = crypto.createHash('sha1');
  const walk = (d) => {
    for (const f of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const p = path.join(d, f.name);
      if (f.isDirectory()) walk(p);
      else if (/\.(tsx?|jsx?|mjs|css|json|svg|png|jpe?g)$/.test(f.name)) h.update(f.name).update(fs.readFileSync(p));
    }
  };
  for (const d of [path.join(ROOT, 'engine'), CUSTOM]) walk(d);
  h.update(fs.readFileSync(path.join(ROOT, 'shared', 'timeline.js')));
  return h.digest('hex').slice(0, 16);
}

let running = null;
/** @returns {Promise<{ key: string, dir: string }>} */
export function getBundle() {
  running ??= make().finally(() => { running = null; });
  return running;
}
async function make() {
  const key = fingerprint(), dir = path.join(BUNDLE_DIR, key);
  if (fs.existsSync(path.join(dir, 'index.html'))) return { key, dir };
  const r = await build({
    entryPoints: { render: path.join(ROOT, 'engine', 'render.ts') }, outdir: dir, bundle: true, format: 'iife', target: 'chrome130', minify: true, logLevel: 'silent',
    jsx: 'automatic', loader: { '.woff2': 'file', '.svg': 'dataurl', '.png': 'dataurl', '.jpg': 'dataurl' }, assetNames: 'files/[name]-[hash]',
    alias: { '@custom': CUSTOM, '@engine': path.join(ROOT, 'engine') }, nodePaths: [path.join(ROOT, 'node_modules')], absWorkingDir: ROOT,
    define: { 'import.meta.hot': 'undefined', 'process.env.NODE_ENV': '"production"' },
  }).catch((e) => {
    const x = e.errors?.[0];
    throw new Error(x ? `Lỗi trong ${x.location ? `${x.location.file}:${x.location.line}` : 'component'}: ${x.text}` : e.message);
  });
  for (const x of r.warnings) console.warn('[bundle]', x.location?.file, x.text);
  // index.html last: its presence means the bundle is complete
  fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="render.css"><style>html,body{margin:0;background:#000;overflow:hidden}canvas{display:block}</style><body><script src="render.js"></script></body>');
  for (const f of fs.readdirSync(BUNDLE_DIR)) if (f !== key) fs.rmSync(path.join(BUNDLE_DIR, f), { recursive: true, force: true });
  return { key, dir };
}
