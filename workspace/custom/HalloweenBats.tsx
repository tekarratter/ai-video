/** @jsxImportSource @motion-canvas/2d/lib */
import { Fill, Vector, random, useClip, type Shape } from '@engine';

const bat = (flap: number, fill: string): Shape[] => {
  const wing = `scaleY(${0.35 + 0.65 * Math.abs(Math.sin(flap))})`;
  return [
    { fill, transform: wing, d: 'M0 -4 C-8 -14 -22 -18 -48 -10 C-40 -4 -38 2 -40 8 C-32 2 -26 4 -22 10 C-18 2 -12 2 -6 6 Z' },
    { fill, transform: wing, d: 'M0 -4 C8 -14 22 -18 48 -10 C40 -4 38 2 40 8 C32 2 26 4 22 10 C18 2 12 2 6 6 Z' },
    { fill, ellipse: [0, 0, 6, 9] },
    { fill, d: 'M-5 -7 L-4 -14 L-1 -8 Z M5 -7 L4 -14 L1 -8 Z' },
  ];
};

/** Bats flapping across the frame. Transparent — overlay track. */
export const HalloweenBats = ({ count = 14, color = '#0b0b0f', speed = 1, seed = 'bat' }: { count?: number; color?: string; speed?: number; seed?: string }) => {
  const { t: time, width, height } = useClip();
  const side = Math.min(width, height);
  const bats = Array.from({ length: count }, (_, i) => {
    const r = (k: string) => random(`${seed}${k}${i}`);
    return { i, size: side * (0.06 + r('s') * 0.1), dir: r('d') > 0.5 ? 1 : -1, v: width * (0.18 + r('v') * 0.22), x: r('x'), y: 0.08 + r('y') * 0.5, w: 1.5 + r('w') * 2, p: r('p') * 6, o: 0.75 + r('o') * 0.25, f: 14 + r('f') * 8 };
  });
  return (
    <Fill css={{ overflow: 'hidden' }}>
      <Vector css={{ width: '100%', height: '100%' }} shapes={() => {
        const t = time() * speed;
        return bats.map((b): Shape => {
          const span = width + b.size * 2, run = (b.x * span + t * b.v) % span;
          const x = (b.dir > 0 ? run : span - run) - b.size, y = height * b.y + Math.sin(t * b.w + b.p) * height * 0.05;
          return { opacity: b.o, transform: `translate(${x + b.size / 2}px, ${y + b.size * 0.3}px) scaleX(${b.dir}) rotate(${Math.sin(t * 2 + b.i) * 8}deg) scale(${b.size / 100})`, children: bat(t * b.f + b.p, color) };
        });
      }} />
    </Fill>
  );
};
