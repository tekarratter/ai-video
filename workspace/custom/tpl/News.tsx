/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, Picture, easeOut, ramp, useClip } from '@engine';
import { Hi, SANS } from './common';

/** Scrolling news ticker bar (transparent overlay — span it over the whole video). */
export const NewsTicker = ({ label = 'TIN NÓNG', items = ['Tin mới cập nhật liên tục'], color = '#e11d2a', barColor = 'rgba(10,14,24,0.92)', textColor = '#ffffff', speed = 1, position = 'bottom', offset = 0.035, clock = '' }: {
  label?: string; items?: string[]; color?: string; barColor?: string; textColor?: string; speed?: number; position?: 'bottom' | 'top'; offset?: number; clock?: string;
}) => {
  const { frame, u, height, spring } = useClip();
  const h = 74 * u, down = position === 'bottom';
  const text = items.filter(Boolean).join('   ●   ');
  const loop = Math.max(1, text.length * 21 * u + 140 * u);
  return (
    <Fill>
      <Box css={() => ({ position: 'absolute', left: 0, right: 0, top: down ? height * (1 - offset) - h : height * offset, height: h, display: 'flex', transform: `translateY(${(1 - spring(0, { damping: 18 })) * (down ? 1 : -1) * h * 2}px)`, fontFamily: SANS, boxShadow: '0 8px 30px rgba(0,0,0,.35)' })}>
        <Box css={{ background: color, color: '#fff', fontWeight: 900, fontSize: 32 * u, padding: `0 ${26 * u}px`, display: 'flex', alignItems: 'center', gap: 12 * u, letterSpacing: 1.5 * u, whiteSpace: 'nowrap' }}>
          <Box css={() => ({ width: 14 * u, height: 14 * u, borderRadius: 99, background: '#fff', opacity: 0.5 + 0.5 * Math.abs(Math.sin(frame() / 8)) })} />
          {label}
        </Box>
        <Box css={{ flex: 1, background: barColor, overflow: 'hidden', position: 'relative', display: 'flex', alignItems: 'center' }}>
          <Box css={() => ({ position: 'absolute', left: 0, whiteSpace: 'nowrap', transform: `translateX(${-((frame() * 3.2 * speed * u) % loop)}px)`, color: textColor, fontSize: 34 * u, fontWeight: 600 })}>{`${text}   ●   `.repeat(3)}</Box>
        </Box>
        {clock ? <Box css={{ background: '#fff', color: '#111', fontWeight: 800, fontSize: 30 * u, padding: `0 ${20 * u}px`, display: 'flex', alignItems: 'center' }}>{clock}</Box> : null}
      </Box>
    </Fill>
  );
};

/** Bottom-third gradient news caption: category tag, headline (supports *highlight*), source line. Transparent overlay. */
export const NewsGradient = ({ kicker = 'NÓNG', headline = 'Tiêu đề tin *quan trọng* hôm nay', sub = '', accent = '#facc15', height = 0.42, bottom = 0.12, align = 'left' }: {
  kicker?: string; headline?: string; sub?: string; accent?: string; height?: number; bottom?: number; align?: 'left' | 'center';
}) => {
  const { frame, duration, u, width, height: H, spring } = useClip();
  const a = () => spring(4, { damping: 16 }), b = () => spring(12, { damping: 16 });
  const pad = 64 * u;
  return (
    <Fill css={() => ({ opacity: ramp(frame(), [duration - 10, duration], [1, 0]) })}>
      <Box css={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: H * height, background: 'linear-gradient(to top, rgba(0,0,0,.92) 0%, rgba(0,0,0,.7) 45%, rgba(0,0,0,0) 100%)' }} />
      <Box css={{ position: 'absolute', left: pad, right: pad, bottom: H * bottom, fontFamily: SANS, textAlign: align, display: 'flex', flexDirection: 'column', alignItems: align === 'center' ? 'center' : 'flex-start', gap: 18 * u }}>
        {kicker ? <Box css={() => ({ background: accent, color: '#111', fontWeight: 900, fontSize: 30 * u, padding: `${6 * u}px ${18 * u}px`, borderRadius: 6 * u, letterSpacing: 2 * u, transform: `translateX(${(1 - a()) * -60 * u}px)`, opacity: a() })}>{kicker}</Box> : null}
        <Box css={() => ({ color: '#fff', fontWeight: 900, fontSize: Math.min(76 * u, width / 14), lineHeight: 1.18, textShadow: '0 4px 24px rgba(0,0,0,.6)', transform: `translateY(${(1 - b()) * 40 * u}px)`, opacity: b() })}>
          <Hi text={headline} hi={{ color: accent }} />
        </Box>
        {sub ? <Box css={() => ({ color: 'rgba(255,255,255,.82)', fontSize: 32 * u, fontWeight: 600, opacity: b() })}>{sub}</Box> : null}
      </Box>
    </Fill>
  );
};

