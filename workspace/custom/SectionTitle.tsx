/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, ramp, useClip } from '@engine';

/** Section caption: small tag + bold title that wipes in. Transparent — use on an overlay track. */
export const SectionTitle = ({ tag = '01', title = 'Tiêu đề', accent = '#fbbf24', y = 0.7, font = 'Inter, Arial, sans-serif' }: { tag?: string; title?: string; accent?: string; y?: number; font?: string }) => {
  const { frame, duration, height, spring } = useClip();
  const t = () => spring(0, { damping: 200 });
  return (
    <Fill css={() => ({ opacity: ramp(frame(), [duration - 10, duration], [1, 0]), fontFamily: font })}>
      <Box css={{ position: 'absolute', left: 0, right: 0, top: height * y, display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '0 70px' }}>
        <Box css={() => ({ background: accent, color: '#111', fontWeight: 800, fontSize: 36, letterSpacing: 6, padding: '8px 26px', borderRadius: 40, textTransform: 'uppercase', transform: `translateY(${(1 - t()) * 40}px) scale(${0.8 + 0.2 * t()})`, opacity: t() })}>{tag}</Box>
        <Box css={() => ({ marginTop: 18, clipPath: `inset(-20% ${100 - ramp(frame(), [6, 22], [0, 105])}% -20% -5%)`, transform: `scale(${0.85 + 0.15 * Math.min(1, spring(6, { damping: 12, mass: 0.7 }))})` })}>
          <Box css={{ color: '#fff', fontSize: 92, fontWeight: 900, lineHeight: 1.08, textAlign: 'center', whiteSpace: 'pre-line', textShadow: '0 6px 30px rgba(0,0,0,.75), 0 2px 6px rgba(0,0,0,.6)' }}>{title}</Box>
        </Box>
      </Box>
    </Fill>
  );
};
