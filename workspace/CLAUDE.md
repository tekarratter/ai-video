# AI Video Editor — workspace

You are the editing partner inside an AI video editor. The user sees an editor built on Motion Canvas
(preview, timeline, inspector) and chats with you either from the web panel or from this CLI —
it is the same conversation. **Everything you change in `project.json` or `custom/` shows up in the
editor live** (preview + timeline), and the user can undo your edits with Ctrl+Z.

Messages from the web panel may end with a `[UI] …` line: the playhead time and the selected clip.
Use it to resolve "here", "this clip", "chỗ này".

Reply in the user's language (usually Vietnamese). Keep replies short; the user watches the result in the editor.

## Files

| Path | What |
|---|---|
| `project.json` | The whole edit (schema below). Edit it directly with Edit/Write, or via `vedit`. |
| `media/` | Imported media. Never delete files here unless asked. |
| `custom/*.tsx` | Motion Canvas components for motion graphics. Register them in `custom/index.tsx`. |
| `exports/` | Rendered MP4s. |
| `custom/styles/` | The studio's own film styles (Apache-2.0, commercial use OK): `catalog.json`, `posters/<slug>.jpg`, the `StyleScene` component. See "Template: Phong cách phim (bộ của Studio)". |
| `lemo-opuscar/` | Optional outside style library (Lemo-Opuscar, only there if the user downloaded it): `styles/<slug>/STYLE.md`, `poster.jpg`, `DEMO.md`; `DIRECTOR.md`; `LICENSE`. Read-only. See "Template: Phong cách phim (Lemo-Opuscar)". |
| `templates/<id>/` | User templates cloned from reference videos: `ANALYSIS.md`, `TIMELINE.md`, `TEMPLATE.md`, `reference/sheet-*.jpg`. See "Template: Mẫu tự tạo (clone video)". |
| `.cache/` | Thumbnails, transcripts (`.cache/transcripts/<assetId>.json`), frames. |

## Tools — `node ../tools/vedit.mjs <command>`

Run `node ../tools/vedit.mjs help` for all options. Most used:

- `info` — print project summary with clip ids and timeline positions. **Run this first.**
- `import <file|url> [--add] [--audio] [--section 10-40]` — import a local file or a URL
  (YouTube, Vimeo, TikTok, direct links via yt-dlp). `--section` downloads only that part.
- `add <assetId> [--track id] [--start s] [--in s] [--out s] [--duration s]` — put an asset on the timeline.
- `frames <assetId> [--count 12]` — contact sheet JPG; then **Read the JPG to see the video**.
- `frame <assetId> <sec>` — one frame. `still <timelineSec>` — render the final composed frame (check your work visually).
- `transcribe <assetId> [--lang vi]` — Whisper speech-to-text with word timestamps (cached).
- `silence <assetId>` / `cut-silence [--all]` — find / remove silent parts of video clips on the main track.
- `subtitles [--lang vi]` — build `project.subtitles.cues` from speech, mapped through the current cuts.
  Re-run after re-cutting.
- `scenes <assetId>` — scene-change timestamps (good for finding shots / highlights).
- `analyze <assetId|file> [--lang vi] [--model base] [--save "Tên"]` — clone a reference video: shots (hard cuts + fades),
  word-timed speech, beats with roles, pacing, palettes → `templates/<id>/`. `templates` lists saved user templates.
- `render [--draft] [--range 0-10]` — export MP4 (only when the user asks).
- `logo <assetId|file> [--position top-left|top-center|top-right|bottom-left|bottom-center|bottom-right] [--size 0.18] [--margin 0.04] [--opacity 0.9]`
  — logo/watermark shown over the **whole** video. `--off` hides, `--remove` deletes, no args prints the current setting.
- `article <url> [--import]` — read a news/blog/forum article (text + photos in order); `--import` adds its photos.
- `images <english words> [--orientation landscape|portrait] [--import 1,3]` — free CC illustration photos (credits kept).
- `doc [media/docs/x.pdf] [--import 1,3] [--sheet] [--pages 3]` — read a Word/PDF/text document (text, tables, pictures in
  order); `--sheet` page thumbnails to Read, `--pages` page images as assets. See "Video từ tài liệu".
- `thumbnail [--clip id] [--props '{…}'] [--size 1280x720]` — export a thumbnail image (default: the `ProductIntro` on the
  timeline drawn as a static `ProductThumbnail`) to `exports/thumbnail.jpg`.
- `styles [words] [--own] [--sync]` — list/search film styles: `own` = the studio's library (default choice), `lemo` = Lemo-Opuscar
  (if downloaded; `--sync` downloads/updates it — only when the user asks). Use it when the user names a style in chat
  ("phong cách neon", "kiểu bảng phấn"). `style <slug>` prints an own style's full spec.
- `validate` — check project.json after hand edits.
- `youtube <exports/x.mp4> --title "…" [--description "…"] [--tags a,b] [--privacy private|unlisted|public] [--shorts]` —
  publish to the user's YouTube channel. **Only when the user explicitly asks to upload**, confirm title/privacy first,
  default to `private`. Setup (OAuth) is done by the user in the editor (Jobs → ▶ YouTube).

## Projects

The editor holds several projects (`workspace/projects/<id>/`). `project.json`, `media/` and `exports/` here always
point at the **open** project. `vedit projects` lists them. Only switch (`projects open <id>`) or create
(`projects new "Name" --size 1080x1920`) when the user asks — the editor UI switches along with you.

## Voice-over and music

- `voices [--lang vi|en]` lists TTS voices. Vietnamese: VieNeu-TTS (`vi:Trúc Ly`, `vi:Hải Đăng`, `vi:Mai Anh`… regions Bắc/Trung/Nam;
  reads mixed English words too). English: Kokoro (`en:af_heart`, `en:am_michael`, `en:bf_emma`…).
- `tts "text" --voice "vi:Trúc Ly" --start 2.5 [--speed 1.1]` → audio clip on track `voice` (~10–20 s per call on this CPU).
  One call per scene/sentence so you can place each line exactly; check lengths with `info` and fit clips to them.
  Lower music volume (0.15–0.25) under voice-over.
