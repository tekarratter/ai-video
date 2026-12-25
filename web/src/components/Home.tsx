import React, { useEffect, useMemo, useRef, useState } from 'react';
import { components, componentDefaults } from '@custom';
import { ComponentTile } from './Player';
import { flushSave, rememberProject, useStore } from '../store';
import { api } from './Account';
import { StyleLicense } from './StyleLicense';
import { Icon } from './Icon';
import { VoicePicker, useVoices } from './AudioLibrary';
import { askClaude } from './ChatPanel';
import { openArticle } from './ArticleDialog';
import { openDub } from './DubDialog';
import { openProjects } from './Projects';
import { uploadFiles } from './LeftPanel';
import { SIZE_LABEL, TEMPLATES, fromUserTemplate, type Field, type Template, type UserTemplate } from '../templates';
import { openClone, templatesChanged } from './CloneDialog';

/* eslint-disable @typescript-eslint/no-explicit-any */

export const showHome = () => window.dispatchEvent(new Event('show-home'));
export const showEditor = () => window.dispatchEvent(new Event('show-editor'));
export const showTemplates = (tab?: 'builtin' | 'styles' | 'mine') => window.dispatchEvent(new CustomEvent('show-templates', { detail: tab }));

const dims = (s: string) => s.split('x').map(Number) as [number, number];

/** Demo videos built by tools/demos/build.mjs (web/public/demos/<id>.mp4 + .jpg, index.json). */
type DemoInfo = { name: string; duration: number; size: string; video: boolean };
let demosCache: Promise<Record<string, DemoInfo>> | null = null;
export function useDemos() {
  const [demos, setDemos] = useState<Record<string, DemoInfo>>({});
  useEffect(() => {
    demosCache ??= fetch('/demos/index.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
    demosCache.then(setDemos);
  }, []);
  return demos;
}

/** Templates the user made from reference videos (GET /api/templates), refreshed on 'templates-changed'. */
export function useUserTemplates() {
  const [list, setList] = useState<Template[]>([]);
  useEffect(() => {
    const load = () => api('/api/templates').then((r) => setList((r.templates as UserTemplate[]).map(fromUserTemplate))).catch(() => {});
    load();
    window.addEventListener('templates-changed', load);
    return () => window.removeEventListener('templates-changed', load);
  }, []);
  return list;
}

const ratioLabel = (size: string) => (size === '1080x1920' ? '9:16' : size === '1080x1080' ? '1:1' : size === '1920x1080' ? '16:9' : size.replace('x', '×'));

/** Demo video of a template: poster, plays muted on hover (card) or with sound + controls (dialog). */
const DemoVideo: React.FC<{ id: string; info: DemoInfo; play: boolean; controls?: boolean }> = ({ id, info, play, controls }) => {
  const [w, h] = dims(info.size);
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || controls) return;
    if (play) { v.currentTime = 0; v.play().catch(() => {}); } else v.pause();
  }, [play, controls]);
  return (
    <video ref={ref} className="demo-video" src={`/demos/${id}.mp4`} poster={`/demos/${id}.jpg`} muted={!controls} loop playsInline preload={controls ? 'auto' : 'none'}
      controls={controls} autoPlay={controls} style={{ aspectRatio: `${w} / ${h}` }} />
  );
};

const timeAgo = (t?: number) => {
  if (!t) return '';
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'vừa xong' : m < 60 ? `${m} phút trước` : m < 1440 ? `${Math.round(m / 60)} giờ trước` : new Date(t).toLocaleDateString('vi-VN');
};

/** Live preview of a template: its motion component with sample props (plays on hover). */
const TemplatePreview: React.FC<{ t: Template; play: boolean }> = ({ t, play }) => {
  const [w, h] = dims(t.sizes[0]);
  const empty = () => <div className="tpl-thumb-empty">{t.icon}</div>;
  if (!components[t.preview.component]) return empty();
  const props = { ...(componentDefaults[t.preview.component] || {}), ...(t.preview.props || {}) };
  return <ComponentTile component={t.preview.component} props={props} width={w} height={h} durationInFrames={180} background={t.preview.bg} frame={t.preview.frame ?? 60} play={play} style={{ height: '100%', aspectRatio: `${w} / ${h}` }} errorFallback={empty} />;
};

