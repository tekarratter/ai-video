// seek2mp4 in a process of its own: parts of it block while the browser loads the page, and that page comes from our
// own web server. Used from render.mjs through openFilm(); run directly it is the child side.
import path from 'node:path';
import { fork } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);

/** @returns {Promise<{ render: (job: object) => Promise<object>, close: () => Promise<void> }>} same shape as seek2mp4's createRenderer */
export async function openFilm(options, env = {}) {
  const child = fork(SELF, [], { env: { ...process.env, ...env }, stdio: ['ignore', 'ignore', 'pipe', 'ipc'], windowsHide: true });
  let log = '', id = 0, gone = null;
  const waiting = new Map();
  child.stderr.on('data', (d) => { log = (log + d).slice(-4000); if (process.env.RENDER_DEBUG) process.stderr.write(d); });
  child.on('message', (m) => {
    const w = waiting.get(m.id);
    if (!w) return;
    if (m.progress) return w.onProgress?.(...m.progress);
    waiting.delete(m.id);
    if (m.error) w.reject(new Error(m.error)); else w.resolve(m.result);
  });
  child.on('exit', (code) => {
    gone = new Error(`Bộ render dừng đột ngột (${code ?? 'bị tắt'}): ${log.trim().split('\n').pop() || 'không rõ lý do, có thể thiếu RAM'}`);
    for (const w of waiting.values()) w.reject(gone);
    waiting.clear();
  });
  const call = (type, data, onProgress) => new Promise((resolve, reject) => {
    if (gone) return reject(gone);
    waiting.set(++id, { resolve, reject, onProgress });
    child.send({ id, type, data });
  });
  const close = async () => {
    if (gone) return;
    const timer = setTimeout(() => child.kill('SIGKILL'), 10000);
    await call('close').catch(() => {});
    clearTimeout(timer);
    if (!gone) child.kill();
  };
  try { await call('open', options); } catch (e) { await close(); throw e; }
  return {
    render({ onProgress, signal, ...job }) {
      if (signal?.aborted) return Promise.reject(signal.reason);
      const stop = () => { if (!gone) child.send({ type: 'abort' }); };
      signal?.addEventListener('abort', stop, { once: true });
      return call('render', job, onProgress).finally(() => signal?.removeEventListener('abort', stop));
    },
    close,
  };
}

if (process.send && path.resolve(process.argv[1] || '') === SELF) {
  let renderer = null, ac = null;
  const quit = async () => { ac?.abort(); await renderer?.close().catch(() => {}); process.exit(0); };
  process.on('disconnect', quit); // the server stopped: don't leave a browser behind
  process.on('message', async ({ id, type, data }) => {
    const reply = (m) => { if (process.connected) process.send({ id, ...m }); };
    try {
      // `entry`/`query` are required here: without a first page seek2mp4 0.2.10's warm renderer never starts its first job
      if (type === 'open') { renderer = await (await import('seek2mp4')).createRenderer(data); reply({ result: { encoder: renderer.encoder, workers: renderer.workers } }); }
      else if (type === 'render') {
        ac = new AbortController();
        const r = await renderer.render({ ...data, signal: ac.signal, onProgress: (...progress) => reply({ progress }) });
        reply({ result: { frames: r.frames, wallMs: r.wallMs, encoder: r.encoder, workers: r.workers } });
      } else if (type === 'abort') ac?.abort();
      else if (type === 'close') { await renderer?.close().catch(() => {}); reply({ result: null }); setTimeout(() => process.exit(0), 50); }
    } catch (e) { reply({ error: e.message || String(e) }); }
  });
}
