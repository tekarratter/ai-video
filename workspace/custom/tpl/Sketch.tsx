/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, Picture, Vector, clamp01, ease, easeOut, rand, ramp, useClip } from '@engine';
import { HAND, Hi, MARKER, SANS, SERIF, parts } from './common';

const Marker = ({ color }: { color: string }) => {
  const { u } = useClip();
  return (
    <Vector viewBox={[0, 0, 64, 64]} css={{ position: 'absolute', left: -6 * u, top: -58 * u, width: 70 * u, height: 70 * u, overflow: 'visible', filter: 'drop-shadow(4px 6px 4px rgba(0,0,0,.25))' }} shapes={[{ transform: 'rotate(35deg)', origin: [32, 32], children: [
      { rect: [24, 2, 16, 44, 4], fill: '#f8fafc', stroke: '#334155', width: 2 },
      { rect: [24, 2, 16, 12, 4], fill: color },
      { d: 'M26 46 L38 46 L34 58 L30 58 Z', fill: '#475569' },
      { d: 'M30 58 L34 58 L32 63 Z', fill: color },
    ] }]} />
  );
};

/** Text written on a line with a marker following the stroke (clip reveal). */
const WrittenLine = ({ text, p, color, size, hi }: { text: string; p: () => number; color: string; size: number; hi: string }) => (
  <Box css={{ position: 'relative' }}>
    <Box css={() => ({ clipPath: `inset(-20% ${100 - p() * 100}% -20% 0)`, color, fontSize: size, fontFamily: MARKER, lineHeight: 1.25, whiteSpace: 'pre-wrap' })}>
      <Hi text={text} hi={{ color: hi, textDecoration: 'underline' }} />
    </Box>
    <Box show={() => p() > 0 && p() < 1} css={() => ({ position: 'absolute', left: `${p() * 100}%`, top: '55%' })}><Marker color={color} /></Box>
  </Box>
);

/**
 * Whiteboard explainer scene: title + bullet lines written by a marker one after another, optional image drawn as a
 * black-marker sketch. Each line takes `lineSeconds`; keep the clip at least title + lines × lineSeconds long.
 */
