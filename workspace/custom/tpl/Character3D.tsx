/** @jsxImportSource @motion-canvas/2d/lib */
// Stage with 3D cartoon characters: three.js draws them off screen, the scene paints the result; lip-synced to voice clips.
import * as THREE from 'three';
import { Box, Fill, Picture, collect, useClip } from '@engine';
import { SANS } from './common';
import { Figure, h, resolveLook, stateAt, type CastMember, type Voice } from './Figure3D';
export * from './Figure3D';

/* ---------------- voice → mouth ---------------- */
type Wave = { data: Float32Array; rate: number };
const waves = new Map<string, { p: Promise<unknown>; v?: Wave | null }>();
const loadWave = (url: string) => {
  let e = waves.get(url);
  if (!e) {
    const entry: { p: Promise<unknown>; v?: Wave | null } = { p: Promise.resolve() };
    entry.p = fetch(url).then((r) => r.arrayBuffer())
      .then((b) => new OfflineAudioContext(1, 1, 22050).decodeAudioData(b))
      .then((a) => { entry.v = { data: a.getChannelData(0), rate: a.sampleRate }; }, () => { entry.v = null; });
    waves.set(url, (e = entry));
  }
  return e;
};
const voicesOf = (m: CastMember): Voice[] => [...(m.voices || []), ...(m.voice ? [{ src: m.voice, start: m.voiceStart ?? 0 }] : [])].filter((v) => v?.src);
/** Mouth opening 0..1 from the loudness of the voice around time T. */
const levelAt = (vs: { url: string; start: number }[], T: number) => {
  let best = 0;
  for (const v of vs) {
    const w = waves.get(v.url)?.v;
    if (!w) continue;
    const c = (T - v.start) * w.rate, half = Math.floor(w.rate * 0.035);
    if (c < -half || c > w.data.length + half) continue;
    let sum = 0, n = 0;
    for (let i = Math.max(0, Math.floor(c) - half); i < Math.min(w.data.length, Math.floor(c) + half); i += 4) { sum += w.data[i] * w.data[i]; n++; }
    if (n) best = Math.max(best, Math.sqrt(sum / n));
  }
  return Math.max(0, Math.min(1, (best - 0.012) * 7));
};

/* ---------------- one WebGL renderer for every character on the page ---------------- */
let gl: THREE.WebGLRenderer | null = null;
/**
 * On a real GPU the scene is drawn into a multisampled target of our own and copied to the canvas. The canvas's built-in
 * antialiasing lost its depth buffer when Chromium also composites on the GPU (Linux + NVIDIA, OpenGL): outlines covered
 * the parts and characters came out black. Software WebGL (SwiftShader) keeps the built-in one: there it works, and a
 * half-float target is much slower (3 s of video: 16 s → 28 s).
 */
