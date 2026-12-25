/** @jsxImportSource @motion-canvas/2d/lib */
// Product introduction (tech-shop style): article-banner look — product photo full bleed, a dark brand-tinted
// gradient from the text side, small logo top-left, pill category tag, big bold 2-line headline (Be Vietnam Pro),
// photo-credit pill bottom-right. The same look is used for the thumbnail, the intro, spec / feature scenes and the CTA.
import { Box, Fill, Picture, Video, alpha, clamp01, easeOut, useClip } from '@engine';
import { Hi, SANS, isVideo } from './common';

type BrandProps = {
  /** logo image (/media/logo.png); without it the `brand` text is drawn as a wordmark */
  logo?: string;
  brand?: string;
  tagline?: string;
  /** brand colour of the gradient (dark tint over the photo) */
  tint?: string;
  /** highlight colour for *words*, price, buttons */
  accent?: string;
  hideBrand?: boolean;
};

export const PRODUCT_TINTS: Record<string, string> = { blue: '#0f2a6b', navy: '#111a3a', purple: '#2a1f4d', red: '#5a1414', teal: '#0b3b46', dark: '#0d0f14' };
const tintOf = (t?: string) => PRODUCT_TINTS[t || ''] || t || PRODUCT_TINTS.blue;
const one = () => 1;

/** Product photo (or video) covering the frame with a slow push-in. */
const Photo = ({ src, push, x, focus = 'center' }: { src?: string; push: () => number; x?: () => number; focus?: string }) => {
  const { t, media } = useClip();
  if (!src) return <Fill css={{ background: 'radial-gradient(circle at 70% 45%, #3b4a6b 0%, #141a2a 60%)' }} />;
  const css = () => ({ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: focus, transform: `translateX(${x?.() ?? 0}px) scale(${1 + push()})` });
  return isVideo(src) ? <Video src={media(src)} at={t} css={css} /> : <Picture src={media(src)} css={css} />;
};

/** Logo (image) or wordmark "Brand●" + small tagline, top left. */
const BrandMark = ({ logo, brand = 'Tên cửa hàng', tagline = '', accent = '#ff7e00', pad, o = one }: BrandProps & { pad: number; o?: () => number }) => {
  const { u, media } = useClip();
  return (
    <Box css={() => ({ position: 'absolute', left: pad * 0.7, top: pad * 0.6, display: 'flex', alignItems: 'center', gap: 12 * u, opacity: o() })}>
      {logo ? <Picture src={media(logo)} css={{ height: 58 * u, maxWidth: 360 * u, objectFit: 'contain' }} /> : (
        <Box css={{ lineHeight: 1 }}>
          <Box css={{ color: '#fff', fontWeight: 800, fontSize: 38 * u, letterSpacing: -0.5 * u }}>{brand}<Box inline css={{ color: accent }}>●</Box></Box>
          {tagline ? <Box css={{ color: 'rgba(255,255,255,.75)', fontSize: 15 * u, marginTop: 4 * u, fontWeight: 500 }}>{tagline}</Box> : null}
        </Box>
      )}
    </Box>
  );
};

const Pill = ({ text }: { text: string }) => {
  const { u } = useClip();
  return <Box css={{ display: 'inline-flex', alignItems: 'center', padding: `${8 * u}px ${20 * u}px`, borderRadius: 999, background: 'rgba(255,255,255,.14)', border: `${1.5 * u}px solid rgba(255,255,255,.28)`, color: '#fff', fontWeight: 700, fontSize: 22 * u, letterSpacing: 1.5 * u, textTransform: 'uppercase', backdropFilter: 'blur(6px)' }}>{text}</Box>;
};

type BannerProps = BrandProps & {
  image?: string;
  /** category tag, e.g. "GIỚI THIỆU", "REVIEW", "TIN TỨC", "MỚI VỀ" */
  kicker?: string;
  /** 1–2 lines; "\n" breaks a line, *word* = accent colour */
  title?: string;
  sub?: string;
  /** short spec chips under the title */
  specs?: string[];
  price?: string;
  oldPrice?: string;
  /** photo credit, e.g. "Ảnh: ASUS" */
  credit?: string;
  /** where the product sits in the photo (CSS object-position), e.g. "70% 50%" */
  focus?: string;
  /** text side on 16:9 (the gradient comes from that side) */
  side?: 'left' | 'right';
};
/** Reveal progress per element (all 1 = finished banner = thumbnail). */
type Reveal = Record<'img' | 'grad' | 'brand' | 'pill' | 'l1' | 'l2' | 'sub' | 'price' | 'credit', () => number> & { chip: (i: number) => number };

