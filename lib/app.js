// Creator Studio — Express app factory.
// Single-page app + API. No Muse artifact runtime needed.
// This module builds the app WITHOUT listening, so both the long-running
// server (server.js) and the Vercel serverless entry (api/index.js) share it.
// Run: npm install && npm start   (see README.md)
const { loadEnv } = require('./env');
loadEnv(); // built-in .env parser — must run before anything reads process.env

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');

const store = require('./store');
const gemini = require('./gemini');
const ytdlp = require('./ytdlp');
const elevenlabs = require('./elevenlabs');
const policyLib = require('./policy');
const promptsLib = require('./prompts');
const nichesLib = require('./niches');

const VERCEL_MODE = process.env.VERCEL === '1' || !!process.env.VERCEL_ENV;
// On Vercel the only writable disk is /tmp, and it is ephemeral — data there
// (jobs, library, server-side keys) resets whenever the function sleeps.
// Keys also live in the owner's browser (localStorage) as a fallback.
const DATA_DIR = path.resolve(process.env.DATA_DIR || (VERCEL_MODE ? path.join(os.tmpdir(), 'creator-studio-data') : './data'));
const UPLOAD_DIR = path.join(DATA_DIR, 'uploads');
const VOICE_DIR = path.join(DATA_DIR, 'voice');
const SESSION_DIR = path.join(DATA_DIR, 'sessions');

