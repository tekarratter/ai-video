/** @jsxImportSource @motion-canvas/2d/lib */
// The whole video as one Motion Canvas scene, built from project.json.
import type { Node } from '@motion-canvas/2d';
import { components } from '@custom';
import { assetById, layoutTrack, normalizeProject, projectDuration } from '../shared/timeline.js';
import { Box, Fill, Picture, Video, type CSS } from './box';
import { makeClip, useClip, withClip, type Clip as Ctx } from './clip';
import { fontStack } from './fonts';
import { lookFilter } from './looks';
import { clamp01, ramp } from './math';
import { Stage, type StageInfo } from './stage';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Project = any;
type Clip = any;
export type MainProps = { project: Project; mediaBase?: string; hiddenTracks?: string[]; safeGuide?: any; proxies?: Record<string, string> };

export function videoInfo(project: Project) {
  const p = normalizeProject(structuredClone(project));
  return { fps: p.settings.fps, width: p.settings.width, height: p.settings.height, durationInFrames: Math.max(1, Math.round(projectDuration(p) * p.settings.fps)) };
}
const frames = (s: number, fps: number) => Math.max(1, Math.round(s * fps));
type World = { project: Project; mediaBase: string; info: StageInfo; stage: Stage; proxies: Record<string, string> };
const srcOf = (w: World, a: any) => (w.proxies[a.id] ? w.proxies[a.id] : `${w.mediaBase}/${a.path.split('/').map(encodeURIComponent).join('/')}`);

/* ---------- clip contents ---------- */

/** Ken Burns presets → [scaleFrom, scaleTo, xFrom, xTo, yFrom, yTo] (translate as a fraction of the image box). */
const KEN_BURNS: Record<string, (k: number) => number[]> = {
  'zoom-in': (k) => [1, 1 + k, 0, 0, 0, 0],
  'zoom-out': (k) => [1 + k, 1, 0, 0, 0, 0],
  'pan-left': (k) => [1 + k, 1 + k, k / 2.4, -k / 2.4, 0, 0],
  'pan-right': (k) => [1 + k, 1 + k, -k / 2.4, k / 2.4, 0, 0],
  'pan-up': (k) => [1 + k, 1 + k, 0, 0, k / 2.4, -k / 2.4],
  'pan-down': (k) => [1 + k, 1 + k, 0, 0, -k / 2.4, k / 2.4],
  'zoom-in-left': (k) => [1, 1 + k, 0, k / 2.4, 0, 0],
  'zoom-in-right': (k) => [1, 1 + k, 0, -k / 2.4, 0, 0],
};

const Missing = ({ label }: { label: string }) => (
  <Fill css={{ background: '#400', color: '#fff', alignItems: 'center', justifyContent: 'center', fontSize: 40, fontFamily: 'Inter, sans-serif' }}>Missing: {label}</Fill>
);

function media(w: World, clip: Clip, c: Ctx, overlay: boolean) {
  const a = assetById(w.project, clip.assetId);
  if (!a) return <Missing label={`asset ${clip.assetId}`} />;
  const base: CSS = { width: '100%', height: '100%', objectFit: clip.fit || (overlay ? 'contain' : 'cover'), filter: lookFilter(clip.look) };
  if (a.type !== 'image') {
    const inn = Math.round((clip.in ?? 0) * c.fps) / c.fps, speed = clip.speed || 1;
    return <Video src={srcOf(w, a)} at={() => inn + c.t() * speed} rate={() => speed} css={base} />;
  }
  const kb = clip.kenBurns ? (typeof clip.kenBurns === 'object' ? clip.kenBurns : {}) : null;
  const move = () => {
    const p = clamp01(c.frame() / c.duration);
    const preset = KEN_BURNS[kb.preset as string];
    if (!preset) return `scale(${(kb.from ?? 1) + ((kb.to ?? 1.15) - (kb.from ?? 1)) * p})`;
    const e = p * p * (3 - 2 * p);
    const [s0, s1, x0, x1, y0, y1] = preset(kb.amount ?? 0.15);
    return `scale(${s0 + (s1 - s0) * e}) translate(${(x0 + (x1 - x0) * e) * 100}%, ${(y0 + (y1 - y0) * e) * 100}%)`;
  };
  return (
    <Fill css={{ overflow: 'hidden' }}>
      <Picture src={srcOf(w, a)} css={kb ? () => ({ ...base, transform: move(), transformOrigin: kb.origin || 'center' }) : base} />
    </Fill>
  );
}

