import React, { useEffect, useMemo, useRef, useState } from 'react';
import { componentDefaults, components } from '@custom';
import { componentStage, projectStage } from '../../../engine/Main';
import { applySafeZone, clipSounds, layoutTrack, normalizeProject, projectDuration, SAFE_ZONES } from '../../../shared/timeline.js';
import { useStore } from '../store';
import { player, seek, togglePlay } from '../player';
import { Icon } from './Icon';
import { Player, type PlayerHandle } from './Player';
import { api } from './Account';

/* Light preview: heavy videos play from small copies the server makes in the background (≤960 px,
 * 30 fps). Default on when the app is opened from another device (phone, over the tunnel). */
type ProxyInfo = { enabled?: boolean; running?: boolean; current?: string | null; progress?: number; left?: number; proxies?: Record<string, string> };
const remote = !/^(localhost|127\.|\[::1\])/.test(location.hostname);
const lsGetBool = (k: string, d: boolean) => { try { const v = localStorage.getItem(k); return v == null ? d : v === '1'; } catch { return d; } };
function useProxies(activeProject?: string | null) {
  const [info, setInfo] = useState<ProxyInfo>({});
  useEffect(() => {
    let alive = true;
    api('/api/proxies').then((r) => { if (alive) setInfo(r); }).catch(() => {});
    const on = (e: Event) => setInfo((old) => ({ ...old, ...(e as CustomEvent).detail }));
    window.addEventListener('proxies', on);
    return () => { alive = false; window.removeEventListener('proxies', on); };
  }, [activeProject]);
  return info;
}

const fmt = (t: number) => {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
};

/** Fixed-size seek bar under the player: the whole video always fits, independent of the timeline zoom. */
const SeekBar: React.FC<{ durationFrames: number }> = ({ durationFrames }) => {
  const project = useStore((s) => s.project);
  const frame = useStore((s) => s.frame);
  const playing = useStore((s) => s.playing);
  const barRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<number | null>(null);
  const { fps } = project.settings;
  const total = durationFrames / fps;
  const now = Math.min(frame / fps, total);
  // scene markers: where each clip of the first sequence track starts
  const scenes = useMemo(() => {
    const main = project.tracks.find((t: any) => t.type === 'sequence' && !t.hidden); // eslint-disable-line @typescript-eslint/no-explicit-any
    return main ? layoutTrack(main, project).map((l: any) => ({ id: l.clip.id, start: l.start, end: l.end, kind: l.clip.kind, name: l.clip.name || l.clip.component || l.clip.kind })) : []; // eslint-disable-line @typescript-eslint/no-explicit-any
  }, [project]);

  const timeAt = (clientX: number) => {
    const r = barRef.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - r.left) / r.width)) * total;
  };
  const onDown = (e: React.PointerEvent) => {
    e.preventDefault();
    const wasPlaying = useStore.getState().playing;
    if (wasPlaying) player.ref?.pause();
    seek(Math.min(timeAt(e.clientX), total - 1 / fps));
    const move = (ev: PointerEvent) => seek(Math.min(timeAt(ev.clientX), total - 1 / fps));
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      if (wasPlaying) player.ref?.play();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  const pct = (t: number) => `${(t / total) * 100}%`;
  return (
    <div className="seekbar">
      <button className="icon-btn" title="Phát / dừng (Space)" onClick={togglePlay}><Icon name={playing ? 'pause' : 'play'} /></button>
      <span className="num small seek-time">{fmt(now)}</span>
      <div
        className="seek-track"
        ref={barRef}
        onPointerDown={onDown}
        onPointerMove={(e) => setHover(timeAt(e.clientX))}
        onPointerLeave={() => setHover(null)}
      >
        <div className="seek-rail">
          {scenes.map((c: any) => ( // eslint-disable-line @typescript-eslint/no-explicit-any
            <div key={c.id} className={`seek-scene ${c.kind}`} style={{ left: pct(c.start), width: pct(c.end - c.start) }} title={c.name} />
          ))}
          <div className="seek-fill" style={{ width: pct(now) }} />
        </div>
        <div className="seek-knob" style={{ left: pct(now) }} />
        {hover != null && <div className="seek-hover" style={{ left: pct(hover) }}>{fmt(hover)}</div>}
      </div>
      <span className="num small muted seek-time">{fmt(total)}</span>
    </div>
  );
};

