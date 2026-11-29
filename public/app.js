// Creator Studio — client. Vanilla JS, talks to the /api/* backend.
const $ = (id) => document.getElementById(id);
const TOKEN_KEY = 'cs_token';
const GEMINI_KEY_LS = 'cs_gemini_key';
const ELEVEN_KEY_LS = 'cs_elevenlabs_key';
let token = localStorage.getItem(TOKEN_KEY) || '';
let meta = null;
let currentJob = null;
let currentPrompts = [];
let currentTool = 'flow';
let setupInfo = null;

async function api(path, { method = 'GET', body = null, form = null } = {}) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  // Keys saved in THIS browser (localStorage) travel with every request.
  // On the Vercel link the server copy is ephemeral, so this is what keeps
  // Gemini/ElevenLabs working there. On a VPS it is just a harmless backup.
  const gk = localStorage.getItem(GEMINI_KEY_LS);
  const ek = localStorage.getItem(ELEVEN_KEY_LS);
  if (gk) headers['x-gemini-key'] = gk;
  if (ek) headers['x-elevenlabs-key'] = ek;
  const opts = { method, headers };
  if (form) opts.body = form;
  else if (body !== null) { headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify(body); }
  const res = await fetch(path, opts);
  const data = await res.json().catch(() => ({ ok: false, error: 'Bad response from server.' }));
  if (res.status === 401) { logoutUI(); throw new Error('Please sign in first.'); }
  if (!data.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function copyText(t, btn) {
  const done = () => { if (btn) { const old = btn.textContent; btn.textContent = 'Copied ✓'; setTimeout(() => btn.textContent = old, 1200); } };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(t).then(done).catch(() => fallbackCopy(t, done));
  else fallbackCopy(t, done);
}
function fallbackCopy(t, done) {
  const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta);
  ta.select(); try { document.execCommand('copy'); done(); } catch { alert('Copy failed — select the text manually.'); }
  ta.remove();
}

// ---------- lock screen ----------
document.querySelectorAll('#lockTabs .tab').forEach(b => b.onclick = () => {
  document.querySelectorAll('#lockTabs .tab').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  ['signin', 'signup', 'owner'].forEach(k => $('lock-' + k).classList.toggle('hidden', k !== b.dataset.locktab));
  $('lockError').textContent = '';
});
function showApp(label, role) {
  $('lock').classList.add('hidden');
  $('app').classList.remove('hidden');
  $('userLabel').textContent = label + (role === 'owner' ? ' (owner)' : '');
  buildNav(role);
  loadMeta().then(() => { renderDashboard(); renderNiches(); renderAccounts(); renderLibrary(); loadVoiceStatus(); loadSettingsState(); loadHeroStatus(); if (role === 'owner') renderAdmin(); });
  showPage('check');
}
function logoutUI() { token = ''; localStorage.removeItem(TOKEN_KEY); $('app').classList.add('hidden'); $('lock').classList.remove('hidden'); }
async function doLogin() {
  try {
    const d = await api('/api/auth/login', { method: 'POST', body: { name: $('li-name').value, number: $('li-number').value, password: $('li-pass').value } });
    token = d.token; localStorage.setItem(TOKEN_KEY, token); showApp(d.label, d.role);
  } catch (e) { $('lockError').textContent = e.message; }
}
async function doSignup() {
  try {
    const d = await api('/api/auth/signup', { method: 'POST', body: { name: $('su-name').value, number: $('su-number').value, password: $('su-pass').value } });
    token = d.token; localStorage.setItem(TOKEN_KEY, token); showApp(d.label, d.role);
  } catch (e) { $('lockError').textContent = e.message; }
}
async function doOwnerLogin() {
  try {
    const d = await api('/api/auth/login-code', { method: 'POST', body: { code: $('ow-code').value } });
    token = d.token; localStorage.setItem(TOKEN_KEY, token); showApp(d.label, d.role);
  } catch (e) { $('lockError').textContent = e.message; }
}
async function doLogout() { try { await api('/api/auth/logout', { method: 'POST' }); } catch {} logoutUI(); }