const BOUNCY = ['pop', 'bounce', 'drop'];
function animStyle(anim: any, c: Ctx): CSS {
  const a = anim || {};
  const frame = c.frame(), total = c.duration;
  const d = Math.max(1, Math.round((a.duration ?? 0.6) * c.fps));
  const pin = !a.in || a.in === 'none' ? 1
    : BOUNCY.includes(a.in) ? c.spring(0, { damping: a.in === 'pop' ? 9 : 7, stiffness: 140, mass: 0.7 }) : c.spring(0, { damping: 200, duration: d });
  const pout = a.out && a.out !== 'none' ? ramp(frame, [total - d, total], [1, 0]) : 1;
  const op = (p: number) => clamp01(p * 1.5);
  const one = (type: string, p: number): CSS => {
    switch (type) {
      case 'fade': case 'typewriter': return { opacity: p };
      case 'slide-up': return { opacity: p, transform: `translateY(${(1 - p) * 60}px)` };
      case 'slide-down': return { opacity: p, transform: `translateY(${(p - 1) * 60}px)` };
      case 'slide-left': return { opacity: p, transform: `translateX(${(1 - p) * 80}px)` };
      case 'slide-right': return { opacity: p, transform: `translateX(${(p - 1) * 80}px)` };
      case 'scale': return { opacity: p, transform: `scale(${0.7 + 0.3 * p})` };
      case 'blur': return { opacity: p, filter: `blur(${Math.max(0, 1 - p) * 12}px)` };
      case 'zoom-in': return { opacity: op(p), transform: `scale(${1.6 - 0.6 * p})`, filter: `blur(${(1 - Math.min(1, p)) * 8}px)` };
      case 'zoom-out': return { opacity: op(p), transform: `scale(${0.3 + 0.7 * p})` };
      case 'pop': return { opacity: op(p), transform: `scale(${p})` };
      case 'bounce': return { opacity: op(p), transform: `translateY(${(1 - p) * 220}px)` };
      case 'drop': return { opacity: op(p), transform: `translateY(${(p - 1) * 260}px)` };
      case 'rotate': return { opacity: p, transform: `rotate(${(1 - p) * -25}deg) scale(${0.6 + 0.4 * p})` };
      case 'flip': return { opacity: op(p), transform: `rotateX(${(1 - p) * 90}deg)` };
      case 'wipe': return { clipPath: `inset(0 ${(1 - Math.min(1, p)) * 100}% 0 0)` };
      case 'wipe-up': return { clipPath: `inset(${(1 - Math.min(1, p)) * 100}% 0 0 0)` };
      default: return {};
    }
  };
  // continuous emphasis while the clip is on screen
  const t = c.t(), amt = a.loopStrength ?? 1;
  const loop = (): string | undefined => {
    switch (a.loop) {
      case 'pulse': return `scale(${1 + 0.05 * amt * Math.sin(t * Math.PI * 2 * 0.8)})`;
      case 'heartbeat': { const ph = (t * 1.1) % 1; return `scale(${1 + 0.09 * amt * (Math.exp(-((ph - 0.1) ** 2) / 0.002) + 0.6 * Math.exp(-((ph - 0.3) ** 2) / 0.002))})`; }
      case 'float': return `translateY(${Math.sin(t * Math.PI * 2 * 0.4) * 14 * amt}px)`;
      case 'shake': return `translateX(${Math.sin(t * 60) * 6 * amt}px) rotate(${Math.sin(t * 47) * 1.2 * amt}deg)`;
      case 'wiggle': return `rotate(${Math.sin(t * Math.PI * 2 * 1.2) * 4 * amt}deg)`;
      case 'spin': return `rotate(${t * 90 * amt}deg)`;
      case 'zoom': return `scale(${1 + 0.12 * amt * Math.min(1, t / Math.max(0.1, total / c.fps))})`;
      default: return undefined;
    }
  };
  const i = one(a.in, pin), o = frame > total - d ? one(a.out, pout) : {};
  const clean = (f?: string) => (f && f !== 'blur(0px)' ? f : undefined);
  return {
    opacity: (i.opacity ?? 1) * (o.opacity ?? 1),
    transform: [i.transform, o.transform, loop()].filter(Boolean).join(' ') || undefined,
    filter: clean(i.filter) || clean(o.filter),
    clipPath: i.clipPath || o.clipPath,
  };
}

