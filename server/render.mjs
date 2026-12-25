// Export the timeline: seek2mp4 films the Motion Canvas page scene by scene, ffmpeg mixes the sound and joins everything.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { CACHE_DIR, EXPORT_DIR, ROOT, WORKSPACE, probe, readProject } from '../shared/store.mjs';
import { SAFE_ZONES, applySafeZone, assetById, clipSounds, layoutTrack, normalizeProject, projectDuration } from '../shared/timeline.js';
import { openFilm } from './film.mjs';
import { getBundle } from './bundle.mjs';
import { mixAudio } from './audio.mjs';
import { detect, renderPlan, vtFailed, gpuDrawFailed, GPU_DRAW_ENV } from './hardware.mjs';

const PARTS_DIR = path.join(CACHE_DIR, 'render-parts');
const WORK_DIR = path.join(CACHE_DIR, 'render-work'); // job files and video cuts of running renders
// leftovers of renders interrupted by a restart; another process (tools/) may be rendering right now, so look at the pid in the name
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
for (const d of fs.existsSync(WORK_DIR) ? fs.readdirSync(WORK_DIR) : []) {
  const pid = Number(d.split('-')[0]);
  if (!pid || pid === process.pid || !alive(pid)) fs.rmSync(path.join(WORK_DIR, d), { recursive: true, force: true });
}
const hashOf = (v) => crypto.createHash('sha1').update(JSON.stringify(v)).digest('hex').slice(0, 20);
const even = (n) => Math.max(2, Math.round(n / 2) * 2);
const LOAD_TIMEOUT = Number(process.env.RENDER_TIMEOUT_MS || 180000);

/* ---------- seek2mp4 ---------- */