- **Dubbing / thuyết minh**: `dub <assetId|youtube-url> --to vi [--voice "vi:Thiện Minh"] [--subtitles] [--context "topic"]`
  (needs the server; runs as a job the user sees in Jobs: Whisper or YouTube subtitles → translation → TTS fitted to the
  original timing → `exports/<name>-thuyet-minh-vi.mp4` with the original audio at 15% + soft subtitles + `.srt`, and a
  "Thuyết minh" audio track on the timeline). ~1.5 min per minute of video on this CPU. Only when the user asks.
- `music search <words> [--genre G] [--feel F] [--max 60]` (Incompetech, CC BY 4.0 + the user's `library/music`),
  `music add <trackId> [--start 0] [--volume 0.35]` → track `music`, trimmed to the video and faded.
  CC BY credits are appended to the YouTube description automatically.

## Video từ bài viết (article → narrated video)

Requested from the editor's "Từ bài viết" dialog (link, voice language/voice, length, frame size, options). Goal: a video
for people who don't like reading — clear narration, the article's own photos, subtitles. Steps:

1. `vedit article <url>` — title, site, date, text and `[IMG #n]` markers in reading order. If it fails (403, login,
   JavaScript-only page) tell the user to paste the text / upload the photos instead, and stop.
2. New project if asked: `vedit projects new "<short title>" --size WxH`, then `vedit article <url> --import` (adds the
   photos as assets, `[IMG #n img_xxx WxH]`; credits go to `asset.attribution`). **Read** the imported image files
   (`media/…`) to see them; skip ads, logos, avatars, unrelated banners.
3. Script, in the requested voice language (translate when the article is in another language): a hook sentence, then
   one scene per idea, 1–3 short spoken sentences each, ending with the source ("Theo VnExpress." / "Source: BBC.").
   Faithful to the article — no invented facts, numbers or quotes; names and numbers exactly as written; spell out
   abbreviations the TTS can't read. Length targets: ~2.5 words/s Vietnamese, ~2.6 words/s English
   (1 min ≈ 150 words). Show the user the scene list in one short message, then continue without waiting.
4. Visuals per scene: the article photo that matches best (a photo may be reused with a different Ken Burns move).
   If photos run out and illustrations are allowed: `vedit images "<english keywords>" --orientation landscape|portrait`
   → look at the thumbnails (download + Read) → `--import <n>`. Use stock photos only for general concepts (a city,
   a school, money, trees…), never as if they showed the real people/event, and put a small text overlay
   "Ảnh minh họa" / "Illustration" (fontSize ~26, bottom-left, background rgba(0,0,0,.45)) on those scenes.
   Otherwise use motion graphics: `TitleCard` (opening), `StatCounter` (a key number), `QuoteCard` (a quote),
   `KineticText` (the main takeaway).
5. Voice: `vedit tts "<scene text>" --voice "<voice>" --speed <s> --start <t>` one call per scene, in order: scene 1 at
   0.4 s, each next one 0.35 s after the previous clip ends (check lengths with `vedit info`).
6. Main track: one image (or component) clip per scene, `fit: "cover"`, varied `kenBurns` presets (amount 0.12–0.2;
   on 9:16 with landscape photos prefer `pan-left`/`pan-right` so more of the photo is seen), `transition` fade 0.5.
   A transition shortens the timeline, so make clip `duration` = scene length + its transition duration (scene length
   = time from this voice clip's start to the next one's start); the first clip also covers the 0.4 s lead-in, the last
   one runs ~1.5 s past the final voice clip.
7. Headline as a text overlay on the first scene (or `TitleCard`), and "Nguồn: <site>" / "Source: <site>" small on the
   last scene. Subtitles (if asked): `subtitles.cues` from the script — split each scene into lines ≤ 42 chars, timed
   proportionally to their length inside that scene's voice clip. Music (if asked): `vedit music search news calm`
   (or a mood that fits) → `music add <id> --volume 0.15`.
8. `vedit validate`, look at 2–3 `vedit still <t>` frames (title, a middle scene, the end), fix, then report the scenes
   in a few lines. Don't render unless asked.

## Video từ tài liệu (Word/PDF → explained video)

Requested from the "Video từ tài liệu Word / PDF" dialog (document path `media/docs/…`, voice, length, frame size, visual
style, 3D presenter yes/no, options). Uploaded documents (also from the Assets tab or the chat) are stored in
`media/docs/` — `vedit doc` with no argument lists them. Goal: someone who won't read the document understands it —
a clear spoken explanation with animated illustrations and the document's own figures. Steps:

1. `vedit doc <path>` — title, headings (`##`), text, tables (`| a | b |`), `[IMG #n WxH p.N]` pictures and `[PAGE n]` markers
   in reading order. Read **all** of it before writing (long output is normal). `WARNING … scan` = no text layer: run
   `--sheet`, Read the sheets, then `--pages a-b` and Read those page images to read the text yourself.
2. Set `name` in project.json to a short title of the document (the UI named it after the file).
3. Look at the document: `vedit doc <path> --sheet` (PDF; .docx only when LibreOffice is installed) → Read the sheet JPGs
   to find figures, charts, tables and diagrams worth showing. `--import 2,5` adds useful pictures as assets (skip logos,
   icons, decorations) — Read the imported files to check them. `--pages 3` imports page 3 as an image asset (prints
   `PAGE 3 → img_x media/… WxH`) for `DocZoom`: Read that image and estimate the `focus` box as fractions of the page.
4. Script in the requested language: hook (why it matters) → what the document is (title, organisation/author, year) →
   one scene per key idea in the document's order → conclusion / recommendations → "Theo tài liệu …" / "Source: …".
   Explain jargon in plain words (keep the technical term once with a short explanation); numbers, names, doses, dates
   exactly as written; no invented facts, no advice beyond the document, keep its caveats (medical, legal, financial).
   Spell out abbreviations the TTS can't read. Length: ~2.5 words/s (vi), ~2.6 (en). Show the scene list in one short
   message, then continue without waiting.
5. One visual per scene, chosen by what the narration says (`custom/tpl/Explainer.tsx` — read it for all props):
   - list of 2–6 points → `KeyPoints` (emoji `icon` per item) · numbers to compare → `BarChart` (values exactly from the
     document, `unit`, `source`) · steps / procedure / timeline → `ProcessFlow` · a table → `DataTable` (≤ 8 rows, ≤ 5
     columns; summarise bigger ones) · pros/cons, before/after, A vs B, myth/fact → `VersusCompare`
   - a figure, table or key passage of the document → `DocZoom` (page image + `focus` + `caption`), or an imported
     picture as an image clip with Ken Burns / `DoodleImage`
   - one big number → `StatCounter`; a quotation → `QuoteCard`; the main takeaway → `KineticText`; an abstract concept →
     `WhiteboardScene`; opener → `DocTitle` (`image` = page 1 asset if it has a cover, `meta` = organisation · year)
   - style "Hình trong tài liệu + ảnh minh họa": prefer the document's pictures/pages, then `vedit images` CC photos with
     the "Ảnh minh họa" label (as in "Video từ bài viết"); "Chỉ hoạt ảnh": components only.
   Don't use the same component twice in a row. One `accent` colour and one `theme` for the whole video. On-screen text =
   short phrases (≤ 8 words), never the narration itself. Set `times` (seconds from the clip start) so each item appears
   when the narration reaches it (estimate from the word position in the line × the voice clip length).
6. Voice and timing exactly as "Video từ bài viết" steps 5–6 (component clips: `duration` = scene length + transition;
   fade 0.4–0.5 s). Title on the first scene comes from `DocTitle`; source in the last scene.
7. 3D presenter (only if asked): a `Character3D` on the overlay track for the whole video, `background: 'none'`,
   `voiceName` = the narration voice, `talk` + `point` on key sentences, `wave` at start and end; 16:9 `x` 0.9, `y` 0.98,
   `size` 0.42 (9:16: `x` 0.82, `y` 0.99, `size` 0.3). Check stills that it doesn't hide text; move it or skip it on a
   crowded scene (split the clip).
8. Subtitles (if asked) at position ~0.9 — the Explainer scenes keep the bottom free for them. Music: calm/corporate,
   volume 0.12. `vedit validate`, check 3–4 `vedit still` frames (opener, a chart/table, a DocZoom, the end), report.
   Don't render.

## Video templates

The editor's home screen ("Trang chủ") offers templates. The UI has **already created and opened the project** (frame size
set) and uploaded the user's files as the newest assets before it sends you the brief — work in the open project, don't
create another. Common rules for every template:
- Script in the requested voice language, short spoken sentences, faithful to the source (no invented facts/quotes).
  Topic only (no source): explain general knowledge carefully; no made-up statistics or quotes.
