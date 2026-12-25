# Triển khai AI Video Studio bằng Docker

Hướng dẫn cài app lên **máy chủ triển khai** (không phải máy dev). Image đóng gói sẵn:

- Editor (web) và server
- Motion Canvas + seek2mp4 (Electron) để render, ffmpeg
- Whisper (phụ đề), yt-dlp (tải link YouTube…), gdown (tải thư mục Google Drive)
- Đọc bài viết từ link (Readability + linkedom, cài qua `npm ci`) và tìm ảnh minh họa miễn phí: máy chủ cần ra được Internet tới trang báo, `api.openverse.org` và `commons.wikimedia.org`
- Nhân vật 3D hoạt hình (three.js, cài qua `npm ci`): vẽ bằng WebGL phần mềm nên không bắt buộc có GPU, nhưng chậm hơn cảnh thường vài lần. Có GPU NVIDIA thì app tự dùng GPU cho cảnh 3D. Ảnh chân dung nhân vật mẫu nằm ở `web/public/characters/`, dựng lại bằng `node tools/characters.mjs`
- Video từ tài liệu Word / PDF: `.docx` đọc trực tiếp; PDF dùng **poppler-utils** (`pdftotext`, `pdfimages`, `pdftoppm`, đã thêm vào Dockerfile — image cũ cần build lại). File tải lên nằm ở `media/docs/` của từng dự án, bản đọc lưu ở `.cache/docs/` (xoá được trong Dọn dung lượng). File cũ `.doc`/`.odt`/`.rtf`/`.pptx` và ảnh trang của `.docx` cần LibreOffice — không cài sẵn vì rất nặng (~500 MB); nếu cần thì thêm `libreoffice-writer-nogui` vào dòng `apt-get install`
- 13 video mẫu + dự án mẫu cho thư viện template (thư mục `demos/` và `web/public/demos/`, có sẵn trong repo, không cần build). Dựng lại bằng `node tools/demos/build.mjs` (cần giọng đọc AI và mạng)
- **Claude Code CLI**: mỗi nơi triển khai đăng nhập bằng tài khoản Claude của riêng mình
- Giọng đọc AI: VieNeu-TTS (tiếng Việt) và Kokoro (tiếng Anh), có thể tắt

---

## 1. Yêu cầu máy chủ

| | Tối thiểu | Khuyến nghị |
|---|---|---|
| CPU | 4 nhân x86_64 | 8 nhân trở lên |
| RAM | 8 GB | 16–32 GB (render nhanh hơn, tránh lỗi thiếu RAM) |
| Ổ đĩa | 20 GB trống | 50 GB+ (media và video xuất) |
| Hệ điều hành | Linux có Docker Engine 24+ và Docker Compose v2 | Ubuntu 22.04/24.04 |

### Cài Docker (Ubuntu)

```bash
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER     # đăng xuất rồi đăng nhập lại để có hiệu lực
docker compose version            # phải in ra phiên bản v2.x
```

---

## 2. Cài đặt

```bash
git clone https://github.com/tekarratter/ai-video.git
cd ai-video

# (tuỳ chọn) đặt mật khẩu admin cho lần chạy đầu
echo "AIV_ADMIN_PASSWORD=MatKhauManh2026" > .env

docker compose up -d --build      # lần đầu mất khoảng 10–20 phút (tải Chrome, model giọng đọc…)
docker compose logs -f            # xem log, Ctrl+C để thoát
```

Mở trình duyệt: **http://<địa-chỉ-máy-chủ>:5180**

### Máy chủ không có mạng ra GitHub / muốn build một lần, chạy nhiều nơi

Build image ở một máy có Docker rồi chép sang máy chủ:

```bash
# máy build
docker compose build
docker save ai-video:latest | gzip > ai-video-image.tgz
scp ai-video-image.tgz docker-compose.yml user@may-chu:~/ai-video/

# máy chủ
cd ~/ai-video
gunzip -c ai-video-image.tgz | docker load
docker compose up -d --no-build
```

