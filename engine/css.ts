// Paints CSS-style values (backgrounds, shadows, colours) on a 2D canvas, so project.json and component props
// can keep using the familiar strings: "linear-gradient(135deg,#0f172a,#1e3a8a)", "0 8px 30px rgba(0,0,0,.4)"…

export type Shadow = { x: number; y: number; blur: number; spread: number; color: string; inset: boolean };
type Stop = { color: string; pos: number | null; px: boolean };
type Layer =
  | { kind: 'color'; color: string }
  | { kind: 'linear'; repeat: boolean; angle: number | null; side: string; stops: Stop[] }
  | { kind: 'conic'; repeat: boolean; from: number; cx: string; cy: string; stops: Stop[] }
  | { kind: 'radial'; repeat: boolean; circle: boolean; size: string[]; cx: string; cy: string; stops: Stop[] };

/** Split on `sep` outside parentheses. */
export function splitTop(s: string, sep = ','): string[] {
  const out: string[] = [];
  let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (depth === 0 && (sep === ' ' ? /\s/.test(ch) : ch === sep)) { if (cur.trim()) out.push(cur.trim()); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

const memo = <T,>(fn: (s: string) => T) => { const m = new Map<string, T>(); return (s: string) => { let v = m.get(s); if (v === undefined) { v = fn(s); if (m.size > 2000) m.clear(); m.set(s, v); } return v; }; };

/** Any CSS colour → [r, g, b, a]. */
export const rgba = memo((c: string): [number, number, number, number] => {
  const hex = /^#([0-9a-f]{3,8})$/i.exec(c.trim())?.[1];
  if (hex) {
    const f = hex.length <= 4 ? [...hex].map((x) => x + x).join('') : hex;
    return [0, 2, 4, 6].map((i) => (i < f.length ? parseInt(f.slice(i, i + 2), 16) : 255)).map((v, i) => (i === 3 ? v / 255 : v)) as [number, number, number, number];
  }
  if (c.trim() === 'transparent') return [0, 0, 0, 0];
  const g = document.createElement('canvas').getContext('2d')!;
  g.fillStyle = '#000'; g.fillStyle = c;
  const v = String(g.fillStyle);
  if (v.startsWith('#')) return rgbaHex(v);
  const n = v.match(/[\d.]+/g)?.map(Number) || [0, 0, 0, 1];
  return [n[0], n[1], n[2], n[3] ?? 1];
});
const rgbaHex = (v: string): [number, number, number, number] => [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16), 1];
/** The colour with its alpha multiplied by `a`. */
export const alpha = (c: string, a: number) => { const [r, g, b, o] = rgba(c); return `rgba(${r},${g},${b},${o * a})`; };

const angleOf = (s: string) => (s.endsWith('turn') ? parseFloat(s) * 360 : s.endsWith('rad') ? (parseFloat(s) * 180) / Math.PI : parseFloat(s));

function parseStops(parts: string[], turn = false): Stop[] {
  const stops: Stop[] = [];
  for (const p of parts) {
    const [color, ...pos] = splitTop(p, ' ');
    const one = (t?: string): Stop => (t == null ? { color, pos: null, px: false }
      : turn ? { color, pos: t.endsWith('%') ? parseFloat(t) / 100 : angleOf(t) / 360, px: false }
        : t.endsWith('%') || t === '0' ? { color, pos: parseFloat(t) / 100, px: false } : { color, pos: parseFloat(t), px: true });
    if (pos.length) pos.forEach((t) => stops.push(one(t))); else stops.push(one());
  }
  return stops;
}

export const parseBackground = memo((bg: string): Layer[] => splitTop(bg).map((s): Layer => {
  const m = /^(repeating-)?(linear|radial|conic)-gradient\(([\s\S]*)\)$/.exec(s);
  if (!m) return { kind: 'color', color: s };
  const parts = splitTop(m[3]), repeat = !!m[1], head = parts[0];
  if (m[2] === 'linear') {
    const dir = /^(to\s|[-\d.]+(deg|turn|rad))/.test(head);
    if (dir) parts.shift();
    return { kind: 'linear', repeat, angle: dir && !head.startsWith('to') ? angleOf(head) : dir ? null : 180, side: dir ? head : '', stops: parseStops(parts) };
  }
  const [shape, at] = /\bat\b|circle|ellipse|^from|closest|farthest|^[\d.]+(px|%)\s+[\d.]+(px|%)(\s+at.*)?$/.test(head) && !/^(#|rgb|hsl)/.test(head) ? (parts.shift(), head.split(/\s*\bat\b\s*/)) : ['', undefined];
  const [cx = '50%', cy = '50%'] = (at ? at.split(/\s+/) : []).map((v) => (v === 'center' ? '50%' : v === 'left' || v === 'top' ? '0%' : v === 'right' || v === 'bottom' ? '100%' : v));
  if (m[2] === 'conic') return { kind: 'conic', repeat, from: /from/.test(shape) ? angleOf(shape.replace('from', '').trim()) : 0, cx, cy, stops: parseStops(parts, true) };
  return { kind: 'radial', repeat, circle: /circle/.test(shape), size: shape.replace(/circle|ellipse|farthest-corner/g, '').trim().split(/\s+/).filter(Boolean), cx, cy, stops: parseStops(parts) };
}));

/** Resolve stop positions to 0..1 along a gradient line of `len` px; "transparent" fades the neighbour colour instead of going grey. */
function resolveStops(stops: Stop[], len: number): { p: number; color: string }[] {
  const pos = stops.map((s) => (s.pos == null ? null : s.px ? s.pos / Math.max(1e-6, len) : s.pos));
  if (pos[0] == null) pos[0] = 0;
  if (pos[pos.length - 1] == null) pos[pos.length - 1] = 1;
  for (let i = 1; i < pos.length; i++) {
    if (pos[i] == null) {
      let j = i; while (pos[j] == null) j++;
      const a = pos[i - 1]!, b = pos[j]!;
      for (let k = i; k < j; k++) pos[k] = a + ((b - a) * (k - i + 1)) / (j - i + 1);
    }
    pos[i] = Math.max(pos[i]!, pos[i - 1]!);
  }
  const clear = (c: string) => rgba(c)[3] === 0;
  const out: { p: number; color: string }[] = [];
  stops.forEach((s, i) => {
    if (!clear(s.color)) { out.push({ p: pos[i]!, color: s.color }); return; }
    const prev = stops[i - 1], next = stops[i + 1];
    if (prev && !clear(prev.color)) out.push({ p: pos[i]!, color: alpha(prev.color, 0) });
    if (next && !clear(next.color)) out.push({ p: pos[i]!, color: alpha(next.color, 0) });
    if ((!prev || clear(prev.color)) && (!next || clear(next.color))) out.push({ p: pos[i]!, color: 'rgba(0,0,0,0)' });
  });
  return out;
}

function addStops(g: CanvasGradient, st: { p: number; color: string }[], repeat: boolean) {
  if (!repeat) { for (const s of st) g.addColorStop(Math.max(0, Math.min(1, s.p)), s.color); return g; }
  const a = st[0].p, period = Math.max(1e-4, st[st.length - 1].p - a);
  for (let k = Math.floor(-a / period); k * period + a < 1 && k < 600; k++) {
    for (const s of st) { const p = s.p + k * period; if (p >= 0 && p <= 1) g.addColorStop(p, s.color); }
  }
  return g;
}

const len = (v: string, full: number) => (v.endsWith('%') ? (parseFloat(v) / 100) * full : parseFloat(v));

/** Fill `path` (in a box whose top-left is x,y) with a CSS background. */
export function paintBackground(ctx: CanvasRenderingContext2D, bg: string, path: Path2D, x: number, y: number, w: number, h: number) {
  const layers = parseBackground(bg);
  for (let i = layers.length - 1; i >= 0; i--) {
    const l = layers[i];
    if (l.kind === 'color') { ctx.fillStyle = l.color; ctx.fill(path); continue; }
    if (!l.stops.length) continue;
    if (l.kind === 'linear') {
      let a = l.angle;
      if (a == null) {
        const t = /top/.test(l.side), b = /bottom/.test(l.side), le = /left/.test(l.side), r = /right/.test(l.side);
        a = (t || b) && (le || r) ? (Math.atan2((r ? 1 : -1) * h, (t ? 1 : -1) * w) * 180) / Math.PI : t ? 0 : b ? 180 : le ? 270 : 90;
      }
      const th = (a * Math.PI) / 180, L = Math.abs(w * Math.sin(th)) + Math.abs(h * Math.cos(th));
      const dx = (Math.sin(th) * L) / 2, dy = (-Math.cos(th) * L) / 2, cx = x + w / 2, cy = y + h / 2;
      ctx.fillStyle = addStops(ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy), resolveStops(l.stops, L), l.repeat);
      ctx.fill(path);
      continue;
    }
    const cx = x + len(l.cx, w), cy = y + len(l.cy, h);
    if (l.kind === 'conic') {
      ctx.fillStyle = addStops(ctx.createConicGradient(((l.from - 90) * Math.PI) / 180, cx, cy), resolveStops(l.stops, 1), l.repeat);
      ctx.fill(path);
      continue;
    }
    // radial: farthest-corner by default, explicit radii otherwise
    const mx = Math.max(cx - x, x + w - cx), my = Math.max(cy - y, y + h - cy);
    let rx: number, ry: number;
    if (l.size.length && /\d/.test(l.size[0])) { rx = len(l.size[0], w); ry = l.size[1] ? len(l.size[1], h) : rx; }
    else if (l.circle) rx = ry = Math.hypot(mx, my);
    else { rx = mx * Math.SQRT2; ry = my * Math.SQRT2; }
    if (rx <= 0 || ry <= 0) continue;
    ctx.save();
    ctx.clip(path);
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = addStops(ctx.createRadialGradient(0, 0, 0, 0, 0, rx), resolveStops(l.stops, rx), l.repeat);
    ctx.fillRect(x - cx - 1, ((y - cy) * rx) / ry - 1, w + 2, (h * rx) / ry + 2);
    ctx.restore();
  }
}

/** "0 8px 30px rgba(…), inset 0 0 10px #fff" (box-shadow and text-shadow). */
export const parseShadows = memo((s: string): Shadow[] => (!s || s === 'none' ? [] : splitTop(s).map((one) => {
  const nums: number[] = [];
  let color = 'rgba(0,0,0,.5)', inset = false;
  for (const t of splitTop(one, ' ')) {
    if (t === 'inset') inset = true;
    else if (/^-?[\d.]+(px)?$/.test(t)) nums.push(parseFloat(t));
    else color = t;
  }
  return { x: nums[0] || 0, y: nums[1] || 0, blur: Math.max(0, nums[2] || 0), spread: nums[3] || 0, color, inset };
})));

/** Set the canvas shadow in local units (canvas shadows ignore the transform, so scale by hand). */
export function setShadow(ctx: CanvasRenderingContext2D, s: Shadow, extraX = 0) {
  const m = ctx.getTransform(), k = Math.hypot(m.a, m.b);
  ctx.shadowColor = s.color;
  ctx.shadowBlur = s.blur * k;
  ctx.shadowOffsetX = m.a * s.x + m.c * s.y + extraX;
  ctx.shadowOffsetY = m.b * s.x + m.d * s.y;
}

/** CSS filter with its px lengths scaled to canvas pixels. */
export const scaleFilter = (f: string, k: number) => f.replace(/(-?[\d.]+)px/g, (_, n) => `${(parseFloat(n) * k).toFixed(3)}px`);
/** Total blur radius in a filter (px). */
export const blurOf = (f: string) => [...f.matchAll(/blur\(([\d.]+)px\)/g)].reduce((n, m) => n + parseFloat(m[1]), 0);

/** "0.2em 0.5em" / 12 / [a, b] → [top, right, bottom, left] px. */
export function spacing(v: string | number | undefined, em: number): [number, number, number, number] {
  if (v == null) return [0, 0, 0, 0];
  if (typeof v === 'number') return [v, v, v, v];
  const n = v.trim().split(/\s+/).map((t) => (t.endsWith('em') ? parseFloat(t) * em : parseFloat(t) || 0));
  return [n[0], n[1] ?? n[0], n[2] ?? n[0], n[3] ?? n[1] ?? n[0]];
}

/** Radius of a blur() that nothing sharp is drawn over (0 when the filter also has a drop shadow). */
export const softBlur = (filter: string) => (/drop-shadow/.test(filter) ? 0 : Number(/blur\(\s*([\d.]+)/.exec(filter)?.[1] ?? 0));
