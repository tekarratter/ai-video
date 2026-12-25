// Film-style libraries.
// 1. The studio's own (`source: 'own'`): workspace/custom/styles/catalog.json + posters/<slug>.jpg, written for this
//    app and shipped with it under Apache-2.0 — free for commercial use. Drawn by the StyleScene component.
// 2. Lemo-Opuscar (`source: 'lemo'`, optional, https://github.com/lemomo-ai/lemo-opuscar): ~100 styles, each a
//    styles/<slug>/STYLE.md, style.json and poster.jpg. Not vendored: downloaded only when the user asks, as a sparse,
//    shallow git checkout in workspace/lemo-opuscar/. Licences (theirs): code MIT, Markdown (STYLE.md, DIRECTOR.md…)
//    CC BY-NC 4.0 plus their "additional permission" for making your own films, posters CC BY 4.0.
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

export const OWN_DIR = path.join(WORKSPACE, 'custom', 'styles');
let ownCache = null; // { mtime, data }
/** The studio's own catalogue: { license, categories, styles } (see workspace/custom/styles/catalog.json). */
export function ownCatalog() {
  const f = path.join(OWN_DIR, 'catalog.json');
  try {
    const mtime = fs.statSync(f).mtimeMs;
    if (ownCache?.mtime !== mtime) ownCache = { mtime, data: JSON.parse(fs.readFileSync(f, 'utf8')) };
    return ownCache.data;
  } catch { return { categories: {}, styles: [] }; }
}
const ownList = () => ownCatalog().styles.map((s) => ({
  slug: s.slug, num: '', en: s.en, cn: '', category: s.cat, film: '', line: s.line, uses: s.uses, dur: 0, imageGen: false,
  poster: fs.existsSync(path.join(OWN_DIR, 'posters', `${s.slug}.jpg`)) ? `/library/styles/${s.slug}/poster.jpg` : '',
  video: '', page: '', source: 'own', vi: { name: s.vi, line: s.line, uses: s.uses }, colors: s.colors,
}));
/** One own style as the text Claude follows (the `vedit style <slug>` output). */
export function ownSpec(slug) {
  const { styles, categories } = ownCatalog();
  const s = styles.find((x) => x.slug === slug);
  if (!s) return '';
  const c = s.colors, f = s.fonts;
  return [
    `# ${s.vi} (${s.en}) — ${slug}`, `${categories[s.cat]?.[0] || s.cat}. ${s.line}`, `Dùng cho: ${s.uses.join(', ')}.`, '',
    `Cảm giác: ${s.mood}`,
    `Màu: nền ${c.bg} → ${c.bg2}, chữ ${c.ink}, nhấn ${c.accent}, nhấn phụ ${c.accent2}.`,
    `Chữ: tiêu đề "${f.title}" ${f.weight}${f.upper ? ', IN HOA' : ''}, giãn chữ ${f.spacing}em; nội dung "${f.body}".`,
    `Bố cục: ${s.layout}`, `Chuyển động: ${s.motion}`, `Nhịp dựng: ${s.cuts} Chuyển cảnh: ${s.transitions.join(', ')}.`,
    `Ảnh và video: ${s.media} Filter CSS gợi ý: ${s.filter}.`, `Âm thanh: ${s.sound}`,
    `Component có sẵn hợp phong cách: StyleScene (style: "${slug}"), ${s.components.join(', ')}.`, `Tránh: ${s.avoid}`, '',
    `Nền của StyleScene: ${s.motif.join(', ')}; tiêu đề kiểu "${s.titleFx}", khung ảnh kiểu "${s.frame}".`,
    `Ảnh xem trước: custom/styles/posters/${slug}.jpg. Giấy phép: Apache-2.0, dùng thương mại được, không cần ghi công.`,
  ].join('\n');
}

/** Lemo-Opuscar has been downloaded. */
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

/** Catalogue: [{ slug, num, en, cn, category, film, line, uses, dur, imageGen, poster, film URL, page URL, source }], own styles first. */
export const list = () => [...ownList(), ...lemoList()];
function lemoList() {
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
        page: `${GALLERY_URL}styles/${slug}/`, source: 'lemo',
      });
    } catch { /* skip a broken entry */ }
  }
  out.sort((a, b) => (a.num || '999').localeCompare(b.num || '999') || a.en.localeCompare(b.en));
  cache = { mtime, list: out };
  return out;
}

export const status = () => ({ ready: true, lemo: ready(), ...state, dir: path.relative(WORKSPACE, STYLES_DIR).split(path.sep).join('/'), gallery: GALLERY_URL });

/** Absolute path of a style's poster (for express), or null. */
export function posterPath(slug) {
  if (!/^[a-z0-9][\w-]*$/.test(slug)) return null;
  const own = path.join(OWN_DIR, 'posters', `${slug}.jpg`);
  if (fs.existsSync(own)) return own;
  const p = path.join(STYLES_DIR, 'styles', slug, 'poster.jpg');
  return fs.existsSync(p) ? p : null;
}
