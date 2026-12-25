/** @jsxImportSource @motion-canvas/2d/lib */
import { Fill, Vector, random, useClip } from '@engine';

const LEAF = 'M12 2c-1 2-1 3 0 4-2-1-4-1-5 0 1 1 2 2 2 3-2 0-4 1-5 3 2 0 3 1 4 2-1 1-1 3 0 4 2-1 3-1 4 0v4h0.2v-4c1-1 2-1 4 0 1-1 1-3 0-4 1-1 2-2 4-2-1-2-3-3-5-3 0-1 1-2 2-3-1-1-3-1-5 0 1-1 1-2 0-4z';

/** Autumn leaves drifting down and spinning. Transparent — use on an overlay track. */
export const FallingLeaves = ({ count = 22, colors = ['#ea580c', '#f59e0b', '#dc2626', '#facc15', '#b45309'], speed = 1, opacity = 0.9 }: { count?: number; colors?: string[]; speed?: number; opacity?: number }) => {
  const { t: time, width, height } = useClip();
  const leaves = Array.from({ length: count }, (_, i) => {
    const r = (k: string) => random(`${k}${i}`);
    return { size: 26 + r('s') * 34, v: (70 + r('v') * 80) * speed, y: r('y') * (height + 120), f: 0.7 + r('f') * 0.8, p: r('p') * 6.28, a: 40 + r('a') * 50, x: r('x') * width, r: r('r') * 360, w: (60 + r('w') * 120) * (r('d') > 0.5 ? 1 : -1), q: 1 + r('q') * 2, c: colors[Math.floor(r('c') * colors.length)] };
  });
  const place = (l: (typeof leaves)[number], t: number) => {
    const y = ((l.y + t * l.v) % (height + 120)) - 60, x = l.x + Math.sin(t * l.f + l.p) * l.a;
    return `translate(${x + l.size / 2}px, ${y + l.size / 2}px) rotate(${l.r + t * l.w}deg) scaleX(${Math.cos(t * l.q)}) scale(${l.size / 24}) translate(-12px, -12px)`;
  };
  return (
    <Fill css={{ opacity }}>
      <Vector css={{ width: '100%', height: '100%' }} shapes={() => {
        const t = time();
        return leaves.flatMap((l) => {
          const m = place(l, t);
          return [{ d: LEAF, fill: 'rgba(0,0,0,.22)', transform: `translate(0px, 3px) ${m}`, blur: 0 }, { d: LEAF, fill: l.c, transform: m }];
        });
      }} />
    </Fill>
  );
};
