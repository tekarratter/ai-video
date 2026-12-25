/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, ramp, useClip } from '@engine';

/** Memorial / death-anniversary title scene: deep red with gold text and slowly rising incense smoke. */
export const MemorialTitle = ({ kicker = 'Lễ giỗ', title = 'Tưởng nhớ', name = 'Họ và tên', lines = [], gold = '#e8c36a', background = 'radial-gradient(ellipse at 50% 40%, #5a1010 0%, #2a0606 60%, #120202 100%)' }: { kicker?: string; title?: string; name?: string; lines?: string[]; gold?: string; background?: string }) => {
  const { frame, t: time, duration, width, height, spring } = useClip();
  const s = height / 1920;
  const p = (delay: number) => spring(delay, { damping: 200 });
  return (
    <Fill css={() => ({ background, alignItems: 'center', justifyContent: 'center', fontFamily: 'Georgia, "Times New Roman", serif', opacity: ramp(frame(), [duration - 20, duration], [1, 0]) })}>
      {[0, 1, 2, 3, 4].map((i) => (
        <Box css={() => {
          const t = (time() + i * 1.7) % 8;
          return {
            position: 'absolute', left: -210 * s, top: 0, width: 420 * s, height: 420 * s, transform: `translate(${(width * (50 + Math.sin(t * 0.9 + i) * 6)) / 100}px, ${(height * (100 - t * 11)) / 100}px)`,
            borderRadius: '50%', background: 'radial-gradient(circle, rgba(255,240,220,0.9), rgba(255,240,220,0) 70%)', opacity: ramp(t, [0, 2, 8], [0, 0.18, 0]), filter: `blur(${30 * s}px)`,
          };
        }} />
      ))}
      <Box css={() => ({ position: 'absolute', inset: 40 * s, border: `${3 * s}px solid ${gold}`, opacity: 0.45 * p(0) })} />
      <Box css={() => ({ position: 'absolute', inset: 58 * s, border: `${1.5 * s}px solid ${gold}`, opacity: 0.3 * p(0) })} />
      <Box css={{ textAlign: 'center', color: gold, padding: `0 ${90 * s}px` }}>
        <Box css={() => ({ fontSize: 54 * s, letterSpacing: 10 * s, textTransform: 'uppercase', opacity: p(5) })}>{kicker}</Box>
        <Box css={() => ({ fontSize: 96 * s, marginTop: 30 * s, opacity: p(15), transform: `translateY(${(1 - p(15)) * 40 * s}px)` })}>{title}</Box>
        <Box css={() => ({ width: 520 * s * ramp(frame(), [20, 60], [0, 1]), height: 3 * s, background: gold, margin: `${40 * s}px auto`, opacity: 0.8 })} />
        <Box css={() => ({ fontSize: 120 * s, fontWeight: 700, color: '#fff3d6', lineHeight: 1.15, opacity: p(30), transform: `scale(${0.92 + 0.08 * p(30)})`, textShadow: `0 0 ${30 * s}px rgba(232,195,106,.45)` })}>{name}</Box>
        <Box css={{ marginTop: 60 * s }}>
          {lines.map((l, i) => <Box css={() => ({ fontSize: 48 * s, lineHeight: 1.6, color: '#f5e2b5', opacity: p(50 + i * 12), fontFamily: 'Inter, Arial, sans-serif' })}>{l}</Box>)}
        </Box>
      </Box>
    </Fill>
  );
};
