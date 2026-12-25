/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, ramp, useClip } from '@engine';

/** Opening title for a travel video. Transparent background — use on an overlay track. */
export const CruiseIntro = ({ kicker = 'Trải nghiệm', title = 'HẠ LONG BAY', subtitle = 'Halora Nova Cruise', accent = '#fbbf24', font = 'Inter, Arial, sans-serif', accentFont = 'Georgia, serif' }: { kicker?: string; title?: string; subtitle?: string; accent?: string; font?: string; accentFont?: string }) => {
  const { frame, duration, spring } = useClip();
  const k = () => spring(0, { damping: 200 });
  const sub = () => spring(28, { damping: 14 });
  return (
    <Fill css={() => ({ opacity: ramp(frame(), [duration - 12, duration], [1, 0]), alignItems: 'center', justifyContent: 'center', fontFamily: font })}>
      <Fill css={{ background: 'radial-gradient(ellipse at center, rgba(0,0,0,0.45) 0%, rgba(0,0,0,0) 70%)' }} />
      <Box css={() => ({ color: '#fff', fontSize: 46, letterSpacing: 14, textTransform: 'uppercase', opacity: k(), transform: `translateY(${(1 - k()) * -30}px)`, textShadow: '0 4px 20px rgba(0,0,0,.6)' })}>{kicker}</Box>
      <Box css={{ display: 'flex', marginTop: 10 }}>
        {[...title].map((ch, i) => (
          <Box css={() => {
            const p = spring(4 + i * 2, { damping: 11, mass: 0.6 });
            return { whiteSpace: 'pre', color: '#fff', fontSize: 120, fontWeight: 900, opacity: Math.min(1, p * 1.4), transform: `translateY(${(1 - p) * 90}px) scale(${0.5 + 0.5 * p})`, textShadow: '0 8px 40px rgba(0,0,0,.65)' };
          }}>{ch}</Box>
        ))}
      </Box>
      <Box css={() => ({ width: 620 * ramp(frame(), [18, 40], [0, 1]), height: 6, borderRadius: 3, background: accent, margin: '22px 0 26px' })} />
      <Box css={() => ({ color: accent, fontSize: 72, fontStyle: 'italic', fontFamily: accentFont, fontWeight: 700, opacity: Math.min(1, sub()), transform: `scale(${0.7 + 0.3 * sub()})`, textShadow: '0 4px 24px rgba(0,0,0,.7)' })}>{subtitle}</Box>
    </Fill>
  );
};
