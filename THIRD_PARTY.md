# Giấy phép của các thành phần bên thứ ba

Mã nguồn của AI Video Studio theo giấy phép **Apache-2.0** (file `LICENSE`). Các thành phần dưới đây giữ giấy phép riêng của tác giả.
Đây là bản tổng hợp để tra cứu, không phải tư vấn pháp lý.

## Dựng và render video

| Thành phần | Giấy phép | Ghi chú |
|---|---|---|
| [Motion Canvas](https://github.com/motion-canvas/motion-canvas) 3.17.2 (`core`, `2d`) | MIT | Miễn phí, không giới hạn số người trong công ty |
| [seek2mp4](https://www.npmjs.com/package/seek2mp4) 0.2.10 | Apache-2.0 | Bộ render. [Bản fork của repo này](https://github.com/tekarratter/seek2mp4) là 0.2.9; app dùng bản mới hơn trên npm |
| Electron 45 | MIT | seek2mp4 dùng để vẽ khung hình; có kèm Chromium và các giấy phép của Chromium |
| three.js | MIT | Nhân vật 3D |
| FFmpeg | LGPL / GPL | **Không** đi kèm repo, dùng bản cài trên máy (Docker cài từ Debian). Bản có x264 theo GPL |

App **không còn dùng Remotion** từ phiên bản 1.0.0, nên không cần Remotion Company License.

H.264 có thể liên quan tới bằng sáng chế (Via LA) khi phân phối video ở quy mô lớn. Điều này đúng với mọi công cụ xuất H.264.

## Thư viện npm khác

React, Vite, esbuild, Express, Zustand, xterm.js, chokidar, multer, ws, zod, MCP SDK: MIT. linkedom: ISC. Readability: Apache-2.0.
Các gói phụ thuộc gián tiếp theo MIT, ISC, BSD hoặc Apache-2.0; riêng dữ liệu `caniuse-lite` (chỉ dùng lúc build) theo CC BY 4.0.
Xem đủ danh sách: `npm ls --all`, file giấy phép nằm trong từng thư mục `node_modules/<gói>`.

## Font chữ (`engine/fonts/files/`)

Tải từ Google Fonts: Be Vietnam Pro, Inter, Montserrat, Playfair Display, Patrick Hand, Itim, Noto Serif, Anton, Arimo, Tinos, Cousine.
Tất cả theo SIL Open Font License 1.1. Dùng trong video thương mại được.

## Phong cách phim

**Bộ của Studio** (`workspace/custom/styles/`: `catalog.json`, `StyleScene.tsx`, `posters/`) là một phần của repo này, giấy phép Apache-2.0. Nội dung được viết riêng cho app, không sao chép hay chuyển thể từ tài liệu của Lemo-Opuscar; ảnh xem trước do chính app vẽ. Dùng trong video thương mại được, không cần ghi công.

**[Lemo-Opuscar](https://github.com/lemomo-ai/lemo-opuscar)** (tuỳ chọn) không nằm trong repo này; app chỉ tải về máy khi người dùng bấm *Tải thư viện*. Theo file LICENSE của họ:

- Video làm theo thư viện là của người làm, kể cả video thương mại, không cần ghi công ("Films you make").
- File mô tả phong cách (`STYLE.md`, `DIRECTOR.md`…): **CC BY-NC 4.0**, kèm quyền bổ sung cho bạn và những người cùng làm phim (nhân viên, nhà thầu, khách hàng) được đọc, làm theo, sao chép, chỉnh sửa để làm phim của mình.
- Cần xin phép tác giả khi bán các file này, chia sẻ ra ngoài nhóm làm phim, hoặc đưa chúng (nguyên bản, một phần hay bản đã sửa) vào sản phẩm hay dịch vụ nhằm lợi ích thương mại. Vì vậy đừng đóng gói `workspace/lemo-opuscar/` vào bản phân phối của app.
- Ảnh poster và phim mẫu: CC BY 4.0 (ghi công khi dùng lại). Mã nguồn: MIT.

Đây là tóm tắt để tham khảo, không phải tư vấn pháp lý; văn bản có hiệu lực là file LICENSE của thư viện đó.

## Ảnh, video, nhạc trong demo

- Ảnh: Flickr / Wikimedia Commons, giấy phép CC BY, CC BY-SA hoặc CC0. Tên tác giả và link từng ảnh: `tools/demos/sources.json`.
- Video: Big Buck Bunny © Blender Foundation, CC BY 3.0.
- Nhạc: Kevin MacLeod (incompetech.com), CC BY 4.0. Dùng trong video đăng công khai phải ghi công.

Ảnh CC BY-SA yêu cầu chia sẻ bản phái sinh theo cùng giấy phép. Nên thay ảnh demo bằng ảnh của bạn trước khi đăng video.

## Mô hình AI và dịch vụ (cài riêng, không nằm trong repo)

Giọng đọc (`scripts/install-tts.sh`), theo trang của từng dự án ngày 25/12/2026:

- VieNeu-TTS v3 Turbo (tiếng Việt): Apache-2.0. Tác giả cho phép dùng các giọng có sẵn trong video thương mại. Nhân bản giọng người khác phải được họ đồng ý.
- MOSS-Audio-Tokenizer-Nano (VieNeu dùng kèm): Apache-2.0.
- Kokoro-82M (tiếng Anh): Apache-2.0. Gói Python đi kèm có `phonemizer` (GPL-3.0-or-later): chạy nội bộ bình thường; nếu phân phối lại bản đã cài sẵn (ví dụ Docker image có TTS) thì phải tuân theo GPL.

VieNeu-TTS, Kokoro, faster-whisper, yt-dlp và Claude Code có giấy phép và điều khoản riêng. Kiểm tra trang của từng dự án,
nhất là giấy phép của **mô hình giọng đọc**, trước khi dùng cho video thương mại.
