/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, Picture, ramp, useClip } from '@engine';

/** Closing scene: photo background, darkened, with call-to-action. Main-track scene. */
export const EndCard = ({ src, title = 'Halora Nova Cruise', line1 = 'Một hành trình đáng nhớ', line2 = 'Hẹn gặp lại trên vịnh Hạ Long!', accent = '#fbbf24', font = 'Inter, Arial, sans-serif', accentFont = 'Georgia, serif' }: { src?: string; title?: string; line1?: string; line2?: string; accent?: string; font?: string; accentFont?: string }) => {
  const { frame, duration, spring, media } = useClip();
  const a = () => spring(5, { damping: 200 }), b = () => spring(18, { damping: 12 }), c = () => spring(32, { damping: 200 });
  return (
    <Fill css={{ background: '#0b1220', alignItems: 'center', justifyContent: 'center', fontFamily: font }}>
      {src ? <Picture src={media(src)} css={() => ({ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${ramp(frame(), [0, duration], [1.15, 1.3])})`, filter: 'brightness(0.45)' })} /> : null}
      <Fill css={{ background: 'linear-gradient(180deg, rgba(11,18,32,0.2) 0%, rgba(11,18,32,0.75) 100%)' }} />
      <Box css={{ position: 'relative', textAlign: 'center', padding: '0 70px' }}>
        <Box css={() => ({ color: '#fff', fontSize: 48, letterSpacing: 6, textTransform: 'uppercase', opacity: a(), transform: `translateY(${(1 - a()) * 30}px)` })}>{line1}</Box>
        <Box css={() => ({ color: accent, fontSize: 112, fontWeight: 700, fontStyle: 'italic', fontFamily: accentFont, lineHeight: 1.1, margin: '24px 0', opacity: Math.min(1, b()), transform: `scale(${0.6 + 0.4 * b()})`, textShadow: '0 8px 40px rgba(0,0,0,.6)' })}>{title}</Box>
        <Box css={() => ({ width: 360 * c(), height: 5, background: accent, margin: '0 auto 30px', borderRadius: 3 })} />
        <Box css={() => ({ color: '#fff', fontSize: 54, fontWeight: 800, opacity: c(), transform: `translateY(${(1 - c()) * 30}px)` })}>{line2}</Box>
      </Box>
    </Fill>
  );
};
