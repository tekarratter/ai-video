import React, { useEffect, useMemo, useState } from 'react';
import { api } from './Account';
import { Icon } from './Icon';
import { openArticle } from './ArticleDialog';
import { openDub } from './DubDialog';
import { openClone } from './CloneDialog';
import { TemplateCard, TemplateDialog, showEditor, useDemos, useUserTemplates } from './Home';
import { CATEGORIES, STYLE_CATEGORIES, TEMPLATES, fromStyle, type FilmStyle, type Template } from '../templates';
import STYLES_VI from '../styles-vi.json';

/* eslint-disable @typescript-eslint/no-explicit-any */

type Tab = 'builtin' | 'styles' | 'mine';
type StylesState = { ready: boolean; lemo?: boolean; syncing: boolean; error: string; gallery?: string; styles: FilmStyle[] };
export type StyleSource = 'own' | 'lemo';
export const STYLE_SOURCES: [StyleSource, string][] = [['own', 'Bộ của Studio'], ['lemo', 'Lemo-Opuscar']];

const VI = STYLES_VI as Record<string, FilmStyle['vi']>;
const RATIOS: [string, string][] = [['all', 'Mọi khung'], ['1080x1920', 'Dọc 9:16'], ['1920x1080', 'Ngang 16:9'], ['1080x1080', 'Vuông 1:1']];
export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

/** Film styles: the studio's own library, plus Lemo-Opuscar once `sync` has downloaded it. */
export function useStyles() {
  const [st, setSt] = useState<StylesState>({ ready: false, syncing: true, error: '', styles: [] });
  useEffect(() => {
    const load = () => api('/api/styles').then((r) => setSt({ ...r, styles: r.styles.map((s: FilmStyle) => ({ ...s, vi: s.vi || VI[s.slug] })) })).catch((e) => setSt((o) => ({ ...o, syncing: false, error: e.message })));
    load();
    window.addEventListener('styles-changed', load);
    return () => window.removeEventListener('styles-changed', load);
  }, []);
  const sync = async () => {
    setSt((o) => ({ ...o, syncing: true, error: '' }));
    try { const r = await api('/api/styles/sync', 'POST'); setSt({ ...r, styles: r.styles.map((s: FilmStyle) => ({ ...s, vi: s.vi || VI[s.slug] })) }); } catch (e: any) { setSt((o) => ({ ...o, syncing: false, error: e.message })); }
  };
  return { ...st, sync };
}

