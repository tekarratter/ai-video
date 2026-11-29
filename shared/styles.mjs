// Film-style library from Lemo-Opuscar (https://github.com/lemomo-ai/lemo-opuscar): ~100 styles, each a
// styles/<slug>/STYLE.md (the prompt Claude follows), style.json (catalogue data) and poster.jpg.
// It is not vendored: the server keeps a sparse, shallow git checkout in workspace/lemo-opuscar/ (STYLE.md,
// style.json, poster, DEMO.md and the top-level guides only — the demo sources are ~100 MB and not needed).
// Licences (theirs): code MIT, Markdown (STYLE.md, DIRECTOR.md…) CC BY-NC 4.0, posters CC BY 4.0.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { WORKSPACE } from './store.mjs';

export const STYLES_REPO = process.env.STYLES_REPO || 'https://github.com/lemomo-ai/lemo-opuscar.git';
export const STYLES_DIR = process.env.STYLES_DIR || path.join(WORKSPACE, 'lemo-opuscar');
export const GALLERY_URL = 'https://lemomo-ai.github.io/lemo-opuscar/';
export const FILMS_URL = 'https://lemomo-ai.github.io/lemo-opuscar-films/';

const SPARSE = ['/*.md', '/LICENSE', '/styles/README.md', '/styles/*/STYLE.md', '/styles/*/style.json', '/styles/*/poster.jpg', '/styles/*/DEMO.md'];

const git = (args, cwd) => new Promise((resolve, reject) => {
  execFile('git', args, { cwd, timeout: 10 * 60_000, maxBuffer: 16 * 1024 ** 2 }, (err, stdout, stderr) => {
    if (err) reject(new Error(err.code === 'ENOENT' ? 'Máy chưa cài git — cần git để tải thư viện phong cách' : (stderr || err.message).trim().split('\n').slice(-3).join(' ')));
    else resolve(stdout.trim());
  });
});

let state = { syncing: false, error: '', syncedAt: 0 };
let cache = null; // { mtime, list }

export const ready = () => fs.existsSync(path.join(STYLES_DIR, 'styles', 'README.md'));

/** Clone (first time) or update the sparse checkout. Resolves when done; concurrent calls share one run. */
let running = null;
export function sync() {
  if (running) return running;
  state = { ...state, syncing: true, error: '' };
  running = (async () => {
    try {
      if (!fs.existsSync(path.join(STYLES_DIR, '.git'))) {
        const tmp = `${STYLES_DIR}.tmp-${process.pid}`;
        fs.rmSync(tmp, { recursive: true, force: true });
        await git(['clone', '--quiet', '--depth', '1', '--filter=blob:none', '--no-checkout', STYLES_REPO, tmp]);
        await git(['sparse-checkout', 'set', '--no-cone', ...SPARSE], tmp);
        await git(['checkout', '--quiet'], tmp).catch(() => git(['checkout', '--quiet', 'main'], tmp));
        fs.rmSync(STYLES_DIR, { recursive: true, force: true });
        fs.renameSync(tmp, STYLES_DIR);
      } else {
        await git(['sparse-checkout', 'set', '--no-cone', ...SPARSE], STYLES_DIR);
        await git(['fetch', '--quiet', '--depth', '1', 'origin', 'HEAD'], STYLES_DIR);
        await git(['reset', '--quiet', '--hard', 'FETCH_HEAD'], STYLES_DIR);
      }
      cache = null;
      state = { syncing: false, error: '', syncedAt: Date.now() };
    } catch (e) {
      state = { ...state, syncing: false, error: e.message };
      throw e;
    } finally { running = null; }
  })();
  return running;
}

/** Styles marked ✦ in the library's AGENTS.md need an image generator (Codex CLI or similar) to make their pictures. */
function imageGenNames() {
  try {
    const md = fs.readFileSync(path.join(STYLES_DIR, 'AGENTS.md'), 'utf8');
    const block = md.split('<!-- style-list:start -->')[1]?.split('<!-- style-list:end -->')[0] || '';
    return new Set([...block.matchAll(/([^,:\n]+?) ✦/g)].map((m) => m[1].trim().toLowerCase()));
  } catch { return new Set(); }
}

/** Catalogue: [{ slug, num, en, cn, category, film, line, uses, dur, imageGen, poster, film URL, page URL }]. */
export function list() {
  if (!ready()) return [];
  const dir = path.join(STYLES_DIR, 'styles');
  const mtime = fs.statSync(path.join(dir, 'README.md')).mtimeMs;
  if (cache?.mtime === mtime) return cache.list;
  const gen = imageGenNames();
  const out = [];
  for (const slug of fs.readdirSync(dir)) {
    if (slug.startsWith('_')) continue;
    const f = path.join(dir, slug, 'style.json');
    if (!fs.existsSync(f) || !fs.existsSync(path.join(dir, slug, 'STYLE.md'))) continue;
    try {
      const s = JSON.parse(fs.readFileSync(f, 'utf8'));
      const en = String(s.en || slug);
      out.push({
        slug, num: s.num || '', en, cn: s.cn || '', category: s.category_en || 'Other',
        film: s.film || '', line: s.line || '', uses: Array.isArray(s.uses) ? s.uses : [], dur: Number(s.dur) || 0,
        imageGen: [...gen].some((n) => n.endsWith(en.toLowerCase())),
        poster: fs.existsSync(path.join(dir, slug, 'poster.jpg')) ? `/library/styles/${slug}/poster.jpg` : '',
        video: s.dur ? `${FILMS_URL}${slug}.mp4` : '',
        page: `${GALLERY_URL}styles/${slug}/`,
      });
    } catch { /* skip a broken entry */ }
  }
  out.sort((a, b) => (a.num || '999').localeCompare(b.num || '999') || a.en.localeCompare(b.en));
  cache = { mtime, list: out };
  return out;
}

export const status = () => ({ ready: ready(), ...state, dir: path.relative(WORKSPACE, STYLES_DIR).split(path.sep).join('/'), gallery: GALLERY_URL });

/** Absolute path of a style's poster (for express), or null. */
export function posterPath(slug) {
  if (!/^[a-z0-9][\w-]*$/.test(slug)) return null;
  const p = path.join(STYLES_DIR, 'styles', slug, 'poster.jpg');
  return fs.existsSync(p) ? p : null;
}