// ---------- first-run setup + system status (lock screen) ----------
function statusHtml(s) {
  if (!s) return '';
  const row = (label, ok, badText) => `<div>${ok ? '<span class="ok">✓</span>' : '<span class="bad">✗</span>'} ${label}${ok ? '' : ' — ' + badText}</div>`;
  return '<b>System status:</b>' +
    row('Gemini key (transcription, rewrite, prompts, video watch)', s.hasGeminiKey, 'not set — add it in Settings') +
    row('ElevenLabs key (voice)', s.hasElevenlabsKey, 'not set — optional') +
    row('yt-dlp (video download)', s.ytdlp, 'missing — video download will fail') +
    row('ffmpeg (audio / frames)', s.ffmpeg, 'missing — video checks will fail') +
    (s.vercel ? '<div>Running on the <b>Vercel link</b> — video download does not work here; use the VPS version for downloads.</div>' : '');
}
async function loadSetupStatus() {
  try {
    const res = await fetch('/api/setup/status');
    const s = await res.json();
    if (!s.ok) return;
    setupInfo = s;
    $('lockStatus').innerHTML = statusHtml(s);
    if (s.ownerCodeMissing) {
      $('setupPanel').classList.remove('hidden');
      $('setupCode').textContent = '—';
      $('setupStatus').innerHTML = '<b>Owner code is not set.</b> On this Vercel link the owner code must come from the environment: in Vercel → your project → Settings → Environment Variables, add <b>OWNER_CODE</b> (any code you choose, at least 6 characters), then redeploy. That code becomes the owner login.';
      document.querySelector('#setupPanel .btn.primary').classList.add('hidden');
      document.querySelector('#setupPanel .btn.small').classList.add('hidden');
    } else if (s.needsOwnerSetup && s.ownerCode) {
      $('setupPanel').classList.remove('hidden');
      $('setupCode').textContent = s.ownerCode;
      $('setupStatus').innerHTML = statusHtml(s);
    }
  } catch {}
}
async function acknowledgeSetup() {
  try { await fetch('/api/setup/acknowledge', { method: 'POST' }); } catch {}
  $('setupPanel').classList.add('hidden');
}
loadSetupStatus();