export const WhiteboardScene = ({ title = 'Ý chính', lines = ['Điều thứ nhất', 'Điều thứ *hai*'], image = '', imageSide = 'right', color = '#1e293b', accent = '#dc2626', lineSeconds = 1.6 }: {
  title?: string; lines?: string[]; image?: string; imageSide?: 'right' | 'left' | 'top'; color?: string; accent?: string; lineSeconds?: number;
}) => {
  const { frame: f, fps, u, height, portrait, media } = useClip();
  const step = lineSeconds * fps;
  const lp = (i: number) => clamp01((f() - step * 0.8 - i * step) / (step * 0.85));
  const drawn = () => ease((f() - 6) / (fps * 1.4));
  const side = portrait ? 'top' : imageSide, top = side === 'top', k = portrait ? 1.3 : 1;
  return (
    <Fill css={{ background: '#fbfbf8', overflow: 'hidden' }}>
      <Box css={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse at 30% 20%, rgba(255,255,255,1), rgba(226,232,240,.55))' }} />
      <Box css={{ position: 'absolute', inset: 22 * u, border: `${10 * u}px solid #cbd5e1`, borderRadius: 14 * u, boxShadow: 'inset 0 0 40px rgba(0,0,0,.06)' }} />
      <Box css={{ position: 'absolute', inset: 80 * u, display: 'flex', flexDirection: top ? 'column' : side === 'left' ? 'row-reverse' : 'row', gap: 60 * u, alignItems: 'center' }}>
        <Box css={{ flex: 1.2, display: 'flex', flexDirection: 'column', gap: 26 * u, minWidth: 0, order: top ? 2 : 0 }}>
          <Box css={{ position: 'relative', alignSelf: 'flex-start' }}>
            <WrittenLine text={title} p={() => clamp01(f() / (step * 0.8))} color={color} size={86 * u * k} hi={accent} />
            <Box css={() => ({ position: 'absolute', left: 0, bottom: -10 * u, height: 8 * u, width: `${easeOut((f() - step * 0.8) / 14) * 100}%`, background: accent, borderRadius: 8 * u, transform: 'rotate(-0.6deg)' })} />
          </Box>
          {lines.map((l, i) => (
            <Box css={() => ({ display: 'flex', gap: 18 * u, alignItems: 'flex-start', opacity: lp(i) > 0 ? 1 : 0 })}>
              <Box css={{ color: accent, fontFamily: MARKER, fontSize: 56 * u * k, lineHeight: 1.25 }}>•</Box>
              <WrittenLine text={l} p={() => lp(i)} color={color} size={56 * u * k} hi={accent} />
            </Box>
          ))}
        </Box>
        {image ? (
          <Box css={{ flex: 1, alignSelf: 'stretch', position: 'relative', minHeight: top ? height * 0.3 : undefined, order: top ? 1 : 0 }}>
            <Picture src={media(image)} css={() => ({ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', filter: 'grayscale(1) contrast(1.9) brightness(1.15)', mixBlendMode: 'multiply', clipPath: `polygon(0 0, ${drawn() * 140}% 0, ${drawn() * 140 - 40}% 100%, 0 100%)` })} />
            <Picture src={media(image)} css={() => ({ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', opacity: 0.55 * ease((f() - fps * 1.6) / fps), mixBlendMode: 'multiply' })} />
          </Box>
        ) : null}
      </Box>
    </Fill>
  );
};

/** Pencil sketch that fills in with watercolour, on paper, with a handwritten caption. Scene. */
export const DoodleImage = ({ image = '', caption = 'Một nét vẽ, một câu chuyện', paper = '#f7f1e3', ink = '#2b2b2b', colorDelay = 1.2 }: { image?: string; caption?: string; paper?: string; ink?: string; colorDelay?: number }) => {
  const { frame: f, fps, duration, u, width, height, media } = useClip();
  const sketch = () => ease(f() / (fps * 1.3));
  const wash = () => ease((f() - fps * colorDelay) / (fps * 1.4));
  const cap = () => clamp01((f() - fps * 0.8) / (fps * 1.2));
  const blobs = () => [0.3, 0.6, 0.45, 0.75].map((x, i) => { const r = wash() * (55 + rand(i + 9) * 30); return `radial-gradient(circle at ${x * 100}% ${(0.3 + rand(i) * 0.5) * 100}%, #000 ${r}%, transparent ${r + 12}%)`; }).join(',');
  const boxW = width * 0.78, boxH = height * 0.68, full = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', mixBlendMode: 'multiply' };
  return (
    <Fill css={{ background: paper, overflow: 'hidden' }}>
      <Box css={{ position: 'absolute', inset: 0, background: `repeating-linear-gradient(0deg, rgba(0,0,0,.035) 0 ${2 * u}px, transparent ${2 * u}px ${46 * u}px)` }} />
      <Box css={() => ({ position: 'absolute', left: (width - boxW) / 2, top: height * 0.07, width: boxW, height: boxH, transform: `scale(${ramp(f(), [0, duration], [1.02, 1.08])}) rotate(-0.6deg)` })}>
        {image ? [
          <Picture src={media(image)} css={() => ({ ...full, filter: 'grayscale(1) contrast(2.2) brightness(1.25)', opacity: 0.9, maskImage: `linear-gradient(115deg, #000 ${sketch() * 120 - 20}%, transparent ${sketch() * 120}%)` })} />,
          <Picture src={media(image)} show={() => wash() > 0} css={() => ({ ...full, filter: 'saturate(1.25) contrast(.95) blur(.6px)', opacity: 0.85, maskImage: blobs() })} />,
        ] : null}
        <Box css={() => ({ position: 'absolute', inset: -6 * u, border: `${3 * u}px solid ${ink}`, borderRadius: 10 * u, opacity: 0.55 * sketch(), clipPath: `inset(0 ${100 - sketch() * 100}% 0 0)` })} />
      </Box>
      <Box css={() => ({ position: 'absolute', left: 60 * u, right: 60 * u, top: height * 0.07 + boxH + 40 * u, textAlign: 'center', fontFamily: HAND, color: ink, fontSize: Math.min(72 * u, width / 13), clipPath: `inset(-20% ${100 - cap() * 100}% -20% 0)` })}>{caption}</Box>
    </Fill>
  );
};

/** Investigative "paper cut-out" collage (VOX style): torn photo, tape, halftone paper, red marker circle on *highlight*. Scene. */
export const PaperCutout = ({ image = '', kicker = 'ĐIỀU TRA', title = 'Sự thật *phía sau* câu chuyện', note = '', paper = '#efe6d2', accent = '#e3342f', seed = 3 }: { image?: string; kicker?: string; title?: string; note?: string; paper?: string; accent?: string; seed?: number }) => {
  const { frame: f, fps, u, width, height, portrait, spring, media } = useClip();
  const inP = () => spring(0, { damping: 13 }), txt = () => spring(10, { damping: 15 });
  const circle = () => clamp01((f() - fps * 0.9) / (fps * 0.7));
  // torn edge
  const n = 26, pts: string[] = [];
  for (let i = 0; i <= n; i++) pts.push(`${(i / n) * 100}% ${rand(seed + i) * 3}%`);
  for (let i = 0; i <= n; i++) pts.push(`${100 - rand(seed + 40 + i) * 3}% ${(i / n) * 100}%`);
  for (let i = n; i >= 0; i--) pts.push(`${(i / n) * 100}% ${100 - rand(seed + 80 + i) * 3}%`);
  for (let i = n; i >= 0; i--) pts.push(`${rand(seed + 120 + i) * 3}% ${(i / n) * 100}%`);
  const torn = `polygon(${pts.join(',')})`;
  const pw = portrait ? width * 0.84 : width * 0.5, ph = portrait ? height * 0.42 : height * 0.66;
  const tape = (x: number, y: number, r: number) => <Box css={{ position: 'absolute', left: x, top: y, width: 150 * u, height: 46 * u, background: 'rgba(250,240,200,.75)', transform: `rotate(${r}deg)`, boxShadow: '0 2px 6px rgba(0,0,0,.15)' }} />;
  return (
    <Fill css={{ background: paper, overflow: 'hidden', fontFamily: SANS }}>
      {/* halftone dots */}
      <Fill css={{ opacity: 0.6 }} draw={(ctx, w, h) => {
        const g = 14 * u;
        ctx.fillStyle = 'rgba(0,0,0,.12)';
        ctx.beginPath();
        for (let y = g / 2; y < h + g; y += g) for (let x = g / 2; x < w + g; x += g) ctx.rect(x - 1.5 * u, y - 1.5 * u, 3 * u, 3 * u);
        ctx.fill();
      }} />
      {image ? (
        <Box css={() => ({ position: 'absolute', left: portrait ? (width - pw) / 2 : width * 0.05, top: portrait ? height * 0.08 : (height - ph) / 2, width: pw, height: ph, transform: `translateY(${(1 - inP()) * 120 * u}px) rotate(${-2.5 + (1 - inP()) * -8}deg)`, filter: 'drop-shadow(0 18px 24px rgba(0,0,0,.35))' })}>
          <Box css={{ position: 'absolute', inset: 0, background: '#fff', clipPath: torn }} />
          <Picture src={media(image)} css={{ position: 'absolute', left: 14 * u, top: 14 * u, width: pw - 28 * u, height: ph - 28 * u, objectFit: 'cover', clipPath: torn, filter: 'contrast(1.1) saturate(.85) sepia(.15)' }} />
          {tape(-40 * u, -14 * u, -25)}
          {tape(pw - 110 * u, ph - 30 * u, -20)}
        </Box>
      ) : null}
      <Box css={() => ({ position: 'absolute', left: portrait ? 70 * u : width * 0.6, right: 70 * u, top: portrait ? height * 0.56 : height * 0.26, transform: `translateX(${(1 - txt()) * 80 * u}px)`, opacity: txt() })}>
        <Box css={{ display: 'inline-block', background: '#111', color: paper, fontWeight: 900, fontSize: 30 * u, letterSpacing: 4 * u, padding: `${8 * u}px ${18 * u}px`, transform: 'rotate(-2deg)' }}>{kicker}</Box>
        <Box css={{ fontFamily: SERIF, fontWeight: 900, color: '#111', fontSize: Math.min(92 * u, width / 11), lineHeight: 1.12, marginTop: 30 * u }}>
          {parts(title).map((p) => (p.hi ? (
            <Box css={{ position: 'relative', display: 'inline-block', maxWidth: '100%' }}>
              {p.t}
              <Vector stretch viewBox={[0, 0, 100, 50]} css={{ position: 'absolute', left: '-10%', top: '-0.35em', width: '120%', height: 'calc(100% + 0.69em)', overflow: 'visible' }}
                shapes={() => [{ d: 'M50 4 C 88 2, 99 20, 94 34 C 86 50, 18 52, 5 34 C -4 18, 22 3, 58 6', stroke: accent, width: 3.2, cap: 'round', draw: easeOut(circle()) }]} />
            </Box>
          ) : p.t))}
        </Box>
        {note ? <Box css={() => ({ fontFamily: HAND, color: accent, fontSize: 48 * u, marginTop: 34 * u, transform: 'rotate(-3deg)', opacity: circle() })}>{note}</Box> : null}
      </Box>
    </Fill>
  );
};
