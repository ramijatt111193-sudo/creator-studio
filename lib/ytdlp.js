// yt-dlp + ffmpeg wrappers. Host tools — the server reports clearly at
// startup if they are missing instead of failing silently.
const { spawn } = require('child_process');
const fs = require('fs');

const YTDLP = process.env.YTDLP_PATH || 'yt-dlp';
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';

function run(cmd, args, { timeoutMs = 120000 } = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '', err = '';
    const timer = setTimeout(() => { child.kill('SIGKILL'); }, timeoutMs);
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { err += d; });
    child.on('error', (e) => { clearTimeout(timer); resolve({ ok: false, code: -1, out, err: String(e.message || e) }); });
    child.on('close', (code) => { clearTimeout(timer); resolve({ ok: code === 0, code, out, err }); });
  });
}

async function toolAvailable(cmd, args = ['--version']) {
  const r = await run(cmd, args, { timeoutMs: 15000 });
  return r.ok;
}

function platformOf(url) {
  const u = (url || '').toLowerCase();
  if (u.includes('facebook.com') || u.includes('fb.watch')) return 'facebook';
  if (u.includes('youtube.com') || u.includes('youtu.be')) return 'youtube';
  if (u.includes('tiktok.com')) return 'tiktok';
  if (u.includes('instagram.com')) return 'instagram';
  return 'other';
}

// Impersonation (curl_cffi) is not available in every yt-dlp build — the
// standalone binary crashes on --impersonate when curl_cffi is missing.
// Probe once and fall back to plain requests when it is not supported.
let impersonateOk = null;
async function impersonateArgs() {
  if (process.env.YTDLP_IMPERSONATE === '0') return [];
  if (impersonateOk === null) {
    // --version short-circuits before client init, so it cannot prove
    // impersonation works. --list-impersonate-targets can: a target is
    // usable only when its line does NOT say "(unavailable)".
    const r = await run(YTDLP, ['--list-impersonate-targets'], { timeoutMs: 20000 });
    impersonateOk = r.ok && /^Chrome\s/m.test(r.out) && !/Chrome.*\(unavailable\)/i.test(r.out);
    if (!impersonateOk) console.log('yt-dlp: Chrome impersonation not supported by this build — continuing without it.');
  }
  return impersonateOk ? ['--impersonate', 'chrome'] : [];
}

function cookiesArgs(cookiesFile) {
  return cookiesFile && fs.existsSync(cookiesFile) ? ['--cookies', cookiesFile] : [];
}

// Metadata only — fast, no download.
async function fetchMetadata(url, cookiesFile) {
  const args = ['--dump-json', '--no-download', '--no-playlist', '--no-warnings',
    ...(await impersonateArgs()), ...cookiesArgs(cookiesFile), url];
  const r = await run(YTDLP, args, { timeoutMs: 60000 });
  if (!r.ok) return { ok: false, error: (r.err || r.out || 'yt-dlp failed').trim().slice(-500) };
  try {
    const meta = JSON.parse(r.out);
    return { ok: true, title: meta.title || null, description: meta.description || null, uploader: meta.uploader || null, duration: meta.duration || null, id: meta.id || null };
  } catch { return { ok: false, error: 'Could not read video metadata.' }; }
}

// Fast path: audio only (~1 MB), no video merge. This is what makes the
// script arrive in seconds instead of minutes.
async function fetchAudio(url, outPath, cookiesFile) {
  const args = ['-f', 'bestaudio/best', '--extract-audio', '--audio-format', 'mp3',
    '--audio-quality', '5', '--no-playlist', '--no-warnings',
    ...(await impersonateArgs()), ...cookiesArgs(cookiesFile), '-o', outPath, url];
  const r = await run(YTDLP, args, { timeoutMs: 120000 });
  if (!r.ok) return { ok: false, error: (r.err || r.out || 'yt-dlp audio fetch failed').trim().slice(-500) };
  if (!fs.existsSync(outPath)) return { ok: false, error: 'Audio file was not created. The video may be private or region-blocked.' };
  return { ok: true, path: outPath, bytes: fs.statSync(outPath).size };
}

// Full video file (for the Download button).
async function downloadVideo(url, outPath, cookiesFile) {
  const args = ['-f', 'bv*[height<=1080]+ba/b[height<=1080]', '--merge-output-format', 'mp4',
    '--no-playlist', '--no-warnings', ...(await impersonateArgs()),
    ...cookiesArgs(cookiesFile), '-o', outPath, url];
  const r = await run(YTDLP, args, { timeoutMs: 300000 });
  if (!r.ok) return { ok: false, error: (r.err || r.out || 'yt-dlp download failed').trim().slice(-500) };
  if (!fs.existsSync(outPath)) return { ok: false, error: 'Video file was not created.' };
  return { ok: true, path: outPath, bytes: fs.statSync(outPath).size };
}

// Extract a few frames from a finished video file (for the visual policy check).
async function extractFrames(videoPath, outDir, count = 6) {
  fs.mkdirSync(outDir, { recursive: true });
  const args = ['-i', videoPath, '-vf', `fps=1/10,scale=640:-1`, '-frames:v', String(count), '-q:v', '4', `${outDir}/frame_%02d.jpg`, '-y'];
  const r = await run(FFMPEG, args, { timeoutMs: 120000 });
  if (!r.ok) return { ok: false, error: (r.err || '').trim().slice(-300) };
  const files = fs.readdirSync(outDir).filter(f => f.endsWith('.jpg')).sort().map(f => `${outDir}/${f}`);
  return { ok: true, files };
}

// Extract the audio track from an uploaded video file (for transcription).
async function extractAudio(videoPath, outPath) {
  const args = ['-i', videoPath, '-vn', '-ac', '1', '-ar', '16000', '-b:a', '64k', '-y', outPath];
  const r = await run(FFMPEG, args, { timeoutMs: 120000 });
  if (!r.ok || !fs.existsSync(outPath)) return { ok: false, error: 'Could not extract audio from the uploaded video.' };
  return { ok: true, path: outPath };
}

module.exports = { YTDLP, FFMPEG, run, toolAvailable, platformOf, fetchMetadata, fetchAudio, downloadVideo, extractFrames, extractAudio };
