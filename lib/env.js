// Minimal built-in .env parser — no dependency, no silent failure.
// Loads KEY=VALUE lines from .env into process.env WITHOUT overriding
// values already set in the real environment. Called before anything
// reads process.env, so OWNER_CODE / GEMINI_API_KEY / ELEVENLABS_API_KEY
// set in .env actually take effect.
const fs = require('fs');
const path = require('path');

function loadEnv(file) {
  const envFile = file || path.join(__dirname, '..', '.env');
  if (!fs.existsSync(envFile)) return { loaded: false, file: envFile };
  let count = 0;
  for (const raw of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const m = line.match(/^(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    // Strip a trailing inline comment only when the value is unquoted.
    if (!v.startsWith('"') && !v.startsWith("'")) {
      const hash = v.indexOf(' #');
      if (hash !== -1) v = v.slice(0, hash).trim();
    }
    if ((v.startsWith('"') && v.endsWith('"') && v.length >= 2) ||
        (v.startsWith("'") && v.endsWith("'") && v.length >= 2)) {
      v = v.slice(1, -1);
    }
    if (!(m[1] in process.env)) { process.env[m[1]] = v; count++; }
  }
  return { loaded: true, file: envFile, count };
}

module.exports = { loadEnv };