// ---------- hero: check your finished video ----------
async function loadHeroStatus() {
  try {
    const res = await fetch('/api/setup/status');
    const s = await res.json();
    if (!s.ok) return;
    setupInfo = s;
    $('heroStatus').innerHTML = statusHtml(s);
    const gate = $('heroKeyGate');
    if (!s.hasGeminiKey) {
      gate.classList.remove('hidden');
      gate.innerHTML = '<b>⚠ Pehle Settings mein apni Gemini key daalo, tabhi check chalega.</b> The AI watch (speech, on-screen text, visuals) needs your free Gemini key. Without it the check cannot run — you will get an honest "could not check" message, never a fake score.';
    } else {
      gate.classList.add('hidden');
      gate.innerHTML = '';
    }
    const banner = $('vercelBanner');
    if (s.vercel) {
      banner.classList.remove('hidden');
      banner.classList.add('banner', 'info');
      banner.innerHTML = '<b>You are on the Vercel link.</b> Video download and transcription do not run here (no yt-dlp/ffmpeg on serverless). Finished-video checks work for small clips only; for full downloads and big videos use the VPS version (see README). Script rewrite, prompts, niches and growth tools work here with your keys.';
    }
  } catch {}
}
let heroFile = null;
function heroFilePicked() {
  const f = $('heroFile').files[0];
  if (!f) return;
  heroFile = f;
  $('heroPreview').classList.remove('hidden');
  const url = URL.createObjectURL(f);
  $('heroVideo').src = url;
  $('heroFileInfo').textContent = `${f.name} — ${(f.size / 1048576).toFixed(1)} MB · ${f.type || 'video'}`;
  $('heroResult').innerHTML = '';
  $('heroStatusLine').textContent = '';
}
const heroDrop = document.getElementById('heroDrop');
if (heroDrop) {
  heroDrop.addEventListener('dragover', (e) => { e.preventDefault(); heroDrop.classList.add('drag'); });
  heroDrop.addEventListener('dragleave', () => heroDrop.classList.remove('drag'));
  heroDrop.addEventListener('drop', (e) => {
    e.preventDefault(); heroDrop.classList.remove('drag');
    const f = e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) { $('heroFile').files = e.dataTransfer.files; heroFilePicked(); }
  });
}
function renderHeroVerdict(d, resultEl) {
  if (d.score === null || d.score === undefined) {
    resultEl.innerHTML = `<div class="verdict neutral">⚠ ${esc(d.verdict || 'Could not check')}</div><p>${esc(d.note || 'Nothing was measured yet, so no score is given.')}</p>` + (d.notMeasured ? `<p class="hint">Not measured by this check:</p><ul class="hint">${d.notMeasured.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '');
    return;
  }
  const head = d.safe
    ? `<div class="verdict ok">✓ Sab theek hai — post kar sakte ho (${d.score}/100)</div>`
    : `<div class="verdict bad">✗ Abhi post mat karo — pehle ye ${d.findings.length} masle theek karo (${d.score}/100)</div>`;
  resultEl.innerHTML = head + renderFindings(d) + (d.transcript ? `<h3>What the video says</h3><pre class="script">${esc(d.transcript)}</pre>` : '') + (d.visuals ? `<h3>What the video shows</h3><pre class="script">${esc(JSON.stringify(d.visuals, null, 2))}</pre>` : '') + (d.note ? `<p class="hint">${esc(d.note)}</p>` : '');
}
async function doVideoCheck(file, platform, statusEl, resultEl) {
  const form = new FormData();
  form.append('video', file);
  form.append('platform', platform);
  statusEl.textContent = 'Watching your video… (transcribing speech + checking frames + running every policy rule)';
  resultEl.innerHTML = '';
  try {
    const d = await api('/api/policy/check-video', { method: 'POST', form });
    statusEl.textContent = '';
    renderHeroVerdict(d, resultEl);
  } catch (e) {
    statusEl.textContent = 'Error: ' + e.message;
  }
}
async function checkHero() {
  const f = heroFile || ($('heroFile').files && $('heroFile').files[0]);
  if (!f) { $('heroStatusLine').textContent = 'Choose your video file first — click the big box above.'; return; }
  await doVideoCheck(f, $('heroPlatform').value, $('heroStatusLine'), $('heroResult'));
}

// ---------- nav ----------
const PAGES = [
  ['check', '✓ Check Video'], ['dashboard', 'Dashboard'], ['studio', 'Video Studio'], ['policy', 'Policy Checker'],
  ['niches', 'Niche & RPM Radar'], ['prompts', 'Video Prompts'], ['growth', 'Growth Tools'],
  ['library', 'My Library'], ['accounts', 'Connect Accounts'], ['admin', 'Admin'], ['settings', 'Settings'],
];
function buildNav(role) {
  $('mainNav').innerHTML = PAGES.filter(([id]) => id !== 'admin' || role === 'owner')
    .map(([id, label]) => `<button data-page="${id}" onclick="showPage('${id}')">${label}</button>`).join('');
}
function showPage(id) {
  document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
  $('page-' + id).classList.remove('hidden');
  document.querySelectorAll('#mainNav button').forEach(b => b.classList.toggle('active', b.dataset.page === id));
  if (id === 'library') renderLibrary();
  if (id === 'accounts') renderAccounts();
  if (id === 'admin') renderAdmin();
}
document.querySelectorAll('#policyTabs .tab').forEach(b => b.onclick = () => {
  document.querySelectorAll('#policyTabs .tab').forEach(x => x.classList.remove('active'));
  b.classList.add('active');
  $('pt-video').classList.toggle('hidden', b.dataset.ptab !== 'video');
  $('pt-script').classList.toggle('hidden', b.dataset.ptab !== 'script');
});

// ---------- meta / dashboard ----------
async function loadMeta() {
  meta = await api('/api/meta');
  $('gh-niche').innerHTML = meta.niches.map(n => `<option value="${n.id}">${esc(n.name)}</option>`).join('');
  $('gc-niche').innerHTML = $('gh-niche').innerHTML;
  $('bestTimes').innerHTML = meta.bestTimes.map(b => `<div class="kv"><b>${esc(b.platform)}</b><span>${esc(b.time)} · ${esc(b.days)} — ${esc(b.note)}</span></div>`).join('');
  $('weeklyPlan').innerHTML = meta.weeklyPlan.map((d, i) => `<div class="kv"><b>Day ${i + 1}</b><span>${esc(d.formatTitle)} — ${esc(d.nicheName)} · ${esc(d.rpmLabel)} · ${esc(d.bestTime)}<br><i>"${esc(d.hook)}"</i></span></div>`).join('');
}
function renderDashboard() {
  const cards = [
    ['Video Studio', 'Link → script → rewrite → prompts', 'studio'],
    ['Policy Checker', 'Check your finished video before posting', 'policy'],
    ['Niche & RPM Radar', '12 niches with RPM + how-to', 'niches'],
    ['Video Prompts', 'Any link → recreation prompts', 'prompts'],
    ['Growth Tools', 'Hooks, captions, competitors', 'growth'],
    ['My Library', 'All your analyzed videos', 'library'],
  ];
  $('dashCards').innerHTML = cards.map(([t, d, p]) => `<div class="card" onclick="showPage('${p}')"><h3>${t}</h3><p class="hint">${d}</p></div>`).join('');
  const pick = meta.niches.find(n => n.id === meta.todayPickId) || meta.niches[4];
  $('todayPick').innerHTML = `<p><b>${esc(pick.name)}</b> — <span class="rpm">${esc(pick.rpmLabel)}</span> <span class="badge">${esc(pick.trend)}</span></p><p>${esc(pick.why)}</p><p><i>"${esc(pick.viral.hook)}"</i></p>`;
  $('todayPrompt').innerHTML = `<p><b>${esc(pick.viral.title)}</b></p><pre class="script">${esc(pick.viral.concept)}\n\nHook: ${esc(pick.viral.hook)}\n\n${pick.viral.scenes.map(s => s.label + ': ' + s.visual).join('\n')}</pre><button class="btn" onclick="copyText(document.querySelector('#todayPrompt pre').textContent, this)">Copy prompt</button>`;
}

// ---------- video studio ----------
let pollTimer = null;
async function analyzeVideo() {
  const url = $('vs-url').value.trim();
  if (!url) return;
  $('vs-status').textContent = 'Fetching the video…';
  $('vs-result').innerHTML = '';
  try {
    const d = await api('/api/video/analyze', { method: 'POST', body: { url } });
    pollJob(d.jobId, 'vs');
  } catch (e) { $('vs-status').textContent = 'Error: ' + e.message; }
}
async function pollJob(jobId, where) {
  clearInterval(pollTimer);
  const tick = async () => {
    try {
      const d = await api(`/api/video/job/${jobId}`);
      const j = d.job;
      const statusEl = where === 'vs' ? $('vs-status') : $('vp-status');
      statusEl.textContent = `Stage: ${j.stage} — ${j.status}`;
      if (j.status === 'done' || j.status === 'failed') {
        clearInterval(pollTimer);
        if (where === 'vs') renderJob(j);
        else renderPrompts(j);
        if (where === 'vs') renderLibrary();
      }
    } catch (e) { clearInterval(pollTimer); }
  };
  await tick();
  pollTimer = setInterval(tick, 1500);
}
function renderJob(j) {
  currentJob = j;
  if (j.status === 'failed') { $('vs-result').innerHTML = `<div class="card"><p class="error">Failed: ${esc(j.error || 'unknown error')}</p><p class="hint">Try again, or check the link is public. If the platform blocks downloads, paste the script directly in the Rewrite box below.</p></div>`; return; }
  const names = (j.celebrities || []).map(n => `<div class="row"><span>${esc(n)}</span><button class="btn small" onclick="copyText('${esc(n)}', this)">Copy</button><a class="btn small" target="_blank" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent(n)}">Find photos on Google</a></div>`).join('') || '<p class="hint">No celebrity names found in this script.</p>';
  const pol = j.policy || {};
  const toolBtns = (j.prompts || []).map(p => `<button class="tab ${p.toolId === currentTool ? 'active' : ''}" onclick="showToolPrompt('${p.toolId}')">${esc(p.toolName)}</button>`).join('');
  currentPrompts = j.prompts || [];
  const cur = currentPrompts.find(p => p.toolId === currentTool) || currentPrompts[0];
  $('vs-result').innerHTML = `
    <div class="card"><h3>Download</h3><p>${esc(j.download_note || '')}</p><button class="btn" onclick="downloadVideo(${j.id})">Download video file</button> <span id="dl-${j.id}"></span></div>
    <div class="card"><h3>Original Script</h3><pre class="script">${esc(j.original_script || '—')}</pre><button class="btn small" onclick="copyText(document.querySelector('#vs-result pre').textContent, this)">Copy script</button></div>
    <div class="card"><h3>Rewritten Script ${j.hook_preserved ? '<span class="badge ok">hook preserved ✓</span>' : ''} ${j.originality_pct != null ? `<span class="badge">${j.originality_pct}% original</span>` : ''}</h3>
      <pre class="script">${esc(j.rewritten_script || '—')}</pre>
      <p class="hint">Rewrite check: ${j.rewrite_check ? `hook preserved: ${j.rewrite_check.hookPreserved}, numbering OK: ${j.rewrite_check.numberingOk}, characters: ${j.rewrite_check.chars}` : '—'}</p>
      <button class="btn small" onclick="copyText(document.querySelectorAll('#vs-result pre')[1].textContent, this)">Copy rewrite</button></div>
    <div class="card"><h3>Celebrity names</h3>${names}<p class="hint">No pictures are downloaded by this tool — search Google yourself with the links above.</p></div>
    <div class="card"><h3>Policy check — ${esc(pol.verdict || '')} (${pol.score ?? '—'}/100)</h3>${renderFindings(pol)}</div>
    <div class="card"><h3>Recreation prompts</h3><p class="hint">Built only from the video you analyzed — same scenes, same order, same people.</p><div class="tabs">${toolBtns}</div><pre class="script" id="toolPrompt">${esc(cur ? cur.prompt : '—')}</pre>${cur && cur.negativePrompt ? `<p class="hint">Negative prompt: ${esc(cur.negativePrompt)}</p>` : ''}<button class="btn small" onclick="copyText(document.getElementById('toolPrompt').textContent, this)">Copy prompt</button></div>`;
}
function showToolPrompt(toolId) {
  currentTool = toolId;
  const cur = currentPrompts.find(p => p.toolId === toolId);
  if (cur && $('toolPrompt')) $('toolPrompt').textContent = cur.prompt;
  document.querySelectorAll('#vs-result .tab').forEach(b => b.classList.toggle('active', b.textContent === cur?.toolName));
}
function renderFindings(pol) {
  if (!pol.findings) return '<p class="hint">No policy report yet.</p>';
  const list = pol.findings.length ? pol.findings.map(f => `<div class="finding ${f.severity}"><b>${esc(f.rule)}</b> (${esc(f.severity)})<br>Matched: "${esc(f.matched)}"<br>Fix: ${esc(f.fix)}</div>`).join('') : '<p>No issues found.</p>';
  const nm = (pol.notMeasured || []).map(n => `<li>${esc(n)}</li>`).join('');
  return list + (nm ? `<p class="hint">Not measured by this check:</p><ul class="hint">${nm}</ul>` : '');
}
async function downloadVideo(jobId) {
  const el = $('dl-' + jobId);
  if (el) el.textContent = 'Downloading… (this can take a minute)';
  try {
    const d = await api('/api/video/download', { method: 'POST', body: { jobId } });
    if (el) el.innerHTML = ` <a href="${d.downloadUrl}" download>Download ready — click here</a> (${Math.round(d.bytes / 1048576)} MB)`;
  } catch (e) { if (el) el.textContent = 'Download failed: ' + e.message; }
}
async function analyzeBulk() {
  const urls = $('bulk-urls').value.split('\n').map(s => s.trim()).filter(Boolean);
  if (!urls.length) return;
  $('bulk-status').textContent = 'Starting ' + urls.length + ' links…';
  try {
    const d = await api('/api/video/bulk', { method: 'POST', body: { urls } });
    $('bulk-list').innerHTML = d.jobs.map((j, i) => `<div class="row" id="bulk-${j.jobId}"><b>Link ${i + 1} of ${d.total}</b><span>${esc(j.url)}</span><span class="status">queued…</span></div>`).join('');
    d.jobs.forEach((j, i) => pollBulk(j.jobId, i + 1, d.total));
  } catch (e) { $('bulk-status').textContent = 'Error: ' + e.message; }
}
async function pollBulk(jobId, n, total) {
  const tick = async () => {
    try {
      const d = await api(`/api/video/job/${jobId}`);
      const j = d.job;
      const el = $('bulk-' + jobId);
      if (!el) return false;
      const done = j.status === 'done' || j.status === 'failed';
      el.innerHTML = `<b>Link ${n} of ${total}</b><span>${esc(j.title || j.url)}</span><span class="status">${done ? (j.status === 'done' ? `✓ done — script ${j.original_script ? j.original_script.length : 0} chars` : '✗ failed: ' + esc(j.error || '')) : j.stage + '…'}</span>${done && j.status === 'done' ? `<button class="btn small" onclick="openJob(${j.id})">Open this video</button>` : ''}`;
      if (done) { updateBulkSummary(); return false; }
      return true;
    } catch { return false; }
  };
  if (await tick()) { const t = setInterval(async () => { if (!(await tick())) clearInterval(t); }, 2000); }
}
async function updateBulkSummary() {
  try {
    const d = await api('/api/video/jobs');
    const recent = d.jobs.slice(0, 10);
    const ok = recent.filter(j => j.status === 'done').length;
    $('bulk-status').textContent = `Summary: ${ok} of ${recent.length} recent links got a script; ${recent.length - ok} failed (see each row for the reason).`;
  } catch {}
}
async function openJob(jobId) {
  try {
    const d = await api(`/api/video/job/${jobId}`);
    renderJob(d.job);
    $('vs-url').value = d.job.url;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (e) { alert(e.message); }
}

// ---------- voice ----------
async function loadVoiceStatus() {
  try {
    const d = await api('/api/voice/status');
    if (!d.connected) { $('voiceStatus').innerHTML = `<p class="hint">${esc(d.note || d.error || 'Not connected.')}</p>`; return; }
    $('voiceSelect').innerHTML = '<option value="">— pick a voice —</option>' + d.voices.map(v => `<option value="${v.id}">${esc(v.name)}${v.category ? ' (' + esc(v.category) + ')' : ''}</option>`).join('');
    const q = d.quota || {};
    $('voiceStatus').innerHTML = `<p><span class="badge ok">Connected</span> ${q.remaining != null ? `Remaining characters: <b>${q.remaining}</b> of ${q.characterLimit}` : ''}</p>`;
  } catch (e) { $('voiceStatus').innerHTML = `<p class="hint">${esc(e.message)}</p>`; }
}
async function makeVoice() {
  const voiceId = $('voiceSelect').value;
  if (!voiceId) { $('voiceOut').textContent = 'Pick a voice first.'; return; }
  if (!currentJob) { $('voiceOut').textContent = 'Analyze a video first so there is a script to narrate.'; return; }
  const text = $('voiceScript').value === 'original' ? currentJob.original_script : currentJob.rewritten_script;
  $('voiceOut').textContent = 'Making the voice… (uses your ElevenLabs credits)';
  try {
    const d = await api('/api/voice/generate', { method: 'POST', body: { text, voiceId, script: $('voiceScript').value } });
    $('voiceOut').innerHTML = `<audio controls src="${d.audioUrl}"></audio> <a class="btn small" href="${d.audioUrl}" download>Download MP3</a> <span class="hint">${d.bytes} bytes${d.quotaAfter != null ? ` · ${d.quotaAfter} characters left` : ''}</span>`;
  } catch (e) { $('voiceOut').textContent = 'Voice failed: ' + e.message; }
}

// ---------- policy checker ----------
const PRELIST = [
  'My own script — I did not repost anyone else\'s video',
  'No copyrighted music without clearance',
  'No "comment YES / like and share" engagement bait',
  'No guaranteed earnings or get-rich-quick claims',
  'No cure / miracle health claims',
  'No other platform\'s watermark on the video',
  'Hook is honest — the video delivers what the title promises',
  'Captions are centred and readable',
  'Facts and figures are from public reporting, not invented',
  'No violent, sexual or graphic content',
  'Video is vertical 9:16 and under 90 seconds',
];
function renderChecklist() {
  const saved = JSON.parse(localStorage.getItem('cs_checklist') || '[]');
  $('preChecklist').innerHTML = `<div class="checklist">${PRELIST.map((c, i) => `<label><input type="checkbox" data-i="${i}" ${saved[i] ? 'checked' : ''} onchange="saveChecklist()"> ${esc(c)}</label>`).join('')}</div><p class="hint" id="checkCount"></p>`;
  updateCheckCount();
}
function saveChecklist() {
  const boxes = [...document.querySelectorAll('#preChecklist input')];
  localStorage.setItem('cs_checklist', JSON.stringify(boxes.map(b => b.checked)));
  updateCheckCount();
}
function updateCheckCount() {
  const boxes = [...document.querySelectorAll('#preChecklist input')];
  const n = boxes.filter(b => b.checked).length;
  const el = $('checkCount');
  if (el) el.textContent = `${n} of ${PRELIST.length} ticked${n === PRELIST.length ? ' — ready to post!' : ''}`;
}
renderChecklist();
async function checkScript() {
  try {
    const d = await api('/api/policy/check-script', { method: 'POST', body: { text: $('ps-text').value, platform: $('ps-platform').value } });
    $('ps-result').innerHTML = `<h3>${esc(d.verdict)} — ${d.score}/100</h3>` + renderFindings(d);
  } catch (e) { $('ps-result').textContent = 'Error: ' + e.message; }
}
async function checkVideoFile() {
  const f = $('pv-file').files[0];
  if (!f) { $('pv-status').textContent = 'Choose your finished video file first.'; return; }
  await doVideoCheck(f, $('pv-platform').value, $('pv-status'), $('pv-result'));
}

// ---------- niches ----------
function renderNiches() {
  if (!meta) return;
  const q = ($('nicheSearch').value || '').toLowerCase();
  const sort = $('nicheSort').value;
  let list = meta.niches.filter(n => n.name.toLowerCase().includes(q));
  if (sort === 'rpm') list.sort((a, b) => b.rpmMid - a.rpmMid);
  else list.sort((a, b) => a.name.localeCompare(b.name));
  $('nicheGrid').innerHTML = list.map(n => `<div class="card" onclick="showNiche('${n.id}')"><h3>${esc(n.name)}</h3><div class="rpm">${esc(n.rpmLabel)}</div><p class="hint">RPM per 1,000 views · ${esc(n.trend)} · risk: ${esc(n.policyRisk)}</p><p><i>"${esc(n.viral.hook)}"</i></p></div>`).join('');
}
function showNiche(id) {
  const n = meta.niches.find(x => x.id === id);
  if (!n) return;
  $('nicheDetail').innerHTML = `<div class="card"><h3>${esc(n.name)} — ${esc(n.rpmLabel)}</h3>
    <p>${esc(n.why)}</p><h3>How to make it</h3><p>${esc(n.howTo)}</p>
    <h3>Today's viral idea — ${esc(n.viral.title)}</h3><p><i>"${esc(n.viral.hook)}"</i></p><p>${esc(n.viral.concept)}</p>
    ${n.viral.scenes.map(s => `<div class="kv"><b>${esc(s.label)}</b><span>${esc(s.visual)} <i>(${esc(s.camera)})</i></span></div>`).join('')}
    <button class="btn small" onclick="copyText(document.querySelector('#nicheDetail').innerText, this)">Copy this niche's prompt</button></div>`;
  $('nicheDetail').scrollIntoView({ behavior: 'smooth' });
}

// ---------- prompts page ----------
async function promptsFromLink() {
  const url = $('vp-url').value.trim();
  if (!url) return;
  $('vp-status').textContent = 'Fetching the video…';
  try {
    const d = await api('/api/video/prompts', { method: 'POST', body: { url } });
    pollJob(d.jobId, 'vp');
  } catch (e) { $('vp-status').textContent = 'Error: ' + e.message; }
}
function renderPrompts(j) {
  if (j.status === 'failed') { $('vp-result').innerHTML = `<p class="error">Failed: ${esc(j.error || '')}</p>`; return; }
  currentPrompts = j.prompts || [];
  currentTool = 'flow';
  const cur = currentPrompts[0];
  const note = j.download_note ? `<p class="hint">${esc(j.download_note)}</p>` : '';
  $('vp-result').innerHTML = note + (j.breakdown ? `<div class="card"><h3>Breakdown</h3><pre class="script">${esc(JSON.stringify(j.breakdown, null, 2))}</pre></div>` : '') +
    `<div class="card"><h3>Recreation prompts</h3><div class="tabs">${currentPrompts.map(p => `<button class="tab ${p.toolId === 'flow' ? 'active' : ''}" onclick="showVpTool('${p.toolId}')">${esc(p.toolName)}</button>`).join('')}</div><pre class="script" id="vpPrompt">${esc(cur ? cur.prompt : '—')}</pre><button class="btn small" onclick="copyText(document.getElementById('vpPrompt').textContent, this)">Copy prompt</button></div>`;
}
function showVpTool(toolId) {
  const cur = currentPrompts.find(p => p.toolId === toolId);
  if (cur && $('vpPrompt')) $('vpPrompt').textContent = cur.prompt;
  document.querySelectorAll('#vp-result .tab').forEach(b => b.classList.toggle('active', b.textContent === cur?.toolName));
}
async function buildEducational() {
  const topic = $('edu-topic').value.trim();
  if (!topic) return;
  $('edu-result').innerHTML = '<p class="status">Building clips…</p>';
  try {
    const d = await api('/api/video/educational', { method: 'POST', body: { topic, seconds: Number($('edu-seconds').value) } });
    $('edu-result').innerHTML = `<p class="hint">Total: ${d.totalSeconds} seconds · ${d.clips.length} clips of 8 seconds${d.ai ? '' : ' · ' + esc(d.note || '')}</p>` +
      d.clips.map(c => `<div class="card"><b>Clip ${c.clip} — 8 seconds</b><p><b>Visual:</b> ${esc(c.visual)}</p><p><b>Voiceover:</b> <i>"${esc(c.voiceover)}"</i></p><button class="btn small" onclick="copyText('Clip ${c.clip} — Visual: ${esc(c.visual)} Voiceover: ${esc(c.voiceover)}', this)">Copy clip</button></div>`).join('');
  } catch (e) { $('edu-result').textContent = 'Error: ' + e.message; }
}

// ---------- growth ----------
async function genHooks() {
  try {
    const d = await api('/api/growth/hooks', { method: 'POST', body: { niche: $('gh-niche').value } });
    $('gh-result').innerHTML = d.hooks.map(h => `<div class="finding"><b>"${esc(h.hook)}"</b><br>Title: ${esc(h.title)} <button class="btn small" onclick="copyText('${esc(h.hook)}', this)">Copy hook</button></div>`).join('') + (d.note ? `<p class="hint">${esc(d.note)}</p>` : '');
  } catch (e) { $('gh-result').textContent = 'Error: ' + e.message; }
}
async function genCaptions() {
  try {
    const d = await api('/api/growth/captions', { method: 'POST', body: { niche: $('gc-niche').value, platform: $('gc-platform').value } });
    $('gc-result').innerHTML = `<pre class="script">${esc(d.caption)}</pre><p>${d.hashtags.map(h => `<span class="badge">${esc(h)}</span> `).join('')}</p><button class="btn small" onclick="copyText(document.querySelector('#gc-result pre').textContent + '\\n' + '${d.hashtags.join(' ')}', this)">Copy caption + hashtags</button><p class="hint">${esc(d.note)}</p>`;
  } catch (e) { $('gc-result').textContent = 'Error: ' + e.message; }
}
async function competitorCheck() {
  const urls = $('cc-urls').value.split('\n').map(s => s.trim()).filter(Boolean);
  if (!urls.length) return;
  $('cc-result').innerHTML = '<p class="status">Checking competitors…</p>';
  try {
    const d = await api('/api/growth/competitor', { method: 'POST', body: { urls } });
    $('cc-result').innerHTML = d.results.map(r => `<div class="card">${r.ok ? `<b>${esc(r.title || r.url)}</b><p class="hint">${esc(r.uploader || '')} · ${r.duration ? Math.round(r.duration) + 's' : ''}</p>` : `<b>${esc(r.url)}</b><p class="error">Could not fetch: ${esc(r.error || '')}</p>`}</div>`).join('');
  } catch (e) { $('cc-result').textContent = 'Error: ' + e.message; }
}

// ---------- library ----------
async function renderLibrary() {
  try {
    const d = await api('/api/video/jobs');
    $('libList').innerHTML = d.jobs.length ? d.jobs.map(j => `<div class="card"><b>${esc(j.title || j.url)}</b> <span class="badge">${esc(j.status)}</span><p class="hint">${esc(j.platform)} · ${new Date(j.created_at).toLocaleString()}${j.original_script ? ` · script ${j.original_script.length} chars` : ''}</p><button class="btn small" onclick="openJob(${j.id}); showPage('studio')">Open</button></div>`).join('') : '<p class="hint">No videos yet — analyze your first link in Video Studio.</p>';
  } catch (e) { $('libList').textContent = 'Error: ' + e.message; }
}
async function deleteAllJobs() {
  if (!confirm('Delete ALL jobs in My Library? This cannot be undone.')) return;
  try { await api('/api/video/jobs', { method: 'DELETE', body: { confirm: true } }); renderLibrary(); } catch (e) { alert(e.message); }
}

// ---------- accounts ----------
async function renderAccounts() {
  try {
    const d = await api('/api/accounts');
    $('acctList').innerHTML = d.accounts.map(a => `<div class="card"><h3>${esc(a.platform[0].toUpperCase() + a.platform.slice(1))} — ${a.connected ? '<span class="badge ok">Connected ✓</span>' : a.hasSession ? (a.tested ? '<span class="badge warn">Not connected — test failed</span>' : '<span class="badge warn">Not tested</span>') : '<span class="badge warn">Not connected</span>'}</h3>
      <p class="hint">${esc(a.detail || '')} ${a.lastTest ? '· last test: ' + new Date(a.lastTest).toLocaleString() : ''}</p>
      <textarea id="ck-${a.platform}" rows="3" placeholder="Paste cookies.txt contents here (Netscape format)…"></textarea>
      <div class="row"><button class="btn primary" onclick="saveCookies('${a.platform}')">Save session</button><button class="btn" onclick="testAccount('${a.platform}')">Test connection</button><button class="btn danger" onclick="deleteAccount('${a.platform}')">Disconnect</button></div></div>`).join('');
  } catch (e) { $('acctList').textContent = 'Error: ' + e.message; }
}
async function saveCookies(platform) {
  try {
    const d = await api('/api/accounts/session', { method: 'POST', body: { platform, cookiesTxt: $('ck-' + platform).value } });
    alert(d.detail || (d.connected ? 'Connected ✓' : 'Saved, but not connected.'));
    renderAccounts();
  } catch (e) { alert(e.message); }
}
async function testAccount(platform) {
  try {
    const d = await api(`/api/accounts/${platform}/test`, { method: 'POST' });
    alert(d.detail);
    renderAccounts();
  } catch (e) { alert(e.message); }
}
async function deleteAccount(platform) {
  if (!confirm('Disconnect ' + platform + '?')) return;
  await api(`/api/accounts/${platform}`, { method: 'DELETE' });
  renderAccounts();
}

// ---------- admin ----------
async function renderAdmin() {
  try {
    const d = await api('/api/admin/users');
    $('adminList').innerHTML = d.users.map(u => `<div class="card"><b>${esc(u.name)}</b> · ${esc(u.number)} · ${esc(u.role)} · ${new Date(u.created_at).toLocaleDateString()} — ${u.allowed ? '<span class="badge ok">Access on</span>' : '<span class="badge warn">Access removed</span>'}<div class="row"><button class="btn small" onclick="adminAccess(${u.id}, ${u.allowed ? 'false' : 'true'})">${u.allowed ? 'Remove access' : 'Restore access'}</button><button class="btn small danger" onclick="adminDelete(${u.id})">Delete account</button></div></div>`).join('');
  } catch (e) { $('adminList').textContent = 'Error: ' + e.message; }
}
async function adminAccess(id, allow) { await api(`/api/admin/users/${id}/access`, { method: 'POST', body: { allow } }); renderAdmin(); }
async function adminDelete(id) { if (!confirm('Delete this account?')) return; await api(`/api/admin/users/${id}`, { method: 'DELETE' }); renderAdmin(); }
async function changeOwnerCode() {
  const code = $('new-owner-code').value.trim();
  if (code.length < 6) { $('ownerCodeMsg').textContent = 'Owner code must be at least 6 characters.'; return; }
  try {
    const d = await api('/api/admin/owner-code', { method: 'POST', body: { code } });
    $('ownerCodeMsg').textContent = 'Owner code changed ✓' + (d.warning ? ' ' + d.warning : '');
    $('new-owner-code').value = '';
  } catch (e) { $('ownerCodeMsg').textContent = 'Error: ' + e.message; }
}

// ---------- settings ----------
async function loadSettingsState() {
  try {
    const d = await api('/api/settings');
    const browserGemini = !!localStorage.getItem(GEMINI_KEY_LS);
    const browserEleven = !!localStorage.getItem(ELEVEN_KEY_LS);
    $('set-gemini-state').textContent = d.hasGeminiKey ? 'Gemini key is saved ✓ (' + d.geminiModel + ')' + (browserGemini ? ' — also saved in this browser, so it survives server restarts.' : '') : 'No Gemini key saved yet.';
    $('set-eleven-state').textContent = d.hasElevenlabsKey ? 'ElevenLabs key is saved ✓' + (browserEleven ? ' — also saved in this browser.' : '') : 'No ElevenLabs key saved yet.';
  } catch {}
}
async function saveSettings() {
  try {
    const g = $('set-gemini').value.trim();
    const e = $('set-eleven').value.trim();
    if (g) localStorage.setItem(GEMINI_KEY_LS, g);
    if (e) localStorage.setItem(ELEVEN_KEY_LS, e);
    await api('/api/settings', { method: 'POST', body: { geminiKey: g, elevenlabsKey: e } });
    $('set-gemini').value = ''; $('set-eleven').value = '';
    loadSettingsState(); loadVoiceStatus(); loadHeroStatus();
    alert('Keys saved (on the server and in this browser).');
  } catch (e) { alert(e.message); }
}

// ---------- boot: try to restore session ----------
(async () => {
  if (!token) return;
  try {
    const d = await api('/api/auth/me');
    showApp(d.user.name, d.user.role);
  } catch { token = ''; localStorage.removeItem(TOKEN_KEY); }
})();
