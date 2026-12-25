// Template motion components (news, dialogue/podcast, whiteboard/doodle/VOX, business). Registered from ../index.tsx.
import type { Component } from '@engine';
import { BreakingIntro, NewsGradient, NewsTicker } from './News';
import { ChatBubble, PodcastStudio } from './Dialogue';
import { DoodleImage, PaperCutout, WhiteboardScene } from './Sketch';
import { AppleMotion, BlurFrame, MenuShowcase, StrobeTeaser } from './Business';
import { SAMPLE } from './samples';
import { Character3D, CharacterStage } from './Character3D';
import { BarChart, DataTable, DocTitle, DocZoom, KeyPoints, ProcessFlow, VersusCompare } from './Explainer';
import { ProductCTA, ProductIntro, ProductSpecs, ProductThumbnail } from './Product';

export const templateComponents: Record<string, Component> = {
  BreakingIntro, NewsGradient, NewsTicker,
  PodcastStudio, ChatBubble,
  WhiteboardScene, DoodleImage, PaperCutout,
  StrobeTeaser, MenuShowcase, AppleMotion, BlurFrame,
  Character3D, CharacterStage,
  DocTitle, KeyPoints, BarChart, ProcessFlow, DataTable, VersusCompare, DocZoom,
  ProductIntro, ProductThumbnail, ProductSpecs, ProductCTA,
};