const FORMATS: [string, number, number, string][] = [
  ['9:16', 1080, 1920, 'Dọc · Reels / TikTok / Shorts'],
  ['16:9', 1920, 1080, 'Ngang · YouTube'],
  ['1:1', 1080, 1080, 'Vuông · Instagram / Facebook'],
  ['4:5', 1080, 1350, 'Dọc 4:5 · bài đăng Instagram'],
  ['16:9 4K', 3840, 2160, 'Ngang 4K (render lâu)'],
  ['16:9 720p', 1280, 720, 'Ngang 720p (nhẹ, render nhanh)'],
  ['9:16 720p', 720, 1280, 'Dọc 720p (nhẹ)'],
];

/** "1080×1920 · 30fps" in the preview header — click to change the output format. */
const FormatPicker: React.FC = () => {
  const settings = useStore((s) => s.project.settings);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);
  const { width, height, fps } = settings;
  const set = (patch: Record<string, number>) => useStore.getState().update((p) => { Object.assign(p.settings, patch); }, { record: true });
  const commit = (k: 'width' | 'height', v: string) => { const n = Math.max(16, Math.round(Number(v) / 2) * 2); if (n && n !== settings[k]) set({ [k]: n }); };
  const ratio = (w: number, h: number) => { const g = (a: number, b: number): number => (b ? g(b, a % b) : a); const d = g(w, h); return `${w / d}:${h / d}`; };
  return (
    <div className="fmt-picker" ref={ref}>
      <button className="fmt-btn" onClick={() => setOpen(!open)} title="Đổi định dạng xuất (khung hình, độ phân giải, fps)">
        {width}×{height} · {fps}fps <Icon name="chevdown" size={12} />
      </button>
      {open && (
        <div className="fmt-menu">
          <div className="section-title">Khung hình</div>
          {FORMATS.map(([name, w, h, desc]) => (
            <button key={`${w}x${h}`} className={`fmt-row ${w === width && h === height ? 'active' : ''}`} onClick={() => set({ width: w, height: h })}>
              <span className="fmt-shape" style={{ aspectRatio: `${w} / ${h}`, [w >= h ? 'width' : 'height']: 22 }} />
              <span><b>{name}</b> <span className="muted small">{w}×{h}</span><br /><span className="muted small">{desc}</span></span>
              {w === width && h === height && <Icon name="check" />}
            </button>
          ))}
          <div className="section-title">Tốc độ khung hình</div>
          <div className="seg fmt-fps">
            {[24, 25, 30, 50, 60].map((f) => <button key={f} className={f === fps ? 'active' : ''} onClick={() => set({ fps: f })}>{f}</button>)}
          </div>
          <div className="fmt-custom">
            <span className="muted small">Tuỳ chỉnh</span>
            <input key={`width${width}`} type="number" min={16} step={2} defaultValue={width} onBlur={(e) => commit('width', e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') commit('width', (e.target as HTMLInputElement).value); }} />
            ×
            <input key={`height${height}`} type="number" min={16} step={2} defaultValue={height} onBlur={(e) => commit('height', e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') commit('height', (e.target as HTMLInputElement).value); }} />
            <span className="muted small">{ratio(width, height)}</span>
          </div>
          <div className="muted small fmt-note">Vị trí chữ/logo tính theo tỉ lệ khung nên tự co giãn; ảnh/video dùng chế độ "cover" sẽ được cắt lại theo khung mới. Có thể hoàn tác bằng Ctrl+Z.</div>
        </div>
      )}
    </div>
  );
};

export const Preview: React.FC = () => {
  const project = useStore((s) => s.project);
  const openComp = useStore((s) => s.openComp);
  const hiddenTracks = useStore((s) => s.hiddenTracks);
  const playbackRate = useStore((s) => s.playbackRate);
  const ref = useRef<PlayerHandle>(null);
  const box = useRef<HTMLDivElement>(null);
  const activeProject = useStore((s) => s.activeProject);
  const [nativeFull, setFull] = useState(false);
  // iPhone Safari can't put an element in full screen (only a bare <video>): fill the window instead
  const [pseudoFull, setPseudoFull] = useState(false);
  const pseudoRef = useRef(false);
  pseudoRef.current = pseudoFull;
  const isFull = nativeFull || pseudoFull;
  const { width, height, fps } = project.settings;
  const isMain = openComp === 'Main';
  const known = openComp in components;

  const duration = isMain ? Math.max(1, Math.round(projectDuration(project) * fps)) : 150;
  const safePreview = useStore((s) => s.safePreview);
  const px = useProxies(activeProject);
  const [light, setLight] = useState(() => lsGetBool('aiv.lightPreview', remote));
  const proxies = useMemo<Record<string, string>>(() => (light && px.proxies) || {}, [light, px.proxies]);
  const inputProps = useMemo(() => {
    const zone = safePreview ? SAFE_ZONES[safePreview] : null;
    // swap heavy videos for their light copies (served from /cache/proxy); the render never sees this
    const ids = Object.keys(proxies);
    const p = ids.length ? { ...project, assets: project.assets.map((a: any) => (proxies[a.id] ? { ...a, path: proxies[a.id].replace(/^\//, '') } : a)) } : project; // eslint-disable-line @typescript-eslint/no-explicit-any
    return zone ? { project: applySafeZone(p, zone), mediaBase: '', hiddenTracks, safeGuide: zone } : { project: p, mediaBase: '', hiddenTracks };
  }, [project, hiddenTracks, safePreview, proxies]); // eslint-disable-line react-hooks/exhaustive-deps

  const make = useMemo(() => (isMain
    ? () => projectStage(inputProps)
    : () => componentStage(openComp, (componentDefaults as Record<string, any>)[openComp] || {}, { width, height, fps, durationInFrames: duration, background: '#000' })), // eslint-disable-line @typescript-eslint/no-explicit-any
  [isMain, inputProps, openComp, width, height, fps, duration]);
  // sound comes from the same (light) files as the picture; a track hidden in the timeline is silent too
  const sounds = useMemo(() => {
    if (!isMain) return [];
    const p = normalizeProject(structuredClone(inputProps.project));
    p.tracks = p.tracks.filter((t: any) => !hiddenTracks.includes(t.id)); // eslint-disable-line @typescript-eslint/no-explicit-any
    return clipSounds(p);
  }, [isMain, inputProps, hiddenTracks]);

  useEffect(() => {
    const p = ref.current;
    if (!p) return;
    player.ref = p;
    p.seekTo(Math.min(useStore.getState().frame, duration - 1));
    return () => { useStore.setState({ playing: false }); };
  }, [openComp]); // eslint-disable-line react-hooks/exhaustive-deps

  // switching project restores its playhead
  useEffect(() => { ref.current?.seekTo(Math.min(useStore.getState().frame, duration - 1)); }, [activeProject]); // eslint-disable-line react-hooks/exhaustive-deps

  // full screen = the whole preview (frame + seek bar), so playback controls stay usable
  const toggleFull = () => {
    const d = document as any; // eslint-disable-line @typescript-eslint/no-explicit-any
    const el = box.current as any; // eslint-disable-line @typescript-eslint/no-explicit-any
    if (pseudoRef.current) { setPseudoFull(false); return; }
    if (d.fullscreenElement || d.webkitFullscreenElement) {
      Promise.resolve((d.exitFullscreen || d.webkitExitFullscreen)?.call(d)).catch(() => {});
      return;
    }
    const req = el?.requestFullscreen || el?.webkitRequestFullscreen;
    if (!req) { setPseudoFull(true); return; }
    try { Promise.resolve(req.call(el)).catch(() => setPseudoFull(true)); } catch { setPseudoFull(true); }
  };
  useEffect(() => {
    const onChange = () => {
      const d = document as any; // eslint-disable-line @typescript-eslint/no-explicit-any
      setFull(!!box.current && (d.fullscreenElement || d.webkitFullscreenElement) === box.current);
    };
    const onKey = () => toggleFull();
    const onEsc = (e: KeyboardEvent) => { if (e.key === 'Escape' && pseudoRef.current) setPseudoFull(false); };
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    window.addEventListener('preview-fullscreen', onKey);
    window.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange);
      window.removeEventListener('preview-fullscreen', onKey);
      window.removeEventListener('keydown', onEsc);
    };
  }, []);

  return (
    <div className={`preview ${pseudoFull ? 'pseudo-full' : ''}`} ref={box}>
      <div className="tabbar">
        <div className="tab active"><Icon name="comp" /> {isMain ? project.name || 'Main' : openComp}</div>
        {!isMain && (
          <button className="tab-close" onClick={() => useStore.setState({ openComp: 'Main' })} title="Đóng, về timeline chính"><Icon name="x" size={12} /></button>
        )}
        <div className="spacer" />
        {isMain && px.enabled && (
          <div className="seg light-toggle" title={px.running ? `Đang tạo bản xem trước nhẹ: ${px.current} (${Math.round((px.progress || 0) * 100)}%, còn ${px.left} video)` : 'Xem trước bằng bản nhẹ (mượt trên điện thoại / mạng chậm) hoặc file gốc. Video xuất ra luôn dùng file gốc.'}>
            <button className={light ? 'active' : ''} onClick={() => { setLight(true); try { localStorage.setItem('aiv.lightPreview', '1'); } catch { /* */ } }}>
              Nhẹ{px.running ? ` ${Math.round((px.progress || 0) * 100)}%` : ''}
            </button>
            <button className={!light ? 'active' : ''} onClick={() => { setLight(false); try { localStorage.setItem('aiv.lightPreview', '0'); } catch { /* */ } }}>Gốc</button>
          </div>
        )}
        {isMain ? <FormatPicker /> : <span className="muted small">{width}×{height} · {fps}fps</span>}
      </div>
      <div className="stage">
        {isMain || known ? (
          <Player
            key={openComp}
            ref={ref}
            make={make}
            width={width}
            height={height}
            fps={fps}
            durationInFrames={duration}
            sounds={sounds}
            playbackRate={playbackRate}
            onFrame={(frame) => useStore.setState({ frame })}
            onPlaying={(playing) => useStore.setState({ playing })}
            onDoubleClick={toggleFull}
            style={{ width: '100%', height: '100%' }}
            errorFallback={(error) => <div className="player-error">Lỗi preview: {error.message}</div>}
          />
        ) : (
          <div className="player-error">Không tìm thấy component “{openComp}”</div>
        )}
        {isMain && safePreview && (
          <button className="safe-badge" title="Vùng đỏ: bị giao diện Facebook trên điện thoại che. Bấm để tắt" onClick={() => useStore.setState({ safePreview: null })}>
            Xem như {SAFE_ZONES[safePreview]?.label} ✕
          </button>
        )}
        <button className="fs-btn" onClick={toggleFull} title={isFull ? 'Thoát toàn màn hình (F / Esc)' : 'Xem toàn màn hình (F)'}>
          <Icon name={isFull ? 'fsexit' : 'fullscreen'} size={16} />
        </button>
      </div>
      {(isMain || known) && <SeekBar durationFrames={duration} />}
    </div>
  );
};