const Banner = (props: BannerProps & { p: Reveal; push: () => number }) => {
  const { u, width, height, portrait } = useClip();
  const {
    image, kicker = 'GIỚI THIỆU', title = 'Tên sản phẩm\n*điểm nổi bật*', sub = '', specs = [], price = '', oldPrice = '', credit = '',
    focus = 'center', side = 'left', accent = '#ff7e00', p, push, hideBrand,
  } = props;
  const tint = tintOf(props.tint);
  const square = !portrait && Math.abs(width - height) < width * 0.1, stacked = portrait || square;
  const right = side === 'right', end = right && !stacked;
  const pad = (portrait ? 64 : 76) * u;
  const lines = String(title).split('\n');
  // fit the longest line in the text box (bold Be Vietnam Pro ≈ 0.6 em per character)
  const boxW = stacked ? width - 2 * pad : width * 0.48;
  const titleSize = Math.min((portrait ? 88 : square ? 80 : 84) * u, boxW / (Math.max(8, ...lines.map((l) => l.replace(/\*/g, '').length)) * 0.6));
  const grad = stacked
    ? `linear-gradient(0deg, ${tint} 0%, ${alpha(tint, 0.94)} ${portrait ? 30 : 34}%, ${alpha(tint, 0.55)} ${portrait ? 52 : 58}%, ${alpha(tint, 0)} ${portrait ? 72 : 82}%)`
    : `linear-gradient(${right ? 270 : 90}deg, ${tint} 0%, ${alpha(tint, 0.9)} 30%, ${alpha(tint, 0.45)} 52%, ${alpha(tint, 0)} 72%)`;
  const textBox = stacked
    ? { position: 'absolute', left: pad, right: pad, bottom: height * (portrait ? 0.1 : 0.08) }
    : { position: 'absolute', [right ? 'right' : 'left']: pad, width: width * 0.48, top: height * 0.31 };
  const rise = (k: number) => ({ opacity: k, transform: `translateY(${(1 - k) * 36 * u}px)` });
  const hi = { color: accent };
  return (
    <Fill css={{ background: tint, overflow: 'hidden', fontFamily: SANS }}>
      <Fill css={() => ({ opacity: p.img() })}>
        <Box css={{ position: 'absolute', left: 0, top: 0, width: '100%', height: portrait ? height * 0.66 : '100%', overflow: 'hidden' }}>
          <Photo src={image} push={push} focus={focus} x={portrait ? undefined : () => (1 - p.img()) * 40 * u * (right ? -1 : 1)} />
        </Box>
      </Fill>
      <Fill css={() => ({ background: grad, opacity: p.grad() })} />
      {/* soft light from the photo side, like the article banners */}
      <Fill css={() => ({ background: `radial-gradient(circle at ${right ? '20%' : '80%'} ${portrait ? '30%' : '40%'}, rgba(255,255,255,.10), rgba(255,255,255,0) 45%)`, opacity: p.grad() })} />
      {!hideBrand ? <BrandMark logo={props.logo} brand={props.brand} tagline={props.tagline} accent={accent} pad={pad} o={p.brand} /> : null}
      <Box css={{ ...textBox, display: 'flex', flexDirection: 'column', alignItems: end ? 'flex-end' : 'flex-start', textAlign: end ? 'right' : 'left', gap: 22 * u }}>
        {kicker ? <Box css={() => ({ opacity: p.pill(), transform: `scale(${0.85 + 0.15 * p.pill()})`, transformOrigin: 'left center' })}><Pill text={kicker} /></Box> : null}
        <Box css={{ color: '#fff', fontWeight: 800, fontSize: titleSize, lineHeight: 1.16, letterSpacing: -0.5 * u, textShadow: '0 4px 28px rgba(0,0,0,.35)' }}>
          {lines.map((l, i) => <Box css={() => rise(i === 0 ? p.l1() : p.l2())}><Hi text={l} hi={hi} /></Box>)}
        </Box>
        {sub ? <Box css={() => ({ ...rise(p.sub()), color: 'rgba(255,255,255,.85)', fontSize: (portrait ? 36 : 32) * u, fontWeight: 500, lineHeight: 1.35, whiteSpace: 'pre-line', maxWidth: portrait ? undefined : width * 0.44 })}><Hi text={sub} hi={hi} /></Box> : null}
        {specs.length ? (
          <Box css={{ display: 'flex', flexWrap: 'wrap', gap: 12 * u, justifyContent: end ? 'flex-end' : 'flex-start' }}>
            {specs.slice(0, 5).map((s, i) => (
              <Box css={() => ({ ...rise(p.chip(i)), padding: `${10 * u}px ${18 * u}px`, borderRadius: 12 * u, background: 'rgba(0,0,0,.28)', border: `${1.5 * u}px solid rgba(255,255,255,.18)`, color: '#fff', fontWeight: 700, fontSize: 26 * u })}>{s}</Box>
            ))}
          </Box>
        ) : null}
        {price ? (
          <Box css={() => ({ ...rise(p.price()), display: 'flex', alignItems: 'baseline', gap: 16 * u })}>
            <Box css={{ background: accent, color: '#fff', fontWeight: 900, fontSize: 44 * u, padding: `${6 * u}px ${22 * u}px`, borderRadius: 12 * u, boxShadow: `0 10px 30px ${alpha(accent, 0.45)}` }}>{price}</Box>
            {oldPrice ? <Box css={{ color: 'rgba(255,255,255,.7)', fontSize: 30 * u, textDecoration: 'line-through', fontWeight: 600 }}>{oldPrice}</Box> : null}
          </Box>
        ) : null}
      </Box>
      {credit ? <Box css={() => ({ position: 'absolute', right: pad * 0.5, bottom: pad * 0.45, opacity: p.credit(), padding: `${4 * u}px ${12 * u}px`, borderRadius: 999, background: 'rgba(0,0,0,.45)', color: 'rgba(255,255,255,.9)', fontSize: 16 * u, fontWeight: 600 })}>{credit}</Box> : null}
    </Fill>
  );
};

