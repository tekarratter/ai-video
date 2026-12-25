/** @jsxImportSource @motion-canvas/2d/lib */
import { Fill, random, useClip } from '@engine';

/** Confetti burst from the bottom (or rain from the top). Transparent — use on an overlay track. */
export const Confetti = ({ count = 140, mode = 'burst', colors = ['#f59e0b', '#ef4444', '#3b82f6', '#22c55e', '#a855f7', '#ffffff'], seed = 'c' }: { count?: number; mode?: 'burst' | 'rain'; colors?: string[]; seed?: string }) => {
  const { t: time, width, height } = useClip();
  const g = height * 0.9; // gravity px/s²
  const bits = Array.from({ length: count }, (_, i) => {
    const r = (k: string) => random(`${seed}${k}${i}`);
    const size = (0.008 + r('s') * 0.012) * Math.min(width, height) * 1.6;
    return { size, h: size * (r('shape') > 0.5 ? 0.45 : 1), round: r('shape') > 0.8, color: colors[Math.floor(r('c') * colors.length)], delay: r('d') * 2, x: r('x'), v: r('v'), p: r('p') * 6, angle: -Math.PI / 2 + (r('a') - 0.5) * 1.3, spin: (200 + r('r') * 500) * (r('dir') > 0.5 ? 1 : -1), f: 4 + r('f') * 6 };
  });
  return (
    <Fill css={{ overflow: 'hidden' }} draw={(ctx) => {
      const t = time();
      for (const b of bits) {
        let x: number, y: number;
        if (mode === 'rain') {
          const tt = Math.max(0, t - b.delay);
          x = b.x * width + Math.sin(tt * 3 + b.p) * 30;
          y = -40 + tt * (height * (0.25 + b.v * 0.25));
        } else {
          const v = height * (0.9 + b.v * 0.9), drag = Math.exp(-t * 0.9);
          x = width / 2 + Math.cos(b.angle) * v * (1 - drag) / 0.9 + Math.sin(t * 4 + b.p) * 20;
          y = height + 20 + Math.sin(b.angle) * v * (1 - drag) / 0.9 + 0.5 * g * 0.35 * t * t;
        }
        if (y > height + 60 || y < -60) continue;
        ctx.save();
        ctx.translate(x + b.size / 2, y + b.h / 2);
        ctx.rotate((t * b.spin * Math.PI) / 180);
        ctx.scale(1, 0.3 + Math.abs(Math.cos(t * b.f)) * 0.7);
        ctx.fillStyle = b.color;
        ctx.beginPath();
        if (b.round) ctx.ellipse(0, 0, b.size / 2, b.h / 2, 0, 0, Math.PI * 2); else ctx.roundRect(-b.size / 2, -b.h / 2, b.size, b.h, 2);
        ctx.fill();
        ctx.restore();
      }
    }} />
  );
};
