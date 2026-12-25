/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, ramp, useClip } from '@engine';

/** Name/title bar sliding in at the bottom-left. Transparent background — use on an overlay track. */
export const LowerThird = ({ name = 'Nguyễn Văn A', role = 'Kiến trúc sư', accent = '#f59e0b' }: { name?: string; role?: string; accent?: string }) => {
  const { frame, duration, spring } = useClip();
  const x = () => (1 - spring(0, { damping: 200 })) * -600 + ramp(frame(), [duration - 15, duration], [0, -600]);
  return (
    <Fill>
      <Box css={() => ({ position: 'absolute', left: 120, bottom: 140, transform: `translateX(${x()}px)`, fontFamily: 'Inter, Arial, sans-serif', display: 'flex', alignItems: 'stretch' })}>
        <Box css={{ width: 10, background: accent }} />
        <Box css={{ background: 'rgba(10,10,10,0.82)', padding: '18px 32px' }}>
          <Box css={{ color: '#fff', fontSize: 52, fontWeight: 800 }}>{name}</Box>
          <Box css={{ color: accent, fontSize: 32, marginTop: 4, letterSpacing: 2, textTransform: 'uppercase' }}>{role}</Box>
        </Box>
      </Box>
    </Fill>
  );
};
