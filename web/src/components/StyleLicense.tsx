import React from 'react';
import { askClaude } from './ChatPanel';
import { Icon } from './Icon';
import type { FilmStyle } from '../templates';

/** Shown whenever a film style is chosen: what its licence allows, with details on demand. */
export const StyleLicense: React.FC<{ style: FilmStyle; onAsk?: () => void }> = ({ style, onAsk }) => {
  const own = style.source === 'own';
  const name = style.vi?.name || style.en;
  const ask = (text: string) => { askClaude(text, true); onAsk?.(); };
  if (own) return (
    <div className="license-box ok small">
      <div><b>Giấy phép: dùng thương mại được.</b> “{name}” thuộc bộ phong cách của AI Video Studio, đi kèm app theo giấy phép Apache-2.0. Video quảng cáo, video cho khách hàng và kênh kiếm tiền đều dùng được, không cần ghi công trong video.</div>
      <details>
        <summary>Giải thích chi tiết</summary>
        <ul>
          <li><b>Nguồn gốc:</b> bản mô tả, bảng màu, component dựng hình và ảnh xem trước đều được viết riêng cho app này, không sao chép hay chuyển thể từ tài liệu của Lemo-Opuscar.</li>
          <li><b>Được làm:</b> dùng, sửa, chia sẻ lại bộ phong cách, kể cả trong sản phẩm thương mại. Khi phân phối lại mã nguồn thì giữ file LICENSE và NOTICE.</li>
          <li><b>Phần không thuộc bộ này:</b> ảnh, video, nhạc, font và giọng đọc bạn đưa vào video vẫn theo giấy phép riêng của chúng (xem THIRD_PARTY.md).</li>
          <li><b>Lưu ý:</b> một kiểu thiết kế chung (bảng phấn, áp phích lưới, neon…) không thuộc về riêng ai, nhưng đừng dùng logo, tên hay nhân vật của thương hiệu khác trong video.</li>
          <li>Đây là thông tin tham khảo, không phải tư vấn pháp lý.</li>
        </ul>
        <a className="link-btn" href="https://www.apache.org/licenses/LICENSE-2.0" target="_blank" rel="noreferrer">Đọc giấy phép Apache-2.0 ↗</a>
      </details>
      <button className="btn small" onClick={() => ask(`Giải thích giúp tôi giấy phép của phong cách "${name}" (${style.slug}) trong bộ phong cách của AI Video Studio (custom/styles/catalog.json, Apache-2.0). Hỏi tôi định dùng video vào việc gì, rồi nói rõ tôi được làm gì, cần giữ gì khi chia sẻ lại mã nguồn, và phần nào của video (ảnh, nhạc, font, giọng đọc) có giấy phép riêng. Chỉ giải thích, không sửa dự án.`)}><Icon name="chat" /> Hỏi AI về trường hợp của tôi</button>
    </div>
  );
  return (
    <div className="license-box small">
      <div><b>Giấy phép của Lemo-Opuscar.</b> Video bạn làm theo phong cách “{name}” là của bạn, kể cả video thương mại, không cần ghi công. Riêng bản mô tả (STYLE.md) là CC BY-NC 4.0: không được bán, chia sẻ rộng rãi hay đưa vào sản phẩm, dịch vụ thương mại nếu chưa xin phép tác giả.</div>
      <details>
        <summary>Giải thích chi tiết</summary>
        <ul>
          <li><b>Video làm ra:</b> file LICENSE của thư viện ghi “Films you make with the library are yours, commercial films included, and need no credit”.</li>
          <li><b>Bản mô tả (STYLE.md, DEMO.md, hướng dẫn):</b> CC BY-NC 4.0, kèm một quyền bổ sung: bạn và những người cùng làm phim (nhân viên, nhà thầu, khách hàng) được đọc, làm theo, sao chép và chỉnh sửa để làm phim của mình, kể cả phim thương mại.</li>
          <li><b>Cần xin phép:</b> bán bản mô tả, chia sẻ ra ngoài nhóm làm phim, hoặc đưa nó (nguyên bản, một phần hay bản đã sửa) vào một sản phẩm hay dịch vụ nhằm lợi ích thương mại, dù có thu tiền hay không.</li>
          <li><b>Phần khác:</b> ảnh poster và phim mẫu là CC BY 4.0 (phải ghi công khi dùng lại); mã nguồn là MIT. App này không đóng gói thư viện, chỉ tải về máy khi bạn bấm tải.</li>
          <li><b>Muốn tránh hẳn điều khoản này:</b> dùng bộ phong cách của Studio (Apache-2.0).</li>
          <li>Đây là thông tin tham khảo, không phải tư vấn pháp lý; văn bản có hiệu lực là file LICENSE của thư viện.</li>
        </ul>
        <a className="link-btn" href="https://github.com/lemomo-ai/lemo-opuscar/blob/main/LICENSE" target="_blank" rel="noreferrer">Đọc giấy phép ↗</a>{' '}
        <a className="link-btn" href="https://github.com/lemomo-ai/lemo-opuscar" target="_blank" rel="noreferrer">Liên hệ tác giả ↗</a>
      </details>
      <button className="btn small" onClick={() => ask(`Giải thích giúp tôi giấy phép của phong cách "${style.en}" trong thư viện Lemo-Opuscar. Đọc file lemo-opuscar/LICENSE (các mục "FILMS YOU MAKE" và "ADDITIONAL PERMISSION FOR THE DOCS") rồi hỏi tôi định dùng video vào việc gì. Sau đó nói rõ trường hợp đó được phép, không được phép hay chưa rõ ràng, khi nào phải ghi công và khi nào phải xin phép tác giả. Chỉ giải thích, không sửa dự án.`)}><Icon name="chat" /> Hỏi AI về trường hợp của tôi</button>
    </div>
  );
};