- Voice: `vedit tts` one call per scene/line (step 5 of "Video từ bài viết"); scenes start with their voice line.
- Photos: user's uploads first, then the source article's (`vedit article <url> --import`), then free CC photos
  (`vedit images`, label "Ảnh minh họa" / "Illustration"); never present a stock photo as the real event/person.
- Subtitles/music as asked (same as "Video từ bài viết"). Template components are in `custom/tpl/` — read the file for
  all props. `image`/`video` props take asset paths like `/media/x.jpg`. Text props support `*highlight*`.
- `vedit validate`, check 2–3 `vedit still` frames, report briefly. Don't render.

Template components (all scale to 16:9, 9:16, 1:1):
- `BreakingIntro` (scene) `{label, headline, date, image, accent, channel}` — "TIN NÓNG" opener, ~3 s.
- `NewsGradient` (overlay) `{kicker, headline, sub, accent, height, bottom}` — bottom-third gradient caption.
- `NewsTicker` (overlay, span the whole video) `{label, items[], color, clock, position}`.
- `PodcastStudio` (scene) `{title, episode, hosts:[{name, role, color, image}], turns:[{speaker:0|1, start, end, text}], caption}`
  — `turns` are seconds **from the clip start**; copy them from the voice clips' timing so the right host lights up.
- `ChatBubble` (overlay) `{text, name, side:'left'|'right', x, y, width, color}` — typewriter speech bubble.
- `WhiteboardScene` (scene) `{title, lines[], image, imageSide, lineSeconds}` — clip ≥ (1 + lines) × lineSeconds.
- `DoodleImage` (scene) `{image, caption}` — pencil sketch → watercolour, handwritten caption.
- `PaperCutout` (scene) `{image, kicker, title, note, paper, accent}` — VOX-style torn photo, red circle on `*word*`.
- `StrobeTeaser` (scene) `{images[], title, subtitle, beat, revealSeconds}` — flash cuts every `beat` frames, then reveal.
- `MenuShowcase` (scene) `{brand, items:[{image, name, price, desc}], accent, dark}` — each item gets an equal share.
- `AppleMotion` (scene) `{headline, sub, image | video, theme:'light'|'dark', device:'phone'|'laptop'|'none'}`.
- `BlurFrame` (scene) `{video, start, title, tag, titleColor, blur, volume}` — horizontal video in a 9:16 frame on its own blur.
- Explainer scenes (`Explainer.tsx`; common `{title, kicker, accent, theme:'light'|'dark', source, times[]}`):
  `DocTitle` `{title, subtitle, kicker, meta, image}` · `KeyPoints` `{items:[{icon, title, text}]}` ·
  `BarChart` `{bars:[{label, value, color?, display?}], unit, decimals, highlight, horizontal, locale:'vi'|'en'}` ·
  `ProcessFlow` `{steps:[{icon, title, text}]}` · `DataTable` `{columns[], rows[][], highlight}` ·
  `VersusCompare` `{left:{title, icon, color, points[]}, right:{…}, vs}` ·
  `DocZoom` `{image, aspect, focus:{x, y, w, h}, caption, kicker, zoomAt}` (page image zoom with a highlighter box).
