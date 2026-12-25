/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, Vector, ramp, springAt, useClip } from '@engine';

/** 3‑2‑1 countdown: each number pops in with a ring that drains. Set `from` and the clip duration ≈ from seconds. */
export const Countdown = ({ from = 3, color = '#ffffff', accent = '#f59e0b', background = 'transparent', endText = 'GO!' }: { from?: number; color?: string; accent?: string; background?: string; endText?: string }) => {
  const { frame, fps, width, height, duration } = useClip();
  const steps = from + (endText ? 1 : 0);
  const per = Math.max(1, Math.floor(duration / steps));
  const idx = () => Math.min(steps - 1, Math.floor(frame() / per));
  const local = () => frame() - idx() * per;
  const counting = () => idx() < from;
  const side = Math.min(width, height), r = side * 0.28, C = 2 * Math.PI * r, m = r + side * 0.02;
  return (
    <Fill css={{ background, alignItems: 'center', justifyContent: 'center' }}>
      <Vector show={counting} css={{ position: 'absolute', width: m * 2, height: m * 2, left: (width - m * 2) / 2, top: (height - m * 2) / 2 }} shapes={() => [
        { circle: [m, m, r], stroke: 'rgba(255,255,255,0.18)', width: side * 0.02 },
        { circle: [m, m, r], stroke: accent, width: side * 0.02, cap: 'round', dash: [C], dashOffset: C * (local() / per), transform: 'rotate(-90deg)', origin: [m, m] },
      ]} />
      <Box css={() => ({ fontFamily: 'Inter, Arial, sans-serif', fontWeight: 900, fontSize: side * (counting() ? 0.34 : 0.2), color: counting() ? color : accent, transform: `scale(${springAt(local() / fps, { damping: 10, stiffness: 160 })})`, opacity: ramp(local(), [per - 6, per], [1, 0]), textShadow: '0 6px 30px rgba(0,0,0,.5)' })}>
        {() => (counting() ? String(from - idx()) : endText)}
      </Box>
    </Fill>
  );
};