/** Preview props for the Motion library / template gallery (sample photos are CC images on Wikimedia Commons). */
export const templateDefaults: Record<string, Record<string, unknown>> = {
  BreakingIntro: { label: 'TIN NÓNG', headline: 'Hà Nội khởi công *tuyến đường mới* 26,5 km', date: '19/10/2026', image: SAMPLE.city, accent: '#e11d2a' },
  NewsGradient: { kicker: 'THỜI SỰ', headline: 'Giá xăng *giảm mạnh* từ chiều nay', sub: 'Theo Bộ Công Thương', accent: '#facc15' },
  NewsTicker: { label: 'TIN NÓNG', items: ['Giá vàng tăng 500.000 đồng/lượng', 'Hà Nội mưa lớn chiều tối', 'Tỷ giá USD ổn định'], clock: '19:45' },
  PodcastStudio: {
    title: 'PODCAST KINH TẾ', episode: 'Tập 12 · Lạm phát và tiền lương',
    hosts: [{ name: 'Minh', role: 'MC', color: '#38bdf8' }, { name: 'Lan', role: 'Chuyên gia', color: '#f472b6' }],
    turns: [{ speaker: 0, start: 0.5, end: 2.5, text: 'Chào mừng các bạn quay lại!' }, { speaker: 1, start: 2.7, end: 5, text: 'Hôm nay ta nói về lạm phát.' }],
  },
  ChatBubble: { text: 'Bạn ơi, quầy check-in quốc tế ở đâu vậy?', name: 'Lan', side: 'left', x: 0.5, y: 0.2, width: 0.72 },
  WhiteboardScene: { title: 'Lạm phát là gì?', lines: ['Giá cả *tăng* đều', 'Tiền mất giá', 'Lương thực tế giảm'], image: SAMPLE.market, lineSeconds: 1.4 },
  DoodleImage: { image: SAMPLE.food, caption: 'Bát phở sáng Hà Nội' },
  PaperCutout: { image: SAMPLE.city, kicker: 'ĐIỀU TRA', title: 'Ai đứng *phía sau* cơn sốt đất?', note: 'giá tăng 300% ↑' },
  StrobeTeaser: { images: [SAMPLE.food, SAMPLE.city, SAMPLE.bay, SAMPLE.market], title: 'KHAI TRƯƠNG', subtitle: '20.10.2026', beat: 8 },
  MenuShowcase: { brand: 'PHỞ GIA TRUYỀN', items: [{ image: SAMPLE.food, name: 'Phở bò tái', price: '65K', desc: 'Nước dùng ninh 12 giờ' }, { image: SAMPLE.rolls, name: 'Gỏi cuốn', price: '45K', desc: 'Tôm tươi, rau sống' }] },
  AppleMotion: { headline: 'Đơn giản. *Mạnh mẽ.*', sub: 'Dựng video chỉ bằng một câu lệnh.', image: SAMPLE.bay, theme: 'light', device: 'phone' },
  BlurFrame: { video: '', title: 'Tên phim · Tập 1', tag: 'REVIEW PHIM' },
  Character3D: { preset: 'be_trai', name: 'Bé Bin', background: 'stage', actions: [{ start: 0, action: 'wave' }, { start: 2, action: 'talk' }] },
  CharacterStage: {
    background: 'sky', names: true,
    cast: [{ preset: 'be_gai', name: 'Lan', x: 0.3, actions: [{ start: 0, action: 'talk' }, { start: 2, action: 'idle' }] }, { preset: 'be_trai', name: 'Nam', x: 0.7, actions: [{ start: 0, action: 'wave' }, { start: 2, action: 'talk' }] }],
  },
  DocTitle: { title: 'Phòng chống *sốt xuất huyết*', subtitle: 'Những điều cần biết mùa mưa', meta: 'Bộ Y tế · 2026' },
  KeyPoints: {
    kicker: 'Phần 2', title: 'Dấu hiệu *nhận biết*',
    items: [{ icon: '🌡️', title: 'Sốt cao', text: '39–40°C, kéo dài 2–7 ngày' }, { icon: '🤕', title: 'Đau nhức', text: 'Đau đầu, hốc mắt, cơ khớp' }, { icon: '🩸', title: 'Xuất huyết', text: 'Chấm đỏ dưới da, chảy máu cam' }],
  },
  BarChart: {
    kicker: 'Số liệu', title: 'Số ca mắc theo *khu vực*', unit: '', source: 'Nguồn: số liệu minh họa',
    bars: [{ label: 'Miền Nam', value: 88000 }, { label: 'Miền Trung', value: 34000 }, { label: 'Miền Bắc', value: 23000 }], highlight: 0,
  },
  ProcessFlow: {
    kicker: 'Các bước', title: 'Chiến dịch *3 diệt*',
    steps: [{ icon: '🦟', title: 'Diệt muỗi', text: 'Phun thuốc, dùng vợt' }, { icon: '🐛', title: 'Diệt lăng quăng', text: 'Thả cá, thay nước' }, { icon: '🪣', title: 'Diệt nơi đẻ', text: 'Đậy kín dụng cụ chứa nước' }],
  },
  DataTable: {
    kicker: 'Bảng 1', title: 'Số ca và tử vong', columns: ['Khu vực', 'Số ca', 'Tử vong'],
    rows: [['Miền Nam', '88.000', '21'], ['Miền Trung', '34.000', '9'], ['Miền Bắc', '23.000', '4']], highlight: 0,
  },
  VersusCompare: {
    title: 'Nên và *không nên*',
    left: { title: 'Không nên', icon: '🚫', points: ['Tự ý dùng aspirin', 'Chờ hết sốt mới đi khám'] },
    right: { title: 'Nên', icon: '✅', points: ['Uống nhiều nước', 'Đến cơ sở y tế gần nhất'] },
  },
  DocZoom: { image: '', caption: 'Biểu đồ: số ca tăng *32%* so với năm trước', kicker: 'TRANG 1', focus: { x: 0.15, y: 0.3, w: 0.7, h: 0.25 } },
  ProductIntro: {
    kicker: 'GIỚI THIỆU', title: 'Laptop gaming 16 inch\n*RTX 5070*, màn 165 Hz', image: SAMPLE.laptop, credit: 'Ảnh minh họa',
    specs: ['Core Ultra 9', '32 GB RAM', '1 TB SSD'], brand: 'Tên cửa hàng', tagline: 'Máy tính của bạn', tint: 'blue',
  },
  ProductThumbnail: { kicker: 'TIN TỨC', title: 'Laptop gaming 16 inch\nRTX 5070, 165 Hz', image: SAMPLE.laptop, credit: 'Ảnh minh họa', brand: 'Tên cửa hàng', tagline: 'Máy tính của bạn', tint: 'purple' },
  ProductSpecs: {
    kicker: 'THÔNG SỐ', title: 'Cấu hình *đáng tiền*', image: SAMPLE.laptop, brand: 'Tên cửa hàng',
    specs: [{ icon: '⚡', label: 'CPU', value: 'Intel Core Ultra 9' }, { icon: '🎮', label: 'GPU', value: 'RTX 5070 8 GB' }, { icon: '🖥️', label: 'Màn hình', value: '16" 2.5K *165 Hz*' }, { icon: '💾', label: 'Bộ nhớ', value: '32 GB · SSD 1 TB' }],
  },
  ProductCTA: { title: 'Có sẵn tại *cửa hàng*', price: '32.990.000đ', oldPrice: '35.990.000đ', hotline: '0900 000 000', address: '123 Đường ABC, TP. HCM', website: 'cuahang.vn', image: SAMPLE.laptop, brand: 'Tên cửa hàng' },
};