- Product scenes (`Product.tsx`, tech-shop article-banner look; common brand props `{logo, brand, tagline, tint, accent, hideBrand}`
  — `logo` = image path, else `brand` is drawn as a wordmark; `tint` = blue|navy|purple|red|teal|dark or a hex, `accent` default
  `#ff7e00`): `ProductIntro` `{image (photo or video), kicker, title ("line1\nline2", *accent*), sub, specs[] (chips), price,
  oldPrice, credit, focus (object-position of the product), side:'left'|'right'}` — animated banner, its last frame = the
  thumbnail; with `hideBrand` + another `kicker` it is also the feature scene · `ProductThumbnail` (same props, static) ·
  `ProductSpecs` `{image, kicker, title, specs:[{icon, label, value}], times[], source}` · `ProductCTA` `{image, title, price,
  oldPrice, button, hotline, address, website, note}`.

### Template: Tin nóng 60s
1. Source = link → `vedit article <url> --import`; text → use it directly. Script: 6–9 lines (~150 words for 60 s).
2. Scene 1: `BreakingIntro` (~3 s, headline, today's date, best photo, `channel` if given) with the hook line.
3. Then one photo per line, Ken Burns (zoom-in/pan alternating), `NewsGradient` overlay per scene with a 3–8 word headline of
   that line (`kicker` = category). `NewsTicker` over the whole video with 3–5 short facts. Last line: "Theo <nguồn>".
4. Subtitles above the gradient caption is too busy: if subtitles are on, keep `NewsGradient` only on scene 1 and the last
   scene and put cues at position ~0.62.

### Template: Tin ngắn 1/3 gradient
User's video/photos on the main track (video keeps its own audio; photos 3–5 s each with Ken Burns). One `NewsGradient` over
the whole first ~5 s with the given headline (`kicker` e.g. "TIN NÓNG"), then a smaller one per key fact. If notes were
given: narrate them (TTS) and lower the video's volume to 0.2; otherwise subtitles from the video's speech (`subtitles`).

### Template: Podcast 2 người
1. Write a natural dialogue between host A (voice 1) and host B (voice 2): greeting, 4–10 exchanges per minute, each turn
   1–3 sentences, ending with a summary + goodbye. From a link: discuss the article (cite it). Names: from the brief or
   pick Vietnamese names matching the voices' gender.
2. TTS each turn with its voice, in order, 0.3 s gap. One `PodcastStudio` clip covering the whole conversation
   (`title` = show name, `hosts` with the uploaded photos if any, `turns` = each voice clip's [start, end] relative to the
   clip start + its text, `caption: true` unless subtitles are on — then `caption: false`).
3. Optional: every ~30 s cut away 3–5 s to a photo/`KineticText` of the key point (split the PodcastStudio clip around it,
   shifting `turns`).

### Template: Hội thoại tình huống
Dialogue (6–16 lines) for the situation; for language learning keep sentences short and useful. Background: uploaded
photos or `vedit images` (a place matching the situation). Main track: the background photo(s) with gentle Ken Burns.
Each line: TTS with that character's voice + a `ChatBubble` overlay for the line's duration (`side` left for A, right for B,
`y` alternating 0.18/0.42 on 9:16). For English learning, subtitles show the Vietnamese translation.

### Template: Whiteboard giải thích
Script = intro + 3–6 key ideas + recap. One `WhiteboardScene` per idea: `title` = the idea in ≤ 5 words, `lines` = 2–4
short bullet phrases (not the narration), `image` = an uploaded/CC illustration (optional; drawn as a sketch), clip
duration = that scene's voice length (and ≥ (1+lines) × lineSeconds — lower `lineSeconds` if needed). Recap scene lists
the ideas.

### Template: Doodle màu nước
One `DoodleImage` per uploaded photo (order as uploaded), caption = a short handwritten line, narration from the story
(1–2 sentences per photo). Fade transitions 0.6 s. Music soft/acoustic.

### Template: Phóng sự cắt giấy
Documentary tone: question hook → facts → turning point → conclusion. `PaperCutout` scenes (alternate `paper` colours
`#efe6d2` / `#e9eef2`, `kicker` = chapter like "BỐI CẢNH", "CON SỐ", "NGHI VẤN", `*circle*` the key word, `note` = a
handwritten figure). Mix in `StatCounter` for numbers and `OldFilm`/`LightLeak` sparingly.

### Template: Strobe Teaser
No narration. Music first: `vedit music search` energetic/epic, note its tempo; `beat` = round(fps × 60 / BPM) (or 8).
One `StrobeTeaser` clip 10–15 s with all uploaded photos, `title`/`subtitle` from the brief, `revealSeconds` 2.5–3.5;
music volume 0.8, fade out 1 s.

### Template: Menu F&B
Parse "name – price – description" lines. One `MenuShowcase` with all items (≈ 2.5–3.5 s each, total ~22 s), `brand` =
shop name, accent matching the photos (warm `#f59e0b` default). Music upbeat. Optional `CallToAction` at the end
("ĐẶT NGAY").

### Template: Giới thiệu sản phẩm
Scenes of `AppleMotion` (one per highlight: short `headline`, `sub` = one sentence, alternate `device` phone/none and
`theme` light/dark), the uploaded product photo/video as `image`/`video`; narration optional (calm, short). End with the
product name big (`AppleMotion` device none). Clean minimal music.

### Template: Video giới thiệu sản phẩm
Look of a tech-shop news banner: product photo full bleed, dark brand-tinted gradient from the text side, small logo top-left,
pill tag, bold 2-line white headline (Be Vietnam Pro, key spec in orange `*…*`), photo credit pill bottom-right. Factual tone
like a product news article ("Tên máy: điểm nổi bật, thông số"), no hype words, no invented specs or prices.
1. Inputs: product photos/video (first = hero), product name, specs/highlights lines, optional link (`vedit article <url>
   --import` for specs + photos — only facts from it), price, contact, shop name, logo (the file under "Logo cửa hàng"; never put
   a logo on the photos yourself). No photos at all → `vedit images` CC photos with credit "Ảnh minh họa" (not the real product:
   say so in the credit).
2. Script (voice language from the brief): hook naming the product + its strongest point → 1 sentence per highlight group
   (performance, screen, design/battery, ports…) → price/availability → CTA with the shop name. ~2.5 words/s; short ≈ 5 scenes,
   medium ≈ 8, long ≈ 12.
3. Scenes: `ProductIntro` 4–5 s first (title = "Tên sản phẩm\n*điểm nổi bật*" — each line ≤ 26 characters, shorten the model
   name if needed; `specs` = 3 short chips; `credit` = "Ảnh: <hãng>" for manufacturer photos or "Ảnh minh họa"; `focus` so the
   product stays visible beside the text, `side: 'right'` if the product sits on the left of the photo). Then per highlight:
   `ProductIntro` with `hideBrand: true` and `kicker` like "HIỆU NĂNG" / "MÀN HÌNH" / "THIẾT KẾ" (alternate `side`, other photos),
   or the user's video clips with a short bold text overlay; one `ProductSpecs` with 4–6 rows (`times` on the voice);
   `ProductCTA` last (price, hotline/address/website from "Liên hệ", button "MUA NGAY" or "LIÊN HỆ NGAY" when there is no price).
   One `tint` for the whole video (blue default; red for gaming red products, purple for creator/OLED, dark for black products),
   same `brand`/`logo`/`tagline` in every scene. Fade 0.4–0.5 s between scenes, a `LightLeak` at most once.
4. Voice per scene (`vedit tts`), subtitles at ~0.9 if asked (the intro keeps the bottom area free on 16:9 only — on 9:16 put cues
   at ~0.62 during the intro or skip cues there), music: tech/corporate upbeat at 0.12.
5. Thumbnail: `vedit thumbnail` → `exports/thumbnail.jpg` (1280×720 for 16:9, 1080×1920 for 9:16; uses the intro's props as a
   static `ProductThumbnail`; `--props '{"kicker":"REVIEW","price":"…"}'` to vary it, `--size 1280x720` for a YouTube cover of a
   vertical video). Read it and fix text that covers the product.
6. `vedit validate`, stills of intro end / specs / CTA, report scenes + the thumbnail path. Don't render.

### Template: Movie Short
Main track: `BlurFrame` clips over the uploaded horizontal video (`video` = its path, `start` = source second, `title`/`tag`
from the brief), cut to the requested part(s). Subtitles from speech (`subtitles`), translated if asked; dubbing → `dub`.
Subtitle position ~0.78 (below the sharp video).

### Template: Mẫu tự tạo (clone video)
The user uploaded a video they want to imitate ("Clone video mẫu"); the app analysed it locally and saved it as
`templates/<id>/`. The brief names the id. The template is a **flow**, not content: keep the structure, replace everything said and shown.
1. Read `templates/<id>/TEMPLATE.md` (the recipe: beats with roles and shares of the running time, shots per beat, cut pace,
   words/min, palette), then `ANALYSIS.md` / `TIMELINE.md`. **Read the sheet JPGs** (`reference/sheet-shots-*.jpg`,
   `reference/sheet-overview.jpg`) — the automatic analysis has no OCR: on-screen text, caption style, stickers, layout and
   graphics are only visible there. For a passage that matters, look closer with `vedit frames templates/<id>/reference/source.mp4`.
   If ANALYSIS.md lacks it, add a short "Quan sát thêm" section (what's on screen per beat) so the next run has it.
2. Write the new script beat by beat: same number of beats, same roles in the same order, each beat ≈ the sample's word count.
   Never reuse the sample's words, names, brands or claims — only its rhetoric (question hook, list, proof, CTA…). The CTA beat
   uses the user's CTA (brief) or a neutral one.
3. Voice: one `vedit tts` per beat, back to back on `voice`; the voice lengths set the timing (time is anchored to words, so the
   total may differ from the sample by ±30%).
4. Pictures: per beat the sample's number of shots, cut at the start of key phrases (pace ≈ the sample's seconds per shot).
   Sources: the user's uploads first (in order), then `vedit images` / article photos, then motion components (`custom/`)
   styled like the sample (positions, colours from the palette, caption look).
5. If the open project came from "Tạo dự án từ khung mẫu", it already has one placeholder clip per sample shot (named
   "Cảnh N · vai trò", the sample frame as the image) and the sample's words as subtitles: replace every placeholder and every
   cue — nothing from the sample may remain. Otherwise build on the empty project the UI created.
6. `vedit subtitles` after the voice is final, `vedit validate`, 2–3 `vedit still` checks. Don't render.

### Template: Phong cách phim (bộ của Studio)
The user picked a style of the studio's own library ("Phong cách phim" → "Bộ của Studio") or named one in chat (`vedit styles
<words> --own`; show the 2–3 closest and ask if unclear). These styles were written for this app (Apache-2.0): the film may be
commercial, no credit needed. **Never open `lemo-opuscar/` for an own style** — the two libraries stay independent.
1. `vedit style <slug>` and Read `custom/styles/posters/<slug>.jpg`. The spec holds the invariants: mood, palette (exact hex),
   fonts, layout, motion, cut rhythm, transitions, media treatment, sound, fitting components, what to avoid. Keep all of them.
2. Script as in "Video templates" (the user's language, faithful to the source). Plan the shot list in the style's rhythm:
   scene lengths from "Nhịp dựng", only the listed transitions, one idea per scene.
3. Shots: `StyleScene` `{style, kind:'title'|'points'|'number'|'quote', kicker, title (*highlight*), sub, image, items[], value}`
   is the style's base look — use it for titles, lists, big numbers and quotes. Mix in the components the spec lists (give them
   the style's colours and fonts through their props) and the user's photos/video with the spec's CSS `filter` as the clip look
   or inside `StyleScene` (`image`). When a shot needs more (the motion the spec describes: drawn lines, stamps, typing, map
   routes…), write it as a component in `custom/styles/<slug>/` with the palette and fonts from `catalog.json`, as in
   "Writing a component". Don't use the same layout more than twice in a row.
4. Voice, music and subtitles as in "Video templates"; pick music with `vedit music search` from the spec's "Âm thanh".
5. `vedit validate`, then 3–4 `vedit still` frames compared with the poster; fix what drifts from the spec. Don't render.

### Template: Phong cách phim (Lemo-Opuscar)
The user picked a film style from the library page ("Phong cách phim") — or named one in chat (`vedit styles <words>` finds the
slug; show the 2–3 closest and ask if unclear). The style is fixed, **the story is the user's**.
1. Read `lemo-opuscar/styles/<slug>/STYLE.md` completely and look at `poster.jpg` (Read it). STYLE.md holds the invariants:
   look, palette, type, motion, camera grammar, editing rhythm, sound palette, native moves, pitfalls — keep all of them.
   Skim `lemo-opuscar/DIRECTOR.md` (story, sound, rhythm, self-checks). `TECHNIQUE.md` and their tool chain (Python renderers,
   `core/`, Kokoro mixes) are **not** installed here — this app builds everything in Motion Canvas.
2. Treatment first: write `exports/TREATMENT.md` (per project; `exports/` is the open project's folder): logline, three
   candidate structures, your choice and why, then the shot list with timings in the style's editing grammar. Only after that
   open `DEMO.md`, and only to learn techniques (never its story, shots or timeline). The demo sources are not downloaded; if a
   technique really needs them, read single files from `https://github.com/lemomo-ai/lemo-opuscar/tree/main/styles/<slug>/demo`.
   Edit & Documentary styles cut real material: find it first (the user's uploads, `vedit import`, `vedit images`, article photos).
3. Build the look as Motion Canvas components in `custom/styles/<slug>/` (e.g. `Scene.tsx` with a `shot` prop, plus overlays),
   registered in `custom/index.tsx`; reuse them if they already exist from an earlier film. Draw with `Box`, `Vector` and
   `draw` callbacks that follow `frame()` (deterministic: `random(seed)` from `@engine`, never `Math.random`), `filter` for the
   grade, `fillNoise` for grain. See "Writing a component". Every shot is a `component` clip on the main track with its own props; text and numbers stay vector.
4. Language: the film's language is the user's (default Vietnamese). Bilingual Chinese/English lines in STYLE.md are the demo's
   languages, not part of the style — use one language unless asked. Swap fonts that lack Vietnamese diacritics for the closest
   one that has them (Be Vietnam Pro, Noto Sans/Serif, Montserrat, Playfair Display, Roboto Mono…) and say so.
5. Sound: voice with `vedit tts` (one call per line, the timing follows the voice), music with `vedit music search` matching
   the style's palette (tempo, instruments, mood), cut on its beat when STYLE.md asks for a grid; foley/SFX only from the
   user's files or the music library. Keep the style's silences and hits in the edit even if the score is simpler.
6. Styles marked ✦ (`vedit styles` shows it) draw with an image generator: if none is available on this machine, stop and tell
   the user before building. Never use the library's demo pictures, posters or footage in the user's film.
7. `vedit subtitles` (if asked), `vedit validate`, then 3–4 `vedit still` frames compared side by side with `poster.jpg`; fix
   what drifts from STYLE.md. Don't render. The film is the user's, commercial films included: no LemoLab credit or watermark
   (their LICENSE, "FILMS YOU MAKE"). The STYLE.md texts themselves are CC BY-NC 4.0: don't copy them into `custom/`, the
   project or anything that is shared or sold; if the user wants no such condition, offer the closest own style instead.

### Dựng lại theo phong cách (restyle)
The user pressed "Dựng lại theo phong cách" in the editor: rebuild the **open, existing** project in a library style. The brief
names the style (slug) and the level; if it says a copy "(bản sao)" was made, edit the open project directly.
1. `vedit info`, read `project.json`; the style: own → `vedit style <slug>` + `custom/styles/posters/<slug>.jpg` (and build with
   `StyleScene` as in "Template: Phong cách phim (bộ của Studio)"), Lemo-Opuscar → Read `lemo-opuscar/styles/<slug>/STYLE.md` and
   `poster.jpg` (below, "STYLE.md" means whichever spec applies); `vedit still` 3–4 frames of
   the current cut so you know what you are replacing. List the scenes (start, end, what is said, what is shown).
2. **Chỉ đổi hình ảnh** (level `visual`): voice clips, subtitles, music and every scene's start/end stay exactly as they are. Replace
   what is seen: image/video/component clips on the main track become the style's shots (`custom/styles/<slug>/` components,
   built as in "Template: Phong cách phim" step 3), on-screen text/titles/overlays restyled, transitions and look/grade changed to
   the style's grammar. User photos/footage stay in the film but are treated the way STYLE.md treats material (grade, frame,
   cut-outs, halftone…), never dropped silently.