// The engine drives its own <video> elements (cuts of the source, see cutVideos); seek2mp4 must not swap their source.
process.env.SEEK2MP4_VIDEO_SOURCE_REDIRECT ??= '0';
// Chromium's libraries, for machines where they can't be installed system-wide (see README "Linux không có quyền root")
const LOCAL_LIBS = path.join(ROOT, '.runtime', 'lib');
if (process.platform === 'linux' && fs.existsSync(LOCAL_LIBS)) process.env.LD_LIBRARY_PATH = [LOCAL_LIBS, process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');

/** First render on a machine: seek2mp4 downloads its browser and tests itself (about a minute). */
function setup() {
  return new Promise((resolve, reject) => execFile(process.execPath, [path.join(ROOT, 'node_modules', 'seek2mp4', 'dist', 'cli.js'), 'setup', '--json'], { maxBuffer: 1 << 24, windowsHide: true, timeout: 900000 }, (e, out) => {
    if (!e) return resolve();
    let why = e.message;
    try { const bad = JSON.parse(out.slice(out.indexOf('{'))).checks.filter((c) => c.status === 'fail'); why = bad.map((c) => `${c.summary}${c.fix ? ` → chạy: ${c.fix.command}` : ''}`).join('; ') || why; } catch { /* not JSON */ }
    reject(new Error(`Bộ render chưa sẵn sàng: ${why}`));
  }));
}
/** Components drawn with WebGL (three.js). */
const WEBGL = new Set(['Character3D', 'CharacterStage']);
const gpuWebgl = async () => process.platform === 'linux' && (await detect()).options.nvidia.available;
/**
 * Linux: WebGL runs on the CPU (SwiftShader) unless asked. On an RTX 3060 the GPU drew the 3D scenes 3× faster; pages
 * without WebGL got slower, so only projects with 3D use it.
 */
const usesWebgl = (project) => project.tracks.some((t) => t.clips.some((c) => WEBGL.has(c.component)));
const webglEnv = (project, gpu) => (gpu && !process.env.SEEK2MP4_CPU_WEBGL && usesWebgl(project) ? { SEEK2MP4_CPU_WEBGL: 'nvidia' } : {});
const gpuDrawEnv = () => ({ ...GPU_DRAW_ENV, SEEK2MP4_CHROMIUM_ARGS: [process.env.SEEK2MP4_CHROMIUM_ARGS, GPU_DRAW_ENV.SEEK2MP4_CHROMIUM_ARGS].filter(Boolean).join(' ') });

async function openRenderer(opts, env) {
  try { return await openFilm(opts, env); } catch (e) {
    if (!/setup/i.test(e.message)) throw e;
    await setup();
    return openFilm(opts, env);
  }
}

/** A stop handle for one render: stop() aborts the running step. */
export function renderStopper() {
  const ac = new AbortController();
  const s = {
    stopped: false, signal: ac.signal,
    stop() { s.stopped = true; ac.abort(new Error('Đã dừng render')); },
    check() { if (s.stopped) throw new Error('Đã dừng render'); },
  };
  return s;
}

/* ---------- videos inside the timeline ---------- */

const VIDEO_RE = /\.(mp4|mov|webm|m4v|mkv)$/i;
/** Which part of which video file frames a..b show: [{ urls, file, from, to }] in source seconds. */
function videoUses(project, fps, a, b, mediaBase, root) {
  const t0 = a / fps, t1 = (b + 1) / fps, uses = [];
  const add = (p, from, to) => {
    const rel = p.replace(/^\//, '');
    uses.push({ urls: [`${mediaBase}/${rel}`, `${mediaBase}/${rel.split('/').map(encodeURIComponent).join('/')}`], file: path.join(root, decodeURIComponent(rel)), from: Math.max(0, from), to });
  };
  for (const track of project.tracks) {
    if (track.hidden || track.type === 'audio') continue;
    for (const l of layoutTrack(track, project)) {
      const s = Math.max(t0, l.start - 1 / fps), e = Math.min(t1, l.end + 1 / fps), c = l.clip;
      if (e <= s) continue;
      const asset = c.assetId ? assetById(project, c.assetId) : null;
      if (c.kind === 'component') {
        const walk = (v) => { if (typeof v === 'string') { if (VIDEO_RE.test(v) && !/^[a-z]+:/i.test(v)) add(v, (Number(c.props.start) || 0) + s - l.start, (Number(c.props.start) || 0) + e - l.start); } else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
        walk(c.props);
      } else if (asset?.type === 'video') { const sp = c.speed || 1, inn = c.in ?? 0; add(asset.path, inn + (s - l.start) * sp, inn + (e - l.start) * sp); }
    }
  }
  return uses;
}

const run = (cmd, args, signal) => new Promise((resolve, reject) => execFile(cmd, args, { maxBuffer: 1 << 24, signal, windowsHide: true }, (e, _o, err) => (e ? reject(new Error(String(err || e.message).trim().split('\n').pop())) : resolve())));
const probes = new Map();
/** Cut those parts out as all-keyframe files: the browser then jumps to any frame at once, and exactly. */
async function cutVideos(uses, { dir, urlOf, side, signal }) {
  const cuts = {}, done = new Map();
  await Promise.all(uses.map(async (u) => {
    if (!fs.existsSync(u.file)) return;
    const sig = `${u.file}|${fs.statSync(u.file).mtimeMs}`;
    if (!probes.has(sig)) probes.set(sig, await probe(u.file).catch(() => null));
    const info = probes.get(sig);
    if (!info?.fps || /a/.test((info.pixFmt || '').replace(/^gray/, '')) || ['vp8', 'vp9'].includes(info.videoCodec)) return; // may be transparent: the browser plays the original
    const f = Math.min(info.fps, 120), k0 = Math.max(0, Math.floor(u.from * f) - 1), from = k0 / f;
    const key = hashOf([sig, k0, u.to]), out = path.join(dir, `${key}.mp4`);
    if (!done.has(key)) {
      done.set(key, run('ffmpeg', ['-v', 'error', '-nostdin', '-y', ...(k0 ? ['-ss', ((k0 - 0.5) / f).toFixed(6)] : []), '-t', (u.to - from + 3 / f).toFixed(6), '-i', u.file, '-map', '0:v:0', '-an',
        '-vf', `setpts=PTS-STARTPTS,fps=${f},scale='if(gte(iw,ih),min(${side},iw),-2)':'if(gte(iw,ih),-2,min(${side},ih))':flags=bicubic,format=yuv420p`,
        '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'fastdecode', '-crf', '12', '-g', '1', '-movflags', '+faststart', out], signal));
    }
    await done.get(key);
    for (const url of new Set(u.urls)) (cuts[url] ??= []).push({ from, to: u.to, url: urlOf(out) });
  }));
  return cuts;
}

/* ---------- export ---------- */

let workId = 0;
/** Folder + URL for the files one render hands to the page. */
function workspaceFor(mediaBase) {
  const name = `${process.pid}-${Date.now().toString(36)}-${++workId}`, dir = path.join(WORK_DIR, name), origin = new URL(mediaBase).origin;
  fs.mkdirSync(dir, { recursive: true });
  return { dir, origin, urlOf: (f) => `${origin}/cache/render-work/${name}/${path.basename(f)}`, clean: () => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 }) };
}
const writeJob = (work, data) => { const f = path.join(work.dir, `job-${++workId}.json`); fs.writeFileSync(f, JSON.stringify(data)); return work.urlOf(f); };
const pageOf = (work, bundle) => `${work.origin}/cache/bundle/${bundle.key}/index.html`;
const queryOf = (job, from) => new URLSearchParams({ job, from: String(from) }).toString();

/**
 * @param {object} opts { mediaBase, quality: 'final'|'draft', range?: [startSec, endSec], onProgress(job), stopper?, continuous? }
 */
export async function renderProject(opts) {
  const { mediaBase, quality = 'final', range, outName, onProgress, stopper, projectId, target, continuous, project: snapshot, projectDir } = opts;
  // `snapshot`: the project as it was when Render was pressed, so the user can switch to another
  // project meanwhile; output goes to that project's own exports/ (not the active-project symlink).
  const src = normalizeProject(structuredClone(snapshot || readProject()));
  const exportDir = projectDir ? path.join(projectDir, 'exports') : EXPORT_DIR;
  const root = projectDir || WORKSPACE; // folder that asset paths ("media/x.jpg") are relative to
  // target 'facebook' etc.: same timeline with overlays kept clear of that platform's mobile UI
  const project = SAFE_ZONES[target] ? applySafeZone(src, SAFE_ZONES[target]) : src;
  const job = { stage: 'bundle', progress: 0 };
  const report = (patch) => { if (!stopper?.stopped) { Object.assign(job, patch); onProgress?.({ ...job }); } };
  const draft = quality === 'draft', signal = stopper?.signal;

  report({ stage: 'bundle' });
  const [bundle, plan] = await Promise.all([getBundle(), renderPlan({ draft, webgl: usesWebgl(project) })]);
  stopper?.check();
  report({ hardware: plan.label, note: plan.note });

  const { fps } = project.settings, total = Math.max(1, Math.round(projectDuration(project) * fps));
  const f0 = range ? Math.min(total - 1, Math.max(0, Math.round(range[0] * fps))) : 0;
  const f1 = range ? Math.max(f0, Math.min(total - 1, Math.round(range[1] * fps) - 1)) : total - 1;
  const width = even(project.settings.width * (draft ? 0.5 : 1)), height = even(project.settings.height * (draft ? 0.5 : 1));

  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
  const base = (outName || project.name || 'export').replace(/[^\p{L}\p{N}_-]+/gu, '_');
  fs.mkdirSync(exportDir, { recursive: true });
  fs.mkdirSync(PARTS_DIR, { recursive: true });
  const file = path.join(exportDir, `${base}${SAFE_ZONES[target] ? `-${target}` : ''}-${stamp}.mp4`);
  const meta = { title: project.name || projectId || 'export', comment: `AI Video Studio · dự án: ${project.name || ''} (${projectId || '?'})` };

  // Every scene is rendered to its own muted file under .cache/render-parts, named by a fingerprint of everything
  // visible in it. A later render reuses unchanged scenes, and one that was stopped or interrupted continues where
  // it left off. Sound is mixed once for the whole range, so voice-over and music run on across cuts.
  // `continuous`: one single pass, nothing reused (the plainest path, for when a cached scene is suspected).
  const look = { v: 3, w: width, h: height, fps, bundle: bundle.key, enc: [plan.encoder, plan.preset, plan.qp, plan.crf] };
  const segs = (continuous ? [{ a: f0, b: f1, label: 'liền một lượt' }] : sceneSegments(project, fps, f0, f1)).map((s) => ({
    ...s, out: path.join(PARTS_DIR, `${continuous ? `once-${stamp}-` : ''}${hashOf({ ...look, a: s.a, b: s.b, content: visibleIn(project, fps, s.a, s.b, root) })}.mp4`),
  }));
  const sounds = clipSounds(project), byPath = new Map(project.assets.map((x) => [x.path, x]));
  const audioKey = hashOf({ v: 3, f0, f1, fps, sounds: sounds.map((x) => ({ ...x, id: 0, a: assetSig(byPath.get(x.path) || { path: decodeURIComponent(x.path) }, root) })) });
  const wav = path.join(PARTS_DIR, `${audioKey}.wav`);

  const todo = segs.filter((s) => !fs.existsSync(s.out));
  const totalFrames = todo.reduce((n, s) => n + s.b - s.a + 1, 0) || 1;
  const scenes = segs.map((s) => ({ label: s.label, start: s.a / fps, end: (s.b + 1) / fps, reused: !todo.includes(s) }));
  report({ stage: 'render', progress: 0, scenes, reused: segs.length - todo.length, sceneCount: segs.length });

  const work = workspaceFor(mediaBase);
  let renderer = null, retry = false;
  const audio = fs.existsSync(wav) ? Promise.resolve() : mixAudio({ sounds, resolve: (p) => path.join(root, decodeURIComponent(p)), from: f0 / fps, to: (f1 + 1) / fps, out: wav, signal });
  audio.catch(() => {}); // awaited below, after the picture
  try {
    const side = Math.round(Math.max(width, height) * 1.25);
    const prepare = async (s) => {
      const dir = fs.mkdtempSync(path.join(work.dir, 'cut-'));
      const cuts = await cutVideos(videoUses(project, fps, s.a, s.b, mediaBase, root), { dir, side, signal, urlOf: (f) => `${work.urlOf(dir)}/${path.basename(f)}` });
      return { dir, job: writeJob(work, { project, mediaBase, width, height, cuts }) };
    };
    let next = todo.length ? prepare(todo[0]) : null;
    next?.catch(() => {});
    if (todo.length) {
      report({ current: 'mở bộ render' });
      const first = await next;
      const options = { entry: pageOf(work, bundle), query: queryOf(first.job, todo[0].a / fps), allowStatic: true, width, height, fps, encoder: plan.encoder, preset: plan.preset, qp: plan.qp, crf: plan.crf, workers: plan.workers, loadTimeout: LOAD_TIMEOUT, holdFrames: true };
      try { renderer = await openRenderer(options, plan.gpuDraw ? gpuDrawEnv() : webglEnv(project, await gpuWebgl())); } catch (e) {
        if (plan.gpuDraw && !stopper?.stopped) throw Object.assign(e, { gpuDraw: true });
        if (plan.encoder === 'vt') { vtFailed(); await work.clean(); return renderProject(opts); }
        throw e;
      }
    }
    let done = 0;
    for (const [i, s] of todo.entries()) {
      stopper?.check();
      const at = segs.indexOf(s), n = s.b - s.a + 1, tmp = `${s.out}.tmp.mp4`;
      report({ stage: 'render', current: `${at + 1}/${segs.length} · ${s.label}` });
      const { dir, job: jobUrl } = await next;
      next = todo[i + 1] ? prepare(todo[i + 1]) : null; // cut the next scene's videos while this one renders
      next?.catch(() => {});
      try {
        await renderer.render({
          entry: pageOf(work, bundle), query: queryOf(jobUrl, s.a / fps), output: tmp, duration: n / fps, audio: 'none', loadTimeout: LOAD_TIMEOUT, signal, allowStatic: true,
          onProgress: (k) => report({ progress: Math.min(0.96, ((done + k) / totalFrames) * 0.96), renderedFrames: done + k }),
        });
      } catch (e) { fs.rmSync(tmp, { force: true }); throw plan.gpuDraw && !stopper?.stopped && /GPU|Chromium/i.test(e.message) ? Object.assign(e, { gpuDraw: true }) : e; }
      fs.renameSync(tmp, s.out); // only complete parts ever get their final name
      fs.rmSync(dir, { recursive: true, force: true });
      done += n;
      Object.assign(scenes[at], { reused: false, done: true });
      report({ scenes, progress: Math.min(0.96, (done / totalFrames) * 0.96) });
    }
    report({ stage: 'audio', current: 'âm thanh', progress: 0.97 });
    await audio;
    stopper?.check();
    report({ stage: 'join', current: 'ghép cảnh', progress: 0.98 });
    const now = new Date();
    for (const p of [...segs.map((s) => s.out), wav]) fs.utimesSync(p, now, now); // "last used", for cache pruning
    try { await joinParts(segs.map((s) => s.out), wav, file, meta, signal); } catch (e) {
      fs.rmSync(file, { force: true }); // don't leave a half-written mp4 in exports/
      throw e;
    }
  } catch (e) {
    stopper?.check();
    if (!e.gpuDraw) throw e;
    retry = true; // the GPU could not paint: once more on the CPU (finished scenes are reused)
  } finally {
    await renderer?.close().catch(() => {});
    await audio.catch(() => {});
    if (continuous) for (const s of segs) fs.rmSync(s.out, { force: true });
    work.clean();
  }
  if (retry) { gpuDrawFailed(); console.warn('[render] GPU drawing failed, painting on the CPU from now on'); return renderProject(opts); }
  pruneParts();
  report({ stage: 'done', progress: 1, current: undefined, file: path.relative(WORKSPACE, file).split(path.sep).join('/') });
  return job;
}

/** Cut points: each clip of the main sequence is a scene; long scenes are split into ≤ MAX_SCENE_SEC pieces. */
function sceneSegments(project, fps, f0, f1) {
  const MAX = Math.max(2, Number(process.env.RENDER_MAX_SCENE_SEC || 15)) * fps;
  const MIN = Math.round(fps / 2);
  const main = project.tracks.find((t) => t.type === 'sequence' && !t.hidden);
  const cuts = new Map([[f0, 'Cảnh 1']]);
  if (main) {
    layoutTrack(main, project).forEach((l, i) => {
      const f = Math.round(l.start * fps);
      if (f > f0 && f <= f1) cuts.set(f, l.clip.name || l.clip.component || `Cảnh ${i + 1}`);
      else if (f <= f0) cuts.set(f0, l.clip.name || l.clip.component || `Cảnh ${i + 1}`);
    });
  }
  const starts = [...cuts.keys()].sort((a, b) => a - b);
  const out = [];
  starts.forEach((a, i) => {
    const end = (starts[i + 1] ?? f1 + 1) - 1;
    const label = cuts.get(a);
    if (out.length && end - a + 1 < MIN) { out[out.length - 1].b = end; return; } // tiny scene: glue to previous
    const n = Math.ceil((end - a + 1) / MAX);
    for (let k = 0; k < n; k++) {
      const sa = a + Math.round(((end - a + 1) * k) / n), sb = a + Math.round(((end - a + 1) * (k + 1)) / n) - 1;
      out.push({ a: sa, b: sb, label: n > 1 ? `${label} (${k + 1}/${n})` : label });
    }
  });
  return out;
}

/** Everything that can show up in frames a..b: clips overlapping them, subtitles, logo, look.
 *  Compared in whole frames, the way the engine places clips (seconds carry float noise). */
function visibleIn(project, fps, a, b, root) {
  const F = (t) => Math.round(t * fps);
  const hit = (s, e) => F(s) <= b && F(e) > a;
  const assets = new Map(project.assets.map((x) => [x.id, x]));
  const tracks = project.tracks.filter((t) => !t.hidden && t.type !== 'audio').map((t) => ({
    ...t,
    clips: layoutTrack(t, project).filter((l) => hit(l.start, l.end))
      .map((l) => ({ s: l.start, d: l.duration, tr: l.transition, c: l.clip, a: assetSig(assets.get(l.clip.assetId), root) })),
  }));
  const st = project.subtitles || {};
  return {
    settings: project.settings, logo: project.logo, logoAsset: assetSig(assets.get(project.logo?.assetId), root), tracks,
    subtitles: { enabled: st.enabled, style: st.style, cues: (st.cues || []).filter((c) => hit(c.start, c.end)) },
  };
}

/** An asset's identity incl. its file's size/mtime, so replacing a media file invalidates the scenes using it. */
function assetSig(a, assetRoot) {
  if (!a) return null;
  let st = null;
  try { const s = fs.statSync(path.join(assetRoot, a.path)); st = [s.size, Math.round(s.mtimeMs)]; } catch { /* missing */ }
  return { id: a.id, path: a.path, st };
}

/** Join picture parts (stream copy) and the sound (encoded to AAC) into the final mp4. */
async function joinParts(videos, wav, out, meta, signal) {
  const list = `${out}.video.txt`;
  fs.writeFileSync(list, videos.map((v) => `file '${v.replace(/'/g, "'\\''")}'`).join('\n'));
  try {
    await run('ffmpeg', ['-hide_banner', '-v', 'error', '-nostdin', '-y', '-f', 'concat', '-safe', '0', '-i', list, '-i', wav,
      '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '320k', '-shortest', '-movflags', '+faststart',
      '-metadata', `title=${meta.title}`, '-metadata', `comment=${meta.comment}`, out], signal);
  } catch (e) { throw new Error(`ghép cảnh lỗi: ${e.message}`); } finally { fs.rmSync(list, { force: true }); }
}

/** Keep the scene cache bounded: drop parts unused for RENDER_PARTS_DAYS (default 14) days and leftovers. */
function pruneParts() {
  const maxAge = Number(process.env.RENDER_PARTS_DAYS || 14) * 86400e3;
  for (const f of fs.readdirSync(PARTS_DIR)) {
    const p = path.join(PARTS_DIR, f);
    // unfinished files: only old ones, a render in another process may still be writing
    try { if (Date.now() - fs.statSync(p).mtimeMs > (/\.(tmp|mix)|^once-/.test(f) ? 6 * 3600e3 : maxAge)) fs.rmSync(p, { force: true }); } catch { /* gone */ }
  }
}

/* ---------- stills ---------- */

let still = null; // { key, renderer, timer }: kept open for a while, Claude often looks at several frames in a row
let stillQueue = Promise.resolve();
async function closeStill() { const s = still; still = null; clearTimeout(s?.timer); await s?.renderer.close().catch(() => {}); }

/** Render one frame of the timeline to a PNG / JPEG (used by `vedit still` so Claude can look at its work). */
export function renderTimelineStill({ mediaBase, time, out, project = readProject(), scale = 0.5, root = WORKSPACE }) {
  const job = stillQueue.then(async () => {
    const p = normalizeProject(structuredClone(project)), { fps } = p.settings, bundle = await getBundle();
    const width = even(p.settings.width * scale), height = even(p.settings.height * scale), key = `${width}x${height}@${fps}`;
    const total = Math.max(1, Math.round(projectDuration(p) * fps)), frame = Math.min(total - 1, Math.max(0, Math.round(time * fps)));
    if (still && still.key !== key) await closeStill();
    clearTimeout(still?.timer);
    const work = workspaceFor(mediaBase), mp4 = path.join(work.dir, 'still.mp4');
    try {
      const cuts = await cutVideos(videoUses(p, fps, frame, frame, mediaBase, root), { dir: work.dir, urlOf: work.urlOf, side: Math.max(width, height) * 2 });
      const page = { entry: pageOf(work, bundle), query: queryOf(writeJob(work, { project: p, mediaBase, width, height, cuts }), frame / fps), allowStatic: true };
      still ??= { key, renderer: await openRenderer({ ...page, width, height, fps, encoder: 'x264', preset: 'fast', crf: 4, workers: 1, loadTimeout: LOAD_TIMEOUT }) };
      await still.renderer.render({ ...page, output: mp4, duration: 1 / fps, audio: 'none', loadTimeout: LOAD_TIMEOUT });
      await run('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-i', mp4, '-frames:v', '1', '-update', '1', ...(/\.jpe?g$/i.test(out) ? ['-q:v', '2'] : []), out]);
    } catch (e) { await closeStill(); throw e; } finally { work.clean(); }
    still.timer = setTimeout(() => { stillQueue = stillQueue.then(closeStill); }, 90000);
    still.timer.unref();
    return out;
  });
  stillQueue = job.catch(() => {});
  return job;
}
