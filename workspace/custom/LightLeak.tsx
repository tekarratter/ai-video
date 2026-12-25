/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, mix, ramp, useClip } from '@engine';

/** Warm light leak / lens flare sweep — film-look overlay, nice between scenes. Overlay track, 1–2s. */
export const LightLeak = ({ color = '#ff8a3d', color2 = '#ffd166', intensity = 0.85 }: { color?: string; color2?: string; intensity?: number }) => {
  const { frame, duration, width, height } = useClip();
  const p = () => frame() / Math.max(1, duration - 1);
  const x = () => mix(-0.3, 1.3, p());
  const big = Math.max(width, height);
  return (
    <Fill css={() => ({ mixBlendMode: 'screen', opacity: ramp(p(), [0, 0.35, 0.65, 1], [0, intensity, intensity, 0]) })}>
      <Box css={() => ({ position: 'absolute', left: 0, top: -big * 0.25, width: big * 1.2, height: big, transform: `translateX(${x() * width - big * 0.6}px)`, background: `radial-gradient(ellipse at center, ${color} 0%, transparent 60%)` })} />
      <Box css={() => ({ position: 'absolute', left: 0, top: height - big * 0.5, width: big * 0.8, height: big * 0.7, transform: `translateX(${(1 - x()) * width - big * 0.4}px)`, background: `radial-gradient(ellipse at center, ${color2} 0%, transparent 60%)`, opacity: 0.8 })} />
      <Box css={() => ({ position: 'absolute', left: 0, top: 0, width: big * 0.06, height: '100%', background: 'linear-gradient(90deg, transparent, rgba(255,255,255,.55), transparent)', transform: `translateX(${x() * width}px) skewX(-18deg)`, filter: 'blur(8px)' })} />
    </Fill>
  );
};