3. **Dựng lại toàn bộ** (level `full`): keep the content and the facts; write a short `exports/TREATMENT.md` first, then you may
   rewrite the lines in the style's voice, re-time scenes to its editing rhythm, regenerate voice (`vedit tts`, same voice unless
   asked) and pick music matching its sound palette; re-run `vedit subtitles` if subtitles were on.
4. Keep the frame size, logo and anything the brief says to keep. `vedit validate`, then `vedit still` at the same times as in
   step 1 and compare with `poster.jpg`. Don't render; report per scene what changed.

## Nhân vật 3D (cartoon characters)

`custom/tpl/Character3D.tsx`: toon-shaded 3D characters (three.js), posed per frame, lip-synced to TTS. Read the file for
every option.
- `Character3D` = one character (its own props + `background`, `names`). `CharacterStage` = several characters in one 3D
  scene `{cast:[…], background, names, camera}`. Use `CharacterStage` when 2+ characters share a scene (separate
  `Character3D` clips each draw a background and a WebGL canvas).
- Character: `preset` (be_trai, be_gai, hoc_sinh, anh, chi, aodai, thay_giao, bac_si, ong, ba, nong_dan, shipper) and/or
  `look` overrides `{build:'kid'|'adult', skin, hair, hairStyle, outfit, hat, glasses, beard, tie, blush, shirt, pants,
  shoes, accent}`. Allowed values: hairStyle short|spiky|curly|long|bob|bun|ponytail|pigtails|bald; outfit
  tshirt|shirt|suit|hoodie|dress|aodai; hat none|cap|nonla|beanie; beard none|mustache|beard. Also `name`, `x` (centre,
  0..1), `y` (feet, 0..1, default .93), `size` (height as a fraction of the frame, default .72), and `facing` (-1..1, where
  + turns toward screen right).