/** Library style card: poster, the demo film plays muted on hover. */
const StyleThumb: React.FC<{ t: Template; play: boolean }> = ({ t, play }) => {
  const s = t.style!;
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (play) { v.currentTime = Math.min(12, (s.dur || 20) / 3); v.play().catch(() => {}); } else v.pause();
  }, [play, s.dur]);
  return (
    <>
      {s.poster ? <img className="tpl-poster cover" src={s.poster} alt="" loading="lazy" /> : <div className="tpl-thumb-empty">{t.icon}</div>}
      {play && s.video && <video ref={ref} className="tpl-poster cover style-hover" src={s.video} muted loop playsInline preload="none" />}
      {s.imageGen && <span className="tpl-hot gen" title="Cần công cụ tạo ảnh AI (Codex CLI…) để vẽ">✦ Ảnh AI</span>}
      <span className="tpl-demo">{s.num ? `#${s.num} · ` : ''}{s.en}</span>
      {!!s.dur && <span className="tpl-size">phim mẫu {Math.round(s.dur)}s</span>}
    </>
  );
};

export const TemplateCard: React.FC<{ t: Template; demo?: DemoInfo; onPick: (t: Template) => void }> = ({ t, demo, onPick }) => {
  const [hover, setHover] = useState(false);
  const size = demo?.size || t.sizes[0];
  if (t.style) return (
    <button className="tpl-card" onClick={() => onPick(t)} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div className="tpl-thumb"><StyleThumb t={t} play={hover} /></div>
      <div className="tpl-meta"><b>{t.name}</b><span className="muted small">{t.desc}</span></div>
    </button>
  );
  return (
    <button className="tpl-card" onClick={() => onPick(t)} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div className="tpl-thumb">
        {(demo?.video || t.user) && <div className="tpl-thumb-bg" style={{ backgroundImage: `url(${t.user ? t.user.poster : `/demos/${t.id}.jpg`})` }} />}
        {t.user ? <img className="tpl-poster" src={t.user.poster} alt="" loading="lazy" /> : demo?.video ? <DemoVideo id={t.id} info={demo} play={hover} /> : <TemplatePreview t={t} play={hover} />}
        {t.hot && <span className="tpl-hot">HOT</span>}
        {demo?.video && <span className="tpl-demo">▶ Video mẫu</span>}
        {t.user && <span className="tpl-demo">⭐ {t.user.beats} nhịp · {t.user.shots} cảnh</span>}
        <span className="tpl-size">{ratioLabel(size)}{demo ? ` · ${Math.round(demo.duration)}s` : t.user ? ` · ${Math.round(t.user.duration)}s` : ''}</span>
      </div>
      <div className="tpl-meta">
        <b>{t.icon} {t.name}</b>
        <span className="muted small">{t.desc}</span>
      </div>
    </button>
  );
};

