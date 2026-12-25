/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, Picture, Vector, clamp01, ease, easeOut, ramp, useClip } from '@engine';
import { Hi, SANS } from './common';

/*
 * Explainer scenes for "video from a document" (reports, lessons, papers, guidelines): key points, bar chart,
 * process, table, comparison, a zoom into a page of the document, and a document title card.
 * Shared props: `title` (supports *highlight*), `kicker` (small label above), `accent`, `theme` 'light' | 'dark',
 * `source` (small note, top right). The bottom ~12 % (9:16: ~16 %) stays free for subtitles. Items appear one by one: spread over the clip by default, or at `times`
 * (seconds from the clip start, e.g. when the narration mentions each one).
 */

type Theme = 'light' | 'dark';
const THEMES = {
  light: { bg: '#f4f6fb', bg2: '#e6ebf5', card: '#ffffff', text: '#0f172a', sub: '#475569', line: 'rgba(15,23,42,.10)', shadow: '0 18px 50px rgba(15,23,42,.12)' },
  dark: { bg: '#0b1220', bg2: '#16233b', card: 'rgba(255,255,255,.07)', text: '#f8fafc', sub: '#a5b4cb', line: 'rgba(255,255,255,.12)', shadow: '0 18px 50px rgba(0,0,0,.45)' },
};
type Common = { title?: string; kicker?: string; accent?: string; theme?: Theme; source?: string; times?: number[] };

/** Frame at which item i appears: `times[i]` if given, else spread between 0.7 s and ~65 % of the clip. */
const useAppear = (n: number, times?: number[]) => {
  const { fps, duration } = useClip();
  const first = 0.7 * fps;
  const step = n > 1 ? Math.min(1.8 * fps, Math.max(0.35 * fps, (duration * 0.65 - first) / (n - 1))) : 0;
  return (i: number) => (times?.[i] != null ? times[i] * fps : first + i * step);
};
/** Index of the latest item that has appeared. */
const useCurrent = (n: number, at: (i: number) => number) => {
  const { frame } = useClip();
  return () => { let c = -1; for (let i = 0; i < n; i++) if (frame() >= at(i)) c = i; return c; };
};

/** Background + heading + footnote shared by all scenes. */
const Frame = ({ title, kicker, accent = '#2563eb', theme = 'light', source, children }: Common & { children?: any }) => {
  const { frame: f, fps, u, portrait, spring } = useClip();
  const T = THEMES[theme] || THEMES.light;
  const tp = () => spring(2, { damping: 16 });
  const drift = () => Math.sin(f() / (fps * 3)) * 30 * u;
  return (
    <Fill css={{ background: `linear-gradient(160deg, ${T.bg}, ${T.bg2})`, fontFamily: SANS, color: T.text, overflow: 'hidden' }}>
      <Box css={() => ({ position: 'absolute', width: 900 * u, height: 900 * u, right: -300 * u, top: -380 * u, transform: `translateX(${-drift()}px)`, background: `radial-gradient(circle, ${accent}2a, transparent 65%)`, borderRadius: '50%' })} />
      <Box css={() => ({ position: 'absolute', width: 700 * u, height: 700 * u, left: -260 * u, bottom: -320 * u, transform: `translateX(${-drift()}px)`, background: `radial-gradient(circle, ${accent}1c, transparent 65%)`, borderRadius: '50%' })} />
      <Box css={{ position: 'absolute', inset: 0, padding: portrait ? `${150 * u}px ${70 * u}px ${300 * u}px` : `${80 * u}px ${110 * u}px ${150 * u}px`, display: 'flex', flexDirection: 'column', gap: (portrait ? 50 : 40) * u }}>
        {title || kicker ? (
          <Box css={() => ({ opacity: tp(), transform: `translateY(${(1 - tp()) * 30 * u}px)` })}>
            {kicker ? <Box css={{ display: 'inline-block', padding: `${8 * u}px ${20 * u}px`, borderRadius: 40 * u, background: `${accent}22`, color: accent, fontWeight: 800, fontSize: 26 * u, letterSpacing: 3 * u, textTransform: 'uppercase', marginBottom: 18 * u }}>{kicker}</Box> : null}
            {title ? <Box css={{ fontWeight: 800, fontSize: (portrait ? 72 : 64) * u, lineHeight: 1.15, letterSpacing: -0.5 * u }}><Hi text={title} hi={{ color: accent }} /></Box> : null}
            <Box css={() => ({ marginTop: 18 * u, height: 7 * u, width: 120 * u * ease((f() - 6) / 18), borderRadius: 7 * u, background: accent })} />
          </Box>
        ) : null}
        <Box css={{ flex: 1, minHeight: 0, position: 'relative' }}>{children}</Box>
      </Box>
      {source ? <Box css={() => ({ position: 'absolute', right: (portrait ? 70 : 110) * u, top: (portrait ? 150 : 80) * u, maxWidth: '40%', textAlign: 'right', fontSize: 24 * u, color: T.sub, opacity: clamp01((f() - fps) / 15) })}>{source}</Box> : null}
    </Fill>
  );
};

