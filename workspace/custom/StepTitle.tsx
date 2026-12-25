/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, ramp, useClip } from '@engine';

/** Step caption: big outlined number, label, title. Transparent — use on an overlay track. */
export const StepTitle = ({ step = '01', label = 'STEP 1', title = 'Title', accent = '#1e73be', accent2 = '#7cc4ff', y = 0.6 }: { step?: string; label?: string; title?: string; accent?: string; accent2?: string; y?: number }) => {
  const { frame, duration, height, spring } = useClip();
  const a = () => spring(0, { damping: 14, mass: 0.7 }), b = () => spring(8, { damping: 200 });
  return (
    <Fill css={() => ({ opacity: ramp(frame(), [duration - 10, duration], [1, 0]), fontFamily: 'Inter, Arial, sans-serif' })}>
      <Fill css={{ background: `linear-gradient(180deg, rgba(0,0,0,0) ${y * 100 - 12}%, rgba(0,0,0,0.6) ${y * 100 + 10}%, rgba(0,0,0,0.25) 100%)` }} />
      <Box css={{ position: 'absolute', left: 70, right: 70, top: height * y }}>
        <Box css={{ display: 'flex', alignItems: 'center', gap: 24 }}>
          <Box css={() => ({ fontSize: 150, fontWeight: 900, lineHeight: 1, color: 'transparent', WebkitTextStroke: '4px #fff', opacity: a(), transform: `translateX(${(1 - a()) * -120}px)` })}>{step}</Box>
          <Box css={{ overflow: 'hidden' }}>
            <Box css={() => ({ background: accent, color: '#fff', fontWeight: 800, fontSize: 34, letterSpacing: 5, padding: '8px 20px', borderRadius: 8, transform: `translateY(${(1 - b()) * 60}px)` })}>{label}</Box>
          </Box>
        </Box>
        <Box css={() => ({ width: `${ramp(frame(), [4, 20], [0, 1]) * 100}%`, height: 6, background: `linear-gradient(90deg, ${accent}, ${accent2})`, borderRadius: 3, margin: '18px 0' })} />
        <Box css={() => ({ color: '#fff', fontSize: 78, fontWeight: 900, lineHeight: 1.08, whiteSpace: 'pre-line', opacity: b(), transform: `translateY(${(1 - b()) * 40}px)`, textShadow: '0 6px 30px rgba(0,0,0,.7)' })}>{title}</Box>
      </Box>
    </Fill>
  );
};
