/** @jsxImportSource @motion-canvas/2d/lib */
import { Fill, random, useClip } from '@engine';

/** Gentle falling snow. Transparent — use on an overlay track. */
export const Snowfall = ({ count = 70, speed = 1, opacity = 0.85 }: { count?: number; speed?: number; opacity?: number }) => {
  const { t: time, width, height } = useClip();
  const flakes = Array.from({ length: count }, (_, i) => {
    const r = (k: string) => random(`${k}${i}`), size = 4 + r('s') * 12;
    return { size, v: (60 + r('v') * 90) * speed * (size / 10), y: r('y') * (height + 40), x: r('x') * width, f: 0.6 + r('f'), p: r('p') * 6.28, a: 12 + r('a') * 25, o: 0.5 + r('o') * 0.5 };
  });
  return (
    <Fill css={{ opacity }} draw={(ctx) => {
      const t = time();
      for (const k of flakes) {
        const x = k.x + Math.sin(t * k.f + k.p) * k.a + k.size / 2, y = ((k.y + t * k.v) % (height + 40)) - 20 + k.size / 2;
        // soft flake: a bright core fading out into its glow
        const R = k.size / 2 + 5, g = ctx.createRadialGradient(x, y, 0, x, y, R), core = (k.size / 2) / R;
        g.addColorStop(0, '#fff'); g.addColorStop(core * (k.size > 12 ? 0.75 : 0.95), '#fff'); g.addColorStop(Math.min(0.99, core * 1.12), 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.globalAlpha = k.o;
        ctx.fillStyle = g;
        ctx.fillRect(x - R, y - R, R * 2, R * 2);
      }
      ctx.globalAlpha = 1;
    }} />
  );
};
