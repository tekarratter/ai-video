/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, Picture, ramp, useClip } from '@engine';

/** Closing call-to-action scene with logo, tagline, products and contact. Main-track scene. */
export const BrandOutro = ({
  logo, bg, greeting, tagline = 'Reliable & Solid Solutions', products = ['Windows', 'Doors', 'Bifold', 'Storefront'],
  phone = '(682) 757-7777', phones, website = 'solidlineus.com', place = 'Arlington, Texas', note, logoWidth = 520, accent = '#1e73be', pillBg = 'rgba(30,115,190,0.25)', greetingColor = '#ffd166', tint = '#0b1622',
}: { logo?: string; bg?: string; greeting?: string; tagline?: string; products?: string[]; phone?: string; phones?: string[]; website?: string; place?: string; note?: string; logoWidth?: number; accent?: string; pillBg?: string; greetingColor?: string; tint?: string }) => {
  const { frame, duration, spring, media } = useClip();
  const s = (d: number, damping = 200) => spring(d, { damping });
  /** fade in while moving up (or down for a negative distance) */
  const rise = (d: number, px: number) => ({ opacity: s(d), transform: `translateY(${(1 - s(d)) * px}px)` });
  return (
    <Fill css={{ background: tint, fontFamily: 'Inter, Arial, sans-serif', alignItems: 'center', justifyContent: 'center' }}>
      {bg ? <Picture src={media(bg)} css={() => ({ position: 'absolute', height: '100%', left: '50%', transform: `translateX(-50%) scale(${ramp(frame(), [0, duration], [1.1, 1.25])})`, filter: 'blur(14px) brightness(0.35)' })} /> : null}
      <Box css={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '0 70px', textAlign: 'center' }}>
        {greeting ? <Box css={() => ({ color: greetingColor, fontFamily: 'Georgia, serif', fontStyle: 'italic', fontWeight: 700, fontSize: 70, marginBottom: 40, ...rise(4, -30), textShadow: '0 4px 24px rgba(0,0,0,.6)' })}>{greeting}</Box> : null}
        {logo ? <Picture src={media(logo)} css={() => ({ width: logoWidth, borderRadius: 40, boxShadow: '0 20px 60px rgba(0,0,0,.5)', transform: `scale(${s(0, 12)})` })} /> : null}
        <Box css={() => ({ color: '#fff', fontSize: 58, fontWeight: 800, marginTop: 50, ...rise(14, 30) })}>{tagline}</Box>
        <Box css={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 16, marginTop: 40 }}>
          {products.map((p, i) => (
            <Box css={() => ({ border: `3px solid ${accent}`, background: pillBg, color: '#fff', fontSize: 38, fontWeight: 700, padding: '10px 26px', borderRadius: 40, transform: `scale(${s(24 + i * 5, 12)})` })}>{p}</Box>
          ))}
        </Box>
        <Box css={() => ({ marginTop: 60, background: accent, color: '#fff', fontSize: 64, fontWeight: 900, padding: '20px 50px', borderRadius: 20, transform: `scale(${s(48, 10)})`, boxShadow: `0 14px 40px ${accent}80` })}>{website}</Box>
        <Box css={{ marginTop: 30, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 10 }}>
          {(phones && phones.length ? phones : [phone]).map((ph, i) => (
            <Box css={() => ({ display: 'flex', alignItems: 'center', gap: 18, color: '#fff', fontSize: 50, fontWeight: 700, ...rise(58 + i * 6, 24) })}>
              <Box css={{ width: 56, textAlign: 'center' }}>☎</Box><Box>{ph}</Box>
            </Box>
          ))}
        </Box>
        {place ? <Box css={() => ({ color: '#9fb3c8', fontSize: 38, marginTop: 14, letterSpacing: 4, textTransform: 'uppercase', opacity: s(68) })}>{place}</Box> : null}
        {note ? (
          // Closing message; words in *stars* are highlighted (e.g. the showroom address).
          <Box css={() => ({ marginTop: 44, color: '#e6eef6', fontSize: 38, fontWeight: 500, lineHeight: 1.4, maxWidth: 960, whiteSpace: 'pre-line', ...rise(80, 24) })}>
            {note.split(/\*([^*]+)\*/).map((part, i) => (i % 2 ? <Box inline css={{ color: greetingColor, fontWeight: 800, whiteSpace: 'nowrap' }}>{part}</Box> : part))}
          </Box>
        ) : null}
      </Box>
    </Fill>
  );
};
