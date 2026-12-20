// Data, gym bridge, sync, dates and calendar parsing. No screen code here.
// All data is a flat map of records { key: { v: value, u: updatedAtMs } }. Merging two devices is
// "newest u wins" per key; a deleted record keeps its key with v = null so the deletion travels.
const DB_KEY = 'life:v1', GYM_KEY = 'jump-tracker:v1', SHADOW_KEY = 'life:gymShadow', AUTH_KEY = 'life:auth';

const readJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
let db = readJSON(DB_KEY, {});
let onChange = () => {};

function persist() {
  try { localStorage.setItem(DB_KEY, JSON.stringify(db)); }
  catch (e) { alert('This browser would not save. Export a backup from Settings before closing.'); }
}
const get = (k, d = null) => (db[k] && db[k].v !== null ? db[k].v : d);
function set(k, v) { db[k] = { v, u: Date.now() }; persist(); onChange(); }
const list = prefix => Object.keys(db).filter(k => k.startsWith(prefix + '|') && db[k].v !== null)
  .map(k => ({ ...db[k].v, id: k.slice(prefix.length + 1), key: k }));
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function merge(remote) {
  let changed = 0;
  for (const k in remote) if (!db[k] || remote[k].u > db[k].u) { db[k] = remote[k]; changed++; }
  if (changed) persist();
  return changed;
}

// ---- Gym: the tracker keeps its own saved state; mirror it into records piece by piece ----
const GYM_MAPS = ['logs', 'notes', 'nightly', 'tests'];
function flattenGym(state) {
  const out = {};
  if (!state) return out;
  for (const m of GYM_MAPS) for (const k in state[m] || {}) {
    const v = state[m][k];
    if (m === 'tests' && !Object.keys(v).length) continue;
    out[`gym|${m}|${k}`] = JSON.stringify(v);
  }
  if (state.alt !== undefined) out['gym|alt'] = JSON.stringify(!!state.alt);
  if (state.custom) out['gym|custom'] = JSON.stringify(state.custom);
  if (state.customNight) out['gym|customNight'] = JSON.stringify(state.customNight);
  return out;
}
const GYM_DEFAULTS = ['false', '[]', '{"added":[],"removed":[]}'];

// Pick up whatever the gym tracker changed since we last looked.
function captureGym() {
  if (typeof flushGym === 'function') flushGym();
  const now = flattenGym(readJSON(GYM_KEY, null)), shadow = readJSON(SHADOW_KEY, {});
  let changed = false;
  for (const k in now) {
    if (now[k] === shadow[k] || (!(k in shadow) && GYM_DEFAULTS.includes(now[k]))) continue;
    db[k] = { v: now[k], u: Date.now() }; changed = true;
  }
  for (const k in shadow) if (!(k in now) && db[k]) { db[k] = { v: null, u: Date.now() }; changed = true; }
  localStorage.setItem(SHADOW_KEY, JSON.stringify(now));
  if (changed) persist();
  return changed;
}

// Write merged records back into the gym tracker's saved state. Returns true if it changed.
function applyGym() {
  const state = readJSON(GYM_KEY, { week: 1, tab: null, logs: {}, notes: {}, nightly: {}, alt: false, customNight: [], custom: { added: [], removed: [] }, tests: { w0: {}, w12: {}, w24: {} } });
  const before = JSON.stringify(flattenGym(state));
  for (const k in db) {
    if (!k.startsWith('gym|')) continue;
    const [, part, ...rest] = k.split('|'), sub = rest.join('|'), raw = db[k].v;
    if (GYM_MAPS.includes(part)) {
      state[part] = state[part] || {};
      if (raw === null) delete state[part][sub]; else state[part][sub] = JSON.parse(raw);
    } else if (raw !== null) state[part] = JSON.parse(raw);
  }
  const after = flattenGym(state);
  if (JSON.stringify(after) === before) return false;
  localStorage.setItem(GYM_KEY, JSON.stringify(state));
  localStorage.setItem(SHADOW_KEY, JSON.stringify(after));
  return true;
}

// ---- Sync (Supabase REST). The project address and public key are typed in Settings. ----
const config = () => readJSON('life:config', { url: '', key: '' });
const auth = () => readJSON(AUTH_KEY, null);

async function call(path, opts = {}, token) {
  const c = config();
  const res = await fetch(c.url.replace(/\/+$/, '') + path, {
    ...opts,
    headers: { apikey: c.key, 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}), ...opts.headers }
  });
  const text = await res.text(), body = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error((body && (body.msg || body.message || body.error_description)) || 'Server said ' + res.status);
  return body;
}
function keepSession(s) {
  localStorage.setItem(AUTH_KEY, JSON.stringify({ token: s.access_token, refresh: s.refresh_token, expires: Date.now() + s.expires_in * 1000, email: s.user.email }));
}
async function signIn(email, password) {
  keepSession(await call('/auth/v1/token?grant_type=password', { method: 'POST', body: JSON.stringify({ email, password }) }));
}
async function token() {
  let a = auth();
  if (!a) return null;
  if (Date.now() > a.expires - 60000) {
    keepSession(await call('/auth/v1/token?grant_type=refresh_token', { method: 'POST', body: JSON.stringify({ refresh_token: a.refresh }) }));
    a = auth();
  }
  return a.token;
}
let syncing = null;
function sync() {
  if (!syncing) syncing = runSync().finally(() => { syncing = null; });
  return syncing;
}
async function runSync() {
  captureGym();
  const t = await token();
  if (!t) return { signedOut: true };
  const remote = {};
  for (let from = 0; ; from += 1000) {
    const rows = await call(`/rest/v1/life?select=k,v,u&order=k&limit=1000&offset=${from}`, {}, t);
    rows.forEach(r => { remote[r.k] = { v: r.v, u: r.u }; });
    if (rows.length < 1000) break;
  }
  captureGym(); // anything typed while we were downloading
  const personal = JSON.stringify(get('private|gym'));
  const pulled = merge(remote);
  const up = Object.keys(db).filter(k => !remote[k] || db[k].u > remote[k].u).map(k => ({ k, v: db[k].v, u: db[k].u }));
  for (let i = 0; i < up.length; i += 500)
    await call('/rest/v1/life?on_conflict=user_id,k', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(up.slice(i, i + 500)) }, t);
  return { pulled, pushed: up.length, gymChanged: [applyGym(), personal !== JSON.stringify(get('private|gym'))].includes(true) };
}

