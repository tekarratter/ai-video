#!/usr/bin/env node
// Renders the preset portraits shown in the "Nhân vật" panel: web/public/characters/<preset>.png
// Usage: node tools/characters.mjs [preset…]
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { openStudio } from './film.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'web/public/characters');
const src = fs.readFileSync(path.join(ROOT, 'workspace/custom/tpl/Character3D.tsx'), 'utf8');
const all = [...src.matchAll(/^ {2}(\w+): \{ label: '/gm)].map((m) => m[1]);
const want = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const ids = want.length ? want : all;
fs.mkdirSync(OUT, { recursive: true });
const studio = await openStudio(ROOT);
for (const preset of ids) {
  const props = { preset, background: 'stage', enter: 'none', action: 'idle', expression: 'smile', y: 0.97, size: 0.92 };
  const project = { name: preset, settings: { width: 240, height: 240, fps: 30, background: '#000000' }, assets: [], tracks: [{ id: 'main', name: 'Main', type: 'sequence', clips: [{ id: 'c', kind: 'component', component: 'Character3D', duration: 2, props }] }] };
  await studio.still(project, 20 / 30, path.join(OUT, `${preset}.png`));
  console.log('✓', preset);
}
process.exit(0);
