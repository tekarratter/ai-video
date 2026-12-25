/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, Vector, ramp, useClip } from '@engine';

/** Cute translucent ghost drifting across with a wavy tail. Transparent overlay. */
export const FloatingGhost = ({ y = 0.4, size = 0.22, color = '#ffffff', direction = 'right', text = 'Boo!' }: { y?: number; size?: number; color?: string; direction?: 'left' | 'right'; text?: string }) => {
  const { frame, t, width, height, duration } = useClip();
  const side = Math.min(width, height), s = side * size, right = direction === 'right';
  const p = () => frame() / Math.max(1, duration - 1);
  const x = () => ramp(p(), [0, 1], right ? [-s, width + s * 0.2] : [width + s * 0.2, -s]);
  const yy = () => height * y + Math.sin(t() * 2.4) * side * 0.04;
  const wave = (k: number) => Math.sin(t() * 6 + k) * 4;
  return (
    <Fill>
      <Vector viewBox={[0, 0, 100, 120]}
        css={() => ({ position: 'absolute', left: 0, top: 0, width: s, height: s * 1.2, transform: `translate(${x()}px, ${yy()}px) rotate(${Math.sin(t() * 2) * 6}deg) scaleX(${right ? 1 : -1})`, opacity: 0.88, filter: `drop-shadow(0 0 ${s * 0.12}px rgba(255,255,255,.6))` })}
        shapes={() => [
          { fill: color, d: `M10 60 C10 20 30 4 50 4 C70 4 90 20 90 60 L90 108 Q83 ${116 + wave(0)} 76 108 Q69 ${100 + wave(1)} 62 108 Q55 ${116 + wave(2)} 48 108 Q41 ${100 + wave(3)} 34 108 Q27 ${116 + wave(4)} 20 108 Q13 ${100 + wave(5)} 10 108 Z` },
          { ellipse: [36, 48, 7, 10], fill: '#111' }, { ellipse: [62, 48, 7, 10], fill: '#111' },
          { ellipse: [49, 72, 8, 6 + Math.abs(Math.sin(t() * 3)) * 5], fill: '#111' },
        ]} />
      {text ? (
        <Box css={() => ({ position: 'absolute', left: 0, top: 0, transform: `translate(${x() + (right ? s * 0.9 : -s * 0.6)}px, ${yy() - s * 0.25}px)`, opacity: ramp(p(), [0.35, 0.45, 0.65, 0.75], [0, 1, 1, 0]), color: '#fff', whiteSpace: 'nowrap', fontFamily: 'Impact, sans-serif', fontSize: s * 0.32, textShadow: '0 0 12px #a855f7, 0 4px 10px #000' })}>{text}</Box>
      ) : null}
    </Fill>
  );
};
