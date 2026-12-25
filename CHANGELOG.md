# Các thay đổi

## 1.0.2

- **Sửa nhân vật 3D bị đen khi vẽ bằng GPU (Linux + NVIDIA).** Khử răng cưa có sẵn của canvas WebGL mất bộ đệm độ sâu khi trình duyệt cũng ghép hình bằng GPU, nên lớp viền đè lên thân nhân vật. Trên GPU thật, cảnh 3D giờ vẽ vào khung MSAA riêng rồi chép ra canvas; máy không có GPU giữ cách cũ.
- Video có nhân vật 3D vì vậy cũng được vẽ bằng GPU: mẫu `cartoon3d` (19 giây) render trong 14 giây thay vì 33.

## 1.0.1

### Sửa lỗi

- **Phần tử biến mất vài khung hình khi xuất video** (ví dụ cột biểu đồ, nhãn giá bật ra). Có hai nguyên nhân trong bộ nhớ đệm hình của bộ vẽ: ảnh đệm cũ không được bỏ khi nội dung đổi, và ảnh đệm được lưu lúc phần tử đang co về 0. Lỗi phụ thuộc số trang dựng song song nên không phải lần render nào cũng gặp. Đã kiểm tra 14 video mẫu, từng khung, với bản không dùng bộ đệm.
- Video mẫu trong `web/public/demos/` được dựng lại bằng bộ vẽ đã sửa.

### Mới

- **Linux + NVIDIA: vẽ hình bằng GPU qua OpenGL**, bật sẵn khi có card NVIDIA. Trên i7-7700 + RTX 3060, 13 video mẫu 2D nhanh hơn 10–50% so với vẽ bằng CPU. Video có nhân vật 3D giữ cách cũ. Tắt trong hộp thoại Phần cứng render hoặc bằng `RENDER_GPU_DRAW=0`. Nếu trình duyệt báo lỗi GPU, app render lại bằng CPU.
- `scripts/install-tts.sh` dùng Python 3.12 riêng khi máy có `uv`; `THIRD_PARTY.md` ghi giấy phép các model giọng đọc.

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
