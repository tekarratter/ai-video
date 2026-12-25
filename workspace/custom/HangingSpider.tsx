/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, Vector, useClip } from '@engine';

/** Spider dropping on its thread from the top, then bobbing. Transparent overlay. */
export const HangingSpider = ({ x = 0.8, drop = 0.35, size = 0.09, color = '#111' }: { x?: number; drop?: number; size?: number; color?: string }) => {
  const { t, fps, width, height, duration, spring } = useClip();
  const side = Math.min(width, height), s = side * size;
  const y = () => Math.max(0, height * drop * spring(0, { damping: 6, stiffness: 60, mass: 0.8 }) * (1 - spring(duration - fps * 0.8, { damping: 200 })) + Math.sin(t() * 2.2) * side * 0.012);
  return (
    <Fill>
      <Box css={() => ({ position: 'absolute', left: width * x, top: 0, width: 2, height: y(), background: 'rgba(255,255,255,0.7)' })} />
      <Vector viewBox={[-40, -30, 80, 70]} css={() => ({ position: 'absolute', width: s * 1.6, height: s * 1.4, left: width * x - s * 0.8, top: 0, transform: `translateY(${y() - s * 0.35}px)` })}
        shapes={() => {
          const legs = Math.sin(t() * 9) * 6;
          return [
            ...[-1, 1].flatMap((d) => [0, 1, 2, 3].map((k) => ({ stroke: color, width: 3.5, cap: 'round' as const, d: `M0 ${2 + k * 4} q ${d * 18} ${-14 + k * 6 + (k % 2 ? legs : -legs)} ${d * 32} ${2 + k * 9}` }))),
            { ellipse: [0, 14, 15, 17], fill: color }, { circle: [0, -4, 10], fill: color },
            { circle: [-4, -6, 2.6], fill: '#ff3b30' }, { circle: [4, -6, 2.6], fill: '#ff3b30' },
          ];
        }} />
    </Fill>
  );
};
