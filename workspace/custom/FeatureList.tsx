/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, ramp, useClip } from '@engine';

/** Check-mark feature cards popping in one by one. Transparent — use on an overlay track. */
export const FeatureList = ({ items = ['Thermal-break aluminum', 'Energy efficient', 'Built for Texas weather'], accent = '#1e73be', y = 0.56 }: { items?: string[]; accent?: string; y?: number }) => {
  const { frame, duration, height, spring } = useClip();
  return (
    <Fill css={() => ({ opacity: ramp(frame(), [duration - 10, duration], [1, 0]), fontFamily: 'Inter, Arial, sans-serif' })}>
      <Box css={{ position: 'absolute', left: 70, right: 70, top: height * y, display: 'flex', flexDirection: 'column', gap: 22 }}>
        {items.map((t, i) => (
          <Box css={() => {
            const p = spring(6 + i * 12, { damping: 12, mass: 0.6 });
            return { display: 'flex', alignItems: 'center', gap: 24, background: 'rgba(255,255,255,0.94)', borderRadius: 22, padding: '22px 30px', boxShadow: '0 14px 40px rgba(0,0,0,.35)', opacity: Math.min(1, p * 1.5), transform: `translateX(${(1 - p) * 500}px)` };
          }}>
            <Box css={() => ({ width: 64, height: 64, flexShrink: 0, borderRadius: 32, background: accent, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 40, fontWeight: 900, transform: `scale(${spring(14 + i * 12, { damping: 10 })})` })}>✓</Box>
            <Box css={{ color: '#13202e', fontSize: 50, fontWeight: 800 }}>{t}</Box>
          </Box>
        ))}
      </Box>
    </Fill>
  );
};
