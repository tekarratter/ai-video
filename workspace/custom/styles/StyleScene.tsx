/** @jsxImportSource @motion-canvas/2d/lib */
// One scene in any style of the studio's own style library (./catalog.json, Apache-2.0).
//   { "kind":"component", "component":"StyleScene", "props": { "style":"ban-tin-toi", "kind":"title", "title":"…" } }
// kind: title | points | number | quote. `image` = a media path, or "demo" for a drawn placeholder picture.
// It is the base look of a style (palette, type, background, frame, title treatment). Shots that need more than
// this are written as their own components next to it, following the style's entry in the catalogue.
import { Box, Fill, Picture, alpha, fillNoise, noiseTile, rand, useClip, type CSS } from '@engine';
import catalog from './catalog.json';
import { Hi } from '../tpl/common';

export type Style = (typeof catalog.styles)[number];
export const STYLES: Style[] = catalog.styles;
export const styleOf = (slug: string): Style => STYLES.find((s) => s.slug === slug) || STYLES.find((s) => s.slug === 'toi-gian-sang')!;

const lum = (hex: string) => { const n = parseInt(hex.slice(1, 7), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
const on = (hex: string) => (lum(hex) > 0.58 ? '#111111' : '#ffffff');
const CENTRED = new Set(['serif', 'metal', 'neon', 'gradient', 'note', 'window', 'stamp', 'plain']);
const HARD = new Set(['bold', 'boxed', 'comic', 'shadow', 'bar', 'stamp', 'window']);
type Ctx = CanvasRenderingContext2D;

/** Background decoration of a style. Drawn once: nothing here follows the frame. */
function motif(ctx: Ctx, w: number, h: number, S: Style, u: number, seed: number) {
  const { bg, bg2, ink, accent, accent2 } = S.colors;
  const has = (m: string) => S.motif.includes(m);
  const R = (i: number) => rand(seed * 97 + i);
  const line = (x1: number, y1: number, x2: number, y2: number) => { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); };
  if (has('gradient')) {
    const g = ctx.createRadialGradient(w * 0.82, h * 0.1, 0, w * 0.82, h * 0.1, w * 0.7);
    g.addColorStop(0, alpha(accent2, 0.22)); g.addColorStop(1, alpha(accent2, 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  if (has('blobs')) {
    [[0.14, 0.2, 0.42, accent], [0.86, 0.78, 0.5, accent2], [0.7, 0.12, 0.3, accent2], [0.2, 0.9, 0.34, accent]].forEach(([x, y, r, c], i) => {
      const cx = (x as number) * w + (R(i) - 0.5) * 80 * u, cy = (y as number) * h, rr = (r as number) * Math.max(w, h) * 0.7;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr);
      g.addColorStop(0, alpha(c as string, lum(bg) > 0.5 ? 0.5 : 0.42)); g.addColorStop(1, alpha(c as string, 0));
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    });
  }
  if (has('stripes')) {
    ctx.strokeStyle = alpha(ink, 0.05); ctx.lineWidth = 14 * u;
    for (let x = -h; x < w; x += 64 * u) line(x, h, x + h, 0);
  }
  if (has('grid') || has('blueprint')) {
    const step = (has('blueprint') ? 30 : 60) * u;
    ctx.strokeStyle = alpha(ink, has('blueprint') ? 0.12 : lum(bg) > 0.5 ? 0.13 : 0.08); ctx.lineWidth = Math.max(1, u);
    for (let x = step; x < w; x += step) line(x, 0, x, h);
    for (let y = step; y < h; y += step) line(0, y, w, y);
    if (has('blueprint')) {
      ctx.strokeStyle = alpha(ink, 0.28); ctx.lineWidth = 1.5 * u;
      for (let x = step * 5; x < w; x += step * 5) line(x, 0, x, h);
      for (let y = step * 5; y < h; y += step * 5) line(0, y, w, y);
      ctx.strokeStyle = alpha(ink, 0.7); ctx.lineWidth = 2 * u;
      const m = 36 * u; ctx.strokeRect(m, m, w - 2 * m, h - 2 * m);
      ctx.strokeRect(w - m - 420 * u, h - m - 110 * u, 420 * u, 110 * u); line(w - m - 420 * u, h - m - 55 * u, w - m, h - m - 55 * u);
    }
  }
  if (has('dots')) {
    const g = 22 * u; ctx.fillStyle = alpha(ink, 0.13);
    for (let y = g / 2; y < h; y += g) for (let x = g / 2 + ((y / g) % 2) * g / 2; x < w; x += g) {
      const r = g * 0.3 * Math.max(0, (x / w + (1 - y / h)) / 2 - 0.12);
      if (r > 0.4) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
    }
  }
  if (has('topo')) {
    ctx.strokeStyle = alpha(ink, 0.16); ctx.lineWidth = 1.6 * u;
    [[0.78, 0.3], [0.18, 0.82]].forEach(([cx, cy], k) => {
      for (let i = 1; i <= 9; i++) {
        ctx.beginPath();
        for (let a = 0; a <= 64; a++) {
          const t = (a / 64) * Math.PI * 2;
          const r = i * 46 * u * (1 + 0.16 * Math.sin(t * 3 + k * 2 + i * 0.3) + 0.09 * Math.sin(t * 5 + R(k) * 6));
          ctx.lineTo(cx * w + Math.cos(t) * r * 1.3, cy * h + Math.sin(t) * r);
        }
        ctx.closePath(); ctx.stroke();
      }
    });
    ctx.strokeStyle = accent; ctx.lineWidth = 5 * u; ctx.setLineDash([18 * u, 14 * u]);
    ctx.beginPath(); ctx.moveTo(-10, h * 0.9); ctx.bezierCurveTo(w * 0.3, h * 0.55, w * 0.55, h * 1.02, w * 1.02, h * 0.62); ctx.stroke(); ctx.setLineDash([]);
  }
  if (has('sunburst') || has('rays')) {
    const cx = w / 2, cy = has('rays') ? h * 1.02 : h * 0.56, n = has('rays') ? 26 : 20, len = Math.hypot(w, h);
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = a0 + Math.PI / n;
      if (has('rays')) { ctx.strokeStyle = alpha(accent, 0.34); ctx.lineWidth = 1.6 * u; line(cx, cy, cx + Math.cos(a0) * len, cy + Math.sin(a0) * len); continue; }
      ctx.fillStyle = alpha(i % 2 ? accent : bg2, i % 2 ? 0.16 : 0.5);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a0) * len, cy + Math.sin(a0) * len); ctx.lineTo(cx + Math.cos(a1) * len, cy + Math.sin(a1) * len); ctx.fill();
    }
    if (has('rays')) for (let i = 1; i <= 4; i++) { ctx.strokeStyle = alpha(accent, 0.3); ctx.beginPath(); ctx.arc(cx, cy, i * h * 0.2, Math.PI, Math.PI * 2); ctx.stroke(); }
  }
  if (has('shapes')) {
    ctx.fillStyle = accent; ctx.beginPath(); ctx.arc(w * 0.84, h * 0.26, h * 0.2, 0, 7); ctx.fill();
    ctx.fillStyle = accent2; ctx.save(); ctx.translate(w * 0.9, h * 0.8); ctx.rotate(0.2); ctx.fillRect(-h * 0.15, -h * 0.15, h * 0.3, h * 0.3); ctx.restore();
    ctx.fillStyle = '#f2b705'; ctx.beginPath(); ctx.moveTo(w * 0.62, h * 0.98); ctx.lineTo(w * 0.72, h * 0.62); ctx.lineTo(w * 0.82, h * 0.98); ctx.fill();
    ctx.fillStyle = ink; ctx.fillRect(0, h * 0.93, w * 0.5, 10 * u);
  }
  if (has('confetti')) {
    const cols = [accent, accent2, '#ffd23f', ink];
    for (let i = 0; i < 46; i++) {
      let x = R(i) * w; const y = R(i + 100) * h;
      if (x > w * 0.2 && x < w * 0.8 && y > h * 0.22 && y < h * 0.78) x = x < w / 2 ? x * 0.3 : w - (w - x) * 0.3;
      const s = (14 + R(i + 200) * 26) * u, k = i % 4;
      ctx.save(); ctx.translate(x, y); ctx.rotate(R(i + 300) * 6); ctx.fillStyle = ctx.strokeStyle = cols[i % 4]; ctx.lineWidth = 6 * u;
      if (k === 0) { ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s, s); ctx.lineTo(-s, s); ctx.fill(); }
      else if (k === 1) { ctx.beginPath(); ctx.arc(0, 0, s * 0.6, 0, 7); ctx.fill(); }
      else if (k === 2) { ctx.beginPath(); for (let z = 0; z < 5; z++) ctx.lineTo((z - 2) * s * 0.7, z % 2 ? -s * 0.4 : s * 0.4); ctx.stroke(); }
      else ctx.strokeRect(-s / 2, -s / 2, s, s);
      ctx.restore();
    }
  }
  if (has('pixels')) {
    const p = 24 * u;
    ctx.fillStyle = alpha(ink, 0.8);
    for (let i = 0; i < 40; i++) ctx.fillRect(Math.floor((R(i) * w) / p) * p, Math.floor((R(i + 50) * h * 0.5) / p) * p, p / 3, p / 3);
    [[bg2, 0.36, 0], [alpha(accent2, 0.85), 0.2, 9]].forEach(([c, top, o]) => {
      ctx.fillStyle = c as string;
      for (let x = 0, i = 0; x < w; x += p, i++) {
        const hh = Math.round(((top as number) * h * (0.45 + 0.55 * Math.abs(Math.sin(i * 0.21 + (o as number))) * (0.7 + 0.3 * R(i + (o as number) * 7)))) / p) * p;
        ctx.fillRect(x, h - hh, p + 1, hh);
      }
    });
  }
  if (has('horizon')) {
    const hy = h * 0.6, sy = hy - h * 0.08, sr = h * 0.27;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, hy); ctx.clip();
    const g = ctx.createLinearGradient(0, sy - sr, 0, sy + sr); g.addColorStop(0, '#ffe27a'); g.addColorStop(0.6, accent);
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(w / 2, sy, sr, 0, 7); ctx.fill();
    ctx.fillStyle = bg2; for (let i = 0; i < 6; i++) ctx.fillRect(0, sy + i * sr * 0.16, w, (2 + i * 2.2) * u);
    ctx.restore();
    ctx.fillStyle = bg; ctx.fillRect(0, hy, w, h - hy);
    ctx.strokeStyle = alpha(accent2, 0.85); ctx.lineWidth = 2 * u;
    for (let i = 0; i <= 10; i++) { const y = hy + (h - hy) * (i / 10) ** 2; line(0, y, w, y); }
    for (let k = -14; k <= 14; k++) line(w / 2 + k * w * 0.045, hy, w / 2 + k * w * 0.3, h);
  }
  if (has('rings')) {
    const cx = w * 0.78, cy = h * 0.5;
    ctx.strokeStyle = alpha(accent, 0.4); ctx.lineWidth = 2 * u;
    [0.16, 0.24, 0.34].forEach((r, i) => { ctx.setLineDash(i === 1 ? [6 * u, 10 * u] : []); ctx.beginPath(); ctx.arc(cx, cy, h * r, 0, 7); ctx.stroke(); });
    ctx.setLineDash([]);
    for (let i = 0; i < 60; i++) { const a = (i / 60) * Math.PI * 2, r0 = h * 0.36, r1 = h * (i % 5 ? 0.375 : 0.395); line(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); }
    const m = 40 * u, c = 70 * u; ctx.strokeStyle = alpha(accent, 0.8); ctx.lineWidth = 3 * u;
    [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]].forEach(([x, y, sx, sy]) => { ctx.beginPath(); ctx.moveTo(x + sx * c, y); ctx.lineTo(x, y); ctx.lineTo(x, y + sy * c); ctx.stroke(); });
  }
  if (has('blinds')) {
    ctx.save(); ctx.translate(w * 0.5, h * 0.5); ctx.rotate(-0.42);
    for (let i = -9; i < 9; i++) { ctx.fillStyle = alpha('#ffffff', 0.085); ctx.fillRect(-w, i * 96 * u, w * 2, 44 * u); }
    ctx.restore();
    const g = ctx.createLinearGradient(0, 0, w, 0); g.addColorStop(0, alpha('#000000', 0.85)); g.addColorStop(0.55, alpha('#000000', 0));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  if (has('streak')) {
    const y = h * 0.5, g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, alpha(accent, 0)); g.addColorStop(0.5, alpha(accent, 0.9)); g.addColorStop(1, alpha(accent, 0));
    for (const [t, a] of [[90, 0.07], [26, 0.16], [3, 1]] as const) { ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0, y - (t * u) / 2 + h * 0.19, w, t * u); }
    ctx.globalAlpha = 1; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h * 0.1); ctx.fillRect(0, h * 0.9, w, h * 0.1);
  }
  if (has('rules')) {
    ctx.fillStyle = ink; const m = 60 * u;
    [[0.1, 6], [0.1, 1.5, 12], [0.9, 1.5, -12], [0.9, 6]].forEach(([y, t, o = 0]) => ctx.fillRect(m, h * y + o * u, w - 2 * m, t * u));
  }
  if (has('frame')) {
    const m = Math.min(w, h) * 0.04; ctx.strokeStyle = alpha(accent, 0.9);
    ctx.lineWidth = 2.5 * u; ctx.strokeRect(m, m, w - 2 * m, h - 2 * m);
    ctx.lineWidth = u; ctx.strokeRect(m + 10 * u, m + 10 * u, w - 2 * m - 20 * u, h - 2 * m - 20 * u);
  }
}

