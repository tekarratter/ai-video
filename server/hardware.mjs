// Which hardware encodes the exported video. The choice is stored per machine (not per project).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { CACHE_DIR } from '../shared/store.mjs';

const { platform } = process;
const FILE = process.env.AIV_HARDWARE_FILE || path.join(CACHE_DIR, 'hardware.json');
const sh = (cmd, args, timeout = 15000) => new Promise((resolve) => execFile(cmd, args, { timeout, windowsHide: true, maxBuffer: 1 << 22 }, (e, out, err) => resolve({ ok: !e, out: String(out || ''), err: String(err || e?.message || '') })));

/** `encoder`: what seek2mp4 is told. `qp`/`crf`: near-lossless to the eye for motion graphics, files 1–3 MB per 10 s. */
export const PROFILES = {
  nvidia: { label: 'NVIDIA (NVENC)', note: 'Card GeForce / RTX / Quadro. Nhanh nhất với video dài.', ffmpeg: 'h264_nvenc', encoder: 'nvenc' },
  intel: { label: 'Intel (Quick Sync)', note: 'CPU Intel có đồ họa tích hợp (không phải dòng F).', ffmpeg: platform === 'linux' ? 'h264_vaapi' : 'h264_qsv', encoder: platform === 'linux' ? 'vaapi' : 'qsv' },
  apple: { label: 'Apple Silicon (M1 trở lên)', note: 'Dựng hình bằng Metal; mã hóa bằng VideoToolbox nếu máy hỗ trợ, không thì bằng CPU.', ffmpeg: 'h264_videotoolbox', encoder: 'vt' },
  cpu: { label: 'CPU (x264)', note: 'Chạy trên mọi máy, file gọn nhất.', ffmpeg: 'libx264', encoder: 'x264' },
};
export const SPEEDS = { fast: 'Nhanh', balanced: 'Cân bằng', quality: 'Đẹp nhất' };

/** Encode a few frames for real: a listed encoder may still lack its driver or GPU. */
async function tryEncoder(name) {
  if (name === 'h264_vaapi') {
    const dev = (() => { try { return fs.readdirSync('/dev/dri').filter((f) => f.startsWith('renderD')).map((f) => `/dev/dri/${f}`); } catch { return []; } })();
    // Quick Sync only: a render node of another vendor doesn't count as Intel
    const intel = dev.find((d) => { try { return fs.readFileSync(`/sys/class/drm/${path.basename(d)}/device/vendor`, 'utf8').trim() === '0x8086'; } catch { return false; } });
    if (!intel) return { ok: false, err: 'Không thấy GPU Intel (/dev/dri). Có thể iGPU đang tắt trong BIOS, hoặc máy chỉ dùng card rời.' };
    const r = await sh('ffmpeg', ['-v', 'error', '-vaapi_device', intel, '-f', 'lavfi', '-i', 'color=black:s=640x360:d=0.2', '-vf', 'format=nv12,hwupload', '-c:v', name, '-f', 'null', '-']);
    return { ...r, device: intel };
  }
  return sh('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=black:s=640x360:d=0.2', '-pix_fmt', name === 'h264_qsv' ? 'nv12' : 'yuv420p', '-c:v', name, '-f', 'null', '-']);
}

