/** @jsxImportSource @motion-canvas/2d/lib */
import { Fill, Picture, mix, smooth, useClip } from '@engine';

/** Wide photo in a vertical frame: fills the height and pans slowly sideways (with a gentle zoom). Main-track scene. */
export const PanPhoto = ({ src, aspect = 4 / 3, from = 0, to = 1, zoom = 1.06 }: { src: string; aspect?: number; from?: number; to?: number; zoom?: number }) => {
  const { frame, duration, width, height, media } = useClip();
  const p = () => Math.min(1, frame() / Math.max(1, duration - 1));
  const imgW = height * aspect, travel = Math.max(0, imgW - width);
  return (
    <Fill css={{ background: '#000', overflow: 'hidden' }}>
      <Picture src={media(src)} css={() => ({ position: 'absolute', top: 0, left: 0, height, width: imgW, objectFit: 'cover', transform: `translateX(${-travel * mix(from, to, smooth(p()))}px) scale(${mix(1, zoom, p())})` })} />
    </Fill>
  );
};