- Animation: `actions: [{start, end?, action, expression?, to?, facing?}]`. Times are seconds from the clip start. A step
  runs until the next one starts (or until `end`), with a 0.3 s blend between steps.
  - actions: idle, talk, wave, point, walk, happy, think, dance, nod, shrug, bow, clap. `walk` with `to` moves the
    character to x=`to` between `start` and `end`. `point` aims where the character faces (or toward the frame centre).
  - expressions: smile, neutral, happy, sad, surprised, angry.
- Lip-sync: set `voiceName` to the exact TTS voice id (e.g. `"vi:Mai Anh"`). The renderer then gives the character every
  TTS line in that voice that overlaps the clip, and the mouth follows the loudness. So each character needs its own
  voice. With no voice, a `talk` step still moves the mouth.
- `background`: 'stage' | 'sky' | 'studio' | 'classroom', a CSS colour or gradient, an image path, or 'none'. 'none' is
  transparent; put that clip on the overlay track above photos or video.
- The "Nhân vật" panel saves characters to project.json `characters: [{id, name, look, voice}]`. Reuse their `look` and
  `voice` exactly, so a character looks the same in every scene.
- 3D frames are software-rendered, about 3–4× slower than normal scenes. Use 3D only where the story needs it.

### Template: Hoạt hình 3D
1. Script: a dialogue or story for 2 characters (3 at most), short spoken lines, kid-friendly when the audience is kids.
   Pick presets that match the brief (give named characters Vietnamese names) and voice 1 / voice 2 by gender. Save them
   to `characters`.
