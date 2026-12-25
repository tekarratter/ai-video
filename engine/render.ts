// Page that seek2mp4 films: index.html?job=<url of job.json>&from=<seconds>. See server/render.mjs.
import { videoMode } from './box';
import { loadFonts } from './fonts';
import { projectStage } from './Main';

type Job = { project: unknown; mediaBase: string; width: number; height: number; cuts?: typeof videoMode.cuts };
const w = window as unknown as { ready: Promise<void>; seek: (t: number) => Promise<boolean> };
const q = new URLSearchParams(location.search), from = Number(q.get('from')) || 0;

videoMode.mode = 'seek';
let draw: (t: number) => Promise<boolean> = async () => true;
/** `false` = same picture as the call before: seek2mp4 (holdFrames) repeats its last frame without reading this one. */
w.seek = (t) => draw(t);
w.ready = (async () => {
  const [job] = await Promise.all([fetch(q.get('job')!).then((r) => r.json()) as Promise<Job>, loadFonts()]);
  videoMode.cuts = job.cuts || {};
  const canvas = document.createElement('canvas');
  canvas.id = 'video'; canvas.width = job.width; canvas.height = job.height;
  document.body.append(canvas);
  const ctx = canvas.getContext('2d', { alpha: false })!;
  const stage = projectStage({ project: job.project, mediaBase: job.mediaBase }), step = 1 / stage.info.fps;
  let last = NaN;
  draw = async (t) => {
    // Workers start in the middle of the video. Two frames of run-up put the bitmap cache in the state it would have had,
    // so the picture doesn't depend on where the video was split.
    const jump = Math.abs(t - last - step) > step / 4 && t !== last;
    if (jump) for (const n of [2, 1]) if (from + t >= n * step) await stage.draw(ctx, from + t - n * step);
    last = t;
    return (await stage.draw(ctx, from + t)) || jump;
  };
  await draw(0);
})();
