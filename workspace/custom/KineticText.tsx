/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, useClip } from '@engine';

/** Words pop in one after another; *word* uses the highlight colour. */
export const KineticText = ({ text = 'Biến ý tưởng thành video', color = '#ffffff', highlight = '#facc15', fontSize = 120, background = 'transparent', stagger = 5 }: { text?: string; color?: string; highlight?: string; fontSize?: number; background?: string; stagger?: number }) => {
  const { spring } = useClip();
  return (
    <Fill css={{ background, alignItems: 'center', justifyContent: 'center', padding: 120 }}>
      <Box css={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '0 0.3em', fontFamily: 'Inter, Arial, sans-serif', fontWeight: 900, fontSize, lineHeight: 1.1 }}>
        {text.split(/\s+/).map((w, i) => {
          const hi = w.startsWith('*') && w.endsWith('*');
          return (
            <Box css={() => {
              const p = spring(i * stagger, { damping: 12, mass: 0.6 });
              return { color: hi ? highlight : color, opacity: Math.min(1, p * 1.5), transform: `translateY(${(1 - p) * 80}px) scale(${0.6 + 0.4 * p})`, textShadow: '0 6px 30px rgba(0,0,0,0.5)' };
            }}>{hi ? w.slice(1, -1) : w}</Box>
          );
        })}
      </Box>
    </Fill>
  );
};
