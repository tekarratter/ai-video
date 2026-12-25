/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, Picture, ramp, useClip } from '@engine';

/** Before/after slider: a divider sweeps across revealing the "after" photo. Main-track scene. */
export const BeforeAfter = ({ before, after, accent = '#1e73be' }: { before: string; after: string; accent?: string }) => {
  const { frame, duration, width, spring, media } = useClip();
  const pos = () => ramp(frame(), [12, duration * 0.45, duration * 0.6, duration - 8], [1, 0.12, 0.12, 0.5]);
  const lbl = () => spring(0, { damping: 200 });
  const img = { position: 'absolute', height: '100%', left: '50%', transform: 'translateX(-50%)' };
  const tag = (t: string, side: 'left' | 'right', bg: string) => (
    <Box css={() => ({ position: 'absolute', top: 300, [side]: 50, background: bg, color: '#fff', fontFamily: 'Inter, Arial, sans-serif', fontWeight: 900, fontSize: 46, letterSpacing: 6, padding: '12px 26px', borderRadius: 12, opacity: lbl(), transform: `translateY(${(1 - lbl()) * -40}px)` })}>{t}</Box>
  );
  return (
    <Fill css={{ background: '#000' }}>
      <Picture src={media(after)} css={img} />
      <Fill css={() => ({ clipPath: `inset(0 ${(1 - pos()) * 100}% 0 0)` })}>
        <Picture src={media(before)} css={img} />
      </Fill>
      <Box css={() => ({ position: 'absolute', top: 0, height: '100%', left: 0, width: 8, transform: `translateX(${width * pos() - 4}px)`, background: '#fff', boxShadow: '0 0 30px rgba(0,0,0,.6)' })}>
        <Box css={{ position: 'absolute', top: '50%', left: -36, width: 80, height: 80, borderRadius: 40, background: accent, border: '6px solid #fff', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 34, fontWeight: 900 }}>⇆</Box>
      </Box>
      {tag('BEFORE', 'left', 'rgba(0,0,0,0.65)')}
      {tag('AFTER', 'right', accent)}
    </Fill>
  );
};
