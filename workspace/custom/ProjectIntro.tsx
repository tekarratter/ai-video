/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, Picture, ramp, useClip } from '@engine';

/** Opening scene: hero photo with zoom, project name and tagline. Main-track scene. */
export const ProjectIntro = ({ src, kicker = 'SolidLine Project', title = 'THE WINDING\nHOUSE', subtitle = 'From open patio to sunroom', accent = '#1e73be', kickerColor = '#7cc4ff', tint = '11,22,34' }: { src?: string; kicker?: string; title?: string; subtitle?: string; accent?: string; kickerColor?: string; tint?: string }) => {
  const { frame, duration, spring, media } = useClip();
  const k = () => spring(6, { damping: 200 }), sub = () => spring(34, { damping: 200 });
  return (
    <Fill css={{ background: '#0b1622', fontFamily: 'Inter, Arial, sans-serif', justifyContent: 'center' }}>
      {src ? <Picture src={media(src)} css={() => ({ position: 'absolute', height: '100%', left: '50%', transform: `translateX(-50%) scale(${ramp(frame(), [0, duration], [1.25, 1.05])})`, filter: 'brightness(0.55)' })} /> : null}
      <Fill css={{ background: `linear-gradient(180deg, rgba(${tint},0.1) 30%, rgba(${tint},0.85) 100%)` }} />
      <Box css={{ position: 'relative', padding: '0 80px', marginTop: 420 }}>
        <Box css={() => ({ color: kickerColor, fontSize: 40, fontWeight: 800, letterSpacing: 10, textTransform: 'uppercase', opacity: k(), transform: `translateY(${(1 - k()) * 30}px)` })}>{kicker}</Box>
        {title.split('\n').map((l, i) => (
          <Box css={{ overflow: 'hidden' }}>
            <Box css={() => ({ color: '#fff', fontSize: 132, fontWeight: 900, lineHeight: 1.02, transform: `translateY(${(1 - spring(12 + i * 7, { damping: 13, mass: 0.7 })) * 140}px)`, textShadow: '0 8px 40px rgba(0,0,0,.5)' })}>{l}</Box>
          </Box>
        ))}
        <Box css={() => ({ width: 300 * ramp(frame(), [24, 46], [0, 1]), height: 10, background: accent, borderRadius: 5, margin: '28px 0' })} />
        <Box css={() => ({ color: '#fff', fontSize: 52, fontWeight: 600, opacity: sub(), transform: `translateX(${(1 - sub()) * -40}px)` })}>{subtitle}</Box>
      </Box>
    </Fill>
  );
};