function createApp() {
  for (const d of [DATA_DIR, UPLOAD_DIR, VOICE_DIR, SESSION_DIR]) fs.mkdirSync(d, { recursive: true });
  store.init(DATA_DIR);

  // ---- owner code: env wins; else the stored code; else (local/VPS only)
  // generate one, save it, and show it on the first-run setup screen until
  // the owner confirms they saved it. On Vercel there is no safe place to
  // show a generated code — it MUST come from the OWNER_CODE env var.
  const envCode = (process.env.OWNER_CODE || '').trim();
  let OWNER_CODE = envCode || store.getSetting('owner_code');
  if (!OWNER_CODE) {
    if (VERCEL_MODE) {
      OWNER_CODE = null;
      console.log('Owner code is NOT set — add OWNER_CODE in your Vercel project environment variables and redeploy.');
    } else {
      OWNER_CODE = 'OWNER-' + crypto.randomBytes(4).toString('hex').toUpperCase();
      store.setSetting('owner_code', OWNER_CODE);
      store.setSetting('owner_code_pending', '1');
      console.log('\n*** FIRST RUN: your owner code is:', OWNER_CODE, '***');
      console.log('*** It is also shown on the lock screen until you confirm you saved it. ***\n');
    }
  }

  const app = express();
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));
  app.use(express.static(path.join(__dirname, '..', 'public')));

  const upload = multer({ dest: UPLOAD_DIR, limits: { fileSize: 1024 * 1024 * 1024 } });

  // ---- helpers ----
  // Key resolution: a key sent by the owner's browser (x-gemini-key header,
  // saved in their localStorage) wins, then the server-side saved key, then
  // the environment. The browser copy is what keeps keys working on the
  // Vercel link, where the server copy is ephemeral.
  function geminiKey(req) { return (req && req.headers && req.headers['x-gemini-key']) || store.getSetting('gemini_key') || process.env.GEMINI_API_KEY || ''; }
  function elevenlabsKey(req) { return (req && req.headers && req.headers['x-elevenlabs-key']) || store.getSetting('elevenlabs_key') || process.env.ELEVENLABS_API_KEY || ''; }
  function auth(req, res, next) {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const user = store.findSession(token);
    if (!user) return res.status(401).json({ ok: false, error: 'Please sign in first.' });
    if (!user.allowed && user.role !== 'owner') return res.status(403).json({ ok: false, error: 'Your access was removed by the owner.' });
    req.user = user;
    next();
  }
  function ownerOnly(req, res, next) {
    if (req.user.role !== 'owner') return res.status(403).json({ ok: false, error: 'Owner only.' });
    next();
  }
  function jobView(j) {
    if (!j) return null;
    const out = { ...j };
    try { out.celebrities = JSON.parse(j.celebrities || '[]'); } catch { out.celebrities = []; }
    try { out.policy = j.policy ? JSON.parse(j.policy) : null; } catch { out.policy = null; }
    try { out.prompts = j.prompts ? JSON.parse(j.prompts) : []; } catch { out.prompts = []; }
    try { out.breakdown = j.breakdown ? JSON.parse(j.breakdown) : null; } catch { out.breakdown = null; }
    try { out.rewrite_check = j.rewrite_check ? JSON.parse(j.rewrite_check) : null; } catch { out.rewrite_check = null; }
    return out;
  }

  // ---- health / meta / setup ----
  app.get('/api/health', async (req, res) => {
    const [dl, ff] = [await ytdlp.toolAvailable(ytdlp.YTDLP), await ytdlp.toolAvailable(ytdlp.FFMPEG, ['-version'])];
    res.json({ ok: true, version: '1.0.0', vercel: VERCEL_MODE, tools: { ytdlp: dl, ffmpeg: ff, geminiConfigured: !!geminiKey(req), elevenlabsConfigured: !!elevenlabsKey(req) }, note: dl && ff ? null : 'yt-dlp and/or ffmpeg missing — install them for video download and transcription (see README).' });
  });
  app.get('/api/meta', (req, res) => {
    res.json({ ok: true, niches: nichesLib.NICHES, bestTimes: nichesLib.BEST_TIMES, weeklyPlan: nichesLib.WEEKLY_PLAN, tools: promptsLib.TOOLS, todayPickId: nichesLib.todayPick(req.query.localDate) });
  });
  // Public first-run status: what is ready, what is missing, and (only until
  // the owner confirms they saved it) the generated owner code.
  app.get('/api/setup/status', async (req, res) => {
    const [dl, ff] = [await ytdlp.toolAvailable(ytdlp.YTDLP), await ytdlp.toolAvailable(ytdlp.FFMPEG, ['-version'])];
    const pending = store.getSetting('owner_code_pending') === '1';
    const needsSetup = !envCode && !!OWNER_CODE && pending;
    res.json({
      ok: true,
      vercel: VERCEL_MODE,
      needsOwnerSetup: needsSetup,
      ownerCode: needsSetup ? OWNER_CODE : null,
      ownerCodeFromEnv: !!envCode,
      ownerCodeMissing: VERCEL_MODE && !envCode,
      hasGeminiKey: !!geminiKey(req),
      hasElevenlabsKey: !!elevenlabsKey(req),
      ytdlp: dl,
      ffmpeg: ff,
    });
  });
  app.post('/api/setup/acknowledge', (req, res) => {
    store.setSetting('owner_code_pending', '0');
    res.json({ ok: true });
  });

  // ---- auth ----
  app.post('/api/auth/login-code', (req, res) => {
    const { code } = req.body || {};
    if (!OWNER_CODE) return res.status(400).json({ ok: false, error: 'Owner code is not set on this server. Add OWNER_CODE in your Vercel project environment variables (or in .env on a VPS) and redeploy/restart.' });
    if (!code || code !== OWNER_CODE) return res.status(401).json({ ok: false, error: 'Wrong owner code.' });
    let owner = store.listUsers().find(u => u.role === 'owner');
    if (!owner) owner = store.createUser({ name: 'Owner', number: 'owner', password: crypto.randomBytes(16).toString('hex'), role: 'owner' });
    const token = store.createSession(owner.id);
    res.json({ ok: true, token, role: 'owner', label: 'Owner' });
  });
  app.post('/api/auth/signup', (req, res) => {
    const { name, number, password } = req.body || {};
    if (!name || !number || !password) return res.status(400).json({ ok: false, error: 'Name, number and password are all required.' });
    const r = store.createUser({ name: String(name).trim(), number: String(number).trim(), password });
    if (r.error === 'duplicate') return res.status(409).json({ ok: false, error: 'An account with this name or number already exists — one account per name/number.' });
    const token = store.createSession(r.id);
    res.json({ ok: true, token, role: r.role, label: r.name });
  });
  app.post('/api/auth/login', (req, res) => {
    const { name, number, password } = req.body || {};
    const u = store.verifyUser(String(name || '').trim(), String(number || '').trim(), password || '');
    if (!u) {
      const existing = store.findUser(String(name || '').trim(), String(number || '').trim());
      if (existing && !existing.allowed) return res.status(403).json({ ok: false, error: 'Your access was removed by the owner.' });
      return res.status(401).json({ ok: false, error: 'Wrong name, number or password.' });
    }
    const token = store.createSession(u.id);
    res.json({ ok: true, token, role: u.role, label: u.name });
  });
  app.post('/api/auth/logout', auth, (req, res) => {
    const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    store.deleteSession(token);
    res.json({ ok: true });
  });
  app.get('/api/auth/me', auth, (req, res) => res.json({ ok: true, user: req.user }));

  // ---- admin ----
  app.get('/api/admin/users', auth, ownerOnly, (req, res) => res.json({ ok: true, users: store.listUsers() }));
  app.post('/api/admin/users/:id/access', auth, ownerOnly, (req, res) => {
    store.setUserAllowed(req.params.id, !!req.body.allow);
    res.json({ ok: true });
  });
  app.delete('/api/admin/users/:id', auth, ownerOnly, (req, res) => {
    store.deleteUser(req.params.id);
    res.json({ ok: true });
  });
  // Owner-code reset (owner only). If OWNER_CODE is set in the environment it
  // still wins on the next restart — the response says so plainly.
  app.post('/api/admin/owner-code', auth, ownerOnly, (req, res) => {
    const code = String((req.body || {}).code || '').trim();
    if (code.length < 6) return res.status(400).json({ ok: false, error: 'Owner code must be at least 6 characters.' });
    OWNER_CODE = code;
    store.setSetting('owner_code', code);
    store.setSetting('owner_code_pending', '0');
    res.json({ ok: true, warning: envCode ? 'Saved, but OWNER_CODE is set in the environment — it will override this code on the next restart. Remove it from .env / Vercel env vars to use the new code.' : null });
  });

  // ---- settings ----
  app.get('/api/settings', auth, (req, res) => res.json({
    ok: true,
    hasGeminiKey: !!geminiKey(req), hasElevenlabsKey: !!elevenlabsKey(req),
    geminiModel: 'gemini-2.5-flash (falls back to flash-lite, then pro)',
  }));
  app.post('/api/settings', auth, (req, res) => {
    const { geminiKey: g, elevenlabsKey: e } = req.body || {};
    if (typeof g === 'string' && g.trim()) store.setSetting('gemini_key', g.trim());
    if (typeof e === 'string' && e.trim()) store.setSetting('elevenlabs_key', e.trim());
    res.json({ ok: true, hasGeminiKey: !!geminiKey(req), hasElevenlabsKey: !!elevenlabsKey(req) });
  });

  // ---- video job pipeline ----
  const REWRITE_PROMPT = `Rewrite the script I provide while following these rules:

- Keep the hook exactly the same. Do not change, shorten, or rewrite the hook.
- Keep the same numbering and numbering order exactly as in the original script (for example: No. 4, No. 3, No. 2, No. 1).
- Change the information, facts, names, examples, and details so the rewritten script is different from the original.
- Keep the same overall topic and style as the original.
- Make the new information interesting, engaging, and suitable for a short-form video.
- Keep approximately the same length and structure as the original.
- Write everything in paragraph format, not bullet points or a table.
- Make the wording natural and easy to understand for a US audience.
- Do not add explanations about what you changed. Give me only the final rewritten script.
- The rewritten script should be about 1000 characters, in paragraph format.`;

  function hookOf(script) {
    const s = (script || '').trim();
    const m = s.match(/^(.{20,200}?[.!?])\s/);
    return m ? m[1] : s.slice(0, 120);
  }
  function validateRewrite(original, rewritten) {
    const hook = hookOf(original);
    const hookPreserved = rewritten.trim().startsWith(hook.slice(0, 60)) || rewritten.includes(hook.slice(0, 80));
    const origNums = [...original.matchAll(/No\.\s*(\d+)/gi)].map(m => m[1]);
    const newNums = [...rewritten.matchAll(/No\.\s*(\d+)/gi)].map(m => m[1]);
    const numberingOk = origNums.length > 0 && JSON.stringify(origNums) === JSON.stringify(newNums);
    const named = [...rewritten.matchAll(/No\.\s*\d+\s*[,:\-–]?\s*([A-Z][A-Za-z'’. -]{1,40})/g)].map(m => m[1].trim());
    return { hookPreserved, numberingOk, origNums, newNums, namesInRewrite: named, chars: rewritten.length };
  }
  function wordCount(s) { return (s || '').trim().split(/\s+/).filter(Boolean).length; }
  function sharedWords(a, b) {
    const setA = new Set((a || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/));
    return (b || '').toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(w => w.length > 3 && setA.has(w)).length;
  }
  async function buildBreakdownFromCaption(key, caption, url) {
    let parsed = null;
    if (key) {
      try {
        parsed = await gemini.generateJson(key, `This is a video's title and description. Break it into 4 countdown scenes (No. 4 down to No. 1) with the people named, in order. Reply {"summary": "...", "characters": ["..."], "setting": "...", "cameraStyle": "...", "mood": "...", "pacing": "...", "scenes": [{"label": "No. 4 — Name", "description": "...", "narration": ""}]}.\n\nTITLE/DESCRIPTION:\n${caption}\nURL: ${url}`);
      } catch { parsed = null; }
    }
    if (!parsed || !Array.isArray(parsed.scenes)) {
      parsed = {
        summary: caption.slice(0, 300),
        characters: [],
        setting: 'Short-form vertical video.',
        cameraStyle: 'Documentary style.',
        mood: 'Engaging.',
        pacing: 'Countdown pacing from No. 4 down to No. 1.',
        scenes: [{ label: 'No. 1', description: caption.slice(0, 300), narration: '' }],
      };
    }
    return parsed;
  }

  // keyOverride: the Gemini key from the request that started the job
  // (needed on Vercel, where the key may live only in the owner's browser).
  async function processVideoJob(jobId, keyOverride) {
    const job = store.getJob(jobId);
    if (!job) return;
    const key = keyOverride || geminiKey();
    const set = (f) => store.updateJob(jobId, f);
    try {
      set({ status: 'downloading', stage: 'downloading' });
      const cookies = store.listAccounts().find(a => a.platform === ytdlp.platformOf(job.url) && a.connected);
      const cookieFile = cookies && cookies.cookie_file ? path.join(SESSION_DIR, cookies.cookie_file) : null;

      // 1. Metadata (fast) — title/description for the caption-based fallback.
      const meta = await ytdlp.fetchMetadata(job.url, cookieFile);
      if (meta.ok) set({ title: meta.title, description: meta.description });

      // 2. Audio-only fetch (fast path) + transcription.
      const audioPath = path.join(UPLOAD_DIR, `job-${jobId}.mp3`);
      const audio = await ytdlp.fetchAudio(job.url, audioPath, cookieFile);
      let originalScript = null;
      if (!audio.ok) {
        set({ download_note: 'The video file itself could not be downloaded: ' + audio.error });
      } else {
        set({ stage: 'transcribing' });
        const buf = fs.readFileSync(audioPath);
        originalScript = await gemini.transcribeAudio(key, buf, 'audio/mp3');
        try { fs.unlinkSync(audioPath); } catch {}
      }
      if (!originalScript) {
        // No transcript: build the prompt-only path from the caption, honestly.
        const caption = (meta.ok ? `${meta.title || ''}\n${meta.description || ''}` : '').trim();
        if (!caption) throw new Error('Download failed and no caption was available: ' + (audio.error || 'unknown error'));
        const breakdown = await buildBreakdownFromCaption(key, caption, job.url);
        const prompts = promptsLib.buildPrompts(breakdown);
        set({
          status: 'done', stage: 'done',
          breakdown: JSON.stringify(breakdown), prompts: JSON.stringify(prompts),
          download_note: 'Prompt based on: the video\'s caption and page details — the video file itself could not be downloaded. Honest limit: the tool could not watch or hear this video itself, so an exact same-to-same match CANNOT be guaranteed. This prompt is built only from this video\'s own caption and page details — nothing from any other video is mixed in. For an exact recreation prompt, upload the video file below and the tool will analyze the real video.',
        });
        return;
      }

      set({ original_script: originalScript, stage: 'rewriting' });

      // 3. Celebrities from the transcript.
      let celebrities = [];
      try {
        const names = await gemini.generateJson(key, `From this video script, list every celebrity/person named, in the order they appear. Reply {"names": ["Name 1", "Name 2"]}.\n\nSCRIPT:\n${originalScript}`);
        celebrities = Array.isArray(names.names) ? names.names : [];
      } catch { celebrities = [...new Set([...originalScript.matchAll(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})\b/g)].map(m => m[1]))].slice(0, 8); }
      set({ celebrities: JSON.stringify(celebrities) });

      // 4. Rewrite with the owner's verbatim prompt + validation + one correction pass.
      let rewritten = await gemini.generateText(key, `${REWRITE_PROMPT}\n\nORIGINAL SCRIPT:\n${originalScript}`);
      let check = validateRewrite(originalScript, rewritten);
      if (!check.hookPreserved || !check.numberingOk) {
        const fixed = await gemini.generateText(key, `${REWRITE_PROMPT}\n\nThe previous rewrite FAILED validation: hookPreserved=${check.hookPreserved}, numberingOk=${check.numberingOk} (original numbers: ${check.origNums.join(', ')}, rewrite numbers: ${check.newNums.join(', ')}). Rewrite again and fix exactly those two things.\n\nORIGINAL SCRIPT:\n${originalScript}`);
        const check2 = validateRewrite(originalScript, fixed);
        if (check2.hookPreserved && check2.numberingOk) { rewritten = fixed; check = check2; }
      }
      const originality = Math.max(0, Math.min(100, Math.round(100 - (sharedWords(originalScript, rewritten) / Math.max(1, wordCount(originalScript)) * 100))));
      set({ rewritten_script: rewritten, hook_preserved: check.hookPreserved ? 1 : 0, originality_pct: originality, rewrite_check: JSON.stringify(check), stage: 'policy' });

      // 5. Policy check on the rewritten script.
      const findings = policyLib.checkText(rewritten, ytdlp.platformOf(job.url));
      const policy = policyLib.scoreFindings(findings);
      set({ policy: JSON.stringify(policy), stage: 'prompts' });

      // 6. Breakdown + recreation prompts (built ONLY from this video).
      const scenes = promptsLib.splitScenes(originalScript);
      const breakdown = {
        summary: `A countdown video: ${hookOf(originalScript)}`,
        characters: celebrities.length ? celebrities : ['(no named celebrities found)'],
        setting: 'Documentary-style short-form video, vertical 9:16.',
        cameraStyle: 'Documentary style with dramatic push-ins, medium close-ups, and slow pans.',
        mood: 'Serious and engaging, fast-paced countdown energy.',
        pacing: `Methodical countdown pacing, moving steadily from No. ${scenes.length} down to No. 1.`,
        scenes: scenes.map(s => ({ label: s.label, description: s.description, narration: s.narration })),
      };
      const prompts = promptsLib.buildPrompts(breakdown);
      set({ breakdown: JSON.stringify(breakdown), prompts: JSON.stringify(prompts), status: 'done', stage: 'done', download_note: 'Script extracted from the video itself. Review it, then rewrite.' });
    } catch (e) {
      set({ status: 'failed', stage: 'failed', error: String(e.message || e).slice(0, 500) });
    }
  }

  // ---- video routes ----
  app.post('/api/video/analyze', auth, (req, res) => {
    const { url } = req.body || {};
    if (!url || !/^https?:\/\//i.test(url)) return res.status(400).json({ ok: false, error: 'Paste a valid video link first.' });
    const key = geminiKey(req);
    if (!key) return res.status(400).json({ ok: false, error: 'Add your free Gemini API key in Settings first — transcription and rewrite need it.' });
    const job = store.createJob({ url, platform: ytdlp.platformOf(url), kind: 'rewrite' });
    setImmediate(() => processVideoJob(job.id, key));
    res.json({ ok: true, jobId: job.id, status: 'downloading', message: 'Fetching the video…' });
  });
  app.post('/api/video/bulk', auth, (req, res) => {
    const { urls } = req.body || {};
    const list = Array.isArray(urls) ? urls.map(u => String(u).trim()).filter(u => /^https?:\/\//i.test(u)) : [];
    if (!list.length) return res.status(400).json({ ok: false, error: 'Paste at least one valid video link.' });
    if (list.length > 10) return res.status(400).json({ ok: false, error: 'Maximum 10 links at once.' });
    const key = geminiKey(req);
    if (!key) return res.status(400).json({ ok: false, error: 'Add your free Gemini API key in Settings first.' });
    const jobs = list.map(url => {
      const j = store.createJob({ url, platform: ytdlp.platformOf(url), kind: 'rewrite' });
      setImmediate(() => processVideoJob(j.id, key));
      return { jobId: j.id, url };
    });
    res.json({ ok: true, jobs, total: jobs.length });
  });
  app.get('/api/video/job/:id', auth, (req, res) => {
    const j = jobView(store.getJob(req.params.id));
    if (!j) return res.status(404).json({ ok: false, error: 'Job not found.' });
    res.json({ ok: true, job: j });
  });
  app.get('/api/video/jobs', auth, (req, res) => {
    res.json({ ok: true, jobs: store.listJobs(50).map(jobView) });
  });
  app.delete('/api/video/jobs', auth, (req, res) => {
    if (!req.body || req.body.confirm !== true) return res.status(400).json({ ok: false, error: 'Pass {confirm: true} to delete all jobs.' });
    store.deleteAllJobs();
    res.json({ ok: true });
  });
  app.post('/api/video/download', auth, async (req, res) => {
    if (VERCEL_MODE) return res.status(400).json({ ok: false, error: 'Video download does not run on the Vercel link — yt-dlp needs a long-running server. Use the VPS version for downloads (see README).' });
    const { jobId } = req.body || {};
    const job = store.getJob(jobId);
    if (!job) return res.status(404).json({ ok: false, error: 'Job not found.' });
    const cookies = store.listAccounts().find(a => a.platform === ytdlp.platformOf(job.url) && a.connected);
    const cookieFile = cookies && cookies.cookie_file ? path.join(SESSION_DIR, cookies.cookie_file) : null;
    const outPath = path.join(UPLOAD_DIR, `video-${jobId}.mp4`);
    const r = await ytdlp.downloadVideo(job.url, outPath, cookieFile);
    if (!r.ok) return res.status(502).json({ ok: false, error: 'Download failed: ' + r.error });
    res.json({ ok: true, downloadUrl: `/api/video/file/${jobId}`, bytes: r.bytes });
  });
  app.get('/api/video/file/:id', auth, (req, res) => {
    const p = path.join(UPLOAD_DIR, `video-${req.params.id}.mp4`);
    if (!fs.existsSync(p)) return res.status(404).json({ ok: false, error: 'Video file not found — press Download first.' });
    res.sendFile(p);
  });
  app.post('/api/video/rewrite', auth, async (req, res) => {
    const { script } = req.body || {};
    if (!script || script.trim().length < 20) return res.status(400).json({ ok: false, error: 'Paste a script first (at least a few sentences).' });
    const key = geminiKey(req);
    if (!key) return res.status(400).json({ ok: false, error: 'Add your free Gemini API key in Settings first.' });
    try {
      let rewritten = await gemini.generateText(key, `${REWRITE_PROMPT}\n\nORIGINAL SCRIPT:\n${script}`);
      let check = validateRewrite(script, rewritten);
      if (!check.hookPreserved || !check.numberingOk) {
        const fixed = await gemini.generateText(key, `${REWRITE_PROMPT}\n\nThe previous rewrite FAILED validation: hookPreserved=${check.hookPreserved}, numberingOk=${check.numberingOk}. Fix exactly those two things.\n\nORIGINAL SCRIPT:\n${script}`);
        const check2 = validateRewrite(script, fixed);
        if (check2.hookPreserved && check2.numberingOk) { rewritten = fixed; check = check2; }
      }
      res.json({ ok: true, rewritten, check, originalityPct: Math.max(0, Math.min(100, Math.round(100 - (sharedWords(script, rewritten) / Math.max(1, wordCount(script)) * 100)))) });
    } catch (e) { res.status(502).json({ ok: false, error: String(e.message || e) }); }
  });
  app.post('/api/video/prompts', auth, async (req, res) => {
    const { jobId, url } = req.body || {};
    if (jobId) {
      const j = jobView(store.getJob(jobId));
      if (!j) return res.status(404).json({ ok: false, error: 'Job not found.' });
      if (j.prompts && j.prompts.length) return res.json({ ok: true, jobId, prompts: j.prompts, breakdown: j.breakdown, downloadNote: j.download_note });
      return res.status(409).json({ ok: false, error: 'This job has no prompts yet — wait for the analysis to finish.' });
    }
    if (!url) return res.status(400).json({ ok: false, error: 'Paste a video link first.' });
    const key = geminiKey(req);
    if (!key) return res.status(400).json({ ok: false, error: 'Add your free Gemini API key in Settings first.' });
    const job = store.createJob({ url, platform: ytdlp.platformOf(url), kind: 'prompts' });
    setImmediate(() => processVideoJob(job.id, key));
    res.json({ ok: true, jobId: job.id, status: 'downloading', message: 'The tool is fetching the video — the full prompt lands the moment the analysis finishes.' });
  });
  app.post('/api/video/educational', auth, async (req, res) => {
    const { topic, seconds = 32 } = req.body || {};
    if (!topic || topic.trim().length < 3) return res.status(400).json({ ok: false, error: 'Give a topic or paste a script first.' });
    const total = Math.max(24, Math.min(64, Number(seconds) || 32));
    const clips = Math.max(3, Math.min(8, Math.round(total / 8)));
    const key = geminiKey(req);
    if (!key) {
      // Template fallback — honest, no fake AI.
      const list = Array.from({ length: clips }, (_, i) => ({
        clip: i + 1, seconds: 8,
        visual: `Scene ${i + 1} of "${topic}": clear, simple visual showing one idea at a time.`,
        voiceover: `Part ${i + 1}: ${topic}.`,
      }));
      return res.json({ ok: true, clips: list, totalSeconds: clips * 8, ai: false, note: 'Template plan — add your Gemini key in Settings for AI-written clips.' });
    }
    try {
      const plan = await gemini.generateJson(key, `Make an educational video plan about: "${topic}". Split it into exactly ${clips} clips of 8 seconds each (total ${clips * 8}s). Each clip needs a visual description AND the exact voiceover/narration line the speaker says (one or two short sentences). Reply {"clips": [{"clip": 1, "seconds": 8, "visual": "...", "voiceover": "..."}]}. Keep it simple and clear.`);
      res.json({ ok: true, clips: plan.clips || [], totalSeconds: clips * 8, ai: true });
    } catch (e) { res.status(502).json({ ok: false, error: String(e.message || e) }); }
  });

  // ---- policy checker ----
  app.post('/api/policy/check-script', auth, (req, res) => {
    const { text, platform = 'facebook' } = req.body || {};
    if (!text || text.trim().length < 10) return res.status(400).json({ ok: false, error: 'Paste a script first.' });
    const findings = policyLib.checkText(text, platform);
    res.json({ ok: true, ...policyLib.scoreFindings(findings), platform, checked: 'script' });
  });
  app.post('/api/policy/check-video', auth, upload.single('video'), async (req, res) => {
    if (!req.file) return res.status(400).json({ ok: false, error: 'Choose your finished video file first.' });
    const platform = req.body.platform || 'facebook';
    const key = geminiKey(req);
    const videoPath = req.file.path;
    try {
      if (!key) {
        return res.json({ ok: true, score: null, verdict: 'Could not check — add your Gemini key', safe: false, findings: [], notMeasured: policyLib.NOT_MEASURED_TEXT, platform, checked: 'video', transcript: null, visuals: null, note: 'No Gemini key — the video could not be watched. Add your free Gemini key in Settings to let the AI watch the video. Nothing was measured yet, so no score is given.' });
      }
      if (VERCEL_MODE && !await ytdlp.toolAvailable(ytdlp.FFMPEG, ['-version'])) {
        return res.json({ ok: true, score: null, verdict: 'Could not check on this link — ffmpeg is not available', safe: false, findings: [], notMeasured: policyLib.NOT_MEASURED_TEXT, platform, checked: 'video', transcript: null, visuals: null, note: 'This Vercel link cannot extract audio or frames from a video file (no ffmpeg on serverless). Use the VPS version for finished-video checks, or check the script text instead.' });
      }
      const audioPath = path.join(UPLOAD_DIR, `check-${Date.now()}.mp3`);
      const au = await ytdlp.extractAudio(videoPath, audioPath);
      let transcript = null;
      if (au.ok) { transcript = await gemini.transcribeAudio(key, fs.readFileSync(audioPath), 'audio/mp3'); try { fs.unlinkSync(audioPath); } catch {} }
      const frames = await ytdlp.extractFrames(videoPath, path.join(UPLOAD_DIR, `frames-${Date.now()}`), 6);
      let visuals = null;
      if (frames.ok) {
        visuals = await gemini.describeFrames(key, frames.files.map(f => fs.readFileSync(f)));
        for (const f of frames.files) { try { fs.unlinkSync(f); } catch {} }
      }
      const combined = [transcript || '', visuals ? JSON.stringify(visuals) : ''].join('\n');
      const findings = policyLib.checkText(combined, platform);
      if (visuals && visuals.watermarks && /tiktok|instagram|watermark/i.test(visuals.watermarks)) {
        findings.push({ category: 'watermark', severity: 'high', platform, rule: 'Unoriginal & watermarked content', matched: visuals.watermarks, fix: 'Remove the other platform\'s watermark before posting — re-export clean, or re-film.' });
      }
      const result = policyLib.scoreFindings(findings);
      const notMeasured = result.notMeasured.filter(n => !n.startsWith('On-screen visuals'));
      res.json({ ok: true, ...result, notMeasured, platform, checked: 'video', transcript, visuals });
    } catch (e) {
      res.status(502).json({ ok: false, error: String(e.message || e).slice(0, 500) });
    } finally {
      try { fs.unlinkSync(videoPath); } catch {}
    }
  });

  // ---- growth tools ----
  app.post('/api/growth/hooks', auth, async (req, res) => {
    const { niche = 'celebrity' } = req.body || {};
    const n = nichesLib.NICHES.find(x => x.id === niche) || nichesLib.NICHES[4];
    const key = geminiKey(req);
    if (!key) {
      return res.json({ ok: true, ai: false, hooks: [
        { hook: n.viral.hook, title: n.viral.title },
        { hook: `Nobody talks about this ${n.name.toLowerCase()} secret…`, title: `The ${n.name} Secret Nobody Tells You` },
        { hook: `Stop scrolling — this ${n.name.toLowerCase()} fact changes everything.`, title: `The One ${n.name} Fact You Missed` },
      ], note: 'Template hooks — add your Gemini key in Settings for fresh AI-written hooks.' });
    }
    try {
      const out = await gemini.generateJson(key, `Write 5 viral hooks and titles for the niche "${n.name}" (US audience, short-form video). Reply {"hooks": [{"hook": "...", "title": "..."}]}.`);
      res.json({ ok: true, ai: true, hooks: out.hooks || [] });
    } catch (e) { res.status(502).json({ ok: false, error: String(e.message || e) }); }
  });
  app.post('/api/growth/captions', auth, async (req, res) => {
    const { niche = 'celebrity', platform = 'facebook' } = req.body || {};
    const n = nichesLib.NICHES.find(x => x.id === niche) || nichesLib.NICHES[4];
    const tags = {
      celebrity: ['#CelebrityNews', '#Celebrity', '#Hollywood', '#Famous', '#ViralVideo'],
      finance: ['#Money', '#Finance', '#MoneyMistakes', '#Wealth', '#FinancialFreedom'],
      health: ['#Health', '#WeightLoss', '#HealthyLiving', '#FitnessJourney', '#Wellness'],
      tech: ['#AI', '#Tech', '#AITOOLS', '#ArtificialIntelligence', '#TechNews'],
      truecrime: ['#TrueCrime', '#CrimeStory', '#Mystery', '#ColdCase', '#TrueCrimeCommunity'],
      motivation: ['#Motivation', '#Mindset', '#Success', '#NeverGiveUp', '#Inspiration'],
      luxury: ['#Luxury', '#LuxuryLifestyle', '#RichLife', '#Mansion', '#LuxuryCars'],
      history: ['#History', '#HistoryFacts', '#DidYouKnow', '#ForgottenHistory', '#OnThisDay'],
      sports: ['#Sports', '#Comeback', '#Athlete', '#SportsStories', '#NeverGiveUp'],
      movies: ['#Movies', '#FilmTok', '#MovieFacts', '#Cinema', '#EndingExplained'],
      entertainment: ['#Entertainment', '#Viral', '#Trending', '#Funny', '#MustWatch'],
      comedy: ['#Comedy', '#Funny', '#Memes', '#ComedyVideo', '#Laugh'],
    };
    const caption = `${n.viral.hook}\n\n${n.viral.concept}\n\nFollow for part 2.`;
    res.json({ ok: true, platform, niche: n.name, caption, hashtags: tags[n.id] || tags.celebrity, note: 'Trending hashtags for this niche and platform. Check them against the platform\'s trending page before posting — trends change daily.' });
  });
  app.post('/api/growth/competitor', auth, async (req, res) => {
    const { urls } = req.body || {};
    const list = Array.isArray(urls) ? urls.map(u => String(u).trim()).filter(u => /^https?:\/\//i.test(u)).slice(0, 5) : [];
    if (!list.length) return res.status(400).json({ ok: false, error: 'Paste 1–5 competitor video links.' });
    const results = [];
    for (const url of list) {
      const meta = await ytdlp.fetchMetadata(url);
      results.push({ url, ok: meta.ok, title: meta.title || null, uploader: meta.uploader || null, duration: meta.duration || null, error: meta.ok ? null : meta.error });
    }
    res.json({ ok: true, results });
  });
  app.get('/api/growth/plan', auth, (req, res) => {
    res.json({ ok: true, weeklyPlan: nichesLib.WEEKLY_PLAN, bestTimes: nichesLib.BEST_TIMES });
  });

  // ---- connect accounts (session cookies — NEVER a password) ----
  // An account is only "Connected" when a real test passed. Saving a session
  // runs the test right away; if the test cannot run or fails, the account
  // is saved as NOT connected with the exact reason — never "Connected: true"
  // without a check.
  async function testAccountConnection(platform) {
    const a = store.listAccounts().find(x => x.platform === platform);
    if (!a || !a.cookie_file) return { ok: false, tested: false, detail: 'No session saved for ' + platform + ' yet.' };
    if (!await ytdlp.toolAvailable(ytdlp.YTDLP)) {
      const detail = 'Not tested — yt-dlp is missing on this server, so the connection could not be checked. Install yt-dlp, then press Test connection.';
      store.upsertAccount(platform, { connected: false, cookie_file: a.cookie_file, last_test: null, detail });
      return { ok: false, tested: false, detail };
    }
    const cookieFile = path.join(SESSION_DIR, a.cookie_file);
    const testUrl = { facebook: 'https://www.facebook.com/', youtube: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', tiktok: 'https://www.tiktok.com/', instagram: 'https://www.instagram.com/' }[platform];
    const r = await ytdlp.fetchMetadata(testUrl, cookieFile);
    const ok = r.ok;
    store.upsertAccount(platform, { connected: ok, cookie_file: a.cookie_file, last_test: new Date().toISOString(), detail: ok ? 'Connection test passed.' : 'Test failed: ' + (r.error || 'unknown error') });
    return { ok, tested: true, detail: ok ? 'Connection test passed.' : 'Test failed: ' + (r.error || 'unknown error') };
  }
  app.get('/api/accounts', auth, (req, res) => {
    const all = ['facebook', 'youtube', 'tiktok', 'instagram'].map(p => {
      const a = store.listAccounts().find(x => x.platform === p);
      return { platform: p, connected: !!a?.connected, tested: !!a?.last_test, hasSession: !!a?.cookie_file, lastTest: a?.last_test || null, detail: a?.detail || null };
    });
    res.json({ ok: true, accounts: all });
  });
  app.post('/api/accounts/session', auth, async (req, res) => {
    const { platform, cookiesTxt } = req.body || {};
    if (!['facebook', 'youtube', 'tiktok', 'instagram'].includes(platform)) return res.status(400).json({ ok: false, error: 'Unknown platform.' });
    if (!cookiesTxt || !cookiesTxt.includes('Netscape HTTP Cookie File')) {
      return res.status(400).json({ ok: false, error: 'That does not look like a cookies.txt export. Export with the "Get cookies.txt LOCALLY" browser extension, Export Format = Netscape, while logged in to ' + platform + '. Never paste a password here.' });
    }
    const file = `${platform}.cookies`;
    fs.writeFileSync(path.join(SESSION_DIR, file), cookiesTxt, 'utf8');
    store.upsertAccount(platform, { connected: false, cookie_file: file, last_test: null, detail: 'Session saved — testing the connection…' });
    const t = await testAccountConnection(platform);
    res.json({ ok: true, platform, connected: t.ok, tested: t.tested, detail: t.detail });
  });
  app.post('/api/accounts/:platform/test', auth, async (req, res) => {
    const platform = req.params.platform;
    const a = store.listAccounts().find(x => x.platform === platform);
    if (!a || !a.cookie_file) return res.status(400).json({ ok: false, error: 'No session saved for ' + platform + ' yet.' });
    const t = await testAccountConnection(platform);
    res.json({ ok: t.ok, connected: t.ok, tested: t.tested, detail: t.detail });
  });
  app.delete('/api/accounts/:platform', auth, (req, res) => {
    const a = store.listAccounts().find(x => x.platform === req.params.platform);
    if (a && a.cookie_file) { try { fs.unlinkSync(path.join(SESSION_DIR, a.cookie_file)); } catch {} }
    store.deleteAccount(req.params.platform);
    res.json({ ok: true });
  });

  // ---- ElevenLabs voice ----
  app.get('/api/voice/status', auth, async (req, res) => {
    const key = elevenlabsKey(req);
    if (!key) return res.json({ ok: true, connected: false, note: 'Not connected. Paste your ElevenLabs API key in Settings. (ElevenLabs offers no email login inside this tool — the API key is the supported path.)' });
    try {
      const [voices, quota] = await Promise.all([elevenlabs.listVoices(key), elevenlabs.getQuota(key)]);
      res.json({ ok: true, connected: true, voices, quota });
    } catch (e) { res.json({ ok: true, connected: false, error: String(e.message || e) }); }
  });
  app.post('/api/voice/generate', auth, async (req, res) => {
    const { text, voiceId, script = 'rewritten' } = req.body || {};
    const key = elevenlabsKey(req);
    if (!key) return res.status(400).json({ ok: false, error: 'Add your ElevenLabs API key in Settings first.' });
    if (!voiceId) return res.status(400).json({ ok: false, error: 'Pick a voice first.' });
    if (!text || text.trim().length < 5) return res.status(400).json({ ok: false, error: 'No script text to narrate.' });
    try {
      const quota = await elevenlabs.getQuota(key);
      if (quota.remaining !== null && text.length > quota.remaining) {
        return res.status(402).json({ ok: false, error: `Not enough ElevenLabs credits: this script needs ${text.length} characters, you have ${quota.remaining} left.` });
      }
      const buf = await elevenlabs.textToSpeech(key, voiceId, text);
      const id = Date.now().toString(36);
      fs.writeFileSync(path.join(VOICE_DIR, `${id}.mp3`), buf);
      res.json({ ok: true, audioUrl: `/api/voice/file/${id}`, bytes: buf.length, script, quotaAfter: quota.remaining !== null ? quota.remaining - text.length : null });
    } catch (e) { res.status(502).json({ ok: false, error: String(e.message || e) }); }
  });
  app.get('/api/voice/file/:id', auth, (req, res) => {
    const p = path.join(VOICE_DIR, `${req.params.id}.mp3`);
    if (!fs.existsSync(p)) return res.status(404).json({ ok: false, error: 'Audio not found.' });
    res.sendFile(p);
  });

  // ---- API 404 (JSON, not the SPA page) ----
  app.use('/api', (req, res) => res.status(404).json({ ok: false, error: 'Unknown API route: ' + req.path }));

  // ---- SPA fallback ----
  app.get('*', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'index.html')));

  // JSON errors for API routes (instead of Express's HTML error page).
  app.use((err, req, res, next) => {
    if (req.path.startsWith('/api/')) return res.status(500).json({ ok: false, error: String(err.message || err).slice(0, 300) });
    next(err);
  });

  return app;
}

async function printStartup() {
  const [dl, ff] = [await ytdlp.toolAvailable(ytdlp.YTDLP), await ytdlp.toolAvailable(ytdlp.FFMPEG, ['-version'])];
  const hasGemini = !!(store.getSetting('gemini_key') || process.env.GEMINI_API_KEY);
  const hasEleven = !!(store.getSetting('elevenlabs_key') || process.env.ELEVENLABS_API_KEY);
  console.log(`  yt-dlp: ${dl ? 'OK' : 'MISSING — install from https://github.com/yt-dlp/yt-dlp (video download/transcription will fail until then)'}`);
  console.log(`  ffmpeg: ${ff ? 'OK' : 'MISSING — install ffmpeg (audio extraction will fail until then)'}`);
  console.log(`  Gemini key: ${hasGemini ? 'configured' : 'NOT SET — add it in Settings (free Google AI Studio key)'}`);
  console.log(`  ElevenLabs key: ${hasEleven ? 'configured' : 'NOT SET — add it in Settings for voice narration'}`);
  if (VERCEL_MODE) console.log('  Mode: Vercel (serverless) — video download/transcription do NOT run here; use the VPS version for downloads.');
}

module.exports = { createApp, printStartup, VERCEL_MODE, DATA_DIR };
