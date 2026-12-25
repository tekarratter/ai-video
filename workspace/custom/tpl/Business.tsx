/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, Picture, Video, clamp01, ease, easeOut, rand, ramp, springAt, useClip } from '@engine';
import { Hi, SANS, parts } from './common';

const cover = { position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' };

/**
 * Strobe teaser: photos flash-cut on the beat with white strobes and zoom punches, then a big reveal of the title.
 * `beat` = frames per cut (8 ≈ 225 BPM at 30 fps; 15 ≈ 120 BPM). The reveal takes the last `revealSeconds`.
 */
export const StrobeTeaser = ({ images = [], title = 'BIG REVEAL', subtitle = '', beat = 8, accent = '#facc15', revealSeconds = 2.5 }: { images?: string[]; title?: string; subtitle?: string; beat?: number; accent?: string; revealSeconds?: number }) => {
  const { frame: f, fps, duration, u, width, spring, media } = useClip();
  const revealAt = Math.max(beat * 2, duration - revealSeconds * fps);
  const shown = () => f() >= revealAt;
  const k = () => Math.floor(f() / beat), local = () => f() % beat;
  const flash = () => (shown() ? ramp(f() - revealAt, [0, 3, 10], [1, 1, 0]) : ramp(local(), [0, 2], [0.85, 0]));
  const r = () => spring(revealAt, { damping: 9, mass: 0.7 });
  const glitch = () => (shown() && f() - revealAt < 8 ? (rand(f()) - 0.5) * 30 * u : 0);
  return (
    <Fill css={{ background: '#000', overflow: 'hidden', fontFamily: SANS }}>
      {images.map((src, i) => (
        <Picture src={media(src)} show={() => !shown() && k() % images.length === i} css={() => ({ ...cover, transform: `scale(${1.25 - 0.17 * easeOut(local() / beat)}) rotate(${(rand(k()) - 0.5) * 4}deg)`, filter: k() % 3 === 2 ? 'grayscale(1) contrast(1.4)' : 'contrast(1.15) saturate(1.2)' })} />
      ))}
      <Fill show={() => !shown()} css={{ background: 'linear-gradient(180deg, rgba(0,0,0,.2), rgba(0,0,0,.55))' }} />
      <Fill show={shown} css={{ alignItems: 'center', justifyContent: 'center', background: 'radial-gradient(circle, #1a1a1a, #000 70%)' }}>
        <Box css={() => ({ color: '#fff', fontWeight: 900, fontSize: Math.min(170 * u, width / 6), letterSpacing: 8 * u * (2 - r()), transform: `scale(${0.6 + 0.4 * r()}) translateX(${glitch()}px)`, textShadow: `${-glitch() / 2}px 0 #ff004c, ${glitch() / 2}px 0 #00e1ff, 0 0 ${50 * u}px ${accent}88`, textAlign: 'center', lineHeight: 1 })}>
          <Hi text={title} hi={{ color: accent }} />
        </Box>
        {subtitle ? <Box css={() => ({ marginTop: 34 * u, color: accent, fontWeight: 700, fontSize: 44 * u, letterSpacing: 10 * u, opacity: clamp01((f() - revealAt - 12) / 10) })}>{subtitle}</Box> : null}
      </Fill>
      <Fill css={() => ({ background: '#fff', opacity: flash() })} />
    </Fill>
  );
};

type Dish = { image?: string; name?: string; price?: string; desc?: string };

/** Cinematic F&B menu reel: one dish after another (equal share of the clip), slow push-in, name + price tag. Scene. */
export const MenuShowcase = ({ brand = 'MENU', items = [{ name: 'Món đặc biệt', price: '89K', desc: 'Công thức gia truyền' }], accent = '#f59e0b', dark = true }: { brand?: string; items?: Dish[]; accent?: string; dark?: boolean }) => {
  const { frame: f, fps, duration, u, width, height, portrait, media } = useClip();
  const n = Math.max(1, items.length), seg = duration / n;
  const cur = () => Math.min(n - 1, Math.floor(f() / seg));
  const fg = dark ? '#fff' : '#1c1917';
  return (
    <Fill css={{ background: dark ? '#0c0a09' : '#fafaf9', overflow: 'hidden', fontFamily: SANS }}>
      {items.map((it, i) => {
        const lf = () => f() - i * seg, out = () => clamp01((seg - lf()) / 8);
        return it.image ? <Picture src={media(it.image)} show={() => cur() === i} css={() => ({ ...cover, transform: `scale(${1.05 + 0.1 * (lf() / seg)})`, opacity: Math.min(clamp01(lf() / 8), out()) })} /> : null;
      })}
      <Fill css={{ background: dark ? 'linear-gradient(to top, rgba(0,0,0,.88) 0%, rgba(0,0,0,.25) 50%, rgba(0,0,0,.55) 100%)' : 'linear-gradient(to top, rgba(255,255,255,.92) 0%, rgba(255,255,255,0) 55%)' }} />
      <Box css={{ position: 'absolute', top: 60 * u, width: '100%', textAlign: 'center', color: accent, fontWeight: 800, fontSize: 38 * u, letterSpacing: 14 * u }}>{brand}</Box>
      {items.map((it, i) => {
        const lf = () => f() - i * seg, on = () => cur() === i, out = () => clamp01((seg - lf()) / 8);
        const inP = () => springAt(lf() / fps, { damping: 15 }), priceP = () => springAt((lf() - 10) / fps, { damping: 8, mass: 0.6 });
        return [
          <Box show={on} css={() => ({ position: 'absolute', left: 70 * u, right: 70 * u, bottom: height * (portrait ? 0.12 : 0.1), transform: `translateY(${(1 - inP()) * 60 * u}px)`, opacity: Math.min(inP(), out()) })}>
            <Box css={{ color: accent, fontSize: 30 * u, fontWeight: 700, letterSpacing: 6 * u }}>{`${String(i + 1).padStart(2, '0')} / ${String(n).padStart(2, '0')}`}</Box>
            <Box css={{ color: fg, fontSize: Math.min(96 * u, width / 10), fontWeight: 900, lineHeight: 1.1, marginTop: 10 * u }}>{it.name}</Box>
            {it.desc ? <Box css={{ color: fg, opacity: 0.8, fontSize: 36 * u, marginTop: 14 * u }}>{it.desc}</Box> : null}
          </Box>,
          it.price ? (
            <Box show={on} css={() => ({ position: 'absolute', right: 70 * u, top: height * (portrait ? 0.14 : 0.16), width: 210 * u, height: 210 * u, borderRadius: '50%', background: accent, color: '#111', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 900, fontSize: 60 * u, transform: `scale(${priceP()}) rotate(${(1 - priceP()) * -90 + 8}deg)`, boxShadow: '0 14px 40px rgba(0,0,0,.4)', opacity: out() })}>{it.price}</Box>
          ) : null,
        ];
      })}
    </Fill>
  );
};

/** Clean Apple-style product motion: words blur in one by one, a device mockup slides up showing an image or video. Scene. */
export const AppleMotion = ({ headline = 'Đơn giản. *Mạnh mẽ.*', sub = '', image = '', video = '', theme = 'light', device = 'phone', accent = '#2563eb' }: { headline?: string; sub?: string; image?: string; video?: string; theme?: 'light' | 'dark'; device?: 'phone' | 'laptop' | 'none'; accent?: string }) => {
  const { frame: f, t, u, width, height, portrait, spring, media } = useClip();
  const dark = theme === 'dark', phone = device === 'phone', fg = dark ? '#f5f5f7' : '#1d1d1f';
  const words = parts(headline).flatMap((p) => p.t.split(/(\s+)/).filter((w) => w.trim()).map((w) => ({ w, hi: p.hi })));
  const dev = () => spring(14, { damping: 18, mass: 1.1 });
  const dw = phone ? (portrait ? width * 0.5 : height * 0.36) : width * (portrait ? 0.86 : 0.52);
  const dh = phone ? dw * 2.05 : dw * 0.63;
  const full = { width: '100%', height: '100%', objectFit: 'cover' };
  return (
    <Fill css={{ background: dark ? 'radial-gradient(ellipse at 50% 0%, #1c1c1e, #000 70%)' : 'radial-gradient(ellipse at 50% 0%, #ffffff, #e8e8ed 80%)', fontFamily: SANS, overflow: 'hidden' }}>
      <Box css={{ position: 'absolute', inset: 90 * u, display: 'flex', flexDirection: portrait ? 'column' : 'row', alignItems: 'center', justifyContent: device === 'none' ? 'center' : 'space-between', gap: 60 * u }}>
        <Box css={{ textAlign: portrait || device === 'none' ? 'center' : 'left', maxWidth: portrait ? '100%' : '48%' }}>
          <Box css={{ fontWeight: 800, fontSize: Math.min(110 * u, width / (portrait ? 8 : 13)), lineHeight: 1.08, letterSpacing: -2 * u, color: fg }}>
            {words.map((x, i) => (
              <Box css={() => {
                const p = ease((f() - i * 4) / 14);
                return { display: 'inline-block', marginRight: '0.25em', opacity: p, filter: p < 1 ? `blur(${(1 - p) * 14 * u}px)` : undefined, transform: `translateY(${(1 - p) * 30 * u}px)`, ...(x.hi ? { background: `linear-gradient(90deg, ${accent}, #a855f7)`, WebkitBackgroundClip: 'text' } : {}) };
              }}>{x.w}</Box>
            ))}
          </Box>
          {sub ? <Box css={() => ({ marginTop: 26 * u, color: fg, opacity: 0.6 * ease((f() - words.length * 4 - 6) / 14), fontSize: 40 * u, fontWeight: 500 })}>{sub}</Box> : null}
        </Box>
        {device !== 'none' ? (
          <Box css={() => ({ width: dw, height: dh, flex: 'none', transform: `translateY(${(1 - dev()) * height * 0.6}px) rotate(${(1 - dev()) * 6}deg)`, opacity: clamp01(dev() * 2) })}>
            <Box css={{ width: '100%', height: '100%', borderRadius: phone ? dw * 0.14 : 18 * u, background: '#111', padding: phone ? dw * 0.035 : 14 * u, boxShadow: `0 ${40 * u}px ${90 * u}px rgba(0,0,0,${dark ? 0.6 : 0.25})`, position: 'relative' }}>
              <Box css={{ width: '100%', height: '100%', borderRadius: phone ? dw * 0.11 : 6 * u, overflow: 'hidden', background: '#000' }}>
                {video ? <Video src={media(video)} at={t} css={full} /> : image ? <Picture src={media(image)} css={full} /> : <Box css={{ ...full, background: `linear-gradient(135deg, ${accent}, #a855f7)` }} />}
              </Box>
              {phone ? <Box css={{ position: 'absolute', top: dw * 0.06, left: '50%', width: dw * 0.28, height: dw * 0.075, marginLeft: -dw * 0.14, borderRadius: 99, background: '#000' }} /> : null}
            </Box>
            {!phone ? <Box css={{ width: '116%', marginLeft: '-8%', height: 22 * u, background: 'linear-gradient(#d4d4d8, #a1a1aa)', borderRadius: `0 0 ${20 * u}px ${20 * u}px` }} /> : null}
          </Box>
        ) : null}
      </Box>
    </Fill>
  );
};

/**
 * Horizontal video → vertical "movie short": the same video blurred as the background, the sharp video centred,
 * a title bar on top (and room for subtitles below). `video` is the asset path ("/media/x.mp4"), `start` the source second.
 * Its sound (`volume`) is mixed with the other tracks (see clipSounds in shared/timeline.js).
 */
export const BlurFrame = ({ video = '', start = 0, title = 'Tên phim', titleColor = '#facc15', tag = '', blur = 28, zoom = 1 }: { video?: string; start?: number; title?: string; titleColor?: string; tag?: string; blur?: number; volume?: number; zoom?: number }) => {
  const { t, u, width, height, media } = useClip();
  const at = () => start + t(), src = media(video), h = Math.min(height * 0.6, (width * 9) / 16);
  return (
    <Fill css={{ background: '#000', overflow: 'hidden', fontFamily: SANS }}>
      {src ? <Video src={src} at={at} css={{ position: 'absolute', left: -60 * u, top: -60 * u, width: width + 120 * u, height: height + 120 * u, objectFit: 'cover', filter: `blur(${blur * u}px) brightness(.55) saturate(1.2)` }} /> : null}
      {src ? <Video src={src} at={at} css={{ position: 'absolute', left: 0, top: (height - h) / 2, width: '100%', height: h, objectFit: 'cover', transform: `scale(${zoom})`, boxShadow: '0 20px 60px rgba(0,0,0,.6)' }} /> : null}
      <Box css={{ position: 'absolute', top: height * 0.09, left: 50 * u, right: 50 * u, textAlign: 'center' }}>
        {tag ? <Box css={{ display: 'inline-block', background: titleColor, color: '#111', fontWeight: 900, fontSize: 30 * u, padding: `${6 * u}px ${18 * u}px`, borderRadius: 8 * u, marginBottom: 18 * u, letterSpacing: 2 * u }}>{tag}</Box> : null}
        <Box css={{ color: titleColor, fontWeight: 900, fontSize: Math.min(84 * u, width / 9), lineHeight: 1.15, textShadow: '0 4px 20px rgba(0,0,0,.8)' }}>{title}</Box>
      </Box>
    </Fill>
  );
};