/** Home: quick create, recent projects, template gallery. */
export const Home: React.FC = () => {
  const projects = useStore((s) => s.projects);
  const active = useStore((s) => s.activeProject);
  const [pick, setPick] = useState<Template | null>(null);
  const demos = useDemos();
  const mine = useUserTemplates();
  useEffect(() => { api('/api/projects').then((r) => useStore.setState({ projects: r.projects, activeProject: r.active })).catch(() => {}); }, []);

  const choose = (t: Template) => {
    if (t.dialog === 'article' || t.dialog === 'document') { openArticle({ newProject: true, mode: t.dialog === 'document' ? 'doc' : 'link' }); return; }
    if (t.dialog === 'dub') { showEditor(); openDub(); return; }
    setPick(t);
  };
  const open = async (id: string) => {
    if (id !== active) { await flushSave(); rememberProject(); await api(`/api/projects/${id}/open`, 'POST').catch((e) => useStore.getState().toast(e.message, 'error')); }
    showEditor();
  };
  const recent = [...projects].sort((a: any, b: any) => (b.updatedAt || 0) - (a.updatedAt || 0)).slice(0, 8);

  return (
    <div className="home">
      <div className="home-inner">
        <div className="home-hero">
          <div>
            <div className="muted">Tạo video từ ý tưởng</div>
            <h1>Bắt đầu nào</h1>
          </div>
          <div className="spacer" />
          {active && <button className="btn" onClick={showEditor}><Icon name="film" /> Về dự án đang mở</button>}
        </div>

        <div className="quick-grid">
          <button className="quick-card primary" onClick={() => { showEditor(); openProjects(); }}>
            <span className="quick-icon"><Icon name="plus" size={22} /></span>
            <b>Dự án trống</b><span>Tự dựng với timeline, Claude hỗ trợ</span>
          </button>
          <button className="quick-card" onClick={() => openArticle({ newProject: true })}>
            <span className="quick-icon">📝</span>
            <b>Từ link bài viết</b><span>Báo, blog, diễn đàn → video có giọng đọc</span>
          </button>
          <button className="quick-card" onClick={() => openArticle({ newProject: true, mode: 'doc' })}>
            <span className="quick-icon">📄</span>
            <b>Từ Word / PDF</b><span>Tài liệu → video giảng giải có hoạt ảnh</span>
          </button>
          <button className="quick-card" onClick={() => { showEditor(); openDub(); }}>
            <span className="quick-icon">🎧</span>
            <b>Thuyết minh video</b><span>Dịch & lồng tiếng Việt / Anh</span>
          </button>
          <button className="quick-card" onClick={() => openClone()}>
            <span className="quick-icon">🎬</span>
            <b>Clone video mẫu</b><span>Tải video lên → phân tích luồng → template mới</span>
          </button>
          <button className="quick-card hot" onClick={() => showTemplates()}>
            <span className="quick-icon">⚡</span>
            <b>Chọn template</b><span>{TEMPLATES.length} kiểu dựng sẵn + ~100 phong cách phim{mine.length ? ` + ${mine.length} của bạn` : ''}</span>
          </button>
        </div>

        {!!recent.length && (
          <>
            <div className="home-section"><b>Dự án gần đây</b><div className="spacer" /><button className="link-btn" onClick={() => { showEditor(); openProjects(); }}>Xem tất cả</button></div>
            <div className="recent-grid">
              {recent.map((p: any) => (
                <button key={p.id} className={`recent-card ${p.id === active ? 'active' : ''}`} onClick={() => open(p.id)}>
                  <div className="recent-thumb">
                    {p.thumb ? <img src={p.thumb} alt="" loading="lazy" /> : <Icon name="film" size={28} />}
                    <span className="tpl-size">{Math.round(p.duration || 0)}s</span>
                    {p.id === active && <span className="tpl-hot open">Đang mở</span>}
                  </div>
                  <b>{p.name}</b>
                  <span className="muted small">{p.width}×{p.height} · {timeAgo(p.updatedAt)}</span>
                </button>
              ))}
            </div>
          </>
        )}

        <div className="home-section"><b>Template nổi bật</b><div className="spacer" />
          <button className="link-btn" onClick={() => showTemplates('styles')}>🎞️ Phong cách phim</button>
          <button className="link-btn" onClick={() => showTemplates()}>Xem tất cả template →</button>
        </div>
        <div className="tpl-grid">
          {[...mine.slice(0, 2), ...TEMPLATES.filter((t) => t.hot)].slice(0, 8).map((t) => <TemplateCard key={t.id} t={t} demo={demos[t.id]} onPick={choose} />)}
        </div>
        <button className="btn home-more" onClick={() => showTemplates()}><Icon name="layers" /> Mở trang chọn template</button>
      </div>
      {pick && <TemplateDialog t={pick} demo={demos[pick.id]} onClose={() => setPick(null)} />}
    </div>
  );
};

const lsGet = (k: string, d: string) => { try { return localStorage.getItem(k) || d; } catch { return d; } };
const lsSet = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* storage off */ } };
const SOURCE_LABEL = { link: 'Link', text: 'Văn bản', topic: 'Chủ đề' } as const;

