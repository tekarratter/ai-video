#!/usr/bin/env node
// Draws the poster of every style in workspace/custom/styles/catalog.json with the app's own engine
// (component StyleScene) → workspace/custom/styles/posters/<slug>.jpg. Needs the server running.
//   node tools/style-posters.mjs [slug…]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.join(ROOT, 'workspace', 'custom', 'styles');
const { styles, categories } = JSON.parse(fs.readFileSync(path.join(DIR, 'catalog.json'), 'utf8'));
const API = process.env.AIV_API || `http://127.0.0.1:${process.env.PORT || 3001}`;
const only = process.argv.slice(2);
fs.mkdirSync(path.join(DIR, 'posters'), { recursive: true });

for (const s of styles) {
  if (only.length && !only.includes(s.slug)) continue;
  const out = path.join(DIR, 'posters', `${s.slug}.jpg`);
  const project = {
    name: 'poster', settings: { width: 1920, height: 1080, fps: 30, background: '#000000' }, assets: [],
    tracks: [{ id: 'main', name: 'Main', type: 'sequence', clips: [{ id: 'p', kind: 'component', component: 'StyleScene', duration: 3,
      props: { style: s.slug, kind: 'title', kicker: categories[s.cat][0], title: s.vi.replace(/(\S+)$/, '*$1*'), sub: s.line, image: 'demo' } }] }],
    subtitles: { enabled: false, cues: [] },
  };
  const r = await fetch(`${API}/api/still`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ time: 2.9, out, project, scale: 0.5 }) });
  if (!r.ok) { console.error(s.slug, r.status, (await r.text()).slice(0, 300)); process.exitCode = 1; continue; }
  console.log(s.slug, Math.round(fs.statSync(out).size / 1024), 'KB');
}