function text(clip: Clip, c: Ctx) {
  const s = clip.style || {};
  const full: string = clip.text ?? '';
  const typed = clip.animation?.in === 'typewriter';
  return (
    <Box css={{
      position: 'absolute', left: `${(clip.x ?? 0.5) * 100}%`, top: `${(clip.y ?? 0.5) * 100}%`, width: clip.width ? clip.width * c.width : undefined, maxWidth: c.width * 0.95,
      transform: `translate(-${s.align === 'left' ? 0 : s.align === 'right' ? 100 : 50}%, -50%)`,
    }}>
      <Box css={() => ({
        ...animStyle(clip.animation, c),
        fontSize: s.fontSize ?? 72, fontFamily: fontStack(s.fontFamily) ?? 'Inter, Arial, sans-serif', fontWeight: s.fontWeight ?? 700, fontStyle: s.italic ? 'italic' : undefined,
        color: s.color ?? '#ffffff', textAlign: s.align ?? 'center', lineHeight: s.lineHeight ?? 1.15, letterSpacing: s.letterSpacing, textTransform: s.uppercase ? 'uppercase' : undefined,
        textShadow: s.shadow === false ? undefined : s.shadow ?? '0 2px 12px rgba(0,0,0,0.6)', background: s.background,
        padding: s.background ? s.padding ?? '0.2em 0.5em' : undefined, borderRadius: s.borderRadius ?? (s.background ? 12 : undefined), whiteSpace: 'pre-wrap',
      })}>
        {typed ? () => full.slice(0, Math.floor(c.t() * (clip.animation.charsPerSecond ?? 25))) : full}
      </Box>
    </Box>
  );
}

/**
 * Lip-sync: a character clip with `voiceName` (or cast members with one) gets every TTS line read in that voice
 * that overlaps the clip, as `voices: [{ src, start }]` with `start` in seconds from the clip start.
 */
function withVoices(props: any, project: Project, start: number, dur: number) {
  if (!props || !(props.voiceName || props.cast?.some((m: any) => m?.voiceName))) return props;
  const lines = project.tracks.filter((t: any) => t.type === 'audio' && !t.muted).flatMap((t: any) => layoutTrack(t, project))
    .map((l: any) => ({ l, a: assetById(project, l.clip.assetId) })).filter(({ a }: any) => a?.tts?.voice);
  const pick = (voice?: string) => (voice ? lines
    .filter(({ l, a }: any) => a.tts.voice === voice && l.start < start + dur && l.start + l.duration > start)
    .map(({ l, a }: any) => ({ src: '/' + a.path.split('/').map(encodeURIComponent).join('/'), start: +(l.start - start - (l.clip.in ?? 0)).toFixed(3) })) : []);
  const add = (m: any) => (m?.voiceName ? { ...m, voices: [...(m.voices || []), ...pick(m.voiceName)] } : m);
  return props.cast ? { ...add(props), cast: props.cast.map(add) } : add(props);
}

/** One component, guarded: a crash shows a message in its place instead of stopping the video. */
export function component(name: string, props: any, c: Ctx): Node {
  const C = (components as Record<string, any>)[name];
  if (!C) return <Missing label={`component ${name}`} /> as Node;
  try { return withClip(c, () => <C {...(props || {})} />) as Node; } catch (e: any) { console.error(name, e); return <Missing label={`${name}: ${e.message}`} /> as Node; }
}

function content(w: World, clip: Clip, c: Ctx, overlay: boolean, start: number): Node {
  let inner: any;
  switch (clip.kind) {
    case 'text': inner = text(clip, c); break;
    case 'solid': inner = <Fill css={{ background: clip.color || '#000' }} />; break;
    case 'component': inner = component(clip.component, withVoices(clip.props, w.project, start, c.duration / c.fps), c); break;
    default: inner = media(w, clip, c, overlay);
  }
  const opacity = clip.opacity ?? 1;
  if (!overlay || clip.kind === 'text') return <Fill css={{ opacity }}>{inner}</Fill> as Node;
  // positioned overlay box (image / video / solid / component)
  const bw = clip.width ?? 1, bh = clip.height ?? 1;
  const box: CSS = {
    position: 'absolute', left: `${((clip.x ?? 0.5) - bw / 2) * 100}%`, top: `${((clip.y ?? 0.5) - bh / 2) * 100}%`,
    width: `${bw * 100}%`, height: `${bh * 100}%`, overflow: 'hidden', borderRadius: clip.borderRadius,
  };
  return <Fill css={{ opacity }}><Box css={() => ({ ...box, ...animStyle(clip.animation, c) })}><Fill>{inner}</Fill></Box></Fill> as Node;
}

/* ---------- tracks ---------- */

