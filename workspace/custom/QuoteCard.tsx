/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, ramp, useClip } from '@engine';

/** Testimonial / quote: big quote mark, words reveal one by one, author line slides in. */
export const QuoteCard = ({ quote = 'Đội ngũ làm việc rất chuyên nghiệp, đúng tiến độ và kết quả vượt mong đợi.', author = 'Anh Minh', role = 'Khách hàng', accent = '#f59e0b', background = 'linear-gradient(135deg,#111827,#1f2937)' }: { quote?: string; author?: string; role?: string; accent?: string; background?: string }) => {
  const { frame, fps, width, height, spring } = useClip();
  const side = Math.min(width, height);
  const words = quote.split(/\s+/);
  const perWord = Math.max(1, Math.round(fps * 0.09));
  const authorIn = () => spring(words.length * perWord + 6, { damping: 200 });
  return (
    <Fill css={{ background, alignItems: 'center', justifyContent: 'center', fontFamily: 'Georgia, serif' }}>
      <Box css={{ width: width * 0.8 }}>
        <Box css={() => ({ fontSize: side * 0.3, lineHeight: 0.6, color: accent, transform: `scale(${spring(0, { damping: 12 })})`, transformOrigin: 'left bottom', height: side * 0.14 })}>“</Box>
        <Box css={{ color: '#fff', fontSize: side * 0.062, lineHeight: 1.35, fontStyle: 'italic' }}>
          {words.map((w, i) => (
            <Box css={() => {
              const p = ramp(frame(), [i * perWord, i * perWord + 8], [0, 1]);
              return { opacity: p, display: 'inline-block', transform: `translateY(${(1 - p) * 12}px)`, marginRight: '0.28em' };
            }}>{w}</Box>
          ))}
        </Box>
        <Box css={() => ({ marginTop: side * 0.05, display: 'flex', alignItems: 'center', gap: side * 0.02, opacity: authorIn(), transform: `translateX(${(1 - authorIn()) * -40}px)`, fontFamily: 'Inter, Arial, sans-serif' })}>
          <Box css={{ width: side * 0.06, height: 4, background: accent }} />
          <Box>
            <Box css={{ color: '#fff', fontWeight: 800, fontSize: side * 0.042 }}>{author}</Box>
            <Box css={{ color: accent, fontSize: side * 0.03, letterSpacing: 2, textTransform: 'uppercase' }}>{role}</Box>
          </Box>
        </Box>
      </Box>
    </Fill>
  );
};
