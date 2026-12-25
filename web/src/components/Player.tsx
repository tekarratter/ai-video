// Plays a Motion Canvas stage in the page: canvas + clock + sound. Same engine as the exported video.
import React, { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { componentStage } from '../../../engine/Main';
import { videoMode } from '../../../engine/box';
import { loadFonts } from '../../../engine/fonts';
import type { Stage } from '../../../engine/stage';

export type Sound = { id: string; path: string; start: number; duration: number; in: number; speed: number; volume: number; fadeIn: number; fadeOut: number };
export type PlayerHandle = { play: () => void; pause: () => void; toggle: () => void; seekTo: (frame: number) => void; mute: () => void; unmute: () => void };
type Props = {
  /** Builds the stage; a new function = new content (memoize it). */
  make: () => Stage;
  width: number; height: number; fps: number; durationInFrames: number;
  sounds?: Sound[]; mediaBase?: string; playbackRate?: number; loop?: boolean; autoPlay?: boolean;
  onFrame?: (frame: number) => void; onPlaying?: (playing: boolean) => void; onDoubleClick?: () => void;
  style?: React.CSSProperties; errorFallback?: (e: Error) => React.ReactNode;
  ref?: React.Ref<PlayerHandle>;
};

/** Sound of the preview: one <audio> per audible clip near the playhead, kept in step with the clock. */
class Mixer {
  private els = new Map<string, { el: HTMLAudioElement; gain?: GainNode }>();
  private ctx: AudioContext | null = null;
  sounds: Sound[] = [];
  muted = false;
  constructor(private base: () => string) {}
  private open(s: Sound) {
    const el = new Audio();
    el.preload = 'auto';
    el.src = `${this.base()}/${s.path.split('/').map((x) => encodeURIComponent(decodeURIComponent(x))).join('/')}`;
    const e: { el: HTMLAudioElement; gain?: GainNode } = { el };
    if (s.volume > 1) { // an element can't go above 100 %
      try { this.ctx ??= new AudioContext(); e.gain = this.ctx.createGain(); this.ctx.createMediaElementSource(el).connect(e.gain).connect(this.ctx.destination); } catch { /* plays at 100 % */ }
    }
    return e;
  }
  sync(t: number, playing: boolean, rate: number) {
    const near = new Set<string>();
    for (const s of this.sounds) {
      if (t < s.start - 2 || t >= s.start + s.duration) continue;
      const key = `${s.id}|${s.path}|${s.volume > 1}`;
      near.add(key);
      let e = this.els.get(key);
      if (!e) this.els.set(key, (e = this.open(s)));
      const { el, gain } = e, local = t - s.start, on = playing && local >= 0;
      const fade = Math.min(s.fadeIn ? Math.min(1, local / s.fadeIn) : 1, s.fadeOut ? Math.min(1, (s.duration - local) / s.fadeOut) : 1);
      const v = this.muted ? 0 : Math.max(0, s.volume * fade);
      if (gain) gain.gain.value = v; else el.volume = Math.min(1, v);
      if (!on) { if (!el.paused) el.pause(); continue; }
      el.playbackRate = Math.max(0.0625, Math.min(16, s.speed * rate));
      const at = s.in + local * s.speed;
      if (Math.abs(el.currentTime - at) > 0.18 * Math.max(1, rate)) el.currentTime = at;
      if (el.paused && !el.ended) { if (this.ctx?.state === 'suspended') this.ctx.resume(); el.play().catch(() => {}); }
    }
    for (const [k, { el }] of this.els) if (!near.has(k)) { el.pause(); el.removeAttribute('src'); el.load(); this.els.delete(k); }
  }
  dispose() { for (const { el } of this.els.values()) { el.pause(); el.removeAttribute('src'); el.load(); } this.els.clear(); this.ctx?.close().catch(() => {}); }
}

export const Player: React.FC<Props> = (props) => {
  const { make, width, height, style, errorFallback } = props;
  const p = useRef(props); p.current = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<Error | null>(null);

  const ctl = useMemo(() => {
    const mixer = new Mixer(() => p.current.mediaBase ?? '');
    let stage: Stage | null = null, time = 0, playing = false, last = 0, raf = 0, drawing = false, dirty = false, sent = -1, dead = false, retry = 0;
    const len = () => p.current.durationInFrames / p.current.fps;
    const paint = async () => {
      if (dead || !stage || !canvas.current) return;
      if (drawing) { dirty = true; return; }
      drawing = true;
      const s = stage;
      try {
        videoMode.playing = playing; videoMode.rate = p.current.playbackRate ?? 1;
        await s.draw(canvas.current.getContext('2d')!, time);
        setError(null);
        // paused on a video frame the browser is still fetching: look again shortly
        if (!playing && s.busy && retry < 100) { retry++; setTimeout(paint, 60); } else retry = 0;
      } catch (e) { console.error(e); setError(e as Error); }
      drawing = false;
      if (dirty) { dirty = false; paint(); }
    };
    const emit = () => { const f = Math.min(p.current.durationInFrames - 1, Math.floor(time * p.current.fps + 1e-4)); if (f !== sent) { sent = f; p.current.onFrame?.(f); return true; } return false; };
    const tick = (now: number) => {
      if (!playing || dead) return;
      raf = requestAnimationFrame(tick);
      const rate = p.current.playbackRate ?? 1;
      time += Math.min(0.25, (now - last) / 1000) * rate; last = now;
      if (time >= len()) { if (p.current.loop ?? true) time = 0; else { time = len() - 1 / p.current.fps; api.pause(); return; } }
      mixer.sync(time, true, rate);
      if (emit()) paint();
    };
    const api = {
      play() { if (playing || dead) return; playing = true; last = performance.now(); raf = requestAnimationFrame(tick); p.current.onPlaying?.(true); },
      pause() { if (!playing) return; playing = false; cancelAnimationFrame(raf); mixer.sync(time, false, 1); p.current.onPlaying?.(false); paint(); },
      toggle() { if (playing) api.pause(); else api.play(); },
      seekTo(frame: number) { time = Math.max(0, Math.min(frame, p.current.durationInFrames - 1)) / p.current.fps; retry = 0; mixer.sync(time, playing, p.current.playbackRate ?? 1); emit(); paint(); },
      mute() { mixer.muted = true; mixer.sync(time, playing, p.current.playbackRate ?? 1); },
      unmute() { mixer.muted = false; mixer.sync(time, playing, p.current.playbackRate ?? 1); },
    };
    return {
      api, paint,
      setSounds(s: Sound[]) { mixer.sounds = s; mixer.sync(time, playing, p.current.playbackRate ?? 1); },
      /** Swap content; the old picture stays until the new one is ready, so edits don't flicker. */
      async load(build: () => Stage, cancelled: () => boolean) {
        let next: Stage;
        try {
          await loadFonts();
          if (cancelled() || dead) return;
          next = build();
          await next.ready;
          const probe = document.createElement('canvas'); probe.width = 16; probe.height = 9;
          for (let i = 0; i < 25 && !cancelled(); i++) { await next.draw(probe.getContext('2d')!, time); if (!next.busy) break; await new Promise((r) => setTimeout(r, 40)); }
        } catch (e) { console.error(e); setError(e as Error); return; }
        if (cancelled() || dead) { next.dispose(); return; }
        const old = stage; stage = next; old?.dispose();
        if (time >= len()) time = 0;
        retry = 0; paint();
      },
      start() { dead = false; },
      stop() { dead = true; playing = false; cancelAnimationFrame(raf); mixer.dispose(); stage?.dispose(); stage = null; },
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useImperativeHandle(props.ref, () => ctl.api, [ctl]);
  useEffect(() => { ctl.start(); return () => ctl.stop(); }, [ctl]);
  useEffect(() => { let off = false; ctl.load(make, () => off); return () => { off = true; }; }, [make, ctl]);
  useEffect(() => { ctl.setSounds(props.sounds || []); }, [props.sounds, ctl]);
  useEffect(() => { if (props.autoPlay) ctl.api.play(); }, [ctl]); // eslint-disable-line react-hooks/exhaustive-deps
  // draw at the size it is shown, never above the video's own size
  useEffect(() => {
    const el = box.current!, c = canvas.current!;
    const fit = () => {
      const k = Math.min(el.clientWidth / width, el.clientHeight / height) || 0.1;
      c.style.width = `${width * k}px`; c.style.height = `${height * k}px`;
      const w = Math.max(16, Math.round(width * Math.min(1, k * (window.devicePixelRatio || 1)))), h = Math.round((w * height) / width);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; ctl.paint(); }
    };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => ro.disconnect();
  }, [width, height, ctl]);

  return (
    <div ref={box} style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', ...style }} onDoubleClick={props.onDoubleClick}>
      <canvas ref={canvas} style={{ display: 'block', flex: 'none' }} />
      {error && <div style={{ position: 'absolute', inset: 0 }}>{errorFallback?.(error)}</div>}
    </div>
  );
};

type TileProps = { component: string; props?: Record<string, unknown>; width: number; height: number; fps?: number; durationInFrames: number; background?: string; frame?: number; play?: boolean; mediaBase?: string; style?: React.CSSProperties; errorFallback?: () => React.ReactNode };
/** One motion component: a still (drawn once, when scrolled into view), or playing in a loop. */
export const ComponentTile: React.FC<TileProps> = ({ component, props, width, height, fps = 30, durationInFrames, background, frame = 45, play, style, errorFallback }) => {
  const key = JSON.stringify(props || {});
  const make = useMemo(() => () => componentStage(component, JSON.parse(key), { width, height, fps, durationInFrames, background }), [component, key, width, height, fps, durationInFrames, background]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    const c = canvas.current;
    if (play || !c) return;
    let off = false;
    const io = new IntersectionObserver(async (es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      io.disconnect();
      let stage: Stage | null = null;
      try {
        await loadFonts();
        if (off) return;
        stage = make();
        const k = Math.min(1, ((c.clientWidth || 160) * (window.devicePixelRatio || 1)) / width);
        c.width = Math.max(16, Math.round(width * k)); c.height = Math.round((c.width * height) / width);
        for (let i = 0; i < 20 && !off; i++) { await stage.draw(c.getContext('2d')!, frame / fps); if (!stage.busy) break; await new Promise((r) => setTimeout(r, 60)); }
      } catch (e) { console.warn(component, e); if (!off) setBad(true); } finally { stage?.dispose(); }
    }, { rootMargin: '200px' });
    io.observe(c);
    return () => { off = true; io.disconnect(); };
  }, [make, play]); // eslint-disable-line react-hooks/exhaustive-deps
  if (bad) return <>{errorFallback?.()}</>;
  if (play) return <Player make={make} width={width} height={height} fps={fps} durationInFrames={durationInFrames} autoPlay style={style} errorFallback={errorFallback} />;
  return <canvas ref={canvas} style={{ display: 'block', aspectRatio: `${width} / ${height}`, objectFit: 'contain', ...style }} />;
};