const DONE: Reveal = { img: one, grad: one, brand: one, pill: one, l1: one, l2: one, sub: one, price: one, credit: one, chip: one };

/** Static thumbnail / article banner (export with `vedit thumbnail`). Scene. */
export const ProductThumbnail = (props: BannerProps) => <Banner {...props} p={DONE} push={() => 0.02} />;

/**
 * Animated intro in the same look: photo slides in with a slow push, gradient, logo, tag, headline lines, spec chips,
 * price. Its last frame is the thumbnail. Also good for feature scenes (`hideBrand`, other `kicker`). Scene, 3.5–6 s.
 */
export const ProductIntro = ({ delay = 0, ...props }: BannerProps & { delay?: number }) => {
  const { frame, duration, spring } = useClip();
  const f = () => frame() - delay;
  const sp = (at: number, damping = 16) => () => spring(delay + at, { damping });
  const lin = (a: number, b: number) => () => easeOut(clamp01((f() - a) / (b - a)));
  const p: Reveal = {
    img: lin(0, 16), grad: lin(2, 18), brand: lin(8, 20), pill: sp(12, 12), l1: sp(18), l2: sp(24), sub: sp(32),
    chip: (i) => sp(38 + i * 5, 14)(), price: sp(46 + (props.specs?.length || 0) * 5, 11), credit: lin(30, 44),
  };
  // no fade-out: the clip's transition handles the exit and the last frame stays the finished banner (= thumbnail)
  return <Banner {...props} p={p} push={() => 0.1 * (1 - easeOut(f() / (duration || 1))) + 0.02} />;
};