/** Emoji / number in a soft accent circle. */
const Badge = ({ icon, n, size, accent, p }: { icon?: string; n: number; size: number; accent: string; p: () => number }) => (
  <Box css={() => ({ width: size, height: size, flex: 'none', borderRadius: '50%', background: icon ? `${accent}1f` : accent, color: icon ? undefined : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * (icon ? 0.52 : 0.46), fontWeight: 900, transform: `scale(${p()})` })}>{icon || String(n)}</Box>
);

type Point = { icon?: string; title?: string; text?: string };

/** 2–6 key points as cards (emoji icon, short title, one line of text). Scene. */
export const KeyPoints = ({ items = [], accent = '#2563eb', theme = 'light', times, ...c }: Common & { items?: Point[] }) => {
  const { u, portrait, spring } = useClip();
  const T = THEMES[theme] || THEMES.light;
  const n = items.length, at = useAppear(n, times), cur = useCurrent(n, at);
  const cols = portrait ? 1 : n <= 3 ? n : n === 4 ? 2 : 3;
  const dense = portrait ? n > 4 : n > 3, row = cols === 1;
  return (
    <Frame {...c} accent={accent} theme={theme}>
      <Box css={{ position: 'absolute', inset: 0, display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: (portrait ? 26 : 34) * u, alignContent: 'center' }}>
        {items.map((it, i) => (
          <Box css={() => {
            const p = spring(at(i), { damping: 13, mass: 0.7 });
            return {
              background: T.card, borderRadius: 26 * u, padding: `${(dense ? 26 : 36) * u}px ${34 * u}px`, boxShadow: T.shadow, border: `${3 * u}px solid ${cur() === i ? accent : 'transparent'}`,
              display: 'flex', flexDirection: row ? 'row' : 'column', gap: (row ? 28 : 20) * u, alignItems: row ? 'center' : 'flex-start', opacity: clamp01(p * 1.4), transform: `translateY(${(1 - p) * 60 * u}px) scale(${0.9 + 0.1 * p})`,
            };
          }}>
            <Badge icon={it.icon} n={i + 1} size={(dense ? 84 : 104) * u} accent={accent} p={() => spring(at(i) + 5, { damping: 9 })} />
            <Box css={{ minWidth: 0 }}>
              {it.title ? <Box css={{ fontWeight: 800, fontSize: (dense ? 40 : 46) * u, lineHeight: 1.2 }}><Hi text={it.title} hi={{ color: accent }} /></Box> : null}
              {it.text ? <Box css={{ marginTop: 8 * u, fontSize: (dense ? 30 : 33) * u, color: T.sub, lineHeight: 1.35 }}><Hi text={it.text} hi={{ color: accent }} /></Box> : null}
            </Box>
          </Box>
        ))}
      </Box>
    </Frame>
  );
};

