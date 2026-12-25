import { random } from './math';

const tiles = new Map<string, HTMLCanvasElement>();
/** Repeatable coloured film-grain tile (RGBA noise around mid grey). `coarse` > 1 makes bigger, softer grains. */
export function noiseTile(seed: number, size = 220, coarse = 1): HTMLCanvasElement {
  const key = `${seed}/${size}/${coarse}`;
  let c = tiles.get(key);
  if (c) return c;
  const n = Math.max(8, Math.round(size / coarse));
  const src = document.createElement('canvas');
  src.width = src.height = n;
  const g = src.getContext('2d')!, img = g.createImageData(n, n);
  let s = Math.floor(random(`noise${seed}`) * 2 ** 31) | 1;
  const next = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
  for (let i = 0; i < img.data.length; i++) img.data[i] = 128 + (next() + next() + next() - 1.5) * 95;
  g.putImageData(img, 0, 0);
  if (n === size) c = src; else {
    c = document.createElement('canvas'); c.width = c.height = size;
    const k = c.getContext('2d')!; k.imageSmoothingQuality = 'high'; k.drawImage(src, 0, 0, size, size);
  }
  if (tiles.size > 80) tiles.clear();
  tiles.set(key, c);
  return c;
}
/** Fill an area with a tile, shifted by (dx, dy). */
export function fillNoise(ctx: CanvasRenderingContext2D, tile: HTMLCanvasElement, w: number, h: number, dx = 0, dy = 0) {
  const p = ctx.createPattern(tile, 'repeat')!;
  p.setTransform(new DOMMatrix().translate(dx, dy));
  ctx.fillStyle = p;
  ctx.fillRect(0, 0, w, h);
}