let ownTarget: boolean | null = null, target: THREE.WebGLRenderTarget | null = null;
const copyMat = new THREE.ShaderMaterial({
  uniforms: { map: { value: null as THREE.Texture | null } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  // the target holds linear, premultiplied colour: convert the plain colour, as the materials do when drawing to the canvas
  fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main(){ vec4 c = texture2D(map, vUv); if (c.a > 0.0) c.rgb /= c.a; c = linearToOutputTexel(c); c.rgb *= c.a; gl_FragColor = c; }',
});
const copyScene = new THREE.Scene(), copyCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
copyScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), copyMat));
function hardwareGl() {
  try {
    const c = document.createElement('canvas').getContext('webgl2'), info = c?.getExtension('WEBGL_debug_renderer_info');
    const name = c && info ? String(c.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    c?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!name && !/swiftshader|llvmpipe|softpipe|software/i.test(name);
  } catch { return false; }
}
/** Draw `scene` on the renderer's canvas. */
function paint(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera) {
  if (!ownTarget) return r.render(scene, cam);
  const s = r.getDrawingBufferSize(new THREE.Vector2());
  target ??= new THREE.WebGLRenderTarget(s.x, s.y, { samples: 4, type: r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType });
  if (target.width !== s.x || target.height !== s.y) target.setSize(s.x, s.y);
  r.setRenderTarget(target); r.render(scene, cam); r.setRenderTarget(null);
  copyMat.uniforms.map.value = target.texture;
  r.render(copyScene, copyCam);
}
function renderer(w: number, h2: number) {
  ownTarget ??= hardwareGl();
  gl ??= new THREE.WebGLRenderer({ antialias: !ownTarget, alpha: true });
  gl.toneMapping = THREE.NoToneMapping;
  const s = gl.getSize(new THREE.Vector2());
  if (s.x !== w || s.y !== h2) gl.setSize(w, h2, false);
  gl.setClearColor(0x000000, 0);
  return gl;
}
const lights = () => {
  const a = new THREE.AmbientLight('#ffffff', 1.15), b = new THREE.DirectionalLight('#ffffff', 1.9), c = new THREE.DirectionalLight('#bfdbfe', 0.8);
  b.position.set(-4, 7, 9); c.position.set(6, 2, -4);
  return [a, b, c];
};

const tagColor = (hex: string) => { const c = new THREE.Color(hex), h = { h: 0, s: 0, l: 0 }; c.getHSL(h); return h.l > 0.62 ? '#334155' : hex; };
const STAGES: Record<string, string> = {
  stage: 'radial-gradient(ellipse at 50% 35%, #fef3c7 0%, #fcd9a8 45%, #f5b382 100%)',
  sky: 'linear-gradient(180deg, #7dd3fc 0%, #bae6fd 62%, #86efac 62%, #4ade80 100%)',
  studio: 'radial-gradient(ellipse at 50% 30%, #3b3f6b 0%, #1e1b3a 60%, #0d0b1d 100%)',
  classroom: 'linear-gradient(180deg, #1f5f4a 0%, #1f5f4a 58%, #c08a5a 58%, #a0703f 100%)',
};

/**
 * Stage with one or more 3D cartoon characters. Times in `actions` / `voices` are seconds from the clip start.
 * `background`: 'none' (transparent — put it above a photo/video), 'stage' | 'sky' | 'studio' | 'classroom', a CSS colour, or an image path.
 */
export const CharacterStage = ({ cast = [], background = 'stage', names = false, camera = 'full' }: { cast?: CastMember[]; background?: string; names?: boolean; camera?: 'full' | 'close' }) => {
  const { t, width, height, u, media } = useClip();
  const fov = 22, dist = 20, viewH = 2 * dist * Math.tan(((fov / 2) * Math.PI) / 180), aspect = width / height, zoom = camera === 'close' ? 1.7 : 1;
  const bg = background === 'none' ? null : STAGES[background] ?? (/^(#|rgb|hsl|linear|radial)/.test(background) ? background : null);
  const bgImg = background !== 'none' && !STAGES[background] && !bg ? background : null;
  const voices = cast.map((m) => voicesOf(m).map((v) => ({ url: media(v.src), start: v.start || 0 })));
  const cam = new THREE.PerspectiveCamera(fov, aspect, 0.1, 100);
  cam.position.set(0, 0, dist);
  const scene = new THREE.Scene();
  const world = new THREE.Group();
  world.scale.setScalar(zoom);
  world.position.y = camera === 'close' ? -viewH * 0.55 : 0;
  scene.add(...lights(), world);
  return (
    <Fill css={{ background: bg || undefined, overflow: 'hidden' }} show={() => { for (const v of voices.flat()) { const e = loadWave(v.url); if (e.v === undefined) collect(e.p); } return true; }}>
      {bgImg ? <Picture src={media(bgImg)} css={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} /> : null}
      <Box css={{ position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' }} draw={(ctx, w, h2) => {
        const T = t(), k = Math.min(1, Math.hypot(ctx.getTransform().a, ctx.getTransform().b) || 1);
        world.clear();
        cast.forEach((m, i) => world.add(h(Figure, {
          m: { seed: i * 7 + 1, ...m }, T, unit: viewH, level: voices[i].length ? levelAt(voices[i], T) : 0, talking: !voices[i].length && stateAt(m, T).action === 'talk',
          place: (x: number) => [((x - 0.5) * viewH * aspect) / zoom, (0.5 - (m.y ?? 0.93)) * viewH, i * 0.01],
        })));
        const r = renderer(Math.max(2, Math.round(width * k)), Math.max(2, Math.round(height * k)));
        paint(r, scene, cam);
        ctx.drawImage(r.domElement, 0, 0, w, h2);
      }} />
      {names ? cast.map((m) => (m.name ? (
        <Box css={() => ({ position: 'absolute', left: `${stateAt(m, t()).x * 100}%`, top: `${(m.y ?? 0.93) * 100}%`, transform: 'translate(-50%, 18%)', background: tagColor(resolveLook(m).shirt), color: '#fff', fontFamily: SANS, fontWeight: 800, fontSize: 30 * u, padding: `${6 * u}px ${18 * u}px`, borderRadius: 999, boxShadow: '0 6px 18px rgba(0,0,0,.25)', whiteSpace: 'nowrap' })}>{m.name}</Box>
      ) : null)) : null}
    </Fill>
  );
};

/** Single 3D cartoon character — same props as one `cast` member, plus `background`. */
export const Character3D = ({ background = 'none', names, camera, ...m }: CastMember & { background?: string; names?: boolean; camera?: 'full' | 'close' }) => (
  <CharacterStage cast={[m]} background={background} names={names} camera={camera} />
);
