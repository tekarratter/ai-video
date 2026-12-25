// Renders a project from a script, without the web server: serves the project's folder and the render cache to the renderer.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { CACHE_DIR } from '../shared/store.mjs';
import { renderProject, renderTimelineStill } from '../server/render.mjs';

const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json', mp4: 'video/mp4', webm: 'video/webm', m4a: 'audio/mp4', mp3: 'audio/mpeg', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2' };

/** `root`: folder holding media/. @returns {Promise<{ video(project, opts), still(project, time, out, scale), close() }>} */
export async function openStudio(root) {
  const srv = http.createServer((req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const [base, rel] = p.startsWith('/cache/') ? [CACHE_DIR, p.slice(7)] : [root, p.replace(/^\/p\//, '')];
    const f = path.resolve(base, rel);
    const st = f.startsWith(base + path.sep) && fs.statSync(f, { throwIfNoEntry: false });
    if (!st || !st.isFile()) { res.writeHead(404); return res.end(); }
    const head = { 'content-type': TYPES[path.extname(f).slice(1)] || 'application/octet-stream', 'accept-ranges': 'bytes' };
    const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range || '');
    const a = m ? +m[1] : 0, b = m && m[2] ? Math.min(+m[2], st.size - 1) : st.size - 1;
    res.writeHead(m ? 206 : 200, { ...head, 'content-length': b - a + 1, ...(m && { 'content-range': `bytes ${a}-${b}/${st.size}` }) });
    fs.createReadStream(f, { start: a, end: b }).pipe(res);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const mediaBase = `http://127.0.0.1:${srv.address().port}/p`;
  return {
    video: (project, opts = {}) => renderProject({ project, projectDir: root, mediaBase, ...opts }),
    still: (project, time, out, scale = 1) => renderTimelineStill({ project, root, mediaBase, time, out, scale }),
    close: () => srv.close(),
  };
}
