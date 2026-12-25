# Các thay đổi

## 1.0.0: chuyển từ Remotion sang Motion Canvas

### Vì sao

Remotion chỉ miễn phí cho cá nhân và công ty tối đa 3 người; công ty lớn hơn phải mua giấy phép. Motion Canvas theo giấy phép MIT,
không giới hạn số người.

### Thay đổi

- **Gỡ hoàn toàn Remotion.** Timeline, xem trước và xuất video chạy trên Motion Canvas (`engine/`). Xem trước và xuất dùng chung một bộ vẽ.
- **Viết lại toàn bộ motion graphic có sẵn**, giữ nguyên tên và tham số, nên dự án cũ mở được ngay.
- **Render bằng seek2mp4**, mã hóa bằng phần cứng khi có.
- **Cài đặt phần cứng render** (menu cạnh nút Render): Tự động, NVIDIA, Intel Quick Sync, Apple Silicon, CPU. App thử từng bộ mã hóa và cho biết vì sao không dùng được.
- **Bộ vẽ chỉ làm lại phần thay đổi:** phần đứng yên giữ trong bộ nhớ, khung hình không đổi thì dùng lại khung trước.
- **Phong cách Lemo-Opuscar** luôn hiện thông báo giấy phép phi thương mại khi được chọn, kèm giải thích và nút hỏi AI.
- **Giấy phép repo:** Apache-2.0. Thêm `NOTICE` và `THIRD_PARTY.md`.

### Khác với bản cũ

- Xoay 3D (`rotateX`, `rotateY`, chuyển cảnh `flip`) vẽ theo phép chiếu phẳng, không có phối cảnh xa gần.
- Component **tự viết** bằng React/Remotion trong `workspace/custom/` phải viết lại. Hướng dẫn trong `workspace/CLAUDE.md`; có thể nhờ Claude trong app làm.
- Cần Node.js 22.12 trở lên (trước đây 20).
- Bỏ `npm run studio` và biến `RENDER_VIDEO_CACHE_MB`.

### Nâng cấp

```bash
git pull && npm ci && npx seek2mp4 setup
```

Cần quay lại bản Remotion: `git checkout v0.1.0-remotion && npm ci`.

## 0.1.0 (tag `v0.1.0-remotion`)

Bản cuối dùng Remotion.