/** Form for one template: creates the project, uploads the files, then hands Claude the brief. */
export const TemplateDialog: React.FC<{ t: Template; demo?: DemoInfo; onClose: () => void }> = ({ t, demo, onClose }) => {
  const { voices } = useVoices();
  const [vals, setVals] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, File[]>>({});
  const srcField = t.fields.find((f) => f.type === 'source') as Extract<Field, { type: 'source' }> | undefined;
  const [mode, setMode] = useState<'link' | 'text' | 'topic'>(srcField?.modes[0] || 'topic');
  const [lang, setLang] = useState<'vi' | 'en'>(() => (lsGet('aiv.tpl.lang', 'vi') === 'en' ? 'en' : 'vi'));
  const [voice, setVoice] = useState(() => lsGet('aiv.tpl.voice', 'vi:Mai Anh'));
  const [voice2, setVoice2] = useState(() => lsGet('aiv.tpl.voice2', 'vi:Thiện Minh'));
  const [size, setSize] = useState(t.sizes[0]);
  const [length, setLength] = useState(t.length?.[0]?.[0] || '');
  const [name, setName] = useState('');
  const [newProject, setNewProject] = useState(true);
  const [subs, setSubs] = useState(true);
  const [music, setMusic] = useState(true);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const set = (k: string, v: string) => setVals((o) => ({ ...o, [k]: v }));

  const list = voices.filter((v) => v.lang === lang);
  useEffect(() => {
    if (!list.length) return;
    if (!list.some((v) => v.id === voice)) setVoice((list.find((v) => v.featured) || list[0]).id);
    if (!list.some((v) => v.id === voice2)) setVoice2((list.filter((v) => v.featured)[1] || list[1] || list[0]).id);
  }, [lang, list, voice, voice2]);

  const missing = t.fields.some((f) => {
    if (f.type === 'source') {
      const v = (vals.source || '').trim();
      if (!v) return f.required !== false;
      return mode === 'link' && !/^https?:\/\/\S+\.\S+/.test(v);
    }
    if (f.type === 'files') return !!f.required && !files[f.k]?.length;
    if (f.type === 'text' || f.type === 'textarea') return !!f.required && !(vals[f.k] || '').trim();
    return false;
  });

  const openDemo = async () => {
    setErr(''); setBusy('Đang mở bản mẫu…');
    try {
      await flushSave(); rememberProject();
      const r = await api(t.user ? `/api/templates/${t.id}/use` : `/api/demos/${t.id}/use`, 'POST');
      if (r?.projects) useStore.setState({ projects: r.projects, activeProject: r.active });
      useStore.getState().toast('Đã mở bản mẫu — sửa thoải mái, bản gốc không đổi');
      onClose(); showEditor();
    } catch (e: any) { setErr(e.message); } finally { setBusy(''); }
  };

  const submit = async () => {
    setErr('');
    lsSet('aiv.tpl.lang', lang); lsSet('aiv.tpl.voice', voice); lsSet('aiv.tpl.voice2', voice2);
    try {
      const [w, h] = dims(size);
      const title = name.trim() || vals.headline?.trim() || vals.show?.trim() || (t.style && mode === 'topic' && vals.source?.trim().slice(0, 60)) || t.name;
      if (newProject) {
        setBusy('Đang tạo dự án…');
        await flushSave(); rememberProject();
        const r = await api('/api/projects', 'POST', { name: title, width: w, height: h, fps: 30 });
        if (r?.projects) useStore.setState({ projects: r.projects, activeProject: r.active });
      }
      const all = Object.values(files).flat();
      if (all.length) {
        setBusy(`Đang tải lên ${all.length} file…`);
        const before = new Set(Object.keys(useStore.getState().uploads));
        uploadFiles(all);
        await new Promise<void>((resolve) => {
          const check = () => Object.keys(useStore.getState().uploads).every((k) => before.has(k));
          const unsub = useStore.subscribe(() => { if (check()) { unsub(); resolve(); } });
          setTimeout(() => { if (check()) { unsub(); resolve(); } }, 1500);
        });
      }
      const st = t.style;
      const lines = [st
        ? st.source === 'own'
          ? `Tạo video theo phong cách phim "${t.name}" (${st.slug}) trong bộ phong cách của Studio — làm theo mục "## Template: ${t.recipe}" trong CLAUDE.md. Chạy \`vedit style ${st.slug}\` (bất biến của phong cách: màu, chữ, bố cục, chuyển động, nhịp dựng, âm thanh, điều cần tránh) và xem custom/styles/posters/${st.slug}.jpg trước khi làm; câu chuyện, cấu trúc và cảnh là của bạn dựng theo nội dung dưới đây.`
          : `Tạo video theo phong cách phim "${st.en}" (${t.name}) của thư viện Lemo-Opuscar — làm theo mục "## Template: ${t.recipe}" trong CLAUDE.md. Đọc lemo-opuscar/styles/${st.slug}/STYLE.md (bất biến của phong cách: hình, màu, chữ, chuyển động, âm thanh, lỗi cần tránh) trước khi làm; câu chuyện, cấu trúc và cảnh là của bạn dựng theo nội dung dưới đây.${st.imageGen ? ' Phong cách này cần công cụ tạo ảnh — nếu máy không có, báo tôi trước khi làm.' : ''}`
        : t.user
        ? `Tạo video theo template tự tạo "${t.name}" — làm theo mục "Template: Mẫu tự tạo (clone video)" trong CLAUDE.md: đọc templates/${t.id}/TEMPLATE.md (công thức: luồng, nhịp cắt, màu), ANALYSIS.md và xem các ảnh templates/${t.id}/reference/sheet-*.jpg trước khi làm. Giữ cấu trúc, thay toàn bộ nội dung.`
        : `Tạo video theo template "${t.name}" — làm theo mục "## Template: ${t.recipe}" trong CLAUDE.md (đọc lại mục đó và "Video templates" trước khi làm).`];
      if (srcField && (vals.source || '').trim()) lines.push(`- ${SOURCE_LABEL[mode]}: ${(vals.source || '').trim()}`);
      for (const f of t.fields) {
        if ((f.type === 'text' || f.type === 'textarea') && (vals[f.k] || '').trim()) lines.push(`- ${f.label}: ${vals[f.k].trim()}`);
        if (f.type === 'files' && files[f.k]?.length) lines.push(`- ${f.label}: ${files[f.k].map((x) => x.name).join(', ')} (vừa tải lên, là các asset mới nhất của dự án)`);
      }
      if (t.voice) {
        lines.push(`- Giọng đọc: ${lang === 'vi' ? 'tiếng Việt' : 'tiếng Anh'}, "${voice}"${t.fields.some((f) => f.type === 'voice2') ? `; người thứ hai "${voice2}"` : ''}${lang === 'en' ? ' (nội dung tiếng Việt thì dịch sang tiếng Anh)' : ''}`);
      }
      if (length) lines.push(`- Độ dài: ${t.length?.find((x) => x[0] === length)?.[1]}`);
      lines.push(newProject ? `- Đã tạo dự án mới "${title}" khung ${size} và đang mở — dựng trong dự án này` : `- Dùng dự án đang mở, thêm vào cuối timeline`);
      lines.push(`- Phụ đề: ${subs ? 'có' : 'không'} · Nhạc nền: ${music ? 'có' : 'không'}`);
      if (t.id === 'product-intro') lines.push('- Xuất thêm ảnh thumbnail cùng style: `vedit thumbnail` (→ exports/thumbnail.jpg)');
      if ((vals.extra || '').trim()) lines.push(`- Yêu cầu thêm: ${vals.extra.trim()}`);
      lines.push('Không render; xong thì báo tóm tắt các cảnh.');
      askClaude(lines.join('\n'), true);
      useStore.getState().toast('Đã gửi cho Claude — theo dõi tiến độ trong khung chat');
      onClose();
      showEditor();
    } catch (e: any) { setErr(e.message); } finally { setBusy(''); }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="modal tpl-modal">
        <div className="modal-head">
          <b>{t.icon} {t.name}</b>
          <div className="spacer" />
          <button className="icon-btn" onClick={onClose} disabled={!!busy}><Icon name="x" /></button>
        </div>
        <div className="tpl-modal-body">
          <div className="tpl-modal-side">
            <div className="tpl-modal-preview">{t.style && t.style.source !== 'own' ? (t.style.video ? <video className="demo-video" src={t.style.video} poster={t.style.poster} controls autoPlay playsInline preload="auto" /> : <img className="tpl-poster" src={t.style.poster} alt="" />) : t.user ? <img className="tpl-poster" src={t.user.poster} alt="" /> : demo?.video ? <DemoVideo id={t.id} info={demo} play controls /> : <TemplatePreview t={{ ...t, sizes: [size] }} play />}</div>
            {t.user && (
              <>
                <div className="tpl-flow">{t.user.flow.map((b) => <span key={b.i} title={b.sample} style={{ flex: Math.max(0.04, b.share) }} className={`r-${b.role}`}>{b.label}</span>)}</div>
                <div className="muted small">{t.user.duration}s · {t.user.shots} cảnh · {t.user.pacing.avgShot}s/cảnh{t.user.pacing.wordsPerMin ? ` · ${t.user.pacing.wordsPerMin} từ/phút` : ''}</div>
                <button className="btn" disabled={!!busy} onClick={openDemo}><Icon name="copy" /> Tạo dự án từ khung mẫu</button>
                <div className="muted small">Dự án có sẵn đủ cảnh đúng thời lượng (khung hình mẫu giữ chỗ) và phụ đề lời mẫu — tự thay từng cảnh, hoặc điền form bên phải để Claude làm.</div>
                <div className="row gap">
                  <button className="link-btn" onClick={() => { onClose(); openClone({ referenceId: t.id }); }}>Xem / sửa phân tích</button>
                  <div className="spacer" />
                  <button className="link-btn danger" disabled={!!busy} onClick={async () => {
                    if (!window.confirm(`Xoá template "${t.name}"? (chuyển vào workspace/templates/.trash)`)) return;
                    try { await api(`/api/templates/${t.id}`, 'DELETE'); templatesChanged(); onClose(); } catch (e: any) { setErr(e.message); }
                  }}>Xoá template</button>
                </div>
              </>
            )}
            {t.style && (
              <>
                <div className="small"><b>{t.style.en}</b>{t.style.num ? <span className="muted"> · #{t.style.num}</span> : null}</div>
                {t.style.film && <div className="muted small">Phim mẫu: <i>{t.style.film}</i>{t.style.dur ? ` · ${Math.round(t.style.dur)}s` : ''}</div>}
                {!!(t.style.vi?.uses || t.style.uses).length && <div className="char-chips">{(t.style.vi?.uses || t.style.uses).map((u) => <span key={u} className="char-chip">{u}</span>)}</div>}
                {t.style.imageGen && <div className="small warn-box">✦ Phong cách này vẽ hình bằng công cụ tạo ảnh AI (Codex CLI hoặc tương tự). Không có thì Claude không làm được.</div>}
                {t.style.page && <a className="link-btn" href={t.style.page} target="_blank" rel="noreferrer">Xem trang phong cách (Lemo-Opuscar) ↗</a>}
                <StyleLicense style={t.style} onAsk={() => { onClose(); showEditor(); }} />
              </>
            )}
            {demo && !t.user && (
              <>
                <button className="btn" disabled={!!busy} onClick={openDemo}><Icon name="copy" /> Dùng mẫu này để sửa</button>
                <div className="muted small">Mở bản demo thành dự án mới: thay ảnh, sửa chữ ở bảng Cảnh &amp; Lời thoại, hoặc nhờ Claude sửa.</div>
              </>
            )}
          </div>
          <div className="form">
            <div className="muted small">{t.desc}</div>
            {t.fields.map((f) => {
              if (f.type === 'source') return (
                <div key={f.k} className="field"><span>{f.label}</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {f.modes.length > 1 && <div className="seg">{f.modes.map((m) => <button key={m} className={mode === m ? 'active' : ''} onClick={() => setMode(m)}>{SOURCE_LABEL[m]}</button>)}</div>}
                    {mode === 'text'
                      ? <textarea rows={5} placeholder="Dán nội dung…" value={vals.source || ''} onChange={(e) => set('source', e.target.value)} />
                      : <input placeholder={mode === 'link' ? 'https://…' : 'VD: Vì sao giá vàng tăng?'} value={vals.source || ''} onChange={(e) => set('source', e.target.value)} />}
                  </div>
                </div>
              );
              if (f.type === 'text') return <label key={f.k} className="field"><span>{f.label}</span><input placeholder={f.placeholder} value={vals[f.k] || ''} onChange={(e) => set(f.k, e.target.value)} /></label>;
              if (f.type === 'textarea') return <label key={f.k} className="field"><span>{f.label}</span><textarea rows={4} placeholder={f.placeholder} value={vals[f.k] || ''} onChange={(e) => set(f.k, e.target.value)} /></label>;
              if (f.type === 'files') return (
                <div key={f.k} className="field"><span>{f.label}</span>
                  <div>
                    <label className="btn small"><Icon name="upload" /> Chọn file
                      <input type="file" hidden multiple accept={f.accept} onChange={(e) => { const l = Array.from(e.target.files || []); setFiles((o) => ({ ...o, [f.k]: [...(o[f.k] || []), ...l] })); e.target.value = ''; }} />
                    </label>
                    {!!files[f.k]?.length && <span className="small" style={{ marginLeft: 8 }}>{files[f.k].length} file <button className="link-btn" onClick={() => setFiles((o) => ({ ...o, [f.k]: [] }))}>bỏ chọn</button></span>}
                    {f.hint && <div className="muted small">{f.hint}</div>}
                  </div>
                </div>
              );
              return null;
            })}
            {t.voice && <>
              <div className="field"><span>Ngôn ngữ giọng đọc</span>
                <div className="seg"><button className={lang === 'vi' ? 'active' : ''} onClick={() => setLang('vi')}>Tiếng Việt</button><button className={lang === 'en' ? 'active' : ''} onClick={() => setLang('en')}>English</button></div>
              </div>
              <div className="field"><span>{t.fields.some((f) => f.type === 'voice2') ? 'Giọng người thứ nhất' : 'Giọng đọc'}</span><VoicePicker value={voice} onChange={setVoice} lang={lang} /></div>
              {t.fields.filter((f) => f.type === 'voice2').map((f) => <div key={f.k} className="field"><span>{f.label}</span><VoicePicker value={voice2} onChange={setVoice2} lang={lang} /></div>)}
            </>}
            {t.length && <label className="field"><span>Độ dài</span><select value={length} onChange={(e) => setLength(e.target.value)}>{t.length.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>}
            <label className="field checkbox"><span>Tạo dự án mới</span><input type="checkbox" checked={newProject} onChange={(e) => setNewProject(e.target.checked)} /></label>
            {newProject && <>
              <label className="field"><span>Tên dự án</span><input placeholder={vals.headline || vals.show || t.name} value={name} onChange={(e) => setName(e.target.value)} /></label>
              {t.sizes.length > 1 && <label className="field"><span>Khung hình</span><select value={size} onChange={(e) => setSize(e.target.value)}>{t.sizes.map((s) => <option key={s} value={s}>{SIZE_LABEL[s] || s}</option>)}</select></label>}
            </>}
            <label className="field checkbox"><span>Phụ đề</span><input type="checkbox" checked={subs} onChange={(e) => setSubs(e.target.checked)} /></label>
            <label className="field checkbox"><span>Nhạc nền</span><input type="checkbox" checked={music} onChange={(e) => setMusic(e.target.checked)} /></label>
            <label className="field"><span>Yêu cầu thêm</span><input placeholder="Tuỳ chọn: màu thương hiệu, giọng vui, nhấn mạnh…" value={vals.extra || ''} onChange={(e) => set('extra', e.target.value)} /></label>
            {err && <div className="error small">{err}</div>}
            <div className="row gap">
              {busy && <span className="small muted">{busy}</span>}
              <div className="spacer" />
              <button className="btn" onClick={onClose} disabled={!!busy}>Huỷ</button>
              <button className="btn primary" disabled={missing || !!busy} onClick={submit}><Icon name="sparkle" /> Tạo video</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
