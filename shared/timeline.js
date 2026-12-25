// Shared timeline model: used by the web editor, the Motion Canvas engine, the renderer and the CLI tools.
// All times in project.json are in SECONDS. The engine converts to frames.

export const TRANSITIONS = ['none', 'fade', 'slide', 'wipe', 'flip', 'clock-wipe'];
export const TEXT_ANIMATIONS = ['none', 'fade', 'slide-up', 'slide-down', 'slide-left', 'slide-right', 'scale', 'typewriter', 'blur',
  'zoom-in', 'zoom-out', 'pop', 'bounce', 'drop', 'rotate', 'flip', 'wipe', 'wipe-up'];
/** Continuous emphasis while a clip is on screen (`animation.loop`, strength `animation.loopStrength`). */
export const LOOP_ANIMATIONS = ['none', 'pulse', 'heartbeat', 'float', 'shake', 'wiggle', 'spin', 'zoom'];
/** Image `kenBurns.preset` (strength `kenBurns.amount`, default 0.15). */
export const KEN_BURNS_PRESETS = ['', 'zoom-in', 'zoom-out', 'pan-left', 'pan-right', 'pan-up', 'pan-down', 'zoom-in-left', 'zoom-in-right'];

export function newId(prefix = 'c') {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

export function emptyProject(name = 'Untitled') {
  return normalizeProject({
    version: 1,
    name,
    settings: { width: 1920, height: 1080, fps: 30, background: '#000000' },
    assets: [],
    tracks: [
      { id: 'main', name: 'Main', type: 'sequence', clips: [] },
      { id: 'overlay', name: 'Text & Overlay', type: 'overlay', clips: [] },
      { id: 'music', name: 'Music', type: 'audio', clips: [] },
    ],
    subtitles: { enabled: true, cues: [], style: {} },
  });
}

export function normalizeProject(p) {
  p = p && typeof p === 'object' ? p : {};
  p.version ??= 1;
  p.name ??= 'Untitled';
  p.settings = { width: 1920, height: 1080, fps: 30, background: '#000000', ...(p.settings || {}) };
  p.assets = Array.isArray(p.assets) ? p.assets : [];
  p.tracks = Array.isArray(p.tracks) ? p.tracks : [];
  for (const t of p.tracks) {
    t.id ??= newId('t');
    t.name ??= t.id;
    t.type ??= 'overlay';
    t.clips = Array.isArray(t.clips) ? t.clips : [];
    for (const c of t.clips) c.id ??= newId();
  }
  p.subtitles = { enabled: true, cues: [], ...(p.subtitles || {}) };
  p.subtitles.style = {
    fontSize: 48, color: '#ffffff', background: 'rgba(0,0,0,0.55)', position: 0.88,
    fontFamily: 'Inter, Arial, sans-serif', fontWeight: 700, maxWidth: 0.8,
    ...(p.subtitles.style || {}),
  };
  if (p.logo) p.logo = { ...LOGO_DEFAULTS, ...p.logo };
  return p;
}

/** Watermark/logo shown over the whole video. `size` = logo width as a fraction of the shorter frame side. */
export const LOGO_POSITIONS = ['top-left', 'top-center', 'top-right', 'bottom-left', 'bottom-center', 'bottom-right'];
export const LOGO_DEFAULTS = { enabled: true, assetId: null, position: 'top-right', size: 0.18, margin: 0.04, opacity: 0.9 };

/**
 * Areas of a vertical video that a platform's mobile player covers with its own UI, as fractions of
 * the frame (top: header icons, bottom: caption/name/comment bar, right: like/share column, plus the
 * side crop when a 9:16 video fills a taller phone screen).
 */
export const SAFE_ZONES = {
  facebook: { label: 'Facebook di động', top: 0.12, bottom: 0.25, left: 0.06, right: 0.12 },
};

/**
 * Copy of `project` with small overlays (logo, image/video/text boxes, subtitles) pulled inside the
 * safe area of `zone`. Full-frame clips and the main sequence are left alone.
 */
export function applySafeZone(project, zone) {
  const p = normalizeProject(structuredClone(project));
  if (!zone) return p;
  const x0 = zone.left, x1 = 1 - zone.right, y0 = zone.top, y1 = 1 - zone.bottom;
  const fit = (c, lo, hi, size) => {
    if (size >= hi - lo) return (lo + hi) / 2;
    return Math.min(hi - size / 2, Math.max(lo + size / 2, c));
  };
  for (const t of p.tracks) {
    if (t.type !== 'overlay') continue;
    for (const c of t.clips || []) {
      if (c.kind === 'text') {
        // anchor point only (text size unknown): keep it off the covered bands
        c.y = fit(c.y ?? 0.5, y0 + 0.04, y1 - 0.04, 0);
        if (c.width) c.x = fit(c.x ?? 0.5, x0, x1, c.width);
        continue;
      }
      const w = c.width ?? 1, h = c.height ?? 1;
      if (w >= 0.95 && h >= 0.95) continue; // full-frame overlay
      let s = 1; // shrink boxes that don't fit at all
      if (w > x1 - x0) s = Math.min(s, (x1 - x0) / w);
      if (h > y1 - y0) s = Math.min(s, (y1 - y0) / h);
      if (s < 1) { c.width = w * s; c.height = h * s; }
      c.x = fit(c.x ?? 0.5, x0, x1, c.width ?? 1);
      c.y = fit(c.y ?? 0.5, y0, y1, c.height ?? 1);
    }
  }
  if (p.logo) p.logo = { ...p.logo, safe: { top: zone.top, bottom: zone.bottom, left: zone.left, right: zone.right } };
  if (p.subtitles?.style) p.subtitles.style.position = Math.min(y1 - 0.04, Math.max(y0 + 0.04, p.subtitles.style.position ?? 0.85));
  return p;
}

export function assetById(project, id) {
  return project.assets.find((a) => a.id === id);
}

/** Duration (seconds) a clip occupies on the timeline (before transition overlap). */
export function clipDuration(clip, project) {
  if (clip.kind === 'video' || clip.kind === 'audio' || (clip.kind === undefined && clip.assetId)) {
    const asset = project && clip.assetId ? assetById(project, clip.assetId) : null;
    const inn = clip.in ?? 0;
    const out = clip.out ?? asset?.duration ?? inn + (clip.duration ?? 5);
    const speed = clip.speed || 1;
    return Math.max(0.04, (out - inn) / speed);
  }
  return Math.max(0.04, clip.duration ?? 5);
}

/**
 * Layout of a 'sequence' track: clips play back-to-back, transitions overlap neighbours.
 * clip.transition = { type, duration } describes the transition INTO THE NEXT clip.
 */
export function sequenceLayout(track, project) {
  const out = [];
  let t = 0;
  track.clips.forEach((clip, i) => {
    const duration = clipDuration(clip, project);
    const next = track.clips[i + 1];
    let trans = 0;
    if (next && clip.transition && clip.transition.type && clip.transition.type !== 'none') {
      const nextDur = clipDuration(next, project);
      trans = Math.max(0, Math.min(clip.transition.duration ?? 0.5, duration * 0.9, nextDur * 0.9));
    }
    out.push({ clip, start: t, end: t + duration, duration, transition: trans });
    t += duration - trans;
  });
  return out;
}

/** Start/end of every clip on every track (seconds). */
export function layoutTrack(track, project) {
  if (track.type === 'sequence') return sequenceLayout(track, project);
  return track.clips.map((clip) => {
    const start = clip.start ?? 0;
    const duration = clipDuration(clip, project);
    return { clip, start, end: start + duration, duration, transition: 0 };
  });
}

export function projectDuration(project) {
  let end = 0;
  for (const track of project.tracks) {
    for (const l of layoutTrack(track, project)) end = Math.max(end, l.end);
  }
  for (const c of project.subtitles?.cues || []) end = Math.max(end, c.end);
  return Math.max(end, 1);
}

/**
 * Everything audible, in timeline seconds: audio clips, the sound of video clips and of components that play a video
 * with sound (BlurFrame). The preview player and the export mix (server/audio.mjs) both use this list.
 * @returns {{ id: string, path: string, start: number, duration: number, in: number, speed: number, volume: number, fadeIn: number, fadeOut: number }[]}
 */
export function clipSounds(project) {
  const fps = project.settings?.fps || 30, q = (t) => Math.round(t * fps) / fps;
  const out = [];
  for (const track of project.tracks) {
    if (track.hidden || track.muted) continue;
    for (const l of layoutTrack(track, project)) {
      const c = l.clip, a = c.assetId ? assetById(project, c.assetId) : null;
      const base = { id: c.id, start: q(l.start), duration: Math.max(1 / fps, q(l.duration)), in: q(c.in ?? 0), speed: c.speed || 1, volume: c.volume ?? 1, fadeIn: 0, fadeOut: 0 };
      if (track.type === 'audio') {
        if (a) out.push({ ...base, path: a.path, volume: base.volume * (track.volume ?? 1), fadeIn: c.fadeIn ?? 0, fadeOut: c.fadeOut ?? 0 });
      } else if (c.kind === 'component') {
        const p = c.props || {};
        if (c.component === 'BlurFrame' && p.video) out.push({ ...base, path: String(p.video).replace(/^\//, ''), in: Number(p.start) || 0, speed: 1, volume: p.volume ?? 1 });
      } else if (a?.type === 'video' && a.hasAudio !== false && !['text', 'solid', 'image'].includes(c.kind)) out.push({ ...base, path: a.path });
    }
  }
  return out.filter((x) => x.volume > 0);
}

export function findClip(project, clipId) {
  for (const track of project.tracks) {
    const idx = track.clips.findIndex((c) => c.id === clipId);
    if (idx >= 0) return { track, clip: track.clips[idx], index: idx };
  }
  return null;
}

/** Map a time in an asset's source media to timeline time (first match), or null if cut out. */
export function sourceToTimeline(project, assetId, t) {
  for (const track of project.tracks) {
    for (const l of layoutTrack(track, project)) {
      const c = l.clip;
      if (c.assetId !== assetId) continue;
      const inn = c.in ?? 0;
      const out = c.out ?? inn + l.duration * (c.speed || 1);
      if (t >= inn && t < out) return l.start + (t - inn) / (c.speed || 1);
    }
  }
  return null;
}

/** Split a clip at timeline time `t`. Returns the new right-hand clip, or null. */
export function splitClip(project, clipId, t) {
  const found = findClip(project, clipId);
  if (!found) return null;
  const { track, clip, index } = found;
  const l = layoutTrack(track, project).find((x) => x.clip === clip);
  if (!l || t <= l.start + 0.05 || t >= l.end - 0.05) return null;
  const local = t - l.start;
  const right = structuredClone(clip);
  right.id = newId();
  if (clip.assetId && (clip.kind === 'video' || clip.kind === 'audio' || track.type === 'audio')) {
    const speed = clip.speed || 1;
    const cut = (clip.in ?? 0) + local * speed;
    const asset = assetById(project, clip.assetId);
    right.in = cut;
    right.out = clip.out ?? asset?.duration;
    clip.out = cut;
  } else {
    right.duration = l.duration - local;
    clip.duration = local;
  }
  if (track.type !== 'sequence') right.start = t;
  else delete clip.transition;
  track.clips.splice(index + 1, 0, right);
  return right;
}

export function fmtTime(sec, fps = 30) {
  sec = Math.max(0, sec);
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const f = Math.floor((sec % 1) * fps);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(f).padStart(2, '0')}`;
}

/**
 * Put an audio asset on an audio track (created when missing) at `start`.
 * Music is trimmed to the end of the video and faded out; voice-over is kept whole.
 */
export function addAudioClip(project, asset, { trackId, trackName, start = 0, volume = 1, fadeIn = 0, fadeOut = 0, fitToVideo = false } = {}) {
  let track = project.tracks.find((t) => t.id === trackId);
  if (!track) {
    track = { id: trackId || newId('t'), name: trackName || 'Audio', type: 'audio', clips: [] };
    project.tracks.push(track);
  }
  let out = asset.duration;
  if (fitToVideo) {
    const videoEnd = projectDuration(project);
    if (videoEnd > start + 1) out = Math.min(out, videoEnd - start);
  }
  const clip = { id: newId(), name: asset.name, assetId: asset.id, start: Math.max(0, start), in: 0, out, volume };
  if (fadeIn) clip.fadeIn = fadeIn;
  if (fadeOut) clip.fadeOut = fadeOut;
  track.clips.push(clip);
  return clip;
}

/** Attribution lines for every licensed asset (e.g. CC BY music) used on the timeline — for video descriptions. */
export function creditsFor(project) {
  const used = new Set(project.tracks.flatMap((tr) => tr.clips.map((c) => c.assetId)).filter(Boolean));
  return [...new Set(project.assets.filter((a) => a.attribution && used.has(a.id)).map((a) => a.attribution))];
}
