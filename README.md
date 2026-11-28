# Creator Studio — standalone edition

Your own copy of the Creator Studio video toolkit. Single-page app + Node.js
server + SQLite database. No Muse account or artifact runtime needed — run it
on your own computer, VPS, or host.

## What it does

- **Video Studio** — paste a video link (Facebook / YouTube / TikTok / Instagram).
  Fast audio-only fetch via yt-dlp, transcription via your free Gemini key,
  rewrite (~1000 chars, hook UNCHANGED, reverse countdown No. 4 → No. 3 →
  No. 2 → No. 1, every entry opening with its celebrity's name), celebrity
  names with Copy buttons + "Find photos on Google" links (the tool downloads
  NO pictures), policy check, and recreation prompts for 10 AI video tools
  (Google Flow, Veo 3, Runway, Kling, Luma, Pika, Hailuo, Sora 2, Seedance
  1.0, Wan 2.2) built ONLY from the analyzed video.
- **Multiple Links** — paste up to 10 links; per-link "link N of M" progress,
  per-row title/script characters/"Open this video" button, end summary with
  fail reasons.
- **Policy Checker** — (1) upload your FINISHED video, pick a platform, the AI
  watches it and gives a verdict-first report ("no problem — can post" vs
  "don't post yet — fix these N issues" with fixes + transcript); (2) check a
  script before you make the video.
- **Niche & RPM Radar** — 12 niches with reported Reels RPM, per-niche how-to,
  daily content idea with hook, weekly plan, best times to post.
- **Video Prompts** — any link → full breakdown + prompts for all 10 tools.
  Educational builder: 8-second clips (3–8 clips) with visuals + exact
  voiceover lines, simple 3-step flow.
- **Growth Tools** — viral hook/title generator, trending captions + hashtags
  per niche/platform, competitor check (up to 5 links), 7-day plan.
- **My Library** — job list with Delete All (with confirm).
- **Connect Accounts** — Facebook / YouTube / TikTok / Instagram via exported
  session cookies (`cookies.txt`, Netscape format). Your password is NEVER
  entered in this tool.
- **Voice (ElevenLabs)** — pick any voice from your account, choose the
  script, "Done — make the voice" → playable/downloadable MP3 from your own
  credits, with a pre-flight showing remaining characters. ElevenLabs offers
  no embeddable email login — the API key is the supported path.
- **Login + Admin** — mandatory lock screen: account sign-in, create account
  (one per name/number, duplicates rejected), owner-code login; owner-only
  admin dashboard (user list, remove/restore access, delete accounts).

## Requirements

- Node.js 20+ (Node 24 recommended — it has built-in `node:sqlite`)
- **yt-dlp** — for video/audio download: `pip install yt-dlp` or download the
  binary from https://github.com/yt-dlp/yt-dlp/releases and put it on PATH
- **ffmpeg** — for audio extraction and frame grabs
- A free **Google AI Studio (Gemini)** key — https://aistudio.google.com
- An **ElevenLabs API key** (optional, only for voice) — elevenlabs.io

## Run locally

```bash
npm install
cp .env.example .env
# edit .env: set OWNER_CODE, GEMINI_API_KEY (optional here — also settable in Settings)
npm start
# open http://localhost:3000
```

On first run, if `OWNER_CODE` is empty the server generates one and prints
it in the console — save it; it is the owner login. The server also prints
whether yt-dlp / ffmpeg / keys are present, so a missing tool is obvious
instead of failing silently.

## Deploy

### Option A — VPS / any long-running server (recommended, full features)

```bash
git clone <your-repo> creator-studio
cd creator-studio
npm install --production
cp .env.example .env   # fill in OWNER_CODE + keys
# run under pm2 or systemd so it stays up:
npm install -g pm2
pm2 start server.js --name creator-studio
pm2 save
# put nginx/Caddy in front with HTTPS and proxy to http://localhost:3000
```

This is the only option with **full download support**: yt-dlp and ffmpeg
need a real, long-running machine.

### Option B — Vercel (works, with limits)

Vercel serverless functions have short timeouts and no persistent disk, so
**long video downloads and full-file policy checks are unreliable there**.
What works well on Vercel: script rewrite, prompts, niches, growth tools,
policy text checks, and the audio fast-path for short videos.

1. Push this folder to GitHub.
2. In Vercel: New Project → Import the repo → Framework: Other.
3. Set environment variables: `OWNER_CODE`, `GEMINI_API_KEY`,
   `ELEVENLABS_API_KEY`.
4. Add a `vercel.json` that routes all requests to `server.js` via
   `@vercel/node` (or deploy the API as serverless functions — the Express
   app is a single entry point, so a minimal `vercel.json` + `api/index.js`
   re-exporting `server.js` is enough; see Vercel's Node docs).
5. Use Vercel Postgres or keep the default SQLite file (note: serverless
   disk is ephemeral — jobs/library will reset between deploys).

**Honest note:** if you want the full download/transcription pipeline to
work reliably, use Option A (Render / Railway / a $5 VPS) instead of Vercel.
The code is the same — only the host changes.

## Environment variables

| Variable | What it is |
|---|---|
| `PORT` | Port to listen on (default 3000) |
| `OWNER_CODE` | Owner master code for lock screen / admin. Generated on first run if empty. |
| `GEMINI_API_KEY` | Free Google AI Studio key (also settable in Settings UI) |
| `ELEVENLABS_API_KEY` | ElevenLabs API key (also settable in Settings UI) |
| `YTDLP_PATH` | Path to yt-dlp (default `yt-dlp`) |
| `FFMPEG_PATH` | Path to ffmpeg (default `ffmpeg`) |
| `DATA_DIR` | Where the database, uploads and sessions live (default `./data`) |

## Data & privacy

- Keys, sessions and jobs live in `data/` (SQLite `creator-studio.db` or
  `store.json` fallback). `data/` is gitignored — **never commit it**.
- Session cookies are stored as `data/sessions/*.cookies` — also gitignored.
- RPM figures are reported estimates for Facebook Reels (Nov 2026 research).
  The $2.50–$4.00 finance figures seen elsewhere are long-form video RPM,
  NOT Reels. Most creators earn $0.02–$0.20 per 1,000 views.
- When a video cannot be downloaded, prompts are built from the caption/page
  details only, and the tool says so plainly: "exact same-to-same match
  cannot be guaranteed". It never pretends to have watched a video it did not.

## API (for your own integrations)

All routes except `/api/health` and `/api/meta` need
`Authorization: Bearer <token>` from sign-in / owner-code login.

| Route | What it does |
|---|---|
| `GET /api/health` | Server + tool status (yt-dlp, ffmpeg, keys) |
| `GET /api/meta` | Niches, best times, weekly plan, tool list |
| `POST /api/auth/login-code` | Owner login `{code}` |
| `POST /api/auth/signup` | Create account `{name, number, password}` |
| `POST /api/auth/login` | Sign in |
| `POST /api/video/analyze` | Start analysis `{url}` → `{jobId}` |
| `GET /api/video/job/:id` | Job status + scripts + prompts |
| `POST /api/video/bulk` | Up to 10 links `{urls}` |
| `POST /api/video/download` | Download the video file `{jobId}` |
| `POST /api/video/rewrite` | Rewrite a pasted script `{script}` |
| `POST /api/video/prompts` | Prompts for a job or a link |
| `POST /api/video/educational` | 8-second clip plan `{topic, seconds}` |
| `POST /api/policy/check-script` | Text policy check |
| `POST /api/policy/check-video` | Uploaded-video policy check (multipart `video`) |
| `POST /api/growth/hooks` | Viral hooks `{niche}` |
| `POST /api/growth/captions` | Captions + hashtags `{niche, platform}` |
| `POST /api/growth/competitor` | Competitor metadata `{urls}` |
| `GET /api/accounts` | Connection status per platform |
| `POST /api/accounts/session` | Save cookies.txt session |
| `GET /api/voice/status` | ElevenLabs connection + voices + quota |
| `POST /api/voice/generate` | Make narration MP3 `{text, voiceId}` |