- Đăng nhập lần đầu bằng `admin` / mật khẩu trong `.env`. Nếu không đặt, mật khẩu mặc định là `Hoang2026`.
- App sẽ yêu cầu **đổi mật khẩu** ngay.
- Thêm tài khoản cho người khác: menu tài khoản (góc trên phải) → **Quản lý tài khoản**.

---

## 3. Kết nối Claude Code (tài khoản Claude của bạn)

Phần chat AI chỉ hoạt động sau khi admin kết nối tài khoản Claude. Vào menu tài khoản → **Tài khoản Claude Code**, rồi chọn **một** trong ba cách:

### Cách 1: Đăng nhập Claude (gói Pro / Max)
1. Bấm **Lấy link đăng nhập**. Một tab mới mở ra trang đăng nhập của Claude.
2. Đăng nhập và bấm **Authorize**.
3. Trang hiện ra một **mã (code)**. Copy mã, dán vào ô trong app rồi bấm **Xác nhận**.

Nếu muốn dùng tài khoản Anthropic Console (trả theo lượng dùng), bấm "…hoặc bằng tài khoản Console".

### Cách 2: Token dài hạn (gói Pro / Max)
1. Trên máy bất kỳ đã cài Claude Code, chạy `claude setup-token` rồi đăng nhập.
2. Copy token dạng `sk-ant-oat01-…`, dán vào tab **Token dài hạn** và bấm **Lưu**. Token có hiệu lực khoảng 1 năm.

### Cách 3: API key (Anthropic Console, trả theo lượng dùng)
1. Tạo key tại https://console.anthropic.com/settings/keys.
2. Dán key dạng `sk-ant-api03-…` vào tab **API key** và bấm **Lưu**.

**Thông tin thêm:**
- Kết nối xong, ô chat bên trái hoạt động ngay.
- Đổi tài khoản sẽ khởi động lại phiên Claude, lịch sử chat vẫn giữ.
- Thông tin đăng nhập nằm trong volume `home` của container, không nằm trong image hay repo.

---

## 4. Dữ liệu và sao lưu

| Volume | Nội dung |
|---|---|
| `ai-video_workspace` → `/app/workspace` | Các dự án: timeline, media, video xuất |
| `ai-video_home` → `/home/node` | Tài khoản app, đăng nhập Claude Code, lịch sử chat, cache model |
| `./library/music` → `/app/library/music` | Nhạc riêng: bỏ file mp3/m4a vào đây, thư mục con được dùng làm thể loại |

### Sao lưu từng dự án ngay trong app

Mở **Dự án** (nút 📁 trên thanh trên cùng):

- Nút **⬇ Sao lưu** trên mỗi dự án tải về một file `.zip` gồm: timeline (`project.json`), toàn bộ media, video đã xuất (có thể bỏ), motion component và hội thoại Claude của dự án.
- **Khôi phục từ file…** tải file `.zip` lên và tạo thành một **dự án mới** (không ghi đè dự án đang có). Motion component chỉ được thêm nếu chưa có.
- Tải lên được chia thành từng phần 8 MB nên chạy được qua Cloudflare Tunnel / proxy giới hạn 100 MB mỗi request.

**Chuyển dự án từ máy dev sang máy chủ mới:** ở máy dev bấm Sao lưu → ở máy chủ bấm Khôi phục từ file.

### Sao lưu toàn bộ (volume)

```bash
docker run --rm -v ai-video_workspace:/data -v $PWD:/backup alpine tar czf /backup/workspace-$(date +%F).tgz -C /data .
docker run --rm -v ai-video_home:/data -v $PWD:/backup alpine tar czf /backup/home-$(date +%F).tgz -C /data .
```

Khôi phục: tạo lại volume rồi giải nén ngược với `tar xzf … -C /data`.

---

## 5. Cấu hình

Đặt trong file `.env` cạnh `docker-compose.yml`, hoặc sửa trực tiếp `docker-compose.yml`:

| Biến | Mặc định | Ý nghĩa |
|---|---|---|
| `AIV_ADMIN_PASSWORD` | `Hoang2026` | Mật khẩu admin, chỉ dùng cho **lần chạy đầu** (sau đó đổi trong app) |
| `RENDER_HARDWARE` | `auto` | Phần cứng mã hóa video: `auto`, `nvidia`, `intel`, `apple`, `cpu`. Đổi được trong app: menu ▾ cạnh nút Render → **Phần cứng render** |
| `RENDER_CONCURRENCY` | `0` | Số trang dựng song song, `0` = tự động (theo số nhân thật và RAM). Đặt nhiều hơn số nhân thật thường chậm đi. Máy ít RAM: `1` hoặc `2` |
| `RENDER_TIMEOUT_MS` | `600000` | Thời gian tối đa chờ một frame (máy thiếu RAM có thể rất chậm) |
| `RENDER_MAX_SCENE_SEC` | `15` | Render theo từng cảnh (mỗi clip của track chính); cảnh dài hơn số giây này được chia nhỏ. Cảnh không đổi được dùng lại ở lần render sau, render bị dừng/lỗi làm tiếp phần còn lại |
| `TELEGRAM_BOT_TOKEN` | *(trống)* | Token bot Telegram (tạo bằng @BotFather). Để trống thì admin nhập trong app: menu tài khoản → **Bot Telegram (admin)** (lưu ở `~/.config/ai-video/telegram.json` của user chạy server — trong container là `/home/node/.config/ai-video`, nằm trong volume `home` nên vẫn còn khi tạo lại container). Đặt biến này thì ô nhập trong app bị khoá. Mỗi user tự bấm “Kết nối Telegram” để nhận tin khi render **của mình** xong. Máy chủ cần ra được Internet tới `api.telegram.org` (bot dùng long polling, không cần mở cổng) |
| `TELEGRAM_SEND_VIDEO` | `1` | Gửi kèm file video vào Telegram khi dưới 50 MB (giới hạn của bot). `0` = chỉ gửi link |
| `AIV_PUBLIC_URL` | *(trống)* | Địa chỉ người dùng mở app (vd `https://video.congty.vn`), dùng cho link tải trong tin Telegram. Trống = lấy theo trình duyệt lúc bấm Render |
| `RENDER_PARTS_DAYS` | `14` | Cảnh đã render (trong `workspace/.cache/render-parts`) không dùng tới sau số ngày này thì tự xoá. Có thể xoá tay trong **Dọn dẹp ổ cứng** |
| `PREVIEW_PROXY` | `1` | Tự tạo bản xem trước nhẹ (≤960 px, 30 fps, ~1 Mbps, trong `workspace/.cache/proxy`) cho video nặng của dự án đang mở, để xem trước mượt trên điện thoại / mạng chậm. Chạy nền ưu tiên thấp, tạm dừng khi đang render. Video xuất ra luôn dùng file gốc. `0` = tắt |
| build arg `WITH_TTS` | `1` | Đặt `"0"` để bỏ giọng đọc AI, image nhẹ hơn khoảng 1,5 GB |
| build arg `CLAUDE_CODE_VERSION` | `latest` | Ghim phiên bản Claude Code CLI |

### Dùng GPU

- **NVIDIA:** cài driver và `nvidia-container-toolkit` trên máy chủ, bỏ dấu `#` ở khối `deploy:` trong `docker-compose.yml`.
- **Intel Quick Sync:** bỏ dấu `#` ở khối `devices:` (`/dev/dri`). User trong container cần quyền đọc `/dev/dri/renderD128` (thêm `group_add` với nhóm `render` của máy chủ nếu bị từ chối).
- **Mac Apple Silicon:** Docker trên Mac không dùng được GPU. Chạy trực tiếp bằng `npm run dev`.

Sau đó `docker compose up -d` và mở **Phần cứng render** để kiểm tra.

### Nâng cấp từ bản dùng Remotion (0.1.0)

Lần chạy đầu, thư mục component cũ được cất sang `workspace/custom-remotion-<ngày giờ>` và thay bằng bộ component Motion Canvas. Dự án, media và video giữ nguyên.
Component **tự viết** cần viết lại; có thể nhờ Claude trong app làm (hướng dẫn nằm trong `workspace/CLAUDE.md`).

Đổi cổng: sửa `ports: - "8080:5180"` trong `docker-compose.yml`.