/** Holds one clip; its nodes exist only around the time it is on screen, so long projects stay light. */
class Slot extends Box {
  private node: Node | null = null;
  private warm = false;
  constructor(private w: World, private from: number, private length: number, private make: () => Node, css?: () => CSS) {
    super({ css: () => ({ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', ...css?.() }), show: () => this.sync() });
  }
  private sync() {
    const f = this.w.info.frame(), early = this.w.mediaBase ? 0 : this.w.info.fps; // the preview gets a second to fetch files
    if (f >= this.from - early && f < this.from + this.length + (early ? 15 : 0)) { if (!this.node) { this.node = this.w.stage.run(this.make); this.push(this.node); } } else if (this.node) { const n = this.node; this.node = null; this.warm = false; this.drop(n); }
    return f >= this.from && f < this.from + this.length;
  }
  update(tree: any, inherit?: any) {
    super.update(tree, inherit);
    // build ahead of time: let the hidden clip load its images and videos
    if (!this.shown && this.node && !this.warm) { this.warm = true; for (const n of this.node.findAll((x): x is Picture => x instanceof Picture)) n.preload(); }
  }
}

const clipCtx = (w: World, from: number, duration: number): Ctx => makeClip({ frame: () => w.info.frame() - from, fps: w.info.fps, width: w.info.width, height: w.info.height, duration, mediaBase: w.mediaBase });

/** Style of the incoming (`into`) or outgoing clip at progress p. */
function transitionStyle(type: string, dir: string | undefined, p: number, into: boolean, w: number, h: number): CSS {
  switch (type) {
    case 'slide': {
      const d = dir || 'from-right', sign = d === 'from-right' || d === 'from-bottom' ? 1 : -1, axis = d === 'from-left' || d === 'from-right' ? 'X' : 'Y';
      return { transform: `translate${axis}(${(into ? 1 - p : -p) * 100 * sign}%)` };
    }
    case 'wipe': {
      if (!into) return {};
      const q = p * 100, r = 100 - q;
      switch (dir || 'from-left') {
        case 'from-right': return { clipPath: `inset(0 0 0 ${r}%)` };
        case 'from-top': return { clipPath: `inset(0 0 ${r}% 0)` };
        case 'from-bottom': return { clipPath: `inset(${r}% 0 0 0)` };
        case 'from-top-left': return { clipPath: `polygon(0% 0%, ${q * 2}% 0%, 0% ${q * 2}%)` };
        case 'from-top-right': return { clipPath: `polygon(100% 0%, ${100 - q * 2}% 0%, 100% ${q * 2}%)` };
        case 'from-bottom-left': return { clipPath: `polygon(0% 100%, ${q * 2}% 100%, 0% ${100 - q * 2}%)` };
        case 'from-bottom-right': return { clipPath: `polygon(100% 100%, ${100 - q * 2}% 100%, 100% ${100 - q * 2}%)` };
        default: return { clipPath: `inset(0 ${r}% 0 0)` };
      }
    }
    case 'flip': {
      const axis = /top|bottom/.test(dir || '') ? 'X' : 'Y';
      return { transform: `rotate${axis}(${(into ? 1 - p : p) * 180}deg)`, visibility: (into ? p >= 0.5 : p < 0.5) ? undefined : 'hidden' };
    }
    case 'clock-wipe': {
      if (!into || p >= 1) return {};
      const R = Math.hypot(w, h), a = p * Math.PI * 2, cx = w / 2, cy = h / 2;
      return { clipPath: `path("M${cx} ${cy} L${cx} ${cy - R} A${R} ${R} 0 ${a > Math.PI ? 1 : 0} 1 ${cx + Math.sin(a) * R} ${cy - Math.cos(a) * R} Z")` };
    }
    default: return into ? { opacity: p } : {};
  }
}

function sequenceTrack(w: World, track: any) {
  const { fps, width, height, frame } = w.info;
  const layout = layoutTrack(track, w.project);
  let from = 0;
  let into: { type: string; dir?: string; n: number } | null = null;
  return layout.map((l: any, i: number) => {
    const d = frames(l.duration, fps), start = from, enter = into;
    const n = l.transition > 0 && i < layout.length - 1 ? Math.round(l.transition * fps) : 0;
    const leave = n > 0 ? { type: l.clip.transition.type, dir: l.clip.transition.direction, n } : null;
    from += d - n;
    into = leave;
    const css = () => {
      const f = frame() - start;
      if (enter && f < enter.n) return transitionStyle(enter.type, enter.dir, clamp01(f / enter.n), true, width, height);
      if (leave && f >= d - leave.n) return transitionStyle(leave.type, leave.dir, clamp01((f - (d - leave.n)) / leave.n), false, width, height);
      return {};
    };
    return new Slot(w, start, d, () => content(w, l.clip, clipCtx(w, start, d), false, l.start), css);
  });
}

const overlayTrack = (w: World, track: any) => layoutTrack(track, w.project).map((l: any) => {
  const d = frames(l.duration, w.info.fps), from = Math.round(l.start * w.info.fps);
  return new Slot(w, from, d, () => content(w, l.clip, clipCtx(w, from, d), true, l.start));
});

function subtitles(w: World) {
  const st = w.project.subtitles;
  if (!st?.enabled || !st.cues?.length) return null;
  const s = st.style;
  const cue = () => { const t = w.info.frame() / w.info.fps; return st.cues.find((c: any) => t >= c.start && t < c.end); };
  return (
    <Fill css={{ alignItems: 'center' }} show={() => !!cue()}>
      <Box css={{
        position: 'absolute', top: `${s.position * 100}%`, transform: 'translateY(-50%)', maxWidth: w.info.width * s.maxWidth, fontSize: s.fontSize, color: s.color, background: s.background,
        fontFamily: fontStack(s.fontFamily), fontWeight: s.fontWeight, padding: '0.15em 0.5em', borderRadius: 10, textAlign: 'center', lineHeight: 1.25,
      }}>{() => cue()?.text ?? ''}</Box>
    </Fill>
  );
}

function logo(w: World) {
  const lg = w.project.logo, a = lg?.enabled ? assetById(w.project, lg.assetId) : null;
  if (!a || a.type !== 'image') return null;
  const { width, height } = w.info, side = Math.min(width, height), pad = side * lg.margin;
  const sz = lg.safe || {}; // platform safe zone (see applySafeZone): keep clear of the player's UI
  const [v, hz] = String(lg.position).split('-');
  const css: CSS = { position: 'absolute', width: side * lg.size, height: 'auto', opacity: lg.opacity, [v === 'bottom' ? 'bottom' : 'top']: Math.max(pad, (v === 'bottom' ? sz.bottom || 0 : sz.top || 0) * height) };
  if (hz === 'left') css.left = Math.max(pad, (sz.left || 0) * width);
  else if (hz === 'right') css.right = Math.max(pad, (sz.right || 0) * width);
  else { css.left = '50%'; css.transform = 'translateX(-50%)'; }
  return <Fill><Picture src={srcOf(w, a)} css={css} /></Fill>;
}

/** Preview-only: shade the bands a platform player covers. */
function safeGuide(z: any) {
  const pc = (n: number) => `${n * 100}%`, band = { position: 'absolute', background: 'rgba(239,68,68,0.28)' };
  return (
    <Fill>
      <Box css={{ ...band, left: 0, right: 0, top: 0, height: pc(z.top) }} />
      <Box css={{ ...band, left: 0, right: 0, bottom: 0, height: pc(z.bottom) }} />
      <Box css={{ ...band, left: 0, width: pc(z.left), top: pc(z.top), bottom: pc(z.bottom) }} />
      <Box css={{ ...band, right: 0, width: pc(z.right), top: pc(z.top), bottom: pc(z.bottom) }} />
      <Box css={{ position: 'absolute', left: pc(z.left), right: pc(z.right), top: pc(z.top), bottom: pc(z.bottom), border: '3px dashed rgba(255,255,255,0.7)' }} />
    </Fill>
  );
}

/** Stage for a whole project. */
export function projectStage({ project: raw, mediaBase = '', hiddenTracks = [], safeGuide: zone, proxies = {} }: MainProps): Stage {
  const project = normalizeProject(structuredClone(raw));
  const { width, height, fps } = project.settings;
  return new Stage({ width, height, fps }, (stage, info) => {
    const w: World = { project, mediaBase, info, stage, proxies };
    return (
      <Fill css={{ background: project.settings.background }}>
        {project.tracks.filter((t: any) => !t.hidden && !hiddenTracks.includes(t.id) && t.type !== 'audio')
          .flatMap((t: any) => (t.type === 'sequence' ? sequenceTrack(w, t) : overlayTrack(w, t)))}
        {subtitles(w)}
        {logo(w)}
        {zone ? safeGuide(zone) : null}
      </Fill>
    ) as Node;
  });
}

/** Stage for one motion component on its own (library tiles, character editor). */
export function componentStage(name: string, props: any, o: { width: number; height: number; fps: number; durationInFrames: number; background?: string; mediaBase?: string }): Stage {
  return new Stage(o, (_, info) => (
    <Fill css={{ background: o.background }}>{component(name, props, makeClip({ frame: info.frame, fps: o.fps, width: o.width, height: o.height, duration: o.durationInFrames, mediaBase: o.mediaBase }))}</Fill>
  ) as Node);
}
export { useClip };
