/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, useClip } from '@engine';

/** Thin progress bar along the top/bottom edge that fills over the clip — put it on an overlay spanning the video. */
export const ProgressBar = ({ color = '#f59e0b', thickness = 10, position = 'bottom', track = 'rgba(255,255,255,0.15)' }: { color?: string; thickness?: number; position?: 'top' | 'bottom'; track?: string }) => {
  const { frame, duration } = useClip();
  return (
    <Fill>
      <Box css={{ position: 'absolute', left: 0, right: 0, [position]: 0, height: thickness, background: track }}>
        <Box css={() => ({ width: `${Math.min(1, frame() / Math.max(1, duration - 1)) * 100}%`, height: '100%', background: color, boxShadow: `0 0 ${thickness * 1.5}px ${color}` })} />
      </Box>
    </Fill>
  );
};
