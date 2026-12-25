/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, random, useClip } from '@engine';

/** 80s/90s VHS tape look: scanlines, colour bleed, tracking noise band, jitter and "PLAY ▶" + date OSD. Overlay. */
export const VHS = ({ date = 'OCT. 31 1994', label = 'PLAY ▶', glitch = 0.5, showOsd = true }: { date?: string; label?: string; glitch?: number; showOsd?: boolean }) => {
  const { frame, t, width, height } = useClip();
  const r = (k: string) => random(`${k}${frame()}`);
  const side = Math.min(width, height);
  const burst = () => r('b') < glitch * 0.08; // occasional strong glitch
  const clock = () => { const s = Math.floor(t()), two = (n: number) => String(n).padStart(2, '0'); return `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`; };
  return (
    <Fill css={{ overflow: 'hidden' }}>
      {/* washed-out tape colour: lifted blacks, cool-magenta cast */}
      <Fill css={{ background: '#3a1f5c', mixBlendMode: 'lighten', opacity: 0.35 }} />
      <Fill css={{ background: 'linear-gradient(180deg,#ff3d7f,#3dd9ff)', mixBlendMode: 'soft-light', opacity: 0.25 }} />
      <Fill show={burst} css={() => ({ background: r('h') > 0.5 ? '#00ffd0' : '#ff00a0', mixBlendMode: 'color', opacity: 0.35 })} />
      {/* chroma fringe */}
      <Box css={{ position: 'absolute', left: 0, top: 0, width: 4, height: '100%', background: 'rgba(255,0,80,.25)', mixBlendMode: 'screen' }} />
      <Box css={{ position: 'absolute', right: 0, top: 0, width: 4, height: '100%', background: 'rgba(0,200,255,.25)', mixBlendMode: 'screen' }} />
      {/* scanlines */}
      <Fill draw={(ctx, w, h) => { ctx.fillStyle = 'rgba(0,0,0,.16)'; for (let y = h - 1; y > 0; y -= 4) ctx.fillRect(0, y - 0.5, w, 1.5); }} />
      {/* tracking band */}
      <Box css={() => ({ position: 'absolute', left: 0, right: 0, top: 0, height: height * 0.05, background: 'linear-gradient(180deg, transparent, rgba(255,255,255,.18), rgba(255,255,255,.05), transparent)', transform: `translate(${(r('t') - 0.5) * 20}px, ${((t() * 0.18) % 1.3 - 0.15) * height}px)` })} />
      <Box show={burst} css={() => ({ position: 'absolute', left: 0, right: 0, top: 0, height: height * 0.02, transform: `translateY(${r('gy') * height}px)`, background: 'rgba(255,255,255,.4)', mixBlendMode: 'difference' })} />
      {showOsd ? (
        <Box css={{ position: 'absolute', inset: side * 0.05, fontFamily: '"VCR OSD Mono", "Courier New", monospace', fontWeight: 700, color: '#fff', fontSize: side * 0.045, textShadow: '2px 0 rgba(255,0,80,.7), -2px 0 rgba(0,200,255,.7)' }}>
          <Box css={() => ({ position: 'absolute', left: 0, top: 0, opacity: Math.floor(t() * 1.5) % 2 ? 1 : 0.85 })}>{label}</Box>
          <Box css={{ position: 'absolute', right: 0, top: 0 }}>SP</Box>
          <Box css={{ position: 'absolute', left: 0, bottom: 0 }}>{clock}</Box>
          <Box css={{ position: 'absolute', right: 0, bottom: 0 }}>{date}</Box>
        </Box>
      ) : null}
      <Fill css={{ background: 'radial-gradient(ellipse at center, transparent 60%, rgba(0,0,0,.55) 100%)' }} />
    </Fill>
  );
};