/** Spec sheet: product photo panel + rows (icon, label, value) appearing one by one. Scene. */
export const ProductSpecs = (props: BrandProps & {
  image?: string; kicker?: string; title?: string; specs?: { icon?: string; label: string; value: string }[]; times?: number[]; source?: string;
}) => {
  const { frame: f, fps, u, width, height, portrait, spring } = useClip();
  const { image, kicker = 'THÔNG SỐ', title = 'Cấu hình *nổi bật*', specs = [{ icon: '⚡', label: 'CPU', value: 'Intel Core i7' }, { icon: '🎮', label: 'GPU', value: 'RTX 5070 8 GB' }, { icon: '🖥️', label: 'Màn hình', value: '16" 2.5K 165 Hz' }], times = [], source = '', accent = '#ff7e00', hideBrand } = props;
  const tint = tintOf(props.tint), hi = { color: accent }, pad = 72 * u;
  const at = (i: number) => (times[i] != null ? times[i] * fps : 14 + i * 9);
  const head = () => spring(4, { damping: 16 });
  const panel = portrait ? { left: 0, right: 0, top: 0, height: height * 0.4 } : { left: 0, top: 0, bottom: 0, width: width * 0.44 };
  return (
    <Fill css={{ background: `linear-gradient(135deg, ${tint} 0%, #0b0e16 100%)`, fontFamily: SANS, overflow: 'hidden' }}>
      <Box css={{ position: 'absolute', ...panel, overflow: 'hidden' }}>
        <Photo src={image} push={() => 0.06 - 0.04 * easeOut(f() / 120)} />
        <Box css={{ position: 'absolute', inset: 0, background: portrait ? `linear-gradient(0deg, ${tint} 0%, ${alpha(tint, 0)} 45%)` : `linear-gradient(270deg, ${tint} 0%, ${alpha(tint, 0)} 40%)` }} />
      </Box>
      {!hideBrand ? <BrandMark logo={props.logo} brand={props.brand} tagline={props.tagline} accent={accent} pad={pad} /> : null}
      <Box css={{ position: 'absolute', ...(portrait ? { left: pad, right: pad, top: height * 0.42 } : { left: width * 0.5, right: pad, top: height * 0.14 }), display: 'flex', flexDirection: 'column', gap: 18 * u }}>
        <Box css={() => ({ opacity: head() })}><Pill text={kicker} /></Box>
        <Box css={() => ({ color: '#fff', fontWeight: 800, fontSize: 58 * u, lineHeight: 1.15, whiteSpace: 'pre-line', opacity: head(), transform: `translateY(${(1 - head()) * 30 * u}px)` })}><Hi text={title} hi={hi} /></Box>
        <Box css={{ display: 'flex', flexDirection: 'column', marginTop: 10 * u }}>
          {specs.slice(0, 7).map((r, i) => (
            <Box css={() => {
              const k = spring(at(i), { damping: 15 });
              return { display: 'flex', alignItems: 'center', gap: 20 * u, padding: `${16 * u}px 0`, borderBottom: `${1.5 * u}px solid rgba(255,255,255,.12)`, opacity: k, transform: `translateX(${(1 - k) * 50 * u}px)` };
            }}>
              <Box css={{ width: 60 * u, height: 60 * u, borderRadius: 16 * u, background: alpha(accent, 0.16), border: `${1.5 * u}px solid ${alpha(accent, 0.5)}`, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30 * u, flex: 'none' }}>{r.icon || '•'}</Box>
              <Box css={{ color: 'rgba(255,255,255,.62)', fontSize: 26 * u, fontWeight: 600, width: 200 * u, flex: 'none' }}>{r.label}</Box>
              <Box css={{ color: '#fff', fontSize: 32 * u, fontWeight: 700, lineHeight: 1.25 }}><Hi text={r.value} hi={hi} /></Box>
            </Box>
          ))}
        </Box>
        {source ? <Box css={{ color: 'rgba(255,255,255,.5)', fontSize: 18 * u, marginTop: 8 * u }}>{source}</Box> : null}
      </Box>
    </Fill>
  );
};