/** Light on top of everything: vignette and scan lines. */
function finish(ctx: Ctx, w: number, h: number, S: Style, u: number) {
  if (S.motif.includes('vignette')) {
    const g = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.hypot(w, h) * 0.62);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.6)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
  if (S.motif.includes('scanlines')) { ctx.fillStyle = 'rgba(0,0,0,.26)'; for (let y = 0; y < h; y += 4 * u) ctx.fillRect(0, y, w, 1.6 * u); }
}

/** Placeholder picture for previews (`image: "demo"`): sky, sun, hills. */
function demoPhoto(ctx: Ctx, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#6fb1f2'); g.addColorStop(0.62, '#ffd9a0'); g.addColorStop(1, '#f6a86b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fff4c9'; ctx.beginPath(); ctx.arc(w * 0.68, h * 0.42, h * 0.12, 0, 7); ctx.fill();
  [['#5f9c86', 0.62, 0.9], ['#2f6f5e', 0.74, 1.7], ['#1d4a40', 0.86, 2.9]].forEach(([c, y, f]) => {
    ctx.fillStyle = c as string; ctx.beginPath(); ctx.moveTo(0, h);
    for (let i = 0; i <= 40; i++) ctx.lineTo((i / 40) * w, h * (y as number) - Math.sin((i / 40) * 6.3 * (f as number) + (f as number)) * h * 0.07);
    ctx.lineTo(w, h); ctx.fill();
  });
}