/** Full-page template picker: built-in templates, the film-style library, and the user's own templates. */
export const TemplatesPage: React.FC<{ tab?: Tab }> = ({ tab: initialTab }) => {
  const [tab, setTab] = useState<Tab>(initialTab || 'builtin');
  const [cat, setCat] = useState('all');
  const [src, setSrc] = useState<StyleSource>('own');
  const [ratio, setRatio] = useState('all');
  const [q, setQ] = useState('');
  const [pick, setPick] = useState<Template | null>(null);
  const demos = useDemos();
  const mine = useUserTemplates();
  const lib = useStyles();
  useEffect(() => { if (initialTab) setTab(initialTab); }, [initialTab]);
  useEffect(() => { setCat('all'); }, [tab, src]);

  const shown = useMemo(() => lib.styles.filter((s) => (s.source || 'lemo') === src), [lib.styles, src]);
  const styleTpls = useMemo(() => shown.map(fromStyle), [shown]);
  const needLemo = tab === 'styles' && src === 'lemo' && !lib.lemo;
  const base = tab === 'builtin' ? TEMPLATES : tab === 'styles' ? styleTpls : mine;
  const cats: [string, string, string][] = tab === 'builtin'
    ? CATEGORIES.filter(([k]) => k !== 'mine' && (k === 'all' || TEMPLATES.some((t) => t.cat === k)))
    : tab === 'styles'
      ? [['all', 'Tất cả', '🔥'], ...Object.entries(STYLE_CATEGORIES).filter(([k]) => shown.some((s) => s.category === k)).map(([k, [l, ic]]) => [k, `${l} · ${shown.filter((s) => s.category === k).length}`, ic] as [string, string, string])]
      : [];
  const ql = fold(q.trim());
  const list = base.filter((t) => (cat === 'all' || t.cat === cat)
    && (tab === 'styles' || ratio === 'all' || t.sizes.includes(ratio))
    && (!ql || fold(`${t.name} ${t.desc} ${t.style ? `${t.style.en} ${t.style.cn} ${t.style.slug} ${t.style.uses.join(' ')} ${(t.style.vi?.uses || []).join(' ')}` : ''}`).includes(ql)));

  const choose = (t: Template) => {
    if (t.dialog === 'article' || t.dialog === 'document') { openArticle({ newProject: true, mode: t.dialog === 'document' ? 'doc' : 'link' }); return; }
    if (t.dialog === 'dub') { showEditor(); openDub(); return; }
    setPick(t);
  };
  const back = () => window.dispatchEvent(new Event('show-home'));

  return (
    <div className="home tpl-page">
      <div className="home-inner">
        <div className="home-hero">
          <button className="btn ghost" onClick={back}>← Trang chủ</button>
          <div>
            <div className="muted">Chọn kiểu video, điền nội dung — Claude dựng phần còn lại</div>
            <h1>Chọn template</h1>
          </div>
          <div className="spacer" />
          <input className="search tpl-search" placeholder={tab === 'styles' ? 'Tìm phong cách: neon, bản đồ, bảng phấn, áp phích…' : 'Tìm template…'} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>

        <div className="tpl-tabs">
          <button className={tab === 'builtin' ? 'active' : ''} onClick={() => setTab('builtin')}>⚡ Template dựng sẵn <span>{TEMPLATES.length}</span></button>
          <button className={tab === 'styles' ? 'active' : ''} onClick={() => setTab('styles')}>🎞️ Phong cách phim <span>{lib.styles.length || '…'}</span></button>
          <button className={tab === 'mine' ? 'active' : ''} onClick={() => setTab('mine')}>⭐ Mẫu của tôi <span>{mine.length}</span></button>
        </div>

        {tab === 'styles' && (
          <div className="tpl-intro">
            <div>
              <div className="chip-row" style={{ marginBottom: 8 }}>
                {STYLE_SOURCES.map(([k, l]) => <button key={k} className={`chip ${src === k ? 'active' : ''}`} onClick={() => setSrc(k)}>{l} · {lib.styles.filter((s) => (s.source || 'lemo') === k).length || (k === 'lemo' ? 'chưa tải' : 0)}</button>)}
              </div>
              {src === 'own'
                ? <><b>Bộ phong cách của Studio</b> — viết riêng cho app này, giấy phép Apache-2.0: <b>dùng thương mại được</b>, không cần ghi công. Mỗi phong cách có bảng màu, chữ, bố cục, chuyển động, nhịp dựng và âm thanh. Bạn chọn phong cách và đưa câu chuyện của mình; Claude viết kịch bản và dựng theo đúng phong cách đó.</>
                : <><b>Thư viện Lemo-Opuscar</b> (bên ngoài, tải thêm) — mỗi phong cách có phim mẫu và một bản <code>STYLE.md</code>. Video bạn làm ra là của bạn, kể cả video thương mại; riêng bản mô tả là CC BY-NC 4.0, xem thông báo giấy phép khi chọn.</>}
            </div>
            {src === 'lemo' && (
              <div className="row gap">
                {lib.gallery && <a className="link-btn" href={lib.gallery} target="_blank" rel="noreferrer">Xem gallery gốc ↗</a>}
                <button className="btn small" disabled={lib.syncing} onClick={lib.sync} title="Tải phiên bản mới nhất của Lemo-Opuscar"><Icon name="refresh" /> {lib.syncing ? 'Đang tải…' : lib.lemo ? 'Cập nhật' : 'Tải thư viện'}</button>
              </div>
            )}
          </div>
        )}

        <div className="chip-row">
          {cats.map(([k, label, ic]) => <button key={k} className={`chip ${cat === k ? 'active' : ''}`} onClick={() => setCat(k)}>{ic} {label}</button>)}
          {tab !== 'styles' && <>
            {!!cats.length && <span className="chip-sep" />}
            {RATIOS.map(([k, label]) => <button key={k} className={`chip ${ratio === k ? 'active' : ''}`} onClick={() => setRatio(k)}>{label}</button>)}
          </>}
        </div>

        {needLemo && (
          <div className="tpl-empty">
            {lib.syncing ? <><span className="spinner" /> Đang tải Lemo-Opuscar lần đầu (~70 MB, chỉ STYLE.md và ảnh poster)…</>
              : lib.error ? <><span className="error">Không tải được thư viện: {lib.error}</span> <button className="btn small" onClick={lib.sync}>Thử lại</button></>
                : <button className="btn primary" onClick={lib.sync}>Tải thư viện Lemo-Opuscar</button>}
          </div>
        )}
        {tab === 'styles' && src === 'lemo' && lib.lemo && lib.error && <div className="error small">Cập nhật lỗi: {lib.error} (vẫn dùng bản đã tải)</div>}

        <div className="tpl-grid">
          {list.map((t) => <TemplateCard key={t.id} t={t} demo={demos[t.id]} onPick={choose} />)}
          {tab === 'mine' && (
            <button className="tpl-card tpl-new" onClick={() => openClone()}>
              <div className="tpl-thumb"><div className="tpl-thumb-empty">🎬</div></div>
              <div className="tpl-meta"><b>+ Template mới từ video</b><span className="muted small">Tải video bạn muốn học theo; máy phân tích cảnh, lời, nhịp và lưu thành template.</span></div>
            </button>
          )}
          {!list.length && tab !== 'mine' && !needLemo && <div className="muted">Không có template phù hợp.</div>}
        </div>
      </div>
      {pick && <TemplateDialog t={pick} demo={demos[pick.id]} onClose={() => setPick(null)} />}
    </div>
  );
};
