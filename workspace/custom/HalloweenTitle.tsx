/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, Vector, ramp, random, useClip } from '@engine';

/** Spooky title: flickering orange glow, dripping letters, jack‑o'‑lanterns. Full scene (dark bg) or set background="transparent". */
export const HalloweenTitle = ({ title = 'HAPPY\nHALLOWEEN', subtitle = '31.10', color = '#ff7a1a', background = 'radial-gradient(ellipse at 50% 40%, #2a1240 0%, #0a0612 70%)', pumpkins = true }: { title?: string; subtitle?: string; color?: string; background?: string; pumpkins?: boolean }) => {
  const { frame, t, width, height, spring } = useClip();
  const side = Math.min(width, height);
  // candle-like flicker, repeatable
  const flick = () => 0.75 + 0.25 * random(`f${Math.floor(frame() / 2)}`) * (random(`g${Math.floor(frame() / 9)}`) > 0.15 ? 1 : 0.2);
  const enter = () => spring(0, { damping: 12 });
  const lines = title.split('\n');
  const fs = Math.min(side * 0.17, (width * 0.86) / Math.max(...lines.map((l) => l.length)) * 1.3);
  const drip = (i: number) => ramp(t(), [0.6 + random(`d${i}`) * 1.2, 2.5 + random(`e${i}`) * 2], [0, 1]);
  let k = 0;
  return (
    <Fill css={{ background, alignItems: 'center', justifyContent: 'center', fontFamily: 'Impact, "Arial Black", sans-serif' }}>
      <Box css={() => ({ textAlign: 'center', transform: `scale(${0.6 + 0.4 * enter()})`, opacity: enter() })}>
        {lines.map((line) => (
          <Box css={() => ({ whiteSpace: 'nowrap', fontSize: fs, lineHeight: 1.05, letterSpacing: fs * 0.04, color, textShadow: `0 0 ${fs * 0.25 * flick()}px ${color}, 0 0 ${fs * 0.6 * flick()}px rgba(255,90,0,${0.6 * flick()}), 0 ${fs * 0.05}px 0 #3b0a00` })}>
            {[...line].map((ch) => {
              const i = k++, drips = !!ch.trim() && random(`h${i}`) > 0.55;
              return (
                <Box css={{ position: 'relative', display: 'inline-block', whiteSpace: 'pre' }}>
                  {ch}
                  {drips ? <Box show={() => drip(i) > 0} css={() => ({ position: 'absolute', left: '40%', top: '82%', width: fs * 0.07, height: fs * 0.45 * drip(i), background: color, borderRadius: `0 0 ${fs}px ${fs}px`, boxShadow: `0 0 ${fs * 0.1}px ${color}` })} /> : null}
                </Box>
              );
            })}
          </Box>
        ))}
        {subtitle ? <Box css={() => ({ marginTop: fs * 0.35, color: '#e9d5ff', fontFamily: 'Georgia, serif', fontSize: fs * 0.3, letterSpacing: fs * 0.08, opacity: ramp(t(), [0.8, 1.4], [0, 1]) })}>{subtitle}</Box> : null}
      </Box>
      {pumpkins ? [0.16, 0.84].map((px, i) => {
        const ps = side * 0.17;
        return (
          <Vector viewBox={[0, 0, 100, 90]} css={() => ({ position: 'absolute', width: ps, height: ps * 0.9, left: width * px - ps / 2, bottom: height * 0.08, transform: `scale(${spring(10 + i * 6, { damping: 10 })})`, transformOrigin: 'bottom center' })}
            shapes={() => {
              const glow = `rgba(255,${200 + 40 * flick()},80,${flick()})`;
              return [
                { rect: [46, 2, 8, 16, 3], fill: '#3f6212' },
                { ellipse: [30, 54, 26, 32], fill: '#ea580c' }, { ellipse: [70, 54, 26, 32], fill: '#ea580c' }, { ellipse: [50, 54, 28, 34], fill: '#f97316' },
                { d: 'M30 42 L40 42 L35 32 Z M60 42 L70 42 L65 32 Z M26 60 Q50 80 74 60 L66 64 L62 58 L56 66 L50 60 L44 66 L38 58 L34 64 Z', fill: glow },
              ];
            }} />
        );
      }) : null}
    </Fill>
  );
};