type Props = { style?: string; kind?: 'title' | 'points' | 'number' | 'quote'; kicker?: string; title?: string; sub?: string; image?: string; items?: string[]; value?: string; seed?: number };

export const StyleScene = ({ style = 'toi-gian-sang', kind = 'title', kicker = '', title = 'Tiêu đề', sub = '', image = '', items = [], value = '', seed = 1 }: Props) => {
  const S = styleOf(style);
  const { frame, fps, u, width: W, height: H, portrait, spring, media } = useClip();
  const { bg, bg2, ink, accent, accent2 } = S.colors;
  const fx = S.titleFx, centred = CENTRED.has(fx), hard = HARD.has(fx);
  const hi = accent.toLowerCase() === ink.toLowerCase() ? accent2 : accent;
  const stack = (f: string) => `"${f}", "Be Vietnam Pro", sans-serif`;
  const filter = S.filter === 'none' ? undefined : S.filter;
  const plain = (s: string) => s.replace(/\*/g, '');

  // entrance: hard styles snap in, the others ease up
  const p = (d = 0) => spring(d, hard ? { damping: 14, stiffness: 180 } : { damping: 200 });
  const enter = (d: number, dist = 40): (() => CSS) => () => {
    const k = p(d);
    return hard ? { opacity: k > 0.02 ? 1 : 0, transform: `scale(${1.12 - 0.12 * k})` } : { opacity: Math.min(1, k * 1.4), transform: `translateY(${(1 - k) * dist * u}px)` };
  };

  const hasImg = !!image, split = hasImg && !portrait;
  const len = plain(kind === 'number' ? value || title : title).length;
  const base = (kind === 'number' ? 300 : kind === 'points' ? 94 : kind === 'quote' ? 74 : 118) * (split ? 0.8 : 1) * (portrait ? 0.86 : 1);
  const hand = /Patrick Hand|Itim/.test(S.fonts.title) ? 1.3 : 1;
  const size = base * hand * (kind === 'number' ? Math.min(1, 6 / Math.max(3, len)) ** 0.6 : kind === 'quote' ? (len > 130 ? 0.72 : 1) : len > 44 ? 0.6 : len > 26 ? 0.76 : 1) * u;
  const spacing = `${S.fonts.spacing}em`;

  const titleCss: CSS = {
    fontFamily: stack(S.fonts.title), fontWeight: S.fonts.weight, fontSize: size, lineHeight: 1.12, letterSpacing: spacing, color: ink,
    textTransform: S.fonts.upper ? 'uppercase' : 'none', textAlign: centred ? 'center' : 'left', whiteSpace: 'pre-line',
    ...(fx === 'gradient' ? { backgroundImage: `linear-gradient(90deg, ${accent}, ${accent2})`, WebkitBackgroundClip: 'text', color: 'transparent' } : {}),
    ...(fx === 'metal' ? { backgroundImage: 'linear-gradient(180deg, #ffffff, #8fa5bd 52%, #e9eef5)', WebkitBackgroundClip: 'text', color: 'transparent' } : {}),
    ...(fx === 'offset' ? { textShadow: `${7 * u}px ${7 * u}px 0 ${alpha(accent, 0.85)}` } : {}),
    ...(fx === 'shadow' ? { textShadow: `${7 * u}px ${7 * u}px 0 ${accent2}` } : {}),
    ...(fx === 'comic' ? { color: accent, transform: 'rotate(-4deg)', textShadow: [[-4, -4], [4, -4], [-4, 4], [4, 4], [11, 11]].map(([x, y]) => `${x * u}px ${y * u}px 0 #111`).join(', ') } : {}),
    ...(fx === 'neon' ? { color: '#ffffff', textShadow: `0 0 ${8 * u}px ${accent}, 0 0 ${30 * u}px ${accent}, 0 0 ${70 * u}px ${accent}` } : {}),
    ...(fx === 'terminal' ? { textShadow: `0 0 ${14 * u}px ${alpha(ink, 0.7)}` } : {}),
  };
  const marker: CSS = { background: hi, color: on(hi), padding: `0 ${10 * u}px`, borderRadius: 8 * u };
  // a highlight colour too close to the background is used as a marker behind the word instead
  const hiText: CSS = Math.abs(lum(hi) - lum(bg)) > 0.28 ? { color: hi } : marker;
  const hiCss: CSS = fx === 'highlight' ? marker : hiText;
  const k = split ? 0.82 : 1;
  const typed = () => { const n = Math.floor((frame() / fps) * 34); return `> ${plain(title).slice(0, n)}${Math.floor(frame() / (fps / 4)) % 2 ? '█' : ' '}`; };
  const flicker = () => { const f = frame(); return f < 4 ? 0.2 : f < 7 ? 1 : f < 10 ? 0.35 : 1; };

  const titleNode = (text: string) => (
    <Box css={fx === 'neon' ? () => ({ ...titleCss, opacity: flicker() }) : fx === 'metal' ? () => ({ ...titleCss, letterSpacing: `${S.fonts.spacing * (1 + 0.25 * Math.min(1, frame() / (fps * 4)))}em` }) : titleCss}>
      {fx === 'terminal' && kind === 'title' ? typed : fx === 'gradient' || fx === 'metal' ? plain(text) : <Hi text={text} hi={hiCss} />}
    </Box>
  );
  const wrapped = (node: any) =>
    fx === 'boxed' ? <Box css={{ background: accent2, border: `${5 * u}px solid ${ink}`, boxShadow: `${12 * u}px ${12 * u}px 0 ${ink}`, padding: `${20 * u}px ${30 * u}px`, alignSelf: 'flex-start' }}>{node}</Box>
    : fx === 'note' ? <Box css={{ background: accent, padding: `${50 * u}px ${46 * u}px`, transform: 'rotate(-3deg)', boxShadow: `0 ${14 * u}px ${24 * u}px rgba(0,0,0,.25)`, maxWidth: 760 * u }}>{node}</Box>
    : fx === 'underline' ? <Box css={{ display: 'flex', flexDirection: 'column', alignItems: centred ? 'center' : 'flex-start', gap: 10 * u }}>{node}<Box css={() => ({ height: 9 * u, width: `${p(8) * 100}%`, background: hi, borderRadius: 6 * u, transform: 'rotate(-0.6deg)' })} /></Box>
    : node;

  const kickerNode = !kicker ? null
    : fx === 'stamp' ? <Box css={() => ({ position: 'absolute', right: 90 * u, top: 96 * u, border: `${6 * u}px solid ${accent}`, color: accent, padding: `${8 * u}px ${22 * u}px`, fontFamily: stack('Montserrat'), fontWeight: 900, fontSize: 40 * u, letterSpacing: '0.1em', textTransform: 'uppercase', borderRadius: 8 * u, opacity: p(10) > 0.05 ? 0.92 : 0, transform: `rotate(-9deg) scale(${1.5 - 0.5 * p(10)})` })}>{kicker}</Box>
    : ['bar', 'boxed', 'comic', 'shadow', 'bold'].includes(fx) ? <Box css={{ alignSelf: centred ? 'center' : 'flex-start', background: hi, color: on(hi), padding: `${8 * u}px ${20 * u}px`, fontFamily: stack(S.fonts.body), fontWeight: 800, fontSize: 30 * u, letterSpacing: '0.06em', textTransform: 'uppercase' }}>{kicker}</Box>
    : <Box css={{ fontFamily: stack(S.fonts.body), fontWeight: 700, fontSize: 28 * u, letterSpacing: fx === 'terminal' || fx === 'mono' ? '0.08em' : '0.22em', textTransform: 'uppercase', color: lum(bg) > 0.5 && lum(hi) > 0.7 ? ink : hi, textAlign: centred ? 'center' : 'left' }}>{fx === 'terminal' || fx === 'mono' ? `// ${kicker}` : kicker}</Box>;
  const rule = fx === 'serif' ? <Box css={() => ({ alignSelf: centred ? 'center' : 'flex-start', height: 2.5 * u, width: 180 * u * p(6), background: hi })} /> : null;
  const subCss: CSS = { fontFamily: stack(S.fonts.body), fontSize: 38 * u * (split ? 0.9 : 1), lineHeight: 1.4, color: alpha(ink, 0.82), textAlign: centred ? 'center' : 'left', maxWidth: 1100 * u };

  const body =
    kind === 'points' ? (
      <Box css={{ display: 'flex', flexDirection: 'column', gap: 26 * u * k, alignSelf: 'stretch', marginTop: 10 * u }}>
        {items.slice(0, 6).map((it, i) => (
          <Box css={() => ({ display: 'flex', alignItems: 'center', gap: 26 * u * k, ...enter(10 + i * 7, 26)() })}>
            <Box css={{ width: 66 * u * k, height: 66 * u * k, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: hi, color: on(hi), fontFamily: stack(S.fonts.title), fontWeight: 800, fontSize: 34 * u * k, borderRadius: ['rounded', 'glass', 'circle'].includes(S.frame) ? 33 * u : 0 }}>{String(i + 1)}</Box>
            <Box css={{ fontFamily: stack(S.fonts.body), fontSize: 54 * u * k * hand, lineHeight: 1.25, color: ink }}><Hi text={it} hi={{ ...hiText, fontWeight: 800 }} /></Box>
          </Box>
        ))}
      </Box>
    ) : null;
  const counted = () => {
    const m = /^([^\d-]*)(-?[\d.,]+)(.*)$/.exec(value);
    if (!m) return value;
    const dec = (m[2].split(/[.,]/)[1] || '').length, sep = m[2].includes(',') ? ',' : '.';
    const n = parseFloat(m[2].replace(',', '.')) * Math.min(1, frame() / (fps * 0.8));
    return `${m[1]}${n.toFixed(dec).replace('.', sep)}${m[3]}`;
  };

  const column = (
    <Box css={{ display: 'flex', flexDirection: 'column', gap: 26 * u, alignItems: centred ? 'center' : 'flex-start', justifyContent: 'center', flex: 1, minWidth: 0 }}>
      {fx === 'bar' && <Box css={() => ({ width: 130 * u * p(0), height: 10 * u, background: accent })} />}
      {fx !== 'stamp' && kickerNode && <Box css={enter(0, 20)}>{kickerNode}</Box>}
      {rule}
      {kind === 'quote' && <Box css={{ fontFamily: stack('Playfair Display'), fontSize: 180 * u, lineHeight: 0.6, color: hi, height: 70 * u }}>“</Box>}
      {kind === 'number'
        ? <Box css={enter(2)}><Box css={{ ...titleCss, lineHeight: 1 }}>{counted}</Box></Box>
        : <Box css={enter(3)}>{wrapped(titleNode(title))}</Box>}
      {kind === 'number' && title && <Box css={() => ({ ...subCss, fontSize: 52 * u, fontWeight: 700, color: ink, ...enter(10, 24)() })}><Hi text={title} hi={hiText} /></Box>}
      {body}
      {sub && <Box css={() => ({ ...subCss, ...enter(12, 24)() })}>{kind === 'quote' ? `— ${sub}` : sub}</Box>}
      {rule}
    </Box>
  );

  // picture in the style's frame
  const pw = portrait ? W * 0.8 : W * 0.4, ph = S.frame === 'circle' ? pw : portrait ? H * 0.34 : H * 0.6;
  const F: Record<string, CSS> = {
    hard: { border: `${6 * u}px solid ${lum(bg) > 0.5 ? ink : '#fff'}`, boxShadow: `${16 * u}px ${16 * u}px 0 ${hi}` },
    tape: { border: `${12 * u}px solid #fdfbf4`, transform: 'rotate(-2.4deg)', boxShadow: `0 ${12 * u}px ${28 * u}px rgba(0,0,0,.35)` },
    polaroid: { border: `${16 * u}px solid #fdfbf4`, borderBottom: `${70 * u}px solid #fdfbf4`, transform: 'rotate(2deg)', boxShadow: `0 ${14 * u}px ${30 * u}px rgba(0,0,0,.3)` },
    rounded: { borderRadius: 48 * u, boxShadow: `0 ${30 * u}px ${70 * u}px ${alpha(ink, 0.22)}` },
    glass: { borderRadius: 28 * u, border: `${1.5 * u}px solid rgba(255,255,255,.3)`, boxShadow: `0 0 ${80 * u}px ${alpha(accent, 0.5)}` },
    duotone: { boxShadow: `${-18 * u}px ${18 * u}px 0 ${accent}` },
    outline: { border: `${2.5 * u}px solid ${accent}`, boxShadow: `0 0 ${30 * u}px ${alpha(accent, 0.35)}` },
    chalk: { border: `${5 * u}px solid ${alpha(ink, 0.85)}`, borderRadius: 8 * u },
    circle: { borderRadius: '50%', border: `${12 * u}px solid ${accent}` },
    window: { border: `${4 * u}px solid #c0c0c0`, borderTop: `${46 * u}px solid ${accent}`, boxShadow: `${3 * u}px ${3 * u}px 0 #000` },
    film: { borderRadius: 40 * u, border: `${14 * u}px solid #000` },
    plain: { boxShadow: `0 ${20 * u}px ${50 * u}px rgba(0,0,0,.35)` },
  };
  const picture = hasImg ? (
    <Box css={() => ({ width: pw, height: ph, flexShrink: 0, overflow: 'hidden', ...(F[S.frame] || F.plain), opacity: Math.min(1, p(6) * 1.5) })}>
      {image === 'demo'
        ? <Box css={{ width: '100%', height: '100%', filter }} draw={demoPhoto} />
        : <Picture src={media(image)} css={{ width: '100%', height: '100%', objectFit: 'cover', filter }} />}
    </Box>
  ) : null;

  const pad = (portrait ? 70 : 120) * u;
  const content = (
    <Box css={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: portrait ? 'column-reverse' : 'row', alignItems: 'center', justifyContent: 'center', gap: 70 * u, padding: `${pad * (S.motif.includes('horizon') && !hasImg ? 0.5 : 1)}px ${pad}px` }}>
      {column}
      {picture}
    </Box>
  );
  const panel = fx === 'window' ? (
    <Box css={{ position: 'absolute', left: '9%', top: '11%', right: '9%', bottom: '15%', background: '#c0c0c0', border: `${4 * u}px solid #fff`, boxShadow: `${4 * u}px ${4 * u}px 0 #000, inset ${-3 * u}px ${-3 * u}px 0 #808080` }}>
      <Box css={{ height: 52 * u, background: `linear-gradient(90deg, ${accent}, #1084d0)`, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: `0 ${14 * u}px`, fontFamily: stack(S.fonts.body), fontWeight: 700, fontSize: 26 * u }}>
        <Box>{kicker || 'Thông báo'}</Box>
        <Box css={{ background: '#c0c0c0', color: '#000', width: 34 * u, height: 30 * u, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `${2 * u}px solid #fff`, fontSize: 22 * u }}>×</Box>
      </Box>
      <Box css={{ position: 'absolute', left: 0, right: 0, top: 52 * u, bottom: 0 }}>{content}</Box>
    </Box>
  ) : content;

  return (
    <Fill css={{ background: `linear-gradient(160deg, ${bg2}, ${bg})`, overflow: 'hidden' }}>
      <Fill draw={(ctx, w, h) => motif(ctx, w, h, S, u, seed)} />
      {fx === 'window' && <Box css={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 54 * u, background: '#c0c0c0', borderTop: `${3 * u}px solid #fff` }} />}
      {panel}
      {fx === 'stamp' && kickerNode}
      {S.motif.includes('grain') && <Fill css={{ opacity: 0.4, mixBlendMode: 'overlay' }} draw={(ctx, w, h) => fillNoise(ctx, noiseTile(seed + 3), w, h)} />}
      {(S.motif.includes('vignette') || S.motif.includes('scanlines')) && <Fill draw={(ctx, w, h) => finish(ctx, w, h, S, u)} />}
    </Fill>
  );
};
