import React, { useEffect, useState } from 'react';
import { useStore } from '../store';
import { api } from './Account';
import { Icon } from './Icon';

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Which hardware renders and encodes the exported video (one setting for the whole machine). */
export const openHardware = () => window.dispatchEvent(new Event('open-hardware'));

export const HardwareDialog: React.FC = () => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setOpen(true);
    window.addEventListener('open-hardware', on);
    return () => window.removeEventListener('open-hardware', on);
  }, []);
  return open ? <Body onClose={() => setOpen(false)} /> : null;
};

const Body: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [d, setD] = useState<any>(null);
  const [s, setS] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const load = (fresh = false) => {
    setBusy(true); setErr('');
    api(`/api/hardware${fresh ? '?fresh=1' : ''}`).then((r) => { setD(r); setS((o: any) => o || r.settings); }).catch((e) => setErr(e.message)).finally(() => setBusy(false));
  };
  useEffect(() => load(), []);
  const save = async () => {
    setBusy(true); setErr('');
    try {
      const r = await api('/api/hardware', 'PUT', s);
      useStore.getState().toast(`Đã lưu: render bằng ${r.plan.label}`);
      onClose();
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const rec = d?.profiles.find((p: any) => p.id === d.recommended);
  const locked = !d?.canEdit;
  return (
    <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
      <div className="modal hw-modal form">
        <div className="modal-head"><b><Icon name="rocket" /> Phần cứng render</b><div className="spacer" /><button className="icon-btn" title="Đóng" onClick={onClose}><Icon name="x" /></button></div>
        {!d && !err && <div className="muted"><span className="spinner" /> Đang kiểm tra phần cứng…</div>}
        {d && s && (
          <>
            <div className="hw-machine small">
              <div><b>{d.cpu}</b> · {d.cores} luồng · {d.memGb} GB RAM</div>
              {d.gpus.map((g: string) => <div key={g}>{g}</div>)}
              <button className="link-btn" disabled={busy} onClick={() => load(true)}>Kiểm tra lại</button>
            </div>
            <div className="restyle-keep">
              <label className={s.profile === 'auto' ? 'active' : ''}>
                <input type="radio" name="hw" disabled={locked} checked={s.profile === 'auto'} onChange={() => setS({ ...s, profile: 'auto' })} />
                <div><b>Tự động</b><div className="muted small">Dùng lựa chọn tốt nhất tìm thấy trên máy này: {rec?.label}</div></div>
              </label>
              {d.profiles.map((p: any) => (
                <label key={p.id} className={`${s.profile === p.id ? 'active' : ''} ${p.available ? '' : 'hw-off'}`}>
                  <input type="radio" name="hw" disabled={locked || !p.available} checked={s.profile === p.id} onChange={() => setS({ ...s, profile: p.id })} />
                  <div>
                    <b>{p.label}</b> <span className={`hw-tag ${p.available ? 'ok' : ''}`}>{p.available ? 'Dùng được' : 'Không có'}</span>
                    <div className="muted small">{p.available ? p.note : p.reason}</div>
                  </div>
                </label>
              ))}
            </div>
            <div className="field"><span>Chất lượng</span>
              <select disabled={locked} value={s.speed} onChange={(e) => setS({ ...s, speed: e.target.value })}>
                {Object.entries(d.speeds).map(([k, l]) => <option key={k} value={k}>{l as string}</option>)}
              </select>
            </div>
            <div className="field"><span>Số trang dựng song song</span>
              <select disabled={locked} value={s.workers} onChange={(e) => setS({ ...s, workers: Number(e.target.value) })}>
                <option value={0}>Tự động</option>
                {[1, 2, 3, 4, 6, 8, 12, 16].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            {d.gpuDraw && (
              <label className="row gap small" style={{ alignItems: 'flex-start' }}>
                <input type="checkbox" disabled={locked} checked={!!s.gpuDraw} onChange={(e) => setS({ ...s, gpuDraw: e.target.checked })} />
                <div><b>Vẽ hình bằng GPU NVIDIA (OpenGL)</b><div className="muted">Nhanh hơn 10–50% so với vẽ bằng CPU trên máy thử. Video có nhân vật 3D vẫn vẽ theo cách cũ. Nếu GPU lỗi, app tự quay về CPU.</div></div>
              </label>
            )}
            <div className="muted small">Nhiều trang hơn số nhân thật của CPU thường chậm đi và tốn thêm RAM. Thay đổi áp dụng cho lần render sau; cảnh render bằng cài đặt cũ sẽ được render lại.</div>
            {locked && <div className="small warn-box">Chỉ admin đổi được cài đặt này.</div>}
          </>
        )}
        {err && <div className="error small">{err}</div>}
        <div className="row gap"><div className="spacer" /><button className="btn" onClick={onClose}>{locked ? 'Đóng' : 'Huỷ'}</button>{!locked && <button className="btn primary" disabled={busy || !d} onClick={save}>Lưu</button>}</div>
      </div>
    </div>
  );
};
