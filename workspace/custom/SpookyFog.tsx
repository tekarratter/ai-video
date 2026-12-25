/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, ramp, useClip } from '@engine';

/** Drifting low fog + dark vignette (optionally tinted). Transparent — overlay spanning a scene. */
export const SpookyFog = ({ color = '#c9d6e3', tint = 'rgba(80,0,120,0.18)', density = 0.7, vignette = 0.65 }: { color?: string; tint?: string; density?: number; vignette?: number }) => {
  const { frame, t, fps, width, height, duration } = useClip();
  const big = Math.max(width, height);
  return (
    <Fill css={() => ({ opacity: ramp(frame(), [0, fps * 0.8, duration - fps * 0.8, duration], [0, 1, 1, 0]) })}>
      <Fill css={{ background: tint, mixBlendMode: 'multiply' }} />
      {[0, 1, 2, 3].map((l) => (
        <Box css={() => ({
          position: 'absolute', left: 0, bottom: -height * 0.08 + l * height * 0.06, width: width * 2, height: height * (0.32 - l * 0.04), transform: `translateX(${((t() * (25 + l * 15) * (l % 2 ? -1 : 1)) % width) - width * 0.5}px)`,
          background: `radial-gradient(30% 50% at 25% 60%, ${color} 0%, transparent 70%), radial-gradient(25% 45% at 70% 50%, ${color} 0%, transparent 70%)`,
          opacity: density * (0.55 - l * 0.08), filter: `blur(${big * 0.02}px)`,
        })} />
      ))}
      <Fill css={{ background: `radial-gradient(ellipse at center, transparent 45%, rgba(0,0,0,${vignette}) 100%)` }} />
    </Fill>
  );
};
