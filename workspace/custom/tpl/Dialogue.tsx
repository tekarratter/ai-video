/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, Picture, Vector, rand, ramp, useClip } from '@engine';
import { SANS } from './common';

type Host = { name?: string; image?: string; color?: string; role?: string };
type Turn = { speaker: number; start: number; end: number; text?: string };

const Avatar = ({ host, size, active }: { host: Host; size: number; active: () => number }) => {
  const { u, media } = useClip();
  const c = host.color || '#38bdf8';
  const initials = (host.name || '?').split(/\s+/).map((w) => w[0]).slice(-2).join('').toUpperCase();
  return (
    <Box css={{ width: size, height: size, borderRadius: '50%', position: 'relative', flex: 'none' }}>
      <Box css={() => ({ position: 'absolute', inset: -10 * u * (1 + active()), borderRadius: '50%', border: `${6 * u}px solid ${c}`, opacity: 0.25 + 0.75 * active(), boxShadow: `0 0 ${60 * u * active()}px ${c}` })} />
      {host.image
        ? <Picture src={media(host.image)} css={() => ({ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover', filter: `saturate(${0.6 + 0.4 * active()}) brightness(${0.75 + 0.25 * active()})` })} />
        : <Box css={{ width: '100%', height: '100%', borderRadius: '50%', background: `linear-gradient(135deg, ${c}, #1e293b)`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 900, fontSize: size * 0.36, fontFamily: SANS }}>{initials}</Box>}
    </Box>
  );
};

const Wave = ({ on, color, seed }: { on: () => number; color: string; seed: number }) => {
  const { frame, u } = useClip();
  const n = 14, w = 7 * u, gap = 6 * u, H = 60 * u;
  return (
    <Box css={{ width: n * w + (n - 1) * gap, height: H, flex: 'none' }} draw={(ctx) => {
      ctx.fillStyle = color;
      ctx.globalAlpha *= 0.35 + 0.65 * on();
      for (let i = 0; i < n; i++) {
        const h = (8 + on() * 50 * Math.abs(Math.sin(frame() / (3 + rand(i + seed) * 3) + i)) * (0.4 + rand(i * 7 + seed) * 0.6)) * u;
        ctx.beginPath(); ctx.roundRect(i * (w + gap), (H - h) / 2, w, h, w / 2); ctx.fill();
      }
    }} />
  );
};

/**
 * Two-host podcast / talk-show scene. `turns` (seconds from the clip start) say who speaks when: the active host
 * lights up, their waveform moves, and the line shows as a caption. Put the voice clips on the voice track at the same times.
 */
export const PodcastStudio = ({ title = 'PODCAST', episode = '', hosts = [{ name: 'Minh', color: '#38bdf8' }, { name: 'Lan', color: '#f472b6' }], turns = [], caption = true, background = '', accent = '#facc15' }: {
  title?: string; episode?: string; hosts?: Host[]; turns?: Turn[]; caption?: boolean; background?: string; accent?: string;
}) => {
  const { frame, t, u, width, height, portrait, spring, media } = useClip();
  const cur = () => turns.find((x) => t() >= x.start && t() < x.end);
  // smooth 0..1 "speaking" level per host
  const level = (i: number) => Math.max(0, turns.length ? 0 : 0.6, ...turns.filter((x) => x.speaker === i).map((x) => Math.min(ramp(t(), [x.start - 0.15, x.start + 0.1], [0, 1]), ramp(t(), [x.end - 0.1, x.end + 0.2], [1, 0]))));
  const enter = () => spring(0, { damping: 16 });
  const size = (portrait ? 330 : 300) * u;
  const who = () => hosts[cur()?.speaker ?? 0];
  return (
    <Fill css={{ background: background ? undefined : 'radial-gradient(ellipse at 50% 30%, #1e1b4b 0%, #0b1020 55%, #05060a 100%)', fontFamily: SANS, overflow: 'hidden' }}>
      {background ? <Picture src={media(background)} css={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(6px) brightness(.45)' }} /> : null}
      {/* studio lights */}
      {[0.2, 0.5, 0.8].map((x, i) => (
        <Box css={() => ({ position: 'absolute', left: width * x - 220 * u, top: -200 * u, width: 440 * u, height: height * 0.9, background: `linear-gradient(to bottom, rgba(255,255,255,${0.07 + 0.03 * Math.sin(frame() / 30 + i)}), rgba(255,255,255,0))`, clipPath: 'polygon(42% 0, 58% 0, 100% 100%, 0 100%)' })} />
      ))}
      {/* neon title */}
      <Box css={() => ({ position: 'absolute', top: height * (portrait ? 0.1 : 0.08), width: '100%', textAlign: 'center', transform: `scale(${0.8 + 0.2 * enter()})`, opacity: enter() })}>
        <Box css={{ display: 'inline-block', color: '#fff', fontWeight: 900, fontSize: 70 * u, letterSpacing: 6 * u, padding: `${10 * u}px ${36 * u}px`, border: `${4 * u}px solid ${accent}`, borderRadius: 18 * u, textShadow: `0 0 ${24 * u}px ${accent}`, boxShadow: `0 0 ${40 * u}px ${accent}55, inset 0 0 ${30 * u}px ${accent}33` }}>🎙 {title}</Box>
        {episode ? <Box css={{ color: 'rgba(255,255,255,.75)', fontSize: 30 * u, marginTop: 16 * u, fontWeight: 600 }}>{episode}</Box> : null}
      </Box>
      {/* hosts */}
      <Box css={{ position: 'absolute', left: 0, right: 0, top: height * 0.3, display: 'flex', flexDirection: portrait ? 'column' : 'row', alignItems: 'center', justifyContent: 'center', gap: portrait ? 70 * u : 220 * u }}>
        {hosts.slice(0, 2).map((h, i) => {
          const s = () => spring(6 + i * 6, { damping: 14 }), lv = () => level(i);
          return (
            <Box css={() => ({ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 * u, transform: `translateY(${(1 - s()) * 80 * u}px) scale(${0.94 + 0.08 * lv()})`, opacity: s() })}>
              <Avatar host={h} size={size} active={lv} />
              <Box css={{ color: '#fff', fontWeight: 800, fontSize: 40 * u }}>{h.name}</Box>
              {h.role ? <Box css={{ color: 'rgba(255,255,255,.65)', fontSize: 26 * u, marginTop: -12 * u }}>{h.role}</Box> : null}
              <Wave on={lv} color={h.color || '#38bdf8'} seed={i * 31} />
            </Box>
          );
        })}
      </Box>
      {/* caption */}
      <Box show={() => caption && !!cur()?.text} css={{ position: 'absolute', left: 70 * u, right: 70 * u, bottom: height * 0.07, display: 'flex', justifyContent: 'center' }}>
        <Box css={() => ({ background: 'rgba(0,0,0,.6)', border: `${3 * u}px solid ${who()?.color || accent}`, color: '#fff', borderRadius: 22 * u, padding: `${18 * u}px ${30 * u}px`, fontSize: 40 * u, fontWeight: 600, lineHeight: 1.3, textAlign: 'center', maxWidth: 1500 * u })}>
          <Box inline css={() => ({ color: who()?.color || accent, fontWeight: 700 })}>{() => `${who()?.name ?? ''}: `}</Box>
          {() => cur()?.text ?? ''}
        </Box>
      </Box>
    </Fill>
  );
};

/** Speech bubble overlay with typewriter text (place it over a character photo). `side` = which side the tail points to. */
export const ChatBubble = ({ text = 'Xin chào! Hôm nay chúng ta nói về chuyện gì?', name = '', side = 'left', x = 0.5, y = 0.25, width = 0.7, color = '#ffffff', textColor = '#0f172a', typing = true }: {
  text?: string; name?: string; side?: 'left' | 'right'; x?: number; y?: number; width?: number; color?: string; textColor?: string; typing?: boolean;
}) => {
  const { frame, duration, u, width: W, height: H, spring } = useClip();
  const shown = () => (typing ? Math.max(0, Math.floor(Math.min(text.length, (frame() - 4) * 1.6))) : text.length);
  const bw = W * width;
  return (
    <Fill>
      <Box css={() => ({ position: 'absolute', left: W * x - bw / 2, top: H * y, width: bw, transform: `scale(${spring(0, { damping: 12, mass: 0.6 }) * ramp(frame(), [duration - 8, duration], [1, 0])})`, transformOrigin: side === 'left' ? '10% 100%' : '90% 100%', fontFamily: SANS })}>
        <Box css={{ background: color, color: textColor, borderRadius: 34 * u, padding: `${24 * u}px ${32 * u}px`, fontSize: 46 * u, lineHeight: 1.35, fontWeight: 600, boxShadow: '0 12px 40px rgba(0,0,0,.35)', position: 'relative' }}>
          {name ? <Box css={{ fontWeight: 900, fontSize: 28 * u, opacity: 0.6, marginBottom: 6 * u }}>{name}</Box> : null}
          {() => text.slice(0, shown())}
          {/* the rest keeps its room, so the bubble doesn't grow while typing */}
          <Box inline css={{ opacity: 0 }}>{() => text.slice(shown())}</Box>
          <Vector viewBox={[0, 0, 44, 30]} css={{ position: 'absolute', bottom: -26 * u, [side]: 60 * u, width: 44 * u, height: 30 * u }} shapes={[{ d: 'M0 0 H44 L22 30 Z', fill: color }]} />
        </Box>
      </Box>
    </Fill>
  );
};
