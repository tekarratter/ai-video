/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, Vector, random, useClip } from '@engine';

/** Classic film leader countdown (5‑4‑3‑2‑1 with the rotating sweep and crosshair). Full scene, ~5s. */
export const FilmLeader = ({ from = 5, color = '#d9d0bf' }: { from?: number; color?: string }) => {
  const { frame, width, height, duration } = useClip();
  const per = Math.max(1, Math.floor(duration / from));
  const idx = () => Math.min(from - 1, Math.floor(frame() / per));
  const side = Math.min(width, height), R = side * 0.36, cx = width / 2, cy = height / 2;
  const sweep = () => {
    const p = Math.min(0.9999, (frame() - idx() * per) / per), a = p * Math.PI * 2 - Math.PI / 2;
    return `M${cx} ${cy} L${cx} ${cy - R * 2} A${R * 2} ${R * 2} 0 ${p > 0.5 ? 1 : 0} 1 ${cx + Math.cos(a) * R * 2} ${cy + Math.sin(a) * R * 2} Z`;
  };
  return (
    <Fill css={() => ({ background: '#1a1814', filter: `sepia(.3) brightness(${0.9 + random(`f${frame()}`) * 0.1})`, overflow: 'hidden' })}>
      <Vector css={{ position: 'absolute', left: 0, top: 0, width, height }} shapes={() => [
        { d: sweep(), fill: '#5b554b' },
        { line: [0, cy, width, cy], stroke: '#111', width: side * 0.006 },
        { line: [cx, 0, cx, height], stroke: '#111', width: side * 0.006 },
        { circle: [cx, cy, R], stroke: color, width: side * 0.012 },
        { circle: [cx, cy, R * 0.82], stroke: color, width: side * 0.006 },
      ]} />
      <Fill css={{ alignItems: 'center', justifyContent: 'center' }}>
        <Box css={{ color, fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: R * 1.25, lineHeight: 1 }}>{() => String(from - idx())}</Box>
      </Fill>
      <Fill css={{ background: 'radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,.75) 100%)' }} />
    </Fill>
  );
};