/** Closing call to action: product, price, "MUA NGAY" button (pulses), hotline / address / website. Scene. */
export const ProductCTA = (props: BrandProps & {
  image?: string; title?: string; price?: string; oldPrice?: string; button?: string; hotline?: string; address?: string; website?: string; note?: string;
}) => {
  const { frame: f, u, width, height, portrait, spring } = useClip();
  const { image, title = 'Có sẵn tại *cửa hàng*', price = '', oldPrice = '', button = 'MUA NGAY', hotline = '', address = '', website = '', note = '', accent = '#ff7e00' } = props;
  const tint = tintOf(props.tint), pad = 76 * u;
  const k = (at: number, damping = 15) => spring(at, { damping });
  const pulse = () => 1 + (f() > 40 ? 0.04 * Math.max(0, Math.sin((f() - 40) / 6)) : 0);
  const contact = [['📞', hotline], ['📍', address], ['🌐', website]].filter(([, t]) => t);
  return (
    <Fill css={{ background: tint, fontFamily: SANS, overflow: 'hidden' }}>
      <Box css={() => ({ position: 'absolute', ...(portrait ? { left: 0, right: 0, top: 0, height: height * 0.5 } : { right: 0, top: 0, bottom: 0, width: width * 0.55 }), overflow: 'hidden', opacity: k(0, 20) })}>
        <Photo src={image} push={() => 0.08 * (1 - easeOut(f() / 90))} />
      </Box>
      <Fill css={{ background: portrait ? `linear-gradient(0deg, ${tint} 0%, ${tint} 50%, ${alpha(tint, 0)} 70%)` : `linear-gradient(90deg, ${tint} 0%, ${tint} 40%, ${alpha(tint, 0)} 70%)` }} />
      <BrandMark logo={props.logo} brand={props.brand} tagline={props.tagline} accent={accent} pad={pad} o={() => k(4)} />
      <Box css={{ position: 'absolute', ...(portrait ? { left: pad, right: pad, bottom: height * 0.1 } : { left: pad, width: width * 0.46, top: height * 0.26 }), display: 'flex', flexDirection: 'column', gap: 24 * u }}>
        <Box css={() => ({ color: '#fff', fontWeight: 800, fontSize: 66 * u, lineHeight: 1.15, whiteSpace: 'pre-line', opacity: k(8), transform: `translateY(${(1 - k(8)) * 30 * u}px)` })}><Hi text={title} hi={{ color: accent }} /></Box>
        {price ? (
          <Box css={() => ({ display: 'flex', alignItems: 'baseline', gap: 18 * u, opacity: k(16, 11), transform: `scale(${0.8 + 0.2 * k(16, 11)})`, transformOrigin: 'left center' })}>
            <Box css={{ color: accent, fontWeight: 900, fontSize: 72 * u }}>{price}</Box>
            {oldPrice ? <Box css={{ color: 'rgba(255,255,255,.6)', fontSize: 34 * u, textDecoration: 'line-through', fontWeight: 600 }}>{oldPrice}</Box> : null}
          </Box>
        ) : null}
        {button ? <Box css={() => ({ alignSelf: 'flex-start', opacity: k(24, 12), transform: `scale(${(0.7 + 0.3 * k(24, 12)) * pulse()})`, transformOrigin: 'left center', background: accent, color: '#fff', fontWeight: 900, fontSize: 40 * u, padding: `${18 * u}px ${44 * u}px`, borderRadius: 999, letterSpacing: 2 * u, boxShadow: `0 14px 40px ${alpha(accent, 0.5)}` })}>{button}</Box> : null}
        <Box css={{ display: 'flex', flexDirection: 'column', gap: 10 * u, marginTop: 6 * u }}>
          {contact.map(([ic, t], i) => (
            <Box css={() => ({ color: '#fff', fontSize: 30 * u, fontWeight: 600, display: 'flex', gap: 14 * u, alignItems: 'center', opacity: k(32 + i * 6), transform: `translateX(${(1 - k(32 + i * 6)) * 40 * u}px)` })}><Box>{ic}</Box><Box>{t}</Box></Box>
          ))}
          {note ? <Box css={() => ({ color: 'rgba(255,255,255,.7)', fontSize: 22 * u, opacity: k(50) })}>{note}</Box> : null}
        </Box>
      </Box>
    </Fill>
  );
};