type Bar = { label: string; value: number; color?: string; display?: string };
const fmtNum = (v: number, decimals: number, locale: string) => v.toLocaleString(locale === 'en' ? 'en-US' : 'vi-VN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });

/** Animated bar chart: bars grow one by one, values count up. Columns on 16:9, horizontal bars on 9:16. Scene. */
export const BarChart = ({ bars = [], unit = '', decimals, max, highlight, horizontal, locale = 'vi', accent = '#2563eb', theme = 'light', times, ...c }: Common & { bars?: Bar[]; unit?: string; decimals?: number; max?: number; highlight?: number; horizontal?: boolean; locale?: 'vi' | 'en' }) => {
  const { frame: f, fps, u, portrait } = useClip();
  const T = THEMES[theme] || THEMES.light;
  const at = useAppear(bars.length, times);
  const top = max ?? Math.max(1e-9, ...bars.map((b) => b.value)) * 1.08;
  const dec = decimals ?? (bars.some((b) => !Number.isInteger(b.value)) ? 1 : 0);
  const color = (b: Bar, i: number) => b.color || (highlight == null || highlight === i ? accent : theme === 'dark' ? '#475569' : '#94a3b8');
  const grow = (i: number) => easeOut((f() - at(i)) / (0.9 * fps));
  // while counting keep the decimals (steady width); the final value drops them when it is a whole number
  const label = (b: Bar, i: number) => () => (grow(i) >= 1 ? b.display || `${fmtNum(b.value, Number.isInteger(b.value) ? 0 : dec, locale)}${unit}` : `${fmtNum(b.value * grow(i), dec, locale)}${unit}`);
  const shown = (i: number) => clamp01((f() - at(i) + 6) / 8);
  return (
    <Frame {...c} accent={accent} theme={theme}>
      {horizontal ?? portrait ? (
        <Box css={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 34 * u }}>
          {bars.map((b, i) => (
            <Box css={() => ({ opacity: shown(i) })}>
              <Box css={{ display: 'flex', justifyContent: 'space-between', fontSize: 36 * u, fontWeight: 700, marginBottom: 10 * u }}>
                <Box>{b.label}</Box><Box css={{ color: color(b, i), fontWeight: 900 }}>{label(b, i)}</Box>
              </Box>
              <Box css={{ height: 46 * u, borderRadius: 23 * u, background: T.line, overflow: 'hidden' }}>
                <Box css={() => ({ height: '100%', width: `${(b.value / top) * 100 * grow(i)}%`, borderRadius: 23 * u, background: color(b, i) })} />
              </Box>
            </Box>
          ))}
        </Box>
      ) : (
        <Box css={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>
          <Box css={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'flex-end', gap: 40 * u, padding: `0 ${30 * u}px`, borderBottom: `${4 * u}px solid ${T.sub}` }}>
            {[0.25, 0.5, 0.75, 1].map((g) => <Vector css={{ position: 'absolute', left: 0, right: 0, height: 2 * u, bottom: `${(g * 100) / 1.08}%` }} shapes={[{ line: [0, u, 4000, u], stroke: T.line, width: 2 * u, dash: [6 * u, 5 * u] }]} />)}
            {bars.map((b, i) => (
              <Box css={{ flex: 1, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', alignItems: 'center', position: 'relative' }}>
                <Box css={() => ({ fontSize: 40 * u, fontWeight: 900, color: color(b, i), marginBottom: 12 * u, opacity: clamp01((f() - at(i)) / 6), whiteSpace: 'nowrap' })}>{label(b, i)}</Box>
                <Box css={() => ({ width: '72%', maxWidth: 220 * u, height: `${(b.value / top) * 100 * grow(i)}%`, borderRadius: `${16 * u}px ${16 * u}px 0 0`, background: `linear-gradient(180deg, ${color(b, i)}, ${color(b, i)}cc)`, boxShadow: highlight === i ? `0 0 ${40 * u}px ${accent}66` : undefined })} />
              </Box>
            ))}
          </Box>
          <Box css={{ display: 'flex', gap: 40 * u, padding: `${16 * u}px ${30 * u}px 0` }}>
            {bars.map((b, i) => <Box css={() => ({ flex: 1, textAlign: 'center', fontSize: 30 * u, fontWeight: 700, color: T.sub, lineHeight: 1.2, opacity: shown(i) })}>{b.label}</Box>)}
          </Box>
        </Box>
      )}
    </Frame>
  );
};

/** Steps of a process / timeline: numbered (or emoji) nodes joined by a growing line; the current step glows. Scene. */
export const ProcessFlow = ({ steps = [], accent = '#2563eb', theme = 'light', times, ...c }: Common & { steps?: Point[] }) => {
  const { frame: f, u, portrait, spring } = useClip();
  const T = THEMES[theme] || THEMES.light;
  const n = steps.length, at = useAppear(n, times), cur = useCurrent(n, at);
  const lineP = () => (n > 1 ? ramp(f(), steps.map((_, i) => at(i)), steps.map((_, i) => i / (n - 1))) : 0);
  const node = 96 * u * (n > 5 ? 0.85 : 1), small = n > 4 && !portrait;
  return (
    <Frame {...c} accent={accent} theme={theme}>
      <Box css={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: portrait ? 'column' : 'row', justifyContent: 'center', alignItems: portrait ? 'stretch' : 'flex-start', gap: (portrait ? 30 : 20) * u, paddingTop: portrait ? 0 : 60 * u }}>
        {/* connector */}
        {n > 1 ? <Box css={() => ({ position: 'absolute', background: accent, borderRadius: 6 * u, ...(portrait
          ? { left: node / 2 - 3 * u, top: `${50 / n}%`, height: `${(100 - 100 / n) * lineP()}%`, width: 6 * u }
          : { top: 60 * u + node / 2 - 3 * u, left: `${50 / n}%`, width: `${(100 - 100 / n) * lineP()}%`, height: 6 * u }) })} /> : null}
        {steps.map((s, i) => {
          const active = () => i === cur();
          return (
            <Box css={() => {
              const p = spring(at(i), { damping: 12, mass: 0.7 });
              return { flex: 1, display: 'flex', flexDirection: portrait ? 'row' : 'column', alignItems: 'center', gap: 26 * u, textAlign: portrait ? 'left' : 'center', opacity: clamp01(p * 1.5), transform: `translate${portrait ? 'X' : 'Y'}(${(1 - p) * 50 * u}px)`, position: 'relative' };
            }}>
              <Box css={() => ({ width: node, height: node, flex: 'none', borderRadius: '50%', background: f() >= at(i) ? accent : T.card, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: node * (s.icon ? 0.5 : 0.42), fontWeight: 900, boxShadow: active() ? `0 0 0 ${10 * u}px ${accent}33, ${T.shadow}` : T.shadow, transform: `scale(${active() ? 1 + 0.06 * Math.sin((f() - at(i)) / 5) : 1})` })}>{s.icon || String(i + 1)}</Box>
              <Box css={() => ({ minWidth: 0, background: active() ? T.card : 'transparent', borderRadius: 20 * u, padding: `${16 * u}px ${20 * u}px`, boxShadow: active() ? T.shadow : undefined })}>
                {s.title ? <Box css={{ fontWeight: 800, fontSize: (small ? 34 : 42) * u, lineHeight: 1.2 }}><Hi text={s.title} hi={{ color: accent }} /></Box> : null}
                {s.text ? <Box css={{ marginTop: 8 * u, fontSize: (small ? 26 : 31) * u, color: T.sub, lineHeight: 1.35 }}><Hi text={s.text} hi={{ color: accent }} /></Box> : null}
              </Box>
            </Box>
          );
        })}
      </Box>
    </Frame>
  );
};

/** Table: header, then rows slide in one by one; `highlight` = row index to emphasise. Keep ≤ 8 rows, ≤ 5 columns. Scene. */
export const DataTable = ({ columns = [], rows = [], highlight, accent = '#2563eb', theme = 'light', times, ...c }: Common & { columns?: string[]; rows?: (string | number)[][]; highlight?: number }) => {
  const { frame: f, u, portrait, spring } = useClip();
  const T = THEMES[theme] || THEMES.light;
  const at = useAppear(rows.length, times);
  const fs = (portrait ? 34 : 36) * u * (rows.length > 6 ? 0.85 : 1) * (columns.length > 4 ? 0.85 : 1);
  const num = (v: unknown) => /^[\s\d.,%+\-−–×x/~≈<>≤≥$€₫]+$/.test(String(v)) && /\d/.test(String(v));
  const hp = () => spring(4, { damping: 15 });
  const grid = { display: 'grid', gridTemplateColumns: `1.4fr repeat(${Math.max(0, columns.length - 1)}, 1fr)`, fontSize: fs };
  return (
    <Frame {...c} accent={accent} theme={theme}>
      <Box css={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center' }}>
        <Box css={{ width: '100%', background: T.card, borderRadius: 24 * u, boxShadow: T.shadow, overflow: 'hidden' }}>
          <Box css={() => ({ ...grid, background: accent, color: '#fff', fontWeight: 800, opacity: hp(), transform: `translateY(${(1 - hp()) * -20 * u}px)` })}>
            {columns.map((name, i) => <Box css={{ padding: `${20 * u}px ${26 * u}px`, textAlign: i && rows.some((r) => num(r[i])) ? 'right' : 'left' }}>{name}</Box>)}
          </Box>
          {rows.map((r, ri) => {
            const hi = () => highlight === ri && f() >= at(ri) + 10;
            return (
              <Box css={() => {
                const p = easeOut((f() - at(ri)) / 12);
                return { ...grid, borderTop: `${2 * u}px solid ${T.line}`, background: hi() ? `${accent}22` : ri % 2 ? (theme === 'dark' ? 'rgba(255,255,255,.03)' : '#f8fafc') : 'transparent', opacity: p, transform: `translateX(${(1 - p) * 80 * u}px)`, fontWeight: hi() ? 800 : 500 };
              }}>
                {r.map((v, i) => <Box css={() => ({ padding: `${18 * u}px ${26 * u}px`, textAlign: i && num(v) ? 'right' : 'left', color: hi() && i ? accent : undefined })}>{String(v)}</Box>)}
              </Box>
            );
          })}
        </Box>
      </Box>
    </Frame>
  );
};

type Side = { title?: string; icon?: string; color?: string; points?: string[] };

/** Two sides compared (before/after, option A/B, myth/fact): panels slide in, points tick in alternately. Scene. */
export const VersusCompare = ({ left = { title: 'A', points: [] }, right = { title: 'B', points: [] }, vs = 'VS', accent = '#2563eb', theme = 'light', times, ...c }: Common & { left?: Side; right?: Side; vs?: string }) => {
  const { fps, u, portrait, spring } = useClip();
  const T = THEMES[theme] || THEMES.light;
  const lp = left.points || [], rp = right.points || [];
  // order: L1, R1, L2, R2…
  const order: [0 | 1, number][] = [];
  for (let i = 0; i < Math.max(lp.length, rp.length); i++) { if (lp[i]) order.push([0, i]); if (rp[i]) order.push([1, i]); }
  const at = useAppear(order.length, times);
  const when = (s: 0 | 1, i: number) => at(order.findIndex(([a, b]) => a === s && b === i)) + 0.5 * fps;
  const panel = (s: Side, k: 0 | 1, pts: string[]) => {
    const col = s.color || (k ? '#16a34a' : '#dc2626');
    return (
      <Box css={() => {
        const p = spring(4 + k * 6, { damping: 14 });
        return { flex: 1, background: T.card, borderRadius: 26 * u, boxShadow: T.shadow, borderTop: `${10 * u}px solid ${col}`, padding: `${40 * u}px ${44 * u}px`, opacity: p, transform: `translate${portrait ? 'Y' : 'X'}(${(1 - p) * (k ? 80 : -80) * u}px)`, display: 'flex', flexDirection: 'column', gap: 20 * u, minHeight: 0 };
      }}>
        <Box css={{ display: 'flex', alignItems: 'center', gap: 18 * u }}>
          {s.icon ? <Box css={{ fontSize: 60 * u }}>{s.icon}</Box> : null}
          <Box css={{ fontWeight: 900, fontSize: 48 * u, color: col }}><Hi text={s.title || ''} hi={{ color: accent }} /></Box>
        </Box>
        {pts.map((t, i) => {
          const q = () => spring(when(k, i), { damping: 12 });
          return (
            <Box css={() => ({ display: 'flex', gap: 16 * u, alignItems: 'flex-start', fontSize: (portrait ? 40 : 34) * u, lineHeight: 1.3, opacity: clamp01(q() * 1.5), transform: `translateY(${(1 - q()) * 20 * u}px)` })}>
              <Box css={() => ({ color: col, fontWeight: 900, transform: `scale(${q()})`, flex: 'none' })}>{k ? '✓' : '✕'}</Box>
              <Box><Hi text={t} hi={{ color: accent }} /></Box>
            </Box>
          );
        })}
      </Box>
    );
  };
  return (
    <Frame {...c} accent={accent} theme={theme}>
      <Box css={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center' }}>
        <Box css={{ width: '100%', display: 'flex', flexDirection: portrait ? 'column' : 'row', alignItems: 'stretch' }}>
          {panel(left, 0, lp)}
          <Box css={() => ({ alignSelf: 'center', zIndex: 1, margin: portrait ? `${-30 * u}px 0` : `0 ${-30 * u}px`, width: 110 * u, height: 110 * u, flex: 'none', borderRadius: '50%', background: accent, color: '#fff', fontWeight: 900, fontSize: 40 * u, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${spring(14, { damping: 8 })})`, boxShadow: T.shadow })}>{vs}</Box>
          {panel(right, 1, rp)}
        </Box>
      </Box>
    </Frame>
  );
};

/**
 * A page of the document (page image from `vedit doc --pages n`) on a desk: the page appears, then the camera zooms
 * into `focus` {x, y, w, h} (fractions of the page) and a highlighter frame is drawn around it, with an optional
 * `caption`. `aspect` = page height / width (A4 ≈ 1.414; vedit prints the page size). No focus = slow scroll down. Scene.
 */
export const DocZoom = ({ image = '', focus, caption = '', kicker = '', aspect = 1.414, accent = '#f59e0b', zoomAt = 1.2 }: { image?: string; focus?: { x: number; y: number; w: number; h: number }; caption?: string; kicker?: string; aspect?: number; accent?: string; zoomAt?: number }) => {
  const { frame: f, fps, duration, u, width, height, spring, media } = useClip();
  const W0 = Math.min(width * 0.78, (height * 0.84) / aspect), H0 = W0 * aspect;
  const inP = () => spring(0, { damping: 18 });
  const capP = () => (caption ? spring((zoomAt + 1.6) * fps, { damping: 14 }) : inP());
  const draw = () => ease((f() - (zoomAt + 1.2) * fps) / (0.8 * fps));
  const cam = () => {
    const z = ease((f() - zoomAt * fps) / (1.3 * fps));
    if (focus) {
      const s1 = Math.min((width * 0.84) / (focus.w * W0), (height * (caption ? 0.62 : 0.74)) / (focus.h * H0), 4.5);
      return { z, s: 1 + (s1 - 1) * z, cx: 0.5 + (focus.x + focus.w / 2 - 0.5) * z, cy: 0.5 + (focus.y + focus.h / 2 - 0.5) * z };
    }
    // no focus: show the top of the page larger and scroll down slowly
    const s1 = Math.min(2.2, (width * 0.9) / W0), t = clamp01((f() - zoomAt * fps) / Math.max(1, duration - zoomAt * fps));
    return { z, s: 1 + (s1 - 1) * z, cx: 0.5, cy: 0.5 + (0.22 + 0.56 * t - 0.5) * z };
  };
  return (
    <Fill css={{ background: 'radial-gradient(ellipse at 50% 40%, #2a3448, #0d1320 75%)', overflow: 'hidden', fontFamily: SANS }}>
      <Box css={() => {
        const { z, s, cx, cy } = cam(), yShift = caption && focus ? height * 0.07 * z : 0; // room for the caption at the top (subtitles use the bottom)
        return {
          position: 'absolute', left: width / 2 - W0 / 2, top: height / 2 - H0 / 2, width: W0, height: H0, transformOrigin: `${cx * 100}% ${cy * 100}%`,
          transform: `translate(${(0.5 - cx) * W0}px, ${(0.5 - cy) * H0 + yShift + (1 - inP()) * 120 * u}px) scale(${s * (0.92 + 0.08 * inP())}) rotate(${(1 - z) * -1.2}deg)`,
          opacity: inP(), boxShadow: `0 ${30 * u}px ${80 * u}px rgba(0,0,0,.55)`, background: '#fff',
        };
      }}>
        {image ? <Picture src={media(image)} css={{ width: '100%', height: '100%', objectFit: 'fill' }} /> : null}
        {focus ? (
          <Vector css={{ position: 'absolute', inset: 0 }} shapes={() => {
            const d = draw(), lw = 6 / cam().s, [x, y, w, h] = [focus.x * W0, focus.y * H0, focus.w * W0, focus.h * H0];
            return [
              { d: `M0 0H${W0}V${y}H0Z M0 ${y + h}H${W0}V${H0}H0Z M0 ${y}H${x}V${y + h}H0Z M${x + w} ${y}H${W0}V${y + h}H${x + w}Z`, fill: 'rgba(15,23,42,.35)', opacity: 0.9 * d },
              d > 0 && { rect: [x, y, w, h, lw], fill: `${accent}14`, stroke: accent, width: lw, draw: d },
            ];
          }} />
        ) : null}
      </Box>
      {caption || kicker ? (
        <Box css={() => ({ position: 'absolute', left: 60 * u, right: 60 * u, top: height * 0.045, display: 'flex', justifyContent: 'center', opacity: capP(), transform: `translateY(${(1 - capP()) * -40 * u}px)` })}>
          <Box css={{ background: 'rgba(255,255,255,.96)', color: '#0f172a', borderLeft: `${10 * u}px solid ${accent}`, borderRadius: 18 * u, padding: `${18 * u}px ${30 * u}px`, boxShadow: '0 20px 50px rgba(0,0,0,.4)', maxWidth: 1500 * u }}>
            {kicker ? <Box css={{ fontSize: 24 * u, fontWeight: 800, letterSpacing: 2 * u, color: '#b45309', marginBottom: caption ? 6 * u : 0 }}>{kicker}</Box> : null}
            {caption ? <Box css={{ fontSize: 40 * u, fontWeight: 700, lineHeight: 1.3 }}><Hi text={caption} hi={{ color: '#b45309' }} /></Box> : null}
          </Box>
        </Box>
      ) : null}
    </Fill>
  );
};

/** Opening card for a document: a stack of pages (cover = `image`, e.g. page 1) + title, subtitle, author/source. Scene. */
export const DocTitle = ({ title = 'Tên tài liệu', subtitle = '', kicker = 'TÓM TẮT TÀI LIỆU', meta = '', image = '', accent = '#2563eb', theme = 'dark' }: { title?: string; subtitle?: string; kicker?: string; meta?: string; image?: string; accent?: string; theme?: Theme }) => {
  const { frame: f, u, portrait, spring, media } = useClip();
  const T = THEMES[theme] || THEMES.dark;
  const dp = () => spring(0, { damping: 14, mass: 0.9 }), tp = (d: number) => spring(d, { damping: 15 });
  const pw = (portrait ? 430 : 400) * u, ph = pw * 1.36;
  const sheet = (k: number) => (
    <Box css={() => { const fan = ease((f() - 8) / 22); return { position: 'absolute', inset: 0, background: '#fff', borderRadius: 10 * u, boxShadow: '0 20px 50px rgba(0,0,0,.35)', transform: `rotate(${(k - 1) * 7 * fan}deg) translate(${(k - 1) * 26 * u * fan}px, ${Math.abs(k - 1) * 10 * u * fan}px)`, overflow: 'hidden' }; }}>
      {k !== 1 ? null : image ? <Picture src={media(image)} css={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'top' }} /> : (
        <Box css={{ padding: 40 * u, display: 'flex', flexDirection: 'column', gap: 16 * u }}>
          <Box css={{ height: 26 * u, width: '70%', background: accent, borderRadius: 6 * u }} />
          {[92, 85, 96, 70, 88, 94, 60, 90, 82].map((w) => <Box css={{ height: 12 * u, width: `${w}%`, background: '#e2e8f0', borderRadius: 6 * u }} />)}
        </Box>
      )}
    </Box>
  );
  return (
    <Fill css={{ background: `linear-gradient(150deg, ${T.bg}, ${T.bg2})`, fontFamily: SANS, color: T.text, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      <Box css={{ position: 'absolute', width: 1100 * u, height: 1100 * u, borderRadius: '50%', left: portrait ? '50%' : '22%', top: portrait ? '30%' : '50%', marginLeft: -550 * u, marginTop: -550 * u, background: `radial-gradient(circle, ${accent}40, transparent 62%)` }} />
      <Box css={{ display: 'flex', flexDirection: portrait ? 'column' : 'row', alignItems: 'center', gap: (portrait ? 90 : 110) * u, padding: `0 ${100 * u}px`, maxWidth: '100%' }}>
        <Box css={() => ({ position: 'relative', width: pw, height: ph, flex: 'none', opacity: dp(), transform: `translateY(${(1 - dp()) * 120 * u}px) scale(${0.85 + 0.15 * dp()})` })}>{[0, 2, 1].map(sheet)}</Box>
        <Box css={{ maxWidth: portrait ? '100%' : 900 * u, textAlign: portrait ? 'center' : 'left' }}>
          {kicker ? <Box css={() => ({ color: accent, fontWeight: 800, fontSize: 30 * u, letterSpacing: 5 * u, opacity: tp(12), marginBottom: 22 * u })}>{kicker}</Box> : null}
          <Box css={() => ({ fontWeight: 900, fontSize: (portrait ? 82 : 76) * u, lineHeight: 1.12, opacity: tp(16), transform: `translateY(${(1 - tp(16)) * 40 * u}px)` })}><Hi text={title} hi={{ color: accent }} /></Box>
          {subtitle ? <Box css={() => ({ marginTop: 26 * u, fontSize: 40 * u, color: T.sub, lineHeight: 1.35, opacity: tp(26) })}>{subtitle}</Box> : null}
          {meta ? <Box css={() => ({ marginTop: 34 * u, display: 'inline-block', padding: `${10 * u}px ${22 * u}px`, borderRadius: 12 * u, background: T.card, fontSize: 28 * u, color: T.sub, opacity: tp(34) })}>{meta}</Box> : null}
        </Box>
      </Box>
    </Fill>
  );
};
