import React, { useEffect, useMemo, useState } from 'react';
import { flushSave, useStore } from '../store';
import { api } from './Account';
import { Icon } from './Icon';
import { askClaude } from './ChatPanel';
import { StyleLicense } from './StyleLicense';
import { STYLE_SOURCES, fold, useStyles, type StyleSource } from './TemplatesPage';
import { STYLE_CATEGORIES, styleName, type FilmStyle } from '../templates';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** "Dựng lại theo phong cách…" (top bar): pick a library style, Claude rebuilds the open project in it. */
export const openRestyle = () => window.dispatchEvent(new Event('open-restyle'));

type Keep = 'visual' | 'full';
const KEEP: [Keep, string, string][] = [
  ['visual', 'Chỉ đổi hình ảnh', 'Giữ nguyên lời thoại, giọng đọc và thời lượng; dựng lại hình, chữ, chuyển cảnh theo phong cách.'],
  ['full', 'Dựng lại toàn bộ', 'Giữ nội dung và ý chính; được viết lại lời, đổi nhịp dựng, giọng, nhạc cho đúng phong cách.'],
];

export const RestyleDialog: React.FC = () => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener('open-restyle', on);
    return () => window.removeEventListener('open-restyle', on);
  }, []);
  return open ? <RestyleBody onClose={() => setOpen(false)} /> : null;
};

