/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, easeOut, ramp, useClip } from '@engine';

/** Animated number counting up with a label, e.g. "250 m² diện tích". */
export const StatCounter = ({ value = 250, suffix = ' m²', prefix = '', label = 'Diện tích sàn', color = '#ffffff', background = 'linear-gradient(160deg,#111827,#374151)', decimals = 0 }: { value?: number; suffix?: string; prefix?: string; label?: string; color?: string; background?: string; decimals?: number }) => {
  const { t } = useClip();
  return (
    <Fill css={{ background, alignItems: 'center', justifyContent: 'center', color, fontFamily: 'Inter, Arial, sans-serif' }}>
      <Box css={{ fontSize: 220, fontWeight: 900, whiteSpace: 'pre' }}>{() => `${prefix}${(easeOut(t() / 1.6) * value).toFixed(decimals)}${suffix}`}</Box>
      <Box css={() => ({ fontSize: 56, opacity: ramp(t(), [0.6, 1.2], [0, 1]), letterSpacing: 6, textTransform: 'uppercase' })}>{label}</Box>
    </Fill>
  );
};
