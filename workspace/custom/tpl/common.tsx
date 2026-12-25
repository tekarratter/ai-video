/** @jsxImportSource @motion-canvas/2d/lib */
// Shared helpers for the template components (news, dialogue, whiteboard, business…).
import { Box, type CSS } from '@engine';
export { VN_SANS as SANS, VN_SERIF as SERIF, VN_HAND as HAND, VN_MARKER as MARKER } from '@engine';

/** Split "text with *highlight*" into parts. */
export const parts = (s: string) => String(s || '').split(/(\*[^*]+\*)/).filter(Boolean).map((p) => (p.startsWith('*') && p.endsWith('*') ? { t: p.slice(1, -1), hi: true } : { t: p, hi: false }));

/** Text where *words* take the `hi` style; "\n" breaks the line (the parent needs whiteSpace: 'pre-line' for that). */
export const Hi = ({ text, hi }: { text: string; hi: CSS }) => parts(text).map((p) => (p.hi ? <Box inline css={hi}>{p.t}</Box> : p.t)) as any;
export const isVideo = (s?: string) => !!s && /\.(mp4|mov|webm|m4v)(\?|$)/i.test(s);
