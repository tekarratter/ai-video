/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, ramp, useClip } from '@engine';

/** Plain title scene: serif title, a line drawing itself, subtitle. */
export const TitleCard = ({ title = 'Tiêu đề', subtitle = '', color = '#ffffff', background = 'linear-gradient(135deg,#0f172a,#1e3a8a)' }: { title?: string; subtitle?: string; color?: string; background?: string }) => {
  const { frame, spring } = useClip();
  const p = () => spring(0, { damping: 200 }), line = () => ramp(frame(), [10, 40], [0, 1]);
  return (
    <Fill css={{ background, alignItems: 'center', justifyContent: 'center', color, fontFamily: 'Georgia, serif' }}>
      <Box css={() => ({ fontSize: 110, letterSpacing: 4, opacity: p(), transform: `translateY(${(1 - p()) * 40}px)` })}>{title}</Box>
      <Box css={() => ({ width: 400 * line(), height: 3, background: color, margin: '24px 0', opacity: 0.8 })} />
      <Box css={() => ({ fontSize: 44, opacity: line(), fontFamily: 'Inter, Arial, sans-serif' })}>{subtitle}</Box>
    </Fill>
  );
};
