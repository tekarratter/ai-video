# AI Video Studio

Trình dựng video bằng **Motion Canvas**, xuất MP4 bằng **seek2mp4**, làm việc cùng **Claude Code**. Chat trên panel và chat trong CLI là **cùng một phiên**.

![Màn hình dựng phim](docs/images/editor.jpg)

> **Bản 1.0.0 không còn dùng Remotion**, nên công ty trên 3 người không phải mua Remotion Company License.
> Xem [các thay đổi và cách nâng cấp](CHANGELOG.md) và [giấy phép của từng thành phần](THIRD_PARTY.md).

| | |
|---|---|
| ![Trang chủ](docs/images/home.jpg) | ![Chọn phần cứng render](docs/images/hardware.jpg) |
| Trang chủ: tạo video từ bài viết, Word/PDF, video mẫu | Chọn phần cứng render |

![Khung hình từ các video mẫu](docs/images/samples.jpg)

```
┌──────────────┬─────────────┬──────────────────────────┬─────────────┐
│ Claude Code  │ Compositions│        Preview           │ Inspector   │
│ (chat ⇄ CLI) │ Assets      │   (Motion Canvas)        │ Jobs        │
│              │ Motion      │                          │             │
│              ├─────────────┴──────────────────────────┴─────────────┤
│              │ Timeline: layer, clip, chuyển cảnh, phụ đề, playhead │
└──────────────┴──────────────────────────────────────────────────────┘
```

## Chạy

> **Clone video mẫu → template:** tải một video lên, app phân tích cảnh, lời, nhịp và lưu thành template để làm video mới cùng cấu trúc. Xem **[docs/CLONE-VIDEO.md](docs/CLONE-VIDEO.md)**.

> **Windows (chỉ CPU):** chạy `ai-video.bat` — tự cài và chạy bằng một lệnh. Xem **[README-windows.md](README-windows.md)**.

```bash
npm install
npx seek2mp4 setup   # một lần: tải Electron (~160 MB), kiểm tra GPU, render thử 1 giây
npm run dev          # server :3001 + giao diện :5180  →  mở http://<máy>:5180
```

Chạy lâu dài trong tmux (khuyên dùng): `scripts/start.sh` → session `ai-video-server`
(xem log: `tmux attach -t ai-video-server` hoặc `logs/server.log`; chạy lại script để restart).

Tự chạy khi khởi động máy (systemd user service):

```bash
cp deploy/ai-video.service ~/.config/systemd/user/   # sửa WorkingDirectory/ExecStart/PATH nếu khác
loginctl enable-linger $USER                        # chạy cả khi chưa đăng nhập
systemctl --user daemon-reload && systemctl --user enable --now ai-video.service
```

Lần đầu, panel chat sẽ hiện hộp thoại "trust folder" của Claude Code cho thư mục `workspace/`. Bấm chọn ngay trên panel.

**Dùng chung CLI:** server chạy `claude` trong tmux session `ai-video`. Mở terminal và gõ:

```bash
tmux attach -t ai-video      # thoát mà không tắt Claude: Ctrl+b rồi d
```

Gõ ở terminal thì panel thấy, gõ ở panel thì terminal thấy. Panel còn có tab **Terminal** hiển thị chính màn hình CLI đó.

Biến môi trường: `PORT` (3001), `WEB_PORT` (5180), `TMUX_SESSION` (ai-video), `CLAUDE_ARGS` (ví dụ `--model opus`),
`CLAUDE_AUTOSTART=0` để không tự khởi động Claude, `WHISPER_MODEL` (small),
`RENDER_HARDWARE` (auto), `RENDER_CONCURRENCY` (0 = tự động). `scripts/start.sh` đọc thêm biến từ file `.runtime/env` nếu có.

## Triển khai bằng Docker (kèm Claude Code)

Máy dev chạy trực tiếp bằng `scripts/start.sh`, không build Docker. Muốn triển khai lên máy chủ khác thì xem **[docs/DEPLOY-DOCKER.md](docs/DEPLOY-DOCKER.md)**. Tài liệu đó gồm: yêu cầu máy chủ, cài đặt, kết nối tài khoản Claude Code, sao lưu, HTTPS, cập nhật và xử lý sự cố.

```bash
git clone https://github.com/tekarratter/ai-video.git && cd ai-video && docker compose up -d --build
```

## Tính năng

- **Nội dung:** video, ảnh, nhạc (kéo thả hoặc tải file), **link YouTube/Vimeo/TikTok** (yt-dlp), motion graphic (component Motion Canvas).
- **Tự chuyển định dạng khi nhập:** HEIC/TIFF → JPG, ảnh > 3840px được thu nhỏ, video HEVC/ProRes/10-bit/MOV → H.264 MP4
  (cạnh dài tối đa 1920px, đổi bằng `MAX_VIDEO_SIDE`). Upload chạy nền, xem tiến độ ở tab Jobs.