// The Minerva feed is read by the small server function in supabase/functions/minerva.
async function fetchMinerva(url) {
  const t = await token();
  if (!t) throw new Error('set up sync and sign in first');
  return (await call('/functions/v1/minerva', { method: 'POST', body: JSON.stringify({ url }) }, t)).ics;
}

// ---- Dates (local time) ----
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const today = () => iso(new Date());
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const nice = s => fromIso(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
// Programme week for a date: week 1 is the Monday-to-Sunday week containing the start date.
function programmeWeek(start, date) {
  if (!start) return null;
  const s = fromIso(start), monday = addDays(s, -((s.getDay() + 6) % 7));
  return Math.floor(Math.round((fromIso(date) - monday) / 86400000) / 7) + 1;
}

// ---- Calendar file (.ics): single events plus simple daily, weekly, monthly and yearly repeats ----
function parseICS(text, from, to) {
  const out = [], lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const when = (value) => {
    const m = value.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?/);
    if (!m) return null;
    const [, y, mo, d, h, mi, s, z] = m;
    const date = z ? new Date(Date.UTC(y, mo - 1, d, h, mi, s)) : new Date(y, mo - 1, d, h || 0, mi || 0);
    return { date, time: h ? `${pad(date.getHours())}:${pad(date.getMinutes())}` : '' };
  };
  let ev = null, nested = 0;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { ev = { ex: [] }; continue; }
    if (!ev) continue;
    if (line.startsWith('BEGIN:')) nested++;
    else if (line.startsWith('END:') && line !== 'END:VEVENT') nested--;
    else if (line === 'END:VEVENT') { expand(ev); ev = null; }
    else if (!nested) {
      const at = line.indexOf(':'), name = line.slice(0, at).split(';')[0], value = line.slice(at + 1);
      if (name === 'UID') ev.uid = value;
      if (name === 'SUMMARY') ev.title = value.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1');
      if (name === 'DTSTART') ev.start = when(value);
      if (name === 'RRULE') ev.rule = Object.fromEntries(value.split(';').map(p => p.split('=')));
      if (name === 'EXDATE') value.split(',').forEach(v => { const w = when(v); if (w) ev.ex.push(iso(w.date)); });
      if (name === 'STATUS') ev.cancelled = value === 'CANCELLED';
    }
  }
  function add(date, e) {
    const day = iso(date);
    if (day >= from && day <= to && !e.ex.includes(day)) out.push({ uid: e.uid || e.title, date: day, time: e.start.time, title: e.title || '(no title)' });
  }
  function expand(e) {
    if (!e.start || e.cancelled) return;
    const r = e.rule;
    if (r && ['MONTHLY', 'YEARLY'].includes(r.FREQ)) {
      // shortcut: same day of the month only, "second Tuesday" style rules are not handled
      const s = e.start.date, step = (r.FREQ === 'YEARLY' ? 12 : 1) * (+r.INTERVAL || 1), end = r.UNTIL ? iso(when(r.UNTIL).date) : to;
      for (let i = 0, count = 0; i < 1200; i++) {
        const d = new Date(s.getFullYear(), s.getMonth() + i * step, s.getDate()), day = iso(d);
        if (day > to || day > end || (r.COUNT && count >= +r.COUNT)) break;
        if (d.getDate() === s.getDate()) { count++; add(d, e); } // skips months without a 31st, say
      }
      return;
    }
    if (!r || !['DAILY', 'WEEKLY'].includes(r.FREQ)) return add(e.start.date, e);
    const every = +r.INTERVAL || 1, until = r.UNTIL ? iso(when(r.UNTIL).date) : to;
    const days = r.BYDAY ? r.BYDAY.split(',').map(d => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].indexOf(d)) : [e.start.date.getDay()];
    const week0 = addDays(e.start.date, -((e.start.date.getDay() + 6) % 7));
    let count = 0;
    for (let i = 0; i < 3700; i++) {
      const d = addDays(e.start.date, i), day = iso(d);
      if (day > to || day > until || (r.COUNT && count >= +r.COUNT)) break;
      const due = r.FREQ === 'DAILY' ? i % every === 0
        : days.includes(d.getDay()) && Math.floor(Math.round((d - week0) / 86400000) / 7) % every === 0;
      if (due) { count++; add(d, e); }
    }
  }
  return out.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}