---

## 6. Mở ra Internet (HTTPS)

App chỉ nên mở ra Internet qua reverse proxy có HTTPS. Ví dụ với **Caddy**, file `Caddyfile`:

```
video.example.com {
    reverse_proxy localhost:5180
}
```

Caddy tự xin chứng chỉ HTTPS và WebSocket hoạt động sẵn. Với **Nginx**, cần thêm:

```nginx
location / {
    proxy_pass http://127.0.0.1:5180;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    client_max_body_size 8g;          # cho phép upload file lớn
    proxy_request_buffering off;
    proxy_read_timeout 3600s;
}
```

Đường dẫn `/mcp` (kết nối Claude qua MCP, xem [MCP.md](MCP.md)) đi chung reverse proxy này, không cần cấu hình thêm.

Khi đã có reverse proxy, nên đổi `ports` thành `"127.0.0.1:5180:5180"` để không ai vào thẳng cổng 5180 được.

---

## 7. Cập nhật phiên bản mới

```bash
cd ai-video
git pull
docker compose up -d --build
```

- Dữ liệu trong volume được giữ nguyên.
- **Không cập nhật khi đang render hoặc upload**, vì tác vụ đang chạy sẽ bị huỷ. Kiểm tra tab **Jobs** trước.
- Hướng dẫn cho Claude (`workspace/CLAUDE.md`, quyền `.claude/settings.json`) luôn được cập nhật theo image.
- Motion component trong `workspace/custom`: file mới được thêm, file còn nguyên bản cũ được **cập nhật** theo image; file bạn (hoặc Claude) đã sửa được giữ nguyên và ghi log `edited in the workspace, keeping it`. Trước khi build image mới, chạy `node scripts/custom-history.mjs` (cập nhật `docker/custom-history.sums`, danh sách các bản đã phát hành).

---

## 8. Lệnh hữu ích

```bash
docker compose ps                                  # trạng thái
docker compose logs -f --tail 100                  # log
docker compose restart                             # khởi động lại (huỷ job đang chạy)
docker exec -it ai-video tmux attach -t ai-video   # xem / gõ trực tiếp vào Claude Code (thoát: Ctrl+b rồi d)
docker exec -it ai-video bash                      # vào shell của container
docker compose down                                # dừng (giữ dữ liệu)
```

---

## 9. Xử lý sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| Chat báo "Claude Code chưa đăng nhập" | Menu tài khoản → Tài khoản Claude Code → kết nối (mục 3) |
| Đăng nhập Claude báo lỗi mã | Lấy link mới (mỗi link chỉ dùng một lần) rồi dán đúng mã, không thừa khoảng trắng |
| Render lỗi hoặc dừng đột ngột | Thường do thiếu RAM: dùng **Render nháp**, đặt `RENDER_CONCURRENCY=1`, hoặc tăng RAM |
| Không thấy GPU trong **Phần cứng render** | Container chưa được cấp GPU: xem mục *Dùng GPU* ở phần 5, rồi bấm **Kiểm tra lại** |
| Upload file lớn bị ngắt | Reverse proxy chặn kích thước hoặc timeout: xem cấu hình Nginx ở mục 6 |
| Màn hình trắng sau khi cập nhật | Tải lại trang không dùng cache: **Ctrl+Shift+R** |
| Quên mật khẩu admin | Xoá file người dùng rồi khởi động lại; tài khoản mặc định sẽ được tạo lại: `docker exec ai-video rm /home/node/.config/ai-video/users.json && docker compose restart` |
| Tải nhạc chậm | Server nhạc Incompetech đôi khi chậm (1–3 phút một bài). Bài đã tải được lưu cache |
| Giọng đọc lần đầu chậm | Lần đầu cần nạp model, mất khoảng 15 giây. Các lần sau nhanh hơn |
| Chữ tiếng Việt bị tách ("Đồ ng") | Font nằm sẵn trong repo (`engine/fonts/`, nạp từ `engine/fonts.ts`), render không cần mạng. Khi thêm font, chạy `node scripts/fetch-fonts.mjs` trên máy có mạng rồi build lại image |