- **Timeline:** track `sequence` (clip nối tiếp, có chuyển cảnh fade/slide/wipe/flip/clock-wipe), `overlay` (text/ảnh/video/motion đặt tự do), `audio`, phụ đề.
  Kéo để di chuyển hoặc đổi thứ tự, kéo mép để trim, có snap. Phím: `S` cắt, `Delete` xoá, `Space` phát, `Ctrl+Z`/`Ctrl+Shift+Z`, `Ctrl+D` nhân bản.
- **Inspector:** form Schema/JSON cho từng clip, cài đặt khung hình (16:9, 9:16, 1:1…), phụ đề, các action.
- **AI (Claude Code):** sửa `project.json` hoặc viết component trong `workspace/custom/` → preview cập nhật ngay, Ctrl+Z để hoàn tác.
  Mỗi tin nhắn tự kèm ngữ cảnh UI (playhead, clip đang chọn). Có thể đính kèm ảnh/video vào chat.
- **Công cụ cho AI** (`tools/vedit.mjs`): `info`, `import <file|url>`, `frames`/`frame`/`still` (để Claude "nhìn" video),
  `transcribe` (faster-whisper), `silence`/`cut-silence`, `subtitles`, `scenes`, `render`, `validate`.
- **Đăng YouTube:** Jobs → Exports → ▶ YouTube (hoặc nút "Đăng YouTube" sau khi render). Lần đầu cần tạo OAuth client
  loại *Desktop app* trên Google Cloud (bật YouTube Data API v3) — hướng dẫn hiện ngay trong hộp thoại. Token lưu ở
  `~/.config/ai-video/youtube.json`. Project Google chưa qua audit của YouTube thì video đăng qua API bị khoá ở chế độ riêng tư.
- **Render:** seek2mp4 ra MP4 trong `workspace/exports/`, mã hóa bằng GPU nếu có. Có chế độ nháp (½ độ phân giải). Xem mục *Tốc độ render*.
- **Video giới thiệu sản phẩm** (template): style banner bài viết của shop công nghệ (ảnh sản phẩm tràn khung, lớp màu thương hiệu,
  logo, nhãn, tiêu đề đậm 2 dòng), gồm các cảnh intro, thông số, giá + hotline. `vedit thumbnail` xuất ảnh thumbnail cùng style.
- **Trang chọn template** (trang chủ → *Chọn template*, hoặc link `/#templates`): 3 tab — template dựng sẵn (lọc theo nhóm,
  khung hình), **phong cách phim** và mẫu của tôi (clone từ video). Tab *Phong cách phim* có hai nguồn:
  - **Bộ của Studio** (mặc định, 43 phong cách trong 9 nhóm: bản tin tối, bảng phấn, bản vẽ kỹ thuật, công trường an toàn,
    bê tông cốt thép, bản vẽ CAD, đêm neon, trailer…). Bộ này được viết riêng cho app, nằm trong repo (`workspace/custom/styles/`) theo Apache-2.0: **dùng thương mại
    được**, không cần ghi công. Mỗi phong cách có bảng màu, chữ, bố cục, chuyển động, nhịp dựng, âm thanh; component
    `StyleScene` dựng sẵn cảnh tiêu đề, danh sách, con số, trích dẫn. `vedit styles [từ khoá]` để tra, `vedit style <slug>` để
    xem đầy đủ, `node tools/style-posters.mjs` để vẽ lại ảnh xem trước.
  - **[Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar)** (tuỳ chọn, ~100 phong cách, tải thêm bằng nút *Tải thư viện*
    vào `workspace/lemo-opuscar/`, không nằm trong repo). Theo LICENSE của họ, video bạn làm ra là của bạn, kể cả video thương
    mại; riêng bản mô tả `STYLE.md` là CC BY-NC 4.0 nên không được bán, chia sẻ rộng rãi hay đưa vào sản phẩm, dịch vụ thương
    mại nếu chưa xin phép.

  App hiện thông báo giấy phép mỗi khi chọn một phong cách, kèm giải thích và nút hỏi AI:

  ![Bộ phong cách của Studio](docs/images/styles.jpg)

- **Dựng lại theo phong cách** (nút tím cạnh Render trong dự án đang mở): chọn một trong ~100 phong cách → Claude dựng lại dự án
  hiện tại theo phong cách đó. Hai mức: *chỉ đổi hình ảnh* (giữ lời, giọng, thời lượng) hoặc *dựng lại toàn bộ*; mặc định nhân
  bản dự án gốc trước khi sửa.
- **MCP:** Claude Code / Claude Desktop / claude.ai điều khiển app từ xa (tạo video, sửa phim, xem khung hình, render).
  Tạo token ở menu tài khoản → *Kết nối Claude (MCP)*. Hướng dẫn: [docs/MCP.md](docs/MCP.md).

