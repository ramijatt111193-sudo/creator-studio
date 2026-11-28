// Storage layer: SQLite via node:sqlite when available, JSON file store fallback.
// No native-build dependencies either way.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

let db = null; // node:sqlite Database
let json = null; // fallback store {users, sessions, settings, jobs, accounts, activity}
let dataDir = '';

function hashPassword(password, salt) {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}
function newSalt() { return crypto.randomBytes(16).toString('hex'); }

function init(dir) {
  dataDir = dir;
  fs.mkdirSync(dir, { recursive: true });
  try {
    const { DatabaseSync } = require('node:sqlite');
    db = new DatabaseSync(path.join(dir, 'creator-studio.db'));
    db.exec(`
      CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, number TEXT NOT NULL, password_hash TEXT NOT NULL, salt TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'user', allowed INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, UNIQUE(name), UNIQUE(number));
      CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
      CREATE TABLE IF NOT EXISTS jobs (id INTEGER PRIMARY KEY AUTOINCREMENT, url TEXT, platform TEXT, kind TEXT, status TEXT, stage TEXT, title TEXT, description TEXT, original_script TEXT, rewritten_script TEXT, hook_preserved INTEGER, originality_pct INTEGER, rewrite_check TEXT, celebrities TEXT, policy TEXT, prompts TEXT, breakdown TEXT, download_note TEXT, error TEXT, created_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS accounts (platform TEXT PRIMARY KEY, connected INTEGER NOT NULL DEFAULT 0, cookie_file TEXT, last_test TEXT, detail TEXT);
      CREATE TABLE IF NOT EXISTS activity (id INTEGER PRIMARY KEY AUTOINCREMENT, action TEXT, detail TEXT, created_at TEXT NOT NULL);
    `);
  } catch (e) {
    // JSON fallback
    const file = path.join(dir, 'store.json');
    try { json = JSON.parse(fs.readFileSync(file, 'utf8')); }
    catch { json = { users: [], sessions: [], settings: {}, jobs: [], accounts: [], activity: [], seq: { user: 1, job: 1, activity: 1 } }; }
    json.seq = json.seq || { user: 1, job: 1, activity: 1 };
    const save = () => fs.writeFileSync(file, JSON.stringify(json, null, 2));
    json._save = save;
  }
}
function saveJson() { if (json && json._save) json._save(); }
function now() { return new Date().toISOString(); }

// ---- users ----
function createUser({ name, number, password, role = 'user' }) {
  const salt = newSalt();
  const hash = hashPassword(password, salt);
  const created = now();
  if (db) {
    try {
      const r = db.prepare('INSERT INTO users (name, number, password_hash, salt, role, allowed, created_at) VALUES (?,?,?,?,?,?,?)').run(name, number, hash, salt, role, 1, created);
      return getUserById(r.lastInsertRowid);
    } catch (e) {
      if (String(e.message).includes('UNIQUE')) return { error: 'duplicate' };
      throw e;
    }
  }
  if (json.users.find(u => u.name === name || u.number === number)) return { error: 'duplicate' };
  const u = { id: json.seq.user++, name, number, password_hash: hash, salt, role, allowed: 1, created_at: created };
  json.users.push(u); saveJson();
  return publicUser(u);
}
function publicUser(u) { if (!u) return null; const { password_hash, salt, ...rest } = u; return rest; }
function getUserById(id) {
  if (db) return publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(id));
  return publicUser(json.users.find(u => u.id === Number(id)));
}
function findUser(name, number) {
  if (db) return db.prepare('SELECT * FROM users WHERE name=? AND number=?').get(name, number);
  return json.users.find(u => u.name === name && u.number === number);
}
function verifyUser(name, number, password) {
  const u = findUser(name, number);
  if (!u) return null;
  if (!u.allowed) return null; // access removed by the owner — cannot sign in
  if (hashPassword(password, u.salt) !== u.password_hash) return null;
  return publicUser(u);
}
function listUsers() {
  if (db) return db.prepare('SELECT * FROM users ORDER BY id').all().map(publicUser);
  return json.users.map(publicUser);
}
function setUserAllowed(id, allowed) {
  if (db) db.prepare('UPDATE users SET allowed=? WHERE id=?').run(allowed ? 1 : 0, id);
  else { const u = json.users.find(x => x.id === Number(id)); if (u) u.allowed = allowed ? 1 : 0; saveJson(); }
}
function deleteUser(id) {
  if (db) { db.prepare('DELETE FROM sessions WHERE user_id=?').run(id); db.prepare('DELETE FROM users WHERE id=?').run(id); }
  else { json.users = json.users.filter(x => x.id !== Number(id)); json.sessions = json.sessions.filter(s => s.user_id !== Number(id)); saveJson(); }
}