let detected = null;
/** @returns {Promise<{ cpu: string, cores: number, memGb: number, gpus: string[], options: Record<string, {available: boolean, reason?: string}>, recommended: string }>} */
export function detect({ fresh = false } = {}) {
  if (fresh || !detected) {
    detected = (async () => {
      const appleSilicon = platform === 'darwin' && process.arch === 'arm64';
      const [nv, qsv, cpu, smi, lspci] = await Promise.all([
        tryEncoder('h264_nvenc'), tryEncoder(PROFILES.intel.ffmpeg), tryEncoder('libx264'),
        sh('nvidia-smi', ['--query-gpu=name,memory.total', '--format=csv,noheader']),
        platform === 'linux' ? sh('lspci', []) : { out: '' },
      ]);
      const gpus = smi.ok ? smi.out.trim().split('\n').filter(Boolean) : [];
      for (const l of lspci.out.split('\n')) { const m = /(VGA|3D|Display)[^:]*: (.+)/.exec(l); if (m && !/nvidia/i.test(m[2])) gpus.push(m[2].replace(/ \(rev.*$/, '')); }
      const why = (r, none) => (r.ok ? undefined : r.err && !/Unknown encoder|Cannot load|not found|No such file|ENOENT/i.test(r.err) ? r.err.trim().split('\n')[0].slice(0, 200) : none);
      const options = {
        nvidia: { available: nv.ok, reason: why(nv, 'Không thấy GPU NVIDIA, hoặc chưa cài driver.') },
        intel: { available: qsv.ok, reason: why(qsv, 'CPU không có Quick Sync, hoặc ffmpeg / driver chưa hỗ trợ.'), device: qsv.device },
        apple: { available: appleSilicon, reason: appleSilicon ? undefined : 'Chỉ dùng được trên máy Mac chip M.' },
        cpu: { available: cpu.ok, reason: why(cpu, 'Chưa cài ffmpeg có libx264.') },
      };
      // Linux: the browser can paint the canvas on an NVIDIA GPU through OpenGL (EGL); seek2mp4 still reads the frames back to memory
      const gpuDraw = platform === 'linux' && smi.ok && fs.existsSync('/dev/nvidiactl');
      const recommended = ['apple', 'nvidia', 'intel', 'cpu'].find((k) => options[k].available) || 'cpu';
      return { cpu: os.cpus()[0]?.model?.trim() || process.arch, cores: os.cpus().length, memGb: Math.round(os.totalmem() / 2 ** 30), gpus, options, recommended, gpuDraw };
    })();
    detected.catch(() => { detected = null; });
  }
  return detected;
}

const DEFAULTS = { profile: process.env.RENDER_HARDWARE || 'auto', speed: 'balanced', workers: Number(process.env.RENDER_CONCURRENCY) || 0, gpuDraw: process.env.RENDER_GPU_DRAW !== '0' };
export function getSettings() {
  let s = {};
  try { s = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { /* defaults */ }
  return { ...DEFAULTS, ...s };
}
export function saveSettings(patch) {
  const s = getSettings();
  if (patch.profile !== undefined) { if (patch.profile !== 'auto' && !PROFILES[patch.profile]) throw new Error('Phần cứng không hợp lệ'); s.profile = patch.profile; }
  if (patch.speed !== undefined) { if (!SPEEDS[patch.speed]) throw new Error('Mức chất lượng không hợp lệ'); s.speed = patch.speed; }
  if (patch.workers !== undefined) { const w = Number(patch.workers); if (!Number.isInteger(w) || w < 0 || w > 16) throw new Error('Số luồng phải từ 0 đến 16 (0 = tự động)'); s.workers = w; }
  if (patch.gpuDraw !== undefined) s.gpuDraw = !!patch.gpuDraw;
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(s, null, 2));
  return s;
}

const QUALITY = { fast: { qp: 24, crf: 21 }, balanced: { qp: 21, crf: 18 }, quality: { qp: 17, crf: 15 } };
/**
 * Where the browser paints on the CPU (Linux), one page per physical core is fastest: measured on an i7-7700 (4 cores,
 * 8 threads), 4 workers rendered 25 % faster than 8. With GPU capture (Windows, macOS) seek2mp4 decides.
 */
const defaultWorkers = () => (platform === 'linux' ? Math.max(1, Math.min(12, Math.floor(os.cpus().length / 2), Math.floor(os.totalmem() / 2 ** 30 / 2))) : undefined);
let gpuDrawBroken = false;
/** The browser's GPU process failed with GPU drawing on: paint on the CPU until the server restarts. */
export const gpuDrawFailed = () => { gpuDrawBroken = true; };
/**
 * Browser switches for GPU drawing (Linux + NVIDIA). Measured on an RTX 3060 / i7-7700 over the 14 demo videos: 10–50 %
 * less time than CPU painting, pictures within 36 dB of it. Vulkan (--use-angle=vulkan) crashed the GPU process there.
 */
export const GPU_DRAW_ENV = {
  SEEK2MP4_CPU_WEBGL: 'swiftshader', // keeps seek2mp4 from adding --disable-gpu-compositing
  SEEK2MP4_CHROMIUM_ARGS: '--use-angle=gl-egl --enable-gpu --ignore-gpu-blocklist --enable-gpu-rasterization --enable-accelerated-2d-canvas',
};
let vtBroken = false;
/** seek2mp4 could not start VideoToolbox on this Mac: keep Metal drawing, encode with x264. */
export const vtFailed = () => { vtBroken = true; };
/** What a render should use now; falls back to the CPU (with a note) when the chosen hardware is missing. */
export async function renderPlan({ draft = false, webgl = false } = {}) {
  const s = getSettings(), d = await detect();
  let profile = s.profile === 'auto' ? d.recommended : s.profile, note;
  if (!d.options[profile]?.available) { note = `${PROFILES[profile]?.label || profile} không dùng được trên máy này, đã chuyển sang CPU`; profile = 'cpu'; }
  const q = draft ? { qp: 28, crf: 27 } : QUALITY[s.speed];
  // 3D scenes (WebGL) came out with black materials in this mode, so projects with them keep CPU painting
  const gpuDraw = !!d.gpuDraw && s.gpuDraw && !gpuDrawBroken && !webgl;
  // reading frames back from the GPU is what limits this mode: 3 pages were faster than 4 or more
  const workers = s.workers || (gpuDraw ? Math.min(3, defaultWorkers()) : defaultWorkers());
  return { profile, label: PROFILES[profile].label + (gpuDraw ? ' · vẽ bằng GPU' : ''), encoder: profile === 'apple' && vtBroken ? 'x264' : PROFILES[profile].encoder, preset: draft ? 'fast' : s.speed, ...q, workers, gpuDraw, note };
}
/** All the settings dialog needs. */
export async function status(opts) {
  const [d, s] = [await detect(opts), getSettings()];
  return { ...d, settings: s, plan: await renderPlan(), profiles: Object.entries(PROFILES).map(([id, p]) => ({ id, label: p.label, note: p.note, ...d.options[id] })), speeds: SPEEDS };
}