2. TTS each line with its character's voice, in order, with a 0.4 s gap and the first line at about 1.5 s.
3. Scenes: `CharacterStage` clips of 5–15 s, split at story beats or location changes.
   - Vary the background: sky, classroom, stage, or a CC photo as `background`.
   - Give the cast `voiceName`, and set `names: true` in the first scene.
   - In `actions`, the speaker `talk`s during their line (the step starts at the line start). Listeners `idle`, `nod` or
     `think` and face the speaker (`facing` ±0.3).
   - Add gestures on key words: point when explaining, wave on hello and bye, happy or clap at the end, walk in for
     entrances.
4. Optional: a 3–4 s photo or `KineticText` cut-away for a key fact. With subtitles on, use subtitle position ~0.93 and
   cast `y` ~0.8, `size` ~0.6. Soft music at volume 0.1.

### Template: Nhân vật 3D thuyết minh
- One presenter (preset from the brief) on the overlay track for the whole video: `Character3D` with `background:'none'`,
  `x` 0.17 (or 0.83), `size` ~0.55, `y` 0.97, and `voiceName` = the narration voice.
- Actions: `talk`, with `point` toward the content on key sentences and `wave` at the start and end.
- Main track: photos, videos or motion scenes, kept to the other ~2/3 of the frame. Ken Burns photos are fine.
- 9:16: put the presenter at the bottom (`y` 0.99, `size` ~0.4).

## project.json schema (all times in SECONDS)

```jsonc
{
  "name": "My video",
  "settings": { "width": 1920, "height": 1080, "fps": 30, "background": "#000000" },
  "assets": [ { "id": "vid_x1", "type": "video|image|audio", "path": "media/a.mp4", "duration": 12.5,
                "width": 1920, "height": 1080, "hasAudio": true } ],
  "tracks": [            // array order = layer order: first is bottom, last is on top
    { "id": "main", "name": "Main", "type": "sequence", "clips": [ /* played back-to-back */ ] },
    { "id": "overlay", "name": "Text & Overlay", "type": "overlay", "clips": [ /* absolute "start" */ ] },
    { "id": "music", "name": "Music", "type": "audio", "clips": [ /* absolute "start" */ ] }
  ],
  "logo": { "enabled": true, "assetId": "img_x1", "position": "top-right", "size": 0.18, "margin": 0.04, "opacity": 0.9 },
                // optional; size/margin are fractions of the shorter frame side
  "subtitles": { "enabled": true, "style": { "fontSize": 48, "color": "#fff", "background": "rgba(0,0,0,.55)", "position": 0.88 },
                 "cues": [ { "start": 0.5, "end": 2.1, "text": "Xin chào" } ] }
}
```

Track types: `sequence` (clips play one after another, no `start`; `transition` overlaps neighbours),
`overlay` (each clip has `start`; may overlap), `audio` (each clip has `start`). Extra tracks may be added;
`hidden: true` hides a track, `muted: true` mutes an audio track.

### Clip kinds (every clip has a unique `id`, optional `name`)

- **video**: `{ "kind":"video", "assetId", "in", "out", "volume":1, "speed":1, "fit":"cover|contain" }` — `in/out` are source seconds.
- **image**: `{ "kind":"image", "assetId", "duration", "fit", "kenBurns": { "preset":"zoom-in", "amount":0.15 } }` — presets:
  `zoom-in|zoom-out|pan-left|pan-right|pan-up|pan-down|zoom-in-left|zoom-in-right`; or manual `{ "from":1, "to":1.15, "origin":"center" }`.
