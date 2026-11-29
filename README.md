# Creator Studio — standalone edition

Your own copy of the Creator Studio video toolkit. Single-page app + Node.js
server + SQLite database. No Muse account or artifact runtime needed — run it
on your own computer, VPS, or host.

## What it does

- **✓ Check your finished video (the main flow)** — the first thing you see
  after sign-in. Click the big box, pick the video you want to post on your
  Facebook Page (you see a preview, file name and size), press the big
  **"Check karo — Check now"** button. The AI watches it (speech/transcript,
  on-screen text, visuals) and the rule engine runs every policy. Then a
  plain verdict, impossible to miss: green **"Sab theek hai — post kar
  sakte ho"** or red **"Abhi post mat karo — pehle ye N masle theek karo"**,
  each issue with its exact fix. If no Gemini key is set, the page says so
  plainly BEFORE you click — never a silent fail, never a fake score.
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
  script before you make the video. Scam, engagement-bait, financial and
  medical rules apply on EVERY platform, and a video with ANY high-severity
  finding can never come back "safe" — the score is capped below the safe
  threshold.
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
  entered in this tool. Saving a session runs the connection test
  immediately — an account is only shown as Connected when the test actually
  passed; otherwise it says "Not tested" or "test failed" with the reason.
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

`.env` is loaded by a small built-in parser (no `dotenv` dependency) — values
in `.env` really do take effect (they never override real environment
variables). On first run, if `OWNER_CODE` is empty the server generates one,
saves it, and **shows it on the lock screen** until you press "I've saved my
owner code" — it is never console-only. The lock screen also shows a system
status box (Gemini key, ElevenLabs key, yt-dlp, ffmpeg) so you see at once
what is ready and what is missing.

**Forgot your owner code?** Safe reset, no reinstall: set `OWNER_CODE` in
`.env` to a new code and restart the server — that code becomes the owner
code. (While signed in as owner you can also change it in Admin → Change
owner code — but an `OWNER_CODE` set in the environment still wins on the
next restart.)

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

### Option B — Vercel (works, with honest limits)

The repo now ships real Vercel support: `vercel.json` (routes `/api/*` to
the serverless function) + `api/index.js` (the same Express app, exported
for serverless) + the frontend as static files from `public/`.

**Exact steps:**
1. Push this folder to GitHub (already done for this repo).
2. In Vercel: **Add New → Project → Import** the repo.
3. **Framework Preset: Other.** No build command, no output directory —
   leave both empty. (Root directory: the repo root, where `vercel.json`
   lives.)
4. **Environment Variables** — add these before deploying:
   - `OWNER_CODE` — **required on Vercel** (any code you choose, min 6
     characters). This is your owner login. A generated code would be lost
     on the next cold start, so Vercel does not generate one.
   - `GEMINI_API_KEY` — your free Google AI Studio key (also settable in
     Settings after deploy; on the Vercel link, keys you paste in Settings
     are also saved in your browser, so they survive server restarts).
   - `ELEVENLABS_API_KEY` — optional, only for voice.
5. Press **Deploy**. Your link is `https://<project>.vercel.app`.

**What works on the Vercel link:** the finished-video check for small clips,
script rewrite, recreation prompts, niches/RPM, growth tools, policy text
checks, voice (with your ElevenLabs key), login + admin.

**What does NOT work on the Vercel link (and the app says so plainly):**
- Video download via yt-dlp — serverless has no yt-dlp/ffmpeg and short
  timeouts. The Download button refuses with a clear message.
- Transcription of a linked video (needs yt-dlp audio fetch) — same reason.
- Video uploads are limited to about 4.5 MB on the Hobby plan, and the AI
  video watch needs ffmpeg, which serverless does not have — big finished
  videos must be checked on the VPS version.
- My Library / jobs and server-side keys reset when the function sleeps
  (disk is ephemeral `/tmp`). Your keys pasted in Settings are also saved
  in your browser, so they keep working.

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
| `GET /api/health` | Server + tool status (yt-dlp, ffmpeg, keys, Vercel mode) |
| `GET /api/setup/status` | First-run status (owner code pending?, keys, tools) — public |
| `POST /api/setup/acknowledge` | Confirm the owner code was saved (hides it) |
| `POST /api/admin/owner-code` | Owner-only: change the owner code |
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