## Cấu trúc

```
server/      Express + WebSocket, cầu nối Claude (tmux + đọc transcript), render
engine/      Bộ vẽ Motion Canvas: dựng timeline từ project.json, dùng cho cả xem trước và xuất video
shared/      Model timeline dùng chung (web, engine, tools), IO, tải URL
tools/       vedit.mjs (CLI cho Claude), transcribe.py
mcp/         MCP server (HTTP /mcp trong server, stdio: mcp/stdio.mjs)
web/         Giao diện React (Vite)
workspace/   Thư mục làm việc của Claude: CLAUDE.md, project.json, media/, custom/, exports/
```

## Tốc độ render

Bộ vẽ chỉ làm lại phần thay đổi trong khung hình, seek2mp4 lấy thẳng ảnh từ bộ nhớ của trình duyệt (không chụp ảnh màn hình ra file) rồi chuyển cho bộ mã hóa.
Chọn phần cứng ở menu **▾** cạnh nút Render → **Phần cứng render**.

| Lựa chọn | Dùng khi | Vẽ khung hình | Mã hóa | Đã thử thật |
|---|---|---|---|---|
| NVIDIA | GeForce, RTX, Quadro | Windows: GPU. Linux: GPU qua OpenGL (bật sẵn, tắt được trong cài đặt); khung hình vẫn chép về RAM trước khi mã hóa | NVENC | Linux, RTX 3060 |
| Intel Quick Sync | CPU Intel có đồ họa tích hợp | Windows: GPU. Linux: CPU | QSV / VA-API | Chưa |
| Apple Silicon | Mac M1 trở lên | Metal | VideoToolbox nếu được, không thì x264 | Chưa |
| CPU | Mọi máy | CPU | x264 | Linux, i7-7700 |

Đo trên i7-7700 + RTX 3060, Linux, xuất bản chất lượng cao, gồm cả âm thanh và ghép cảnh:

| Video mẫu | Dài | Bản cũ (Remotion, 4 luồng) | Bản 1.0.0 |
|---|---|---|---|
| `vox`, 1920×1080 | 14,6 giây | 53 giây | **11,5 giây** (vẽ bằng CPU: 14) |
| `news-60s`, 1080×1920 | 22 giây | 29 giây | **16 giây** (vẽ bằng CPU: 21) |
| `doodle`, 1920×1080 | 9,8 giây | chưa đo | **8,3 giây** (vẽ bằng CPU: 16) |
| `cartoon3d` (nhân vật 3D), 1920×1080 | 19 giây | chưa đo | **14 giây** (ghép hình bằng CPU: 33) |

Mỗi mẫu đo một lần; tốc độ thật tùy máy và nội dung. Nhiều blur, đổ bóng hoặc video chồng lớp thì chậm hơn. 

**Linux + NVIDIA:** trình duyệt vẽ canvas bằng GPU qua OpenGL (EGL). Trên máy thử, 14 video mẫu nhanh hơn 10–60% so với vẽ bằng CPU, hình lệch không quá mức mắt thấy được (PSNR từ 36 dB). Giới hạn còn lại:

- seek2mp4 chưa lấy được khung hình thẳng từ GPU trên Linux, nên mỗi khung vẫn chép về RAM. Vì vậy chế độ này chạy 3 trang song song (nhiều hơn thì chậm đi).
- Video có nhân vật 3D cũng dùng chế độ này từ bản 1.0.2 (`cartoon3d`: 33 → 14 giây).
- Vulkan không dùng được trên máy thử: tiến trình đồ họa của trình duyệt sập.
- Tắt bằng ô *Vẽ hình bằng GPU NVIDIA* trong hộp thoại Phần cứng render, hoặc `RENDER_GPU_DRAW=0`.

## Phụ thuộc hệ thống

Node.js ≥ 22.12, `ffmpeg`, `tmux`, `claude` (Claude Code CLI), Python 3 + `faster-whisper`, `yt-dlp`
(`pip install --user faster-whisper yt-dlp pillow-heif`). Trên Linux không có màn hình, Electron cần thêm vài thư viện:
`sudo apt install libnss3 libgtk-3-0 libgbm1 libasound2` (Ubuntu 24.04: `libasound2t64`, `libgtk-3-0t64`).

## Giấy phép

Mã nguồn: [Apache-2.0](LICENSE). Motion Canvas theo MIT, seek2mp4 theo Apache-2.0; cả hai dùng được cho công ty mọi quy mô, không mất phí.
Bộ phong cách của Studio thuộc repo này (Apache-2.0, dùng thương mại được). Font, nhạc, ảnh demo và thư viện Lemo-Opuscar (tuỳ chọn) có giấy phép riêng: xem [THIRD_PARTY.md](THIRD_PARTY.md).