- image/video clips may set `"look"` (colour filter): `sepia|bw|bw-soft|vintage|faded|polaroid|kodak|warm|cool|dramatic|noir|spooky`.
- **solid**: `{ "kind":"solid", "color":"#111", "duration" }`
- **component** (motion graphic): `{ "kind":"component", "component":"TitleCard", "props":{…}, "duration" }`
- **text** (overlay tracks only): `{ "kind":"text", "text", "start", "duration", "x":0.5, "y":0.5, "width":0.8,
  "style": { "fontSize":72, "color":"#fff", "fontFamily":"Georgia, serif", "fontWeight":700, "align":"center|left|right",
  "background":"rgba(0,0,0,.5)", "uppercase":false, "letterSpacing":2, "shadow":"…" },
  "animation": { "in":"fade|slide-up|slide-down|slide-left|slide-right|scale|typewriter|blur|zoom-in|zoom-out|pop|bounce|drop|rotate|flip|wipe|wipe-up|none",
  "out":"fade|…", "duration":0.6, "loop":"pulse|heartbeat|float|shake|wiggle|spin|zoom|none", "loopStrength":1 } }`
  — `loop` is a continuous emphasis while the clip is visible (e.g. `pulse` on a price, `float` on a logo).
  — `x`,`y` are the 0..1 position of the text box anchor (centre; left/right edge when align is left/right).
- **overlay media/solid/component** on overlay tracks also take `start`, `x`, `y` (centre, 0..1), `width`, `height` (0..1 of frame),
  `opacity`, `borderRadius`, `animation`.
- **audio** (audio tracks): `{ "assetId", "start", "in", "out", "volume":0.4, "fadeIn":1, "fadeOut":2 }`

Transitions (sequence tracks): on a clip, `"transition": { "type":"fade|slide|wipe|flip|clock-wipe|none", "duration":0.6, "direction":"from-right" }`
describes the transition **into the next clip** (it shortens the total duration by `duration`).

## Motion graphics

Templates in `custom/` (see `custom/index.tsx` for all + default props): `TitleCard`, `LowerThird` (transparent, use on overlay),
`KineticText` (words in `*stars*` are highlighted), `StatCounter`, `Countdown` (3‑2‑1‑GO), `QuoteCard` (testimonial scene),
transparent overlays `Confetti` (`mode: burst|rain`), `CallToAction` (subscribe/like button with click), `ProgressBar`
(span the whole video), `LightLeak` (1–2s warm flare between scenes), `Snowfall`, `FallingLeaves`.
Halloween: `HalloweenTitle` (scene), overlays `HalloweenBats`, `SpookyFog`, `HangingSpider`, `FloatingGhost` (+ look `spooky`).
Retro/nostalgic: overlays `OldFilm` (sepia/B&W, grain, scratches, flicker — span the scenes; pair with look `sepia`/`vintage`),
`VHS` (scanlines, tape colour, PLAY/date OSD); scenes `FilmLeader` (5‑4‑3‑2‑1), `RetroTitle` (70s sunburst title).

### Writing a component

Write `custom/MyThing.tsx`, register it in `custom/index.tsx` (`components` + optional `componentDefaults`), then add a `component`
clip. These are **Motion Canvas nodes, not React**: no hooks, no state, no `useEffect`, no DOM. The function runs **once** per clip and
returns a node tree; anything that moves is a **function**, evaluated on every frame.

```tsx
/** @jsxImportSource @motion-canvas/2d/lib */
import { Box, Fill, Picture, ramp, useClip } from '@engine';

export const MyThing = ({ title = 'Tiêu đề', image = '', color = '#fff' }) => {
  const { t, spring, u, media } = useClip();               // at the top of the component only
  const p = () => spring(6, { damping: 200 });             // 0 → 1, starts 6 frames in
  return (
    <Fill css={{ background: '#0f172a', alignItems: 'center', justifyContent: 'center', color }}>
      <Picture src={media(image)} show={() => !!image} css={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
      <Box css={() => ({ fontSize: 96 * u, fontWeight: 800, opacity: p(), transform: `translateY(${(1 - p()) * 40 * u}px)` })}>{title}</Box>
      <Box css={{ fontSize: 48 * u }}>{() => `${Math.round(ramp(t(), [0.5, 2], [0, 100]))}%`}</Box>
    </Fill>
  );
};
```

- The first line (`@jsxImportSource`) is required in every `.tsx` file.
- `useClip()`: `frame()`, `t()` (seconds), `fps`, `width`, `height`, `duration` (frames), `u` (1 = 1px at 1080p, multiply sizes by it),
  `portrait`, `spring(delayFrames, config)`, `media(url)`.
- Nodes: `Box` (a div), `Fill` (full-frame flex column), `Picture`, `Video`, `Vector` (SVG-like `shapes`). `css` takes CSS properties
  (flex, padding, background, shadow, filter, transform, clipPath, maskImage…), as an object or as a function when it moves.
  `show={() => bool}` adds or removes a node. `inline` makes a text run inside a parent's text. `draw={(ctx, w, h) => …}` paints on canvas.
- Helpers: `ramp(x, [from…], [to…], easing?)`, `ease`, `easeOut`, `smooth`, `clamp01`, `mix`, `alpha(color, a)`, `random(seed)`, `noiseTile` + `fillNoise`.
- Media URLs come from props as `/media/<file>`; always pass them through `media()`.
- Fast renders: keep `css` an object when it doesn't move, and move things with `transform`/`opacity`. The engine keeps still parts
  as bitmaps; a big blur or shadow whose content changes on every frame is repainted every time.
- Transparent background for overlays, a full background for scenes on the main track. No perspective: `rotateX/Y` are flattened.
- An old component that imports `remotion` or `react` no longer works: rewrite it this way, keep its name and props.

Check the result with `vedit still <time>`.

## Working rules

- Read `project.json` (or `vedit info`) before editing; keep ids stable; generate new ids like `c_ab12cd`.
- Make focused edits with the Edit tool — the user may be editing the same project in the UI at the same time.
- After a larger change run `vedit validate`. Look at the result with `vedit still` when visuals matter.
- To look at footage use `frames`/`frame` and Read the JPG. For speech, use `transcribe`.
- Do not render unless asked — the editor preview is live.