// ---- sessions ----
function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  if (db) db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?,?,?)').run(token, userId, now());
  else { json.sessions.push({ token, user_id: userId, created_at: now() }); saveJson(); }
  return token;
}
function findSession(token) {
  if (!token) return null;
  if (db) { const s = db.prepare('SELECT * FROM sessions WHERE token=?').get(token); return s ? getUserById(s.user_id) : null; }
  const s = json.sessions.find(x => x.token === token);
  return s ? getUserById(s.user_id) : null;
}
function deleteSession(token) {
  if (db) db.prepare('DELETE FROM sessions WHERE token=?').run(token);
  else { json.sessions = json.sessions.filter(x => x.token !== token); saveJson(); }
}

// ---- settings ----
function getSetting(key) {
  if (db) { const r = db.prepare('SELECT value FROM settings WHERE key=?').get(key); return r ? r.value : null; }
  return key in json.settings ? json.settings[key] : null;
}
function setSetting(key, value) {
  if (db) db.prepare('INSERT INTO settings (key, value) VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').run(key, value);
  else { json.settings[key] = value; saveJson(); }
}

// ---- jobs ----
function createJob({ url, platform, kind = 'rewrite' }) {
  const created = now();
  if (db) {
    const r = db.prepare('INSERT INTO jobs (url, platform, kind, status, stage, created_at) VALUES (?,?,?,?,?,?)').run(url, platform, kind, 'queued', 'queued', created);
    return getJob(r.lastInsertRowid);
  }
  const j = { id: json.seq.job++, url, platform, kind, status: 'queued', stage: 'queued', title: null, description: null, original_script: null, rewritten_script: null, hook_preserved: null, originality_pct: null, rewrite_check: null, celebrities: '[]', policy: null, prompts: '[]', breakdown: null, download_note: null, error: null, created_at: created };
  json.jobs.push(j); saveJson();
  return j;
}
function getJob(id) {
  if (db) return db.prepare('SELECT * FROM jobs WHERE id=?').get(id);
  return json.jobs.find(j => j.id === Number(id)) || null;
}
function listJobs(limit = 50) {
  if (db) return db.prepare('SELECT * FROM jobs ORDER BY id DESC LIMIT ?').all(limit);
  return [...json.jobs].reverse().slice(0, limit);
}
function updateJob(id, fields) {
  if (db) {
    const keys = Object.keys(fields);
    if (!keys.length) return;
    db.prepare(`UPDATE jobs SET ${keys.map(k => `${k}=?`).join(', ')} WHERE id=?`).run(...keys.map(k => fields[k]), id);
  } else {
    const j = json.jobs.find(x => x.id === Number(id));
    if (j) { Object.assign(j, fields); saveJson(); }
  }
}
function deleteAllJobs() {
  if (db) db.prepare('DELETE FROM jobs').run();
  else { json.jobs = []; saveJson(); }
}

// ---- platform accounts (session cookies) ----
function listAccounts() {
  if (db) return db.prepare('SELECT * FROM accounts').all();
  return json.accounts;
}
function upsertAccount(platform, fields) {
  if (db) {
    db.prepare(`INSERT INTO accounts (platform, connected, cookie_file, last_test, detail) VALUES (?,?,?,?,?) ON CONFLICT(platform) DO UPDATE SET connected=excluded.connected, cookie_file=excluded.cookie_file, last_test=excluded.last_test, detail=excluded.detail`).run(platform, fields.connected ? 1 : 0, fields.cookie_file || null, fields.last_test || null, fields.detail || null);
  } else {
    const a = json.accounts.find(x => x.platform === platform);
    if (a) Object.assign(a, fields); else json.accounts.push({ platform, ...fields });
    saveJson();
  }
}
function deleteAccount(platform) {
  if (db) db.prepare('DELETE FROM accounts WHERE platform=?').run(platform);
  else { json.accounts = json.accounts.filter(x => x.platform !== platform); saveJson(); }
}

// ---- activity ----
function logActivity(action, detail) {
  if (db) db.prepare('INSERT INTO activity (action, detail, created_at) VALUES (?,?,?)').run(action, detail || '', now());
  else { json.activity.push({ id: json.seq.activity++, action, detail: detail || '', created_at: now() }); saveJson(); }
}

module.exports = { init, createUser, getUserById, findUser, verifyUser, listUsers, setUserAllowed, deleteUser, createSession, findSession, deleteSession, getSetting, setSetting, createJob, getJob, listJobs, updateJob, deleteAllJobs, listAccounts, upsertAccount, deleteAccount, logActivity, hashPassword };