/** "Breaking news" opening sting: striped red wipe, label, headline, date — over an optional photo. Scene. */
export const BreakingIntro = ({ label = 'TIN NÓNG', headline = 'Tiêu đề bản tin', date = '', image = '', accent = '#e11d2a', channel = '' }: { label?: string; headline?: string; date?: string; image?: string; accent?: string; channel?: string }) => {
  const { frame, u, width, height, spring, media } = useClip();
  const lab = () => spring(8, { damping: 11 }), hd = () => spring(18, { damping: 15 });
  const top = height * 0.38;
  return (
    <Fill css={{ background: '#05070c', overflow: 'hidden', fontFamily: SANS }}>
      {image ? <Picture src={media(image)} css={() => ({ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', transform: `scale(${1.08 + frame() * 0.0012})`, filter: 'brightness(.55) saturate(1.1)' })} /> : null}
      <Box css={() => ({ position: 'absolute', left: -120 * u, right: -120 * u, top: 0, bottom: 0, background: `repeating-linear-gradient(-45deg, ${accent} 0 ${40 * u}px, rgba(0,0,0,0) ${40 * u}px ${80 * u}px)`, opacity: 0.18 * (1 - easeOut((frame() - 20) / 20)), transform: `translateX(${(frame() * 4 * u) % (113 * u)}px)` })} />
      <Box css={() => ({ position: 'absolute', left: 0, top, height: 130 * u, width: width * easeOut(frame() / 14), background: accent, boxShadow: `0 0 ${60 * u}px ${accent}` })} />
      <Box css={() => ({ position: 'absolute', left: 64 * u, top, height: 130 * u, display: 'flex', alignItems: 'center', color: '#fff', fontWeight: 900, fontSize: 84 * u, letterSpacing: 4 * u, transform: `scale(${0.7 + 0.3 * lab()})`, transformOrigin: 'left center', opacity: lab() })}>
        {label}
        {channel ? <Box css={{ marginLeft: 30 * u, fontSize: 36 * u, fontWeight: 700, opacity: 0.85 }}>{channel}</Box> : null}
      </Box>
      <Box css={() => ({ position: 'absolute', left: 64 * u, right: 64 * u, top: top + 170 * u, color: '#fff', fontWeight: 800, fontSize: Math.min(64 * u, width / 15), lineHeight: 1.2, textShadow: '0 4px 24px rgba(0,0,0,.7)', transform: `translateY(${(1 - hd()) * 50 * u}px)`, opacity: hd() })}>
        <Hi text={headline} hi={{ color: '#facc15' }} />
      </Box>
      {date ? <Box css={() => ({ position: 'absolute', left: 64 * u, top: top - 60 * u, color: 'rgba(255,255,255,.85)', fontSize: 32 * u, fontWeight: 700, opacity: hd() })}>{date}</Box> : null}
    </Fill>
  );
};
