// What a motion component knows about the clip it is drawn for.
import { springAt, springSettle, type SpringConfig } from './math';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Clip = {
  /** Frame number since the clip started (integer). A function: read it inside `css`, `shapes`, text or a signal. */
  frame: () => number;
  /** Seconds since the clip started. */
  t: () => number;
  fps: number;
  /** Size of the video frame (not of the overlay box). */
  width: number;
  height: number;
  /** Clip length in frames. */
  duration: number;
  /** Size unit: 1 = 1px on a frame whose short side is 1080, so layouts fit 16:9, 9:16 and 1:1. */
  u: number;
  portrait: boolean;
  /** 0 → 1 spring that starts `delay` frames after the clip. `duration` (frames) stretches it to a fixed length. */
  spring: (delay?: number, config?: SpringConfig & { duration?: number }) => number;
  /** "/media/x.jpg" → URL that works in the editor and in the renderer; http(s), data: and blob: pass through. */
  media: (src?: string) => string;
};

let current: Clip | null = null;
/** Call at the top of a component. */
export function useClip(): Clip {
  if (!current) throw new Error('useClip() phải được gọi trong thân component, không gọi trong hàm theo frame');
  return current;
}
export function withClip<T>(c: Clip, build: () => T): T {
  const prev = current;
  current = c;
  try { return build(); } finally { current = prev; }
}

const settle = new Map<string, number>();
export function makeClip(o: { frame: () => number; fps: number; width: number; height: number; duration: number; mediaBase?: string }): Clip {
  const { frame, fps, width, height, duration, mediaBase = '' } = o;
  return {
    frame, fps, width, height, duration,
    t: () => frame() / fps,
    u: Math.min(width, height) / 1080,
    portrait: height > width * 1.1,
    spring: (delay = 0, { duration: d, ...cfg } = {}) => {
      let t = (frame() - delay) / fps;
      if (d) {
        const k = `${cfg.damping},${cfg.stiffness},${cfg.mass}`;
        let end = settle.get(k); if (end == null) settle.set(k, (end = springSettle(cfg)));
        t = (t * fps * end) / d;
      }
      return springAt(t, cfg);
    },
    media: (src) => (!src ? '' : /^(https?:|data:|blob:)/.test(src) ? src : mediaBase + (src.startsWith('/') ? src : `/${src}`)),
  };
}
/** The same clip seen from a later start (for parts of a component that run on their own clock). */
export const shifted = (c: Clip, delay: number, duration = c.duration - delay): Clip => {
  const frame = () => c.frame() - delay;
  return { ...makeClip({ frame, fps: c.fps, width: c.width, height: c.height, duration }), media: c.media };
};
