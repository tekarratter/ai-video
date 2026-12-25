/** @jsxImportSource @motion-canvas/2d/lib */
import { Fill, fillNoise, noiseTile, random, useClip } from '@engine';

/**
 * Old film look over whatever is below: sepia/faded colour (blend layers), grain, dust, vertical scratches,
 * exposure flicker and a dark vignette. Put it on an overlay track spanning the scenes.
 */
export const OldFilm = ({ sepia = 0.75, grain = 0.35, scratches = 3, flicker = 0.12, vignette = 0.7, blackWhite = false }: { sepia?: number; grain?: number; scratches?: number; flicker?: number; vignette?: number; blackWhite?: boolean }) => {
  const { frame } = useClip();
  const r = (k: string) => random(`${k}${frame()}`);
  return (
    <Fill css={{ overflow: 'hidden' }}>
      {blackWhite
        ? <Fill css={{ background: '#808080', mixBlendMode: 'saturation' }} />
        : <Fill css={{ background: '#8a6236', mixBlendMode: 'color', opacity: sepia }} />}
      <Fill css={{ background: '#f1dfbd', mixBlendMode: 'multiply', opacity: blackWhite ? 0.12 : 0.3 }} />
      <Fill css={{ background: '#2a1c0c', mixBlendMode: 'lighten', opacity: 0.25 }} />
      <Fill css={() => ({ background: '#000', opacity: r('fl') * flicker })} />
      {/* grain: random noise tile shifted every frame */}
      <Fill css={{ opacity: grain, mixBlendMode: 'overlay' }} draw={(ctx, w, h) => fillNoise(ctx, noiseTile(frame() % 12), w, h, r('gx') * 220, r('gy') * 220)} />
      {/* scratches and dust */}
      <Fill draw={(ctx, w, h) => {
        for (let i = 0; i < scratches; i++) {
          if (r(`s${i}`) <= 0.45) continue;
          ctx.globalAlpha = 0.4 + r(`o${i}`) * 0.6;
          ctx.fillStyle = r(`c${i}`) > 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.35)';
          ctx.fillRect(r(`x${i}`) * w, 0, 1 + r(`w${i}`) * 2, h);
        }
        ctx.globalAlpha = 0.6;
        for (let i = 0; i < 6; i++) {
          if (r(`d${i}`) <= 0.6) continue;
          ctx.fillStyle = r(`dc${i}`) > 0.3 ? '#000' : '#fff';
          ctx.beginPath(); ctx.ellipse(r(`dx${i}`) * w, r(`dy${i}`) * h, 1 + r(`ds${i}`) * 3.5, 1 + r(`dh${i}`) * 2.5, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
      }} />
      <Fill css={{ background: `radial-gradient(ellipse at center, transparent 50%, rgba(20,10,0,${vignette}) 100%)` }} />
    </Fill>
  );
};
