// Sound of the exported video: every audible clip (shared/timeline.js clipSounds) mixed by ffmpeg into one WAV.
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';

const RATE = 48000, BATCH = 48; // inputs per ffmpeg run
const n = (x) => String(+x.toFixed(6));

/** atempo keeps the pitch; one instance is reliable between 0.5× and 2×. */
function tempo(speed) {
  const f = [];
  let s = speed;
  while (s > 2) { f.push('atempo=2'); s /= 2; }
  while (s < 0.5) { f.push('atempo=0.5'); s /= 0.5; }
  if (Math.abs(s - 1) > 1e-4) f.push(`atempo=${n(s)}`);
  return f;
}

const run = (args, signal) => new Promise((resolve, reject) => execFile('ffmpeg', ['-hide_banner', '-v', 'error', '-nostdin', '-y', ...args], { maxBuffer: 1 << 24, signal, windowsHide: true },
  (e, _o, stderr) => (e ? reject(new Error(`trộn âm thanh lỗi: ${String(stderr || e.message).trim().split('\n').pop()}`)) : resolve())));
const hasAudio = (file) => new Promise((resolve) => execFile('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=index', '-of', 'csv=p=0', file], { windowsHide: true }, (e, out) => resolve(!e && !!out.trim())));

/**
 * @param {{ sounds: any[], resolve: (path: string) => string, from: number, to: number, out: string, signal?: AbortSignal }} o
 *   `from`/`to`: timeline range in seconds; `resolve`: asset path → file
 */
export async function mixAudio({ sounds, resolve, from, to, out, signal }) {
  const len = to - from, probed = new Map();
  const items = [];
  for (const s of sounds) {
    if (s.start >= to || s.start + s.duration <= from) continue;
    const file = resolve(s.path);
    if (!fs.existsSync(file)) continue;
    if (!probed.has(file)) probed.set(file, await hasAudio(file));
    if (probed.get(file)) items.push({ ...s, file });
  }
  const silence = ['-f', 'lavfi', '-t', n(len), '-i', `anullsrc=r=${RATE}:cl=stereo`];
  const tmp = [];
  const mix = async (inputs, filters, target) => {
    // the graph goes through a file: hundreds of clips would not fit on a Windows command line
    const graph = `${target}.graph.txt`;
    tmp.push(graph);
    fs.writeFileSync(graph, `${filters.join(';\n')};\n[0:a]${filters.map((_, i) => `[a${i}]`).join('')}amix=inputs=${filters.length + 1}:duration=first:normalize=0[out]`);
    await run([...silence, ...inputs, '-/filter_complex', graph, '-map', '[out]', '-c:a', 'pcm_f32le', '-ar', String(RATE), target], signal);
  };
  try {
    const parts = [];
    for (let b = 0; b < items.length; b += BATCH) {
      const target = `${out}.mix${b}.wav`, inputs = [], filters = [];
      tmp.push(target);
      items.slice(b, b + BATCH).forEach((s, i) => {
        const skip = Math.max(0, from - s.start), dur = Math.min(s.start + s.duration, to) - Math.max(s.start, from);
        inputs.push('-ss', n(s.in + skip * s.speed), '-t', n(dur * s.speed + 0.05), '-i', s.file);
        const f = ['asetpts=PTS-STARTPTS', `aresample=${RATE}`, 'aformat=sample_fmts=fltp:channel_layouts=stereo', ...tempo(s.speed), `atrim=0:${n(dur)}`];
        if (s.volume !== 1) f.push(`volume=${n(s.volume)}`);
        // fades follow the clip's own clock, so a clip cut by the range keeps its curve
        if (s.fadeIn > 0 && skip < s.fadeIn) f.push(`volume='min(1,(t+${n(skip)})/${n(s.fadeIn)})':eval=frame`);
        if (s.fadeOut > 0) f.push(`volume='max(0,min(1,(${n(s.duration - skip)}-t)/${n(s.fadeOut)}))':eval=frame`);
        const delay = Math.round(Math.max(0, s.start - from) * RATE);
        if (delay) f.push(`adelay=${delay}S:all=1`);
        filters.push(`[${i + 1}:a:0]${f.join(',')}[a${i}]`);
      });
      await mix(inputs, filters, target);
      parts.push(target);
    }
    const last = `${out}.tmp.wav`;
    tmp.push(last);
    // the limiter only acts where voice + music would clip
    const master = 'alimiter=limit=0.98:level=0:attack=2:release=60';
    if (!parts.length) await run([...silence, '-c:a', 'pcm_s16le', last], signal);
    else await run([...parts.flatMap((p) => ['-i', p]), '-filter_complex', `${parts.length > 1 ? `amix=inputs=${parts.length}:normalize=0,` : ''}${master}`, '-t', n(len), '-c:a', 'pcm_s16le', last], signal);
    fs.renameSync(last, out);
  } finally { for (const f of tmp) fs.rmSync(f, { force: true }); }
  return path.resolve(out);
}
