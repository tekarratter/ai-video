import React from 'react';
import { askClaude } from './ChatPanel';
import { Icon } from './Icon';

/** Shown whenever a Lemo-Opuscar style is chosen: what its licence allows, with details on demand. */
export const StyleLicense: React.FC<{ name: string; onAsk?: () => void }> = ({ name, onAsk }) => (
  <div className="license-box small">
    <div><b>Giấy phép: chỉ dùng phi thương mại.</b> Bản mô tả phong cách “{name}” thuộc thư viện Lemo-Opuscar, giấy phép CC BY-NC 4.0. Video quảng cáo, video cho khách hàng hoặc kênh kiếm tiền cần xin phép tác giả trước.</div>
    <details>
      <summary>Giải thích chi tiết</summary>
      <ul>
        <li><b>BY (ghi công):</b> khi chia sẻ lại bản mô tả hoặc bản đã sửa, phải ghi tên Lemo-Opuscar, dẫn link giấy phép và nói rõ đã sửa gì.</li>
        <li><b>NC (phi thương mại):</b> không dùng cho mục đích chủ yếu nhằm lợi ích thương mại hoặc kiếm tiền. Công ty dùng để quảng bá sản phẩm thường bị xem là thương mại.</li>
        <li><b>Từng phần của thư viện có giấy phép khác nhau:</b> file mô tả (STYLE.md) là CC BY-NC 4.0, ảnh poster là CC BY 4.0, mã nguồn là MIT.</li>
        <li><b>Video làm ra thì sao?</b> Một phong cách chung chung thường không được bảo hộ, nhưng video ở đây được dựng bằng cách đọc và làm theo file mô tả, nên ranh giới không rõ ràng. Muốn chắc chắn cho việc kinh doanh, hãy xin phép tác giả hoặc dùng template dựng sẵn của app.</li>
        <li>Đây là thông tin tham khảo, không phải tư vấn pháp lý.</li>
      </ul>
      <a className="link-btn" href="https://creativecommons.org/licenses/by-nc/4.0/deed.vi" target="_blank" rel="noreferrer">Đọc giấy phép ↗</a>{' '}
      <a className="link-btn" href="https://github.com/lemomo-ai/lemo-opuscar" target="_blank" rel="noreferrer">Liên hệ tác giả ↗</a>
    </details>
    <button className="btn small" onClick={() => {
      askClaude(`Giải thích giúp tôi giấy phép của phong cách "${name}" (thư viện Lemo-Opuscar, file STYLE.md theo CC BY-NC 4.0, poster CC BY 4.0, mã nguồn MIT). Hỏi tôi định dùng video vào việc gì, rồi nói rõ trường hợp đó được phép, không được phép hay chưa rõ ràng, cần ghi công ra sao và khi nào phải xin phép tác giả. Chỉ giải thích, không sửa dự án.`, true);
      onAsk?.();
    }}><Icon name="chat" /> Hỏi AI về trường hợp của tôi</button>
  </div>
);
