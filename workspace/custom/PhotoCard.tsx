/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, Picture, mix, useClip } from '@engine';

/** Landscape photo in a vertical frame: blurred fill background + whole photo with slow zoom. Main-track scene. */
export const PhotoCard = ({ src, zoomFrom = 1, zoomTo = 1.12, pan = 0 }: { src: string; zoomFrom?: number; zoomTo?: number; pan?: number }) => {
  const { frame, duration, media } = useClip();
  const p = () => frame() / Math.max(1, duration - 1);
  return (
    <Fill css={{ background: '#000', alignItems: 'center', justifyContent: 'center' }}>
      <Picture src={media(src)} css={{ position: 'absolute', width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(40px) brightness(0.6)', transform: 'scale(1.2)' }} />
      <Box css={{ width: '100%', aspectRatio: '16 / 10', overflow: 'hidden', boxShadow: '0 30px 80px rgba(0,0,0,.6)' }}>
        <Picture src={media(src)} css={() => ({ width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${mix(zoomFrom, zoomTo, p())}) translateX(${pan * p() * 10}%)` })} />
      </Box>
    </Fill>
  );
};