const RestyleBody: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const project = useStore((s) => s.project);
  const activeProject = useStore((s) => s.activeProject);
  const lib = useStyles();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('all');
  const [src, setSrc] = useState<StyleSource>('own');
  const [sel, setSel] = useState<FilmStyle | null>(null);
  const [keep, setKeep] = useState<Keep>('visual');
  const [backup, setBackup] = useState(true);
  const [extra, setExtra] = useState('');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');

  const ql = fold(q.trim());
  const shown = useMemo(() => lib.styles.filter((s) => (s.source || 'lemo') === src), [lib.styles, src]);
  const needLemo = src === 'lemo' && !lib.lemo;
  const list = useMemo(() => shown.filter((s) => (cat === 'all' || s.category === cat)
    && (!ql || fold(`${styleName(s)} ${s.en} ${s.slug} ${s.uses.join(' ')} ${(s.vi?.uses || []).join(' ')} ${s.vi?.line || ''}`).includes(ql))), [shown, cat, ql]);
  const cats = Object.entries(STYLE_CATEGORIES).filter(([k]) => shown.some((s) => s.category === k));

  const clips = project ? project.tracks.reduce((n: number, t: any) => n + t.clips.length, 0) : 0;

  const submit = async () => {
    if (!sel || !project) return;
    setErr('');
    try {
      await flushSave();
      if (backup && activeProject) {
        setBusy('Đang nhân bản dự án gốc…');
        const r = await api(`/api/projects/${activeProject}/duplicate`, 'POST');
        if (r?.projects) useStore.setState({ projects: r.projects });
      }
      const lines = [
        sel.source === 'own'
          ? `Dựng lại dự án đang mở "${project.name}" theo phong cách phim "${styleName(sel)}" (${sel.slug}) trong bộ phong cách của Studio — làm theo mục "Dựng lại theo phong cách (restyle)" trong CLAUDE.md. Chạy \`vedit style ${sel.slug}\` và xem custom/styles/posters/${sel.slug}.jpg trước khi sửa.`
          : `Dựng lại dự án đang mở "${project.name}" theo phong cách phim "${sel.en}" (${styleName(sel)}) của thư viện Lemo-Opuscar — làm theo mục "Dựng lại theo phong cách (restyle)" trong CLAUDE.md. Đọc lemo-opuscar/styles/${sel.slug}/STYLE.md và xem poster.jpg trước khi sửa.`,
        keep === 'visual'
          ? '- Mức độ: chỉ đổi hình ảnh — giữ nguyên lời thoại, các clip giọng đọc, phụ đề và thời lượng từng cảnh; thay hình, chữ trên màn hình, chuyển cảnh, màu, overlay cho đúng phong cách.'
          : '- Mức độ: dựng lại toàn bộ — giữ nội dung và ý chính của dự án; được viết lại lời, đổi nhịp dựng, giọng đọc, nhạc theo phong cách.',
        `- Khung hình giữ ${project.settings.width}×${project.settings.height}.`,
        backup ? `- Bản gốc đã được nhân bản thành "${project.name} (bản sao)" — sửa thẳng trên dự án đang mở.` : '- Không có bản sao: thay đổi lớn, làm cẩn thận từng bước (người dùng có thể Ctrl+Z).',
      ];
      if (sel.imageGen) lines.push('- Phong cách này cần công cụ tạo ảnh — nếu máy không có, báo tôi trước khi sửa gì.');
      if (extra.trim()) lines.push(`- Yêu cầu thêm: ${extra.trim()}`);
      lines.push('Không render; xong thì báo tóm tắt đã đổi gì ở từng cảnh.');
      askClaude(lines.join('\n'), true);
      useStore.getState().toast(`Đã gửi cho Claude: dựng lại theo phong cách "${styleName(sel)}" — theo dõi trong khung chat`);
      onClose();
    } catch (e: any) { setErr(e.message); } finally { setBusy(''); }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="modal restyle-modal">
        <div className="modal-head">
          <b><Icon name="wand" /> Dựng lại theo phong cách</b>
          <span className="muted small" style={{ marginLeft: 10 }}>{project?.name} · {clips} clip</span>
          <div className="spacer" />
          <button className="icon-btn" onClick={onClose} disabled={!!busy}><Icon name="x" /></button>
        </div>
        <div className="restyle-body">
          <div className="restyle-pick">
            <div className="row gap">
              <input className="search" style={{ flex: 1, margin: 0 }} placeholder="Tìm phong cách: neon, bảng phấn, bản đồ, pixel…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
              <button className="btn small" disabled={lib.syncing} onClick={lib.sync} title="Tải / cập nhật thư viện phong cách"><Icon name="refresh" /></button>
            </div>
            <div className="chip-row">
              {STYLE_SOURCES.map(([k, l]) => <button key={k} className={`chip ${src === k ? 'active' : ''}`} onClick={() => { setSrc(k); setCat('all'); setSel(null); }}>{l}</button>)}
              <span className="chip-sep" />
              <button className={`chip ${cat === 'all' ? 'active' : ''}`} onClick={() => setCat('all')}>Tất cả · {shown.length}</button>
              {cats.map(([k, [l, ic]]) => <button key={k} className={`chip ${cat === k ? 'active' : ''}`} onClick={() => setCat(k)}>{ic} {l}</button>)}
            </div>
            {needLemo && (
              <div className="tpl-empty">
                {lib.syncing ? <><span className="spinner" /> Đang tải Lemo-Opuscar lần đầu…</>
                  : lib.error ? <><span className="error">{lib.error}</span> <button className="btn small" onClick={lib.sync}>Thử lại</button></>
                    : <button className="btn primary" onClick={lib.sync}>Tải thư viện Lemo-Opuscar</button>}
              </div>
            )}
            <div className="restyle-grid">
              {list.map((s) => (
                <button key={s.slug} className={`restyle-card ${sel?.slug === s.slug ? 'active' : ''}`} onClick={() => setSel(s)} title={s.vi?.line || s.line}>
                  <div className="restyle-thumb">
                    {s.poster ? <img src={s.poster} alt="" loading="lazy" /> : <span>{STYLE_CATEGORIES[s.category]?.[1]}</span>}
                    {s.imageGen && <span className="tpl-hot gen">✦</span>}
                    {sel?.slug === s.slug && <span className="restyle-check"><Icon name="check" size={14} /></span>}
                  </div>
                  <b>{styleName(s)}</b>
                  <span className="muted">{s.en}</span>
                </button>
              ))}
              {!needLemo && !list.length && <div className="muted">Không có phong cách phù hợp.</div>}
            </div>
          </div>

          <div className="restyle-side form">
            {sel ? (
              <>
                <div className="restyle-preview">
                  {sel.video ? <video key={sel.slug} className="demo-video" src={sel.video} poster={sel.poster} autoPlay muted loop playsInline controls /> : <img className="tpl-poster" src={sel.poster} alt="" />}
                </div>
                <div><b>{styleName(sel)}</b> <span className="muted small">· {sel.en}</span></div>
                <div className="muted small">{sel.vi?.line || sel.line}</div>
                <div className="char-chips">{(sel.vi?.uses || sel.uses).map((u) => <span key={u} className="char-chip">{u}</span>)}</div>
                <StyleLicense style={sel} onAsk={onClose} />
                {sel.imageGen && <div className="small warn-box">✦ Cần công cụ tạo ảnh AI (Codex CLI…). Không có thì Claude sẽ báo lại.</div>}
              </>
            ) : <div className="restyle-empty muted">← Chọn một phong cách để xem phim mẫu</div>}

            <div className="field col"><span>Mức độ</span>
              <div className="restyle-keep">
                {KEEP.map(([k, label, hint]) => (
                  <label key={k} className={keep === k ? 'active' : ''}>
                    <input type="radio" name="keep" checked={keep === k} onChange={() => setKeep(k)} />
                    <div><b>{label}</b><div className="muted small">{hint}</div></div>
                  </label>
                ))}
              </div>
            </div>
            <label className="field checkbox"><span>Giữ bản gốc (nhân bản dự án trước)</span><input type="checkbox" checked={backup} onChange={(e) => setBackup(e.target.checked)} /></label>
            <label className="field"><span>Yêu cầu thêm</span><input placeholder="Tuỳ chọn: giữ logo, màu thương hiệu, nhấn mạnh cảnh 2…" value={extra} onChange={(e) => setExtra(e.target.value)} /></label>
            {!clips && <div className="small warn-box">Dự án đang trống — nên dùng trang Chọn template để làm video mới theo phong cách.</div>}
            {err && <div className="error small">{err}</div>}
            <div className="row gap">
              {busy && <span className="small muted">{busy}</span>}
              <div className="spacer" />
              <button className="btn" onClick={onClose} disabled={!!busy}>Huỷ</button>
              <button className="btn primary" disabled={!sel || !clips || !!busy} onClick={submit}><Icon name="wand" /> Dựng lại</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
