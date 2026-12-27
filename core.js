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
// always later than what it replaces, even when the other device's clock runs ahead
const stampFor = k => Math.max(Date.now(), db[k] ? db[k].u + 1 : 0);
function set(k, v) { db[k] = { v, u: stampFor(k) }; persist(); onChange(); }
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
const GYM_DEFAULTS = ['false', '[]', '{"added":[],"removed":[]}', '{"added":[],"removed":[],"edits":[]}'];

// Pick up whatever the gym tracker changed since we last looked.
function captureGym() {
  if (typeof flushGym === 'function') flushGym();
  const now = flattenGym(readJSON(GYM_KEY, null)), shadow = readJSON(SHADOW_KEY, {});
  let changed = false;
  for (const k in now) {
    if (now[k] === shadow[k] || (!(k in shadow) && GYM_DEFAULTS.includes(now[k]))) continue;
    db[k] = { v: now[k], u: stampFor(k) }; changed = true;
  }
  for (const k in shadow) if (!(k in now) && db[k]) { db[k] = { v: null, u: stampFor(k) }; changed = true; }
  localStorage.setItem(SHADOW_KEY, JSON.stringify(now));
  if (changed) persist();
  return changed;
}

// Write merged records back into the gym tracker's saved state. Returns true if it changed.
function applyGym() {
  // save what the tracker still holds first, so something typed during a sync is not overwritten
  if (captureGym()) onChange();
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
// The tracker is busy while something in it would be lost by a reload (gym() is app.js's; node tests have none).
const trackerBusy = () => { const w = typeof gym === 'function' && gym(); return !!(w && w.gymBusy && w.gymBusy()); };
let gymReloadDue = false; // private gym settings arrived while it was busy
let syncing = null;
function sync() {
  if (!syncing) syncing = runSync().finally(() => { syncing = null; });
  return syncing;
}
// u is the editing device's clock, so a phone that was offline can upload "old" changes late, and asking for
// "u newer than my last sync" would miss them. A full check therefore compares every key's u (small), then
// downloads only what is newer there. For 5 minutes after one succeeds, with nothing waiting to be sent,
// a quick check just merges the last 10 minutes' rows and sends nothing.
let checked = null; // { at, who, known: Map of key to the u the server is known to hold }
async function fetchRows(query, t) {
  const all = [];
  for (let from = 0; ; from += 1000) {
    const rows = await call(`/rest/v1/life?${query}&order=k&limit=1000&offset=${from}`, {}, t);
    all.push(...rows);
    if (rows.length < 1000) return all;
  }
}
// just these rows, in as many requests as keeps each address under about 1,500 characters
async function fetchKeys(keys, t) {
  const rows = [], base = config().url.length + 40;
  let batch = [], size = 0;
  const send = async () => {
    rows.push(...await call(`/rest/v1/life?select=k,v,u&k=${encodeURIComponent(`in.(${batch.join(',')})`)}`, {}, t));
    batch = []; size = 0;
  };
  for (const k of keys) {
    const quoted = `"${k.replace(/[\\"]/g, '\\$&')}"`, length = encodeURIComponent(quoted).length + 3; // 3: the comma
    if (batch.length && base + size + length > 1500) await send();
    batch.push(quoted); size += length;
  }
  if (batch.length) await send();
  return rows;
}
async function runSync() {
  try { return await checkAndSend(); }
  catch (e) { checked = null; throw e; }
}
async function checkAndSend() {
  captureGym();
  const t = await token();
  if (!t) return { signedOut: true };
  const who = `${auth().email}|${config().url}`;
  const quick = !!checked && checked.who === who && Date.now() - checked.at < 5 * 60000
    && Object.keys(db).every(k => checked.known.has(k) && db[k].u <= checked.known.get(k));
  const known = quick ? checked.known : new Map();
  let rows;
  if (quick) rows = await fetchRows(`select=k,v,u&u=gt.${Date.now() - 10 * 60000}`, t);
  else {
    (await fetchRows('select=k,u', t)).forEach(r => known.set(r.k, r.u));
    const want = [...known.keys()].filter(k => !db[k] || known.get(k) > db[k].u);
    rows = want.length > 200 ? null : await fetchKeys(want, t).catch(() => null);
    // many to fetch, or the server did not return every key asked for: download everything instead
    if (!rows || rows.length < want.length) rows = await fetchRows('select=k,v,u', t);
  }
  // anything typed while we were downloading; a quick check sends nothing, so ask for another sync
  if (captureGym() && quick) onChange();
  const personal = JSON.stringify(get('private|gym'));
  const pulled = merge(Object.fromEntries(rows.map(r => [r.k, { v: r.v, u: r.u }])));
  rows.forEach(r => known.set(r.k, r.u));
  let pushed = 0;
  if (!quick) {
    const up = Object.keys(db).filter(k => !known.has(k) || db[k].u > known.get(k)).map(k => ({ k, v: db[k].v, u: db[k].u }));
    for (let i = 0; i < up.length; i += 500) {
      const batch = up.slice(i, i + 500);
      await call('/rest/v1/life?on_conflict=user_id,k', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify(batch) }, t);
      batch.forEach(r => known.set(r.k, r.u));
    }
    pushed = up.length;
    checked = { at: Date.now(), who, known };
  }
  const personalChanged = personal !== JSON.stringify(get('private|gym'));
  // A busy tracker is left alone: writing under it without a reload would let its next save undo the other
  // device's changes. The next sync once it is free applies everything, as applyGym compares all the records.
  let gymChanged = false;
  if (trackerBusy()) {
    if (captureGym()) onChange();
    if (personalChanged) gymReloadDue = true;
  } else {
    gymChanged = applyGym() || personalChanged || gymReloadDue;
    gymReloadDue = false;
  }
  return { pulled, pushed, gymChanged };
}

// The Minerva feed is read by the small server function in supabase/functions/minerva.
async function fetchMinerva(url) {
  const t = await token();
  if (!t) throw new Error('set up sync and sign in first');
  return (await call('/functions/v1/minerva', { method: 'POST', body: JSON.stringify({ url }) }, t)).ics;
}

const plural = (n, word, many = word + 's') => `${n} ${n === 1 ? word : many}`;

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

// ---- A day typed at the end of a title: "essay fri", "call mum tomorrow" ----
// Only the last word counts, and "in the sun" or "get wed" are left alone. A weekday means the next one.
function readDate(title, from = today()) {
  const plain = { title: title.trim(), date: '' };
  const m = plain.title.match(/^(.*?\S)\s+(today|tonight|tomorrow|tmrw|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)$/i);
  if (!m || /(^|\s)(a|an|the|in|of|my|get|got|is|was)$/i.test(m[1])) return plain;
  const word = m[2].toLowerCase(), start = fromIso(from);
  const ahead = /^to(day|night)$/.test(word) ? 0 : /^(tomorrow|tmrw)$/.test(word) ? 1
    : (DOW.findIndex(d => d.toLowerCase() === word.slice(0, 3)) - start.getDay() + 6) % 7 + 1;
  return { title: m[1].replace(/\s+(on|by|due|for)$/i, ''), date: iso(addDays(start, ahead)) };
}
// Self-check, run readDateCheck() in the console: true when the rules still hold. 2026-12-21 is a Monday.
function readDateCheck() {
  return [['essay fri', 'essay', '2026-12-25'], ['call mum tomorrow', 'call mum', '2026-12-22'], ['essay due Monday', 'essay', '2026-12-28'],
    ['buy sun cream', 'buy sun cream', ''], ['sit in the sun', 'sit in the sun', ''], ['hand in by may', 'hand in by may', ''], ['friday', 'friday', '']]
    .every(([typed, title, date]) => { const r = readDate(typed, '2026-12-21'); return r.title === title && r.date === date; });
}

// ---- Repeating to-dos ----
// Where a ticked one moves to: on by a day or a week until it is after today, and always at least once,
// so an overdue one never piles up and two devices give the same answer.
function nextDue(due, repeat, now = today()) {
  let day = due || now;
  do day = iso(addDays(fromIso(day), repeat === 'week' ? 7 : 1)); while (day <= now);
  return day;
}
// Self-check, run nextDueCheck() in the console: true when the dates still step right.
function nextDueCheck() {
  return [['2026-12-22', 'day', '2026-12-22', '2026-12-23'], ['2026-12-01', 'day', '2026-12-22', '2026-12-23'], ['2026-12-25', 'day', '2026-12-22', '2026-12-26'],
    ['2026-12-08', 'week', '2026-12-22', '2026-12-29'], ['2026-11-30', 'day', '2026-11-30', '2026-12-01'], ['2026-12-29', 'week', '2026-12-29', '2027-01-05'],
    ['2027-03-27', 'day', '2027-03-27', '2027-03-28'], ['2027-03-28', 'day', '2027-03-28', '2027-03-29'], ['2027-03-22', 'week', '2027-03-28', '2027-03-29'], ['', 'week', '2026-12-22', '2026-12-29']]
    .every(([due, repeat, now, next]) => nextDue(due, repeat, now) === next);
}

// ---- Backup files: every record is checked before anything is written ----
const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v);
const isDay = v => typeof v === 'string' && /^\d{4}-\d\d-\d\d$/.test(v);
const isText = v => typeof v === 'string';
// what the screens rely on, by the part of the key before the first "|"; unknown kinds pass, for newer versions
const STEP_MAX = 30, STEP_LENGTH = 120; // a deadline's steps
const RECORD_OK = {
  steps: v => isObject(v) && Array.isArray(v.list) && v.list.length <= STEP_MAX && v.list.every(s => isObject(s) && isText(s.t) && s.t.length <= STEP_LENGTH && typeof s.d === 'boolean'),
  day: v => Number.isFinite(v) || typeof v === 'boolean',
  weight: v => isObject(v) && Number.isFinite(v.kg),
  sleep: v => isObject(v) && Array.isArray(v.parts) && v.parts.every(p => Array.isArray(p) && isText(p[0]) && Number.isFinite(p[1]) && Number.isFinite(p[2])),
  school: v => isObject(v) && isText(v.title) && isDay(v.due),
  todo: v => isObject(v) && isText(v.title) && (!v.due || isDay(v.due)) && [undefined, '', 'day', 'week'].includes(v.repeat),
  event: v => isObject(v) && isText(v.title) && isDay(v.date) && (v.place === undefined || (isText(v.place) && v.place.length <= 120)),
  walk: v => isObject(v) && isText(v.place) && v.place.length >= 1 && v.place.length <= 120 && Number.isInteger(v.min) && v.min >= 0 && v.min <= 180 && Number.isFinite(v.at),
  study: v => isObject(v) && isDay(v.date) && Number.isFinite(v.min),
  shop: v => isObject(v) && isText(v.name),
  link: v => isObject(v) && isText(v.name) && isText(v.url),
  meal: v => isObject(v) && isText(v.name),
  eaten: v => isObject(v) && isText(v.name) && isDay(v.date),
  plan: v => isObject(v) && isText(v.name) && isDay(v.date),
  card: v => isObject(v) && Number.isFinite(v.due),
  cfg: v => v !== null,
  inbox: v => isObject(v) && Array.isArray(v.m),
  feed: v => isObject(v) && isText(v.label) && isText(v.value) && Number.isFinite(v.at),
  rest: v => typeof v === 'boolean',
  habit: v => isObject(v) && isText(v.name) && v.name.length >= 1 && v.name.length <= 40 && Number.isInteger(v.goal) && v.goal >= 1 && v.goal <= 7 && Number.isFinite(v.at) && Number.isFinite(v.order),
  did: v => v === true,
  block: v => isObject(v) && isDay(v.date) && /^([01]\d|2[0-3]):[0-5]\d$/.test(v.time) && Number.isInteger(v.min) && v.min >= 5 && v.min <= 720 && isText(v.title) && v.title.length >= 1 && v.title.length <= 200 && (v.ref === undefined || (isText(v.ref) && /^(todo|school|mdone)\|/.test(v.ref))),
  exam: v => isObject(v) && isText(v.name) && v.name.length >= 1 && v.name.length <= 80 && isDay(v.date) && Number.isFinite(v.at),
  topic: v => isObject(v) && isText(v.exam) && isText(v.name) && v.name.length >= 1 && v.name.length <= 120 && Number.isInteger(v.step) && v.step >= 0 && v.step <= 6 && isDay(v.due) && (v.last === '' || isDay(v.last)) && Number.isFinite(v.at) && (v.first === undefined || isDay(v.first)),
  aims: (v, k) => isObject(v) && Array.isArray(v.list) && v.list.length >= 1 && v.list.length <= 3 && v.list.every(a => isObject(a) && isText(a.t) && a.t.length >= 1 && a.t.length <= 80 && typeof a.d === 'boolean') && Number.isFinite(v.at)
    && (typeof k !== 'string' || (isDay(k.slice(5)) && fromIso(k.slice(5)).getDay() === 1)),
  check: v => isObject(v) && isText(v.name) && v.name.length >= 1 && v.name.length <= 40 && Array.isArray(v.items) && v.items.length <= 40 && v.items.every(x => isObject(x) && isText(x.t) && x.t.length >= 1 && x.t.length <= 80 && typeof x.d === 'boolean') && Number.isFinite(v.at) && (v.used === '' || isDay(v.used)),
  note: v => isObject(v) && (v.mood === undefined || (Number.isInteger(v.mood) && v.mood >= 1 && v.mood <= 5)) && isText(v.text) && v.text.length <= 280 && !!(v.mood || v.text) && Number.isFinite(v.at),
  spend: v => isObject(v) && isDay(v.date) && Number.isFinite(v.amount) && v.amount > 0 && v.amount <= 100000 && isText(v.what) && v.what.length <= 60 && ['food', 'shop', 'travel', 'out', 'uni', 'home', 'other'].includes(v.cat),
  uni: v => isObject(v) && isDay(v.date) && Number.isFinite(v.min),
  module: v => isObject(v) && isText(v.name) && Array.isArray(v.parts) && v.parts.every(p => isObject(p) && isText(p.n) && Number.isFinite(p.w) && (p.s === null || Number.isFinite(p.s))),
  sess: v => isObject(v) && isDay(v.date) && isText(v.stake) && Number.isFinite(v.hours) && Number.isFinite(v.result),
  bank: v => isObject(v) && isDay(v.date) && (v.kind === 'in' || v.kind === 'out') && Number.isFinite(v.amount)
};
// Returns the records from a dashboard backup, or throws. gymCheck is the tracker's own shape test.
function readBackup(data, gymCheck) {
  if (!isObject(data) || data.app !== 'life') throw new Error('not a dashboard backup');
  if (!isObject(data.db) || !Object.keys(data.db).length) throw new Error('the backup is empty or damaged');
  const gymState = {};
  for (const [k, r] of Object.entries(data.db)) {
    const bad = () => { throw new Error('damaged record ' + k.slice(0, 40)); };
    if (!k.includes('|') || !isObject(r) || !('v' in r) || !Number.isFinite(r.u)) bad();
    // keys end up in the page's markup; only calendar ids (escaped there) may hold these
    if (/["<>]/.test(k) && !/^(steps\|)?mdone\|/.test(k)) bad();
    if (r.v === null) continue;
    const [kind, part, ...rest] = k.split('|');
    if (kind === 'gym') {
      let v;
      try { v = JSON.parse(r.v); } catch (e) { bad(); }
      if (GYM_MAPS.includes(part)) (gymState[part] = gymState[part] || {})[rest.join('|')] = v;
      else gymState[part] = v;
    } else if (Object.prototype.hasOwnProperty.call(RECORD_OK, kind) && !RECORD_OK[kind](r.v, k)) bad();
  }
  gymCheck(gymState);
  return data.db;
}
// What is in a backup, in plain words, for the question asked before restoring it.
function backupSummary(records) {
  const keys = Object.keys(records).filter(k => records[k].v !== null);
  const count = (test, one, many) => { const n = keys.filter(test).length; return n ? `${n} ${n === 1 ? one : many}` : ''; };
  const starts = p => k => k.startsWith(p + '|');
  const days = new Set(keys.filter(starts('day')).map(k => k.split('|')[1])).size;
  const newest = Math.max(0, ...keys.map(k => records[k].u));
  const lines = [days ? `${days} day${days === 1 ? '' : 's'} of daily targets` : '',
    count(starts('weight'), 'weight', 'weights'), count(starts('gym|logs'), 'logged gym exercise', 'logged gym exercises'),
    count(starts('school'), 'deadline', 'deadlines'), count(starts('todo'), 'to-do', 'to-dos'), count(starts('event'), 'event', 'events'),
    count(starts('meal'), 'saved meal', 'saved meals'), count(starts('study'), 'study entry', 'study entries'),
    count(starts('uni'), 'uni focus entry', 'uni focus entries'), count(starts('module'), 'module', 'modules'),
    count(starts('sess'), 'poker session', 'poker sessions'), count(starts('bank'), 'deposit or withdrawal', 'deposits and withdrawals'),
    count(starts('habit'), 'habit', 'habits'), count(starts('did'), 'habit tick', 'habit ticks'),
    count(starts('spend'), 'spending entry', 'spending entries'),
    count(starts('note'), 'daily note', 'daily notes'),
    count(starts('block'), 'planned block', 'planned blocks'),
    count(starts('exam'), 'exam', 'exams'), count(starts('topic'), 'revision topic', 'revision topics'),
    count(starts('aims'), 'week of aims', 'weeks of aims'),
    count(starts('check'), 'checklist', 'checklists'),
    count(starts('walk'), 'travel time', 'travel times')].filter(Boolean);
  return `${lines.join('\n') || 'Settings and links only'}\n${plural(keys.length, 'record')} in all${newest > 1 ? `, newest from ${nice(iso(new Date(newest)))}` : ''}.`;
}

// ---- Calendar file (.ics): single events plus daily, weekly, monthly and yearly repeats ----
// A time given with TZID (or Z) is clock time in that zone. Unknown names, such as Outlook's, are read as local.
const zones = Object.create(null);
function zoneClock(zone) {
  if (!(zone in zones)) {
    try { zones[zone] = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); }
    catch (e) { zones[zone] = null; }
  }
  return zones[zone];
}
// the local Date for a clock time in a zone
function fromZone({ date: d, zone }) {
  if (!zone) return d;
  const wall = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds());
  const offset = t => {
    const p = Object.fromEntries(zones[zone].formatToParts(t).map(x => [x.type, +x.value]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second) - t;
  };
  return new Date(wall - offset(wall - offset(wall)));
}
// everyDay: an all-day event lasting several days gets an entry on each (calendars; not the Minerva feed)
// Events this app wrote itself (remind.js) are left out, or a deadline would show twice; ours: keep them.
function parseICS(text, from, to, everyDay, ours) {
  const out = [], lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const when = (value, zone) => {
    const m = value.match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z)?)?/);
    if (!m) return null;
    const [, y, mo, d, h, mi, s, z] = m, name = z ? 'UTC' : zone;
    return { date: new Date(y, mo - 1, d, h || 0, mi || 0, s || 0), time: h ? `${h}:${mi}` : '', zone: h && name && zoneClock(name) ? name : '' };
  };
  let ev = null, nested = 0;
  const found = [];
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { ev = { ex: [] }; continue; }
    if (!ev) continue;
    if (line.startsWith('BEGIN:')) nested++;
    else if (line.startsWith('END:') && line !== 'END:VEVENT') nested--;
    else if (line === 'END:VEVENT') { found.push(ev); ev = null; }
    else if (!nested) {
      // a quoted parameter such as ALTREP="http://..." has its own colon
      const head = (line.match(/^(?:[^":]|"[^"]*")*:/) || [''])[0];
      const name = head.split(/[;:]/)[0], value = line.slice(head.length), z = head.match(/;TZID=(?:"([^"]*)"|([^;:]*))/), zone = z ? z[1] || z[2] : '';
      if (name === 'UID') ev.uid = value;
      if (name === 'SUMMARY') ev.title = value.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1');
      if (name === 'DESCRIPTION') ev.ours = value.includes(OURS); // remind.js
      if (name === 'DTSTART') ev.start = when(value, zone);
      if (name === 'DTEND') ev.end = when(value, zone);
      if (name === 'DURATION') {
        const d = value.match(/^\+?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
        if (d) ev.lasts = [604800, 86400, 3600, 60, 1].reduce((sum, secs, i) => sum + (d[i + 1] || 0) * secs * 1000, 0);
      }
      if (name === 'LOCATION') ev.place = value.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim().slice(0, 120);
      if (name === 'RRULE') ev.rule = Object.fromEntries(value.split(';').map(p => p.split('=')));
      if (name === 'EXDATE') value.split(',').forEach(v => { const w = when(v, zone); if (w) ev.ex.push(iso(fromZone(w))); });
      if (name === 'RECURRENCE-ID') { const w = when(value, zone); if (w) ev.moved = iso(fromZone(w)); }
      if (name === 'STATUS') ev.cancelled = value === 'CANCELLED';
    }
  }
  // a repeat that was edited or cancelled on one day arrives as its own entry: leave that day out of the series
  const moved = {};
  found.forEach(e => { if (e.uid && e.moved) (moved[e.uid] = moved[e.uid] || []).push(e.moved); });
  found.forEach(e => expand(!e.moved && moved[e.uid] ? { ...e, ex: e.ex.concat(moved[e.uid]) } : e));
  function expand(e) {
    if (!e.start || e.cancelled || (!ours && (e.ours || String(e.uid).startsWith('mylife-')))) return;
    // repeats are worked out on the event's own clock and calendar, then each one is turned into local time
    const first = e.start.date, timed = !!e.start.time, r = e.rule;
    const clock = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    // the end time is kept only for a timed event that finishes later the same day; repeats share the length
    const lasts = !timed ? 0 : e.end ? fromZone(e.end) - fromZone(e.start) : e.lasts || 0;
    const length = timed || !everyDay ? 1 : Math.max(1, Math.min(366, e.end ? Math.round((e.end.date - first) / 86400000) : Math.ceil((e.lasts || 0) / 86400000)));
    const early = iso(addDays(fromIso(from), -length - 1)), late = iso(addDays(fromIso(to), 1)); // a zone can move the day by one
    const last = r && r.UNTIL && when(r.UNTIL), until = last ? iso(fromZone(last)) : '', after = until && iso(addDays(fromIso(until), 1));
    const stop = after && after < late ? after : late;
    // d: the day an occurrence starts, on the event's own calendar
    function add(d) {
      const own = iso(d);
      if (own < early || own > late) return;
      const start = timed ? fromZone({ date: new Date(d.getFullYear(), d.getMonth(), d.getDate(), first.getHours(), first.getMinutes()), zone: e.start.zone }) : d;
      const day = iso(start), finish = lasts > 0 && new Date(start.getTime() + lasts);
      if ((until && day > until) || e.ex.includes(day)) return; // exceptions go by the day it starts
      for (let i = 0; i < length; i++) {
        const on = i ? iso(addDays(start, i)) : day;
        if (on >= from && on <= to) out.push({ uid: e.uid || e.title, date: on, time: timed ? clock(start) : '', title: e.title || '(no title)', ...(finish && iso(finish) === day && { end: clock(finish) }), ...(e.place && { place: e.place }) });
      }
    }
    if (r && ['MONTHLY', 'YEARLY'].includes(r.FREQ)) {
      // Without BYDAY or BYMONTHDAY it is the same day of the month, so months without a 31st, say, are skipped.
      // Parts that cannot be read are ignored.
      const yearly = r.FREQ === 'YEARLY', every = Math.max(1, Math.floor(+r.INTERVAL) || 1);
      const numbers = (value, max) => String(value || '').split(',').map(Number).filter(n => Number.isInteger(n) && n && Math.abs(n) <= max);
      const byMonth = [...new Set(numbers(r.BYMONTH, 12).filter(n => n > 0))].sort((a, b) => a - b);
      const byDate = numbers(r.BYMONTHDAY, 31), positions = numbers(r.BYSETPOS, 366);
      const byDay = String(r.BYDAY || '').split(',').map(t => t.match(/^([+-]?\d\d?)?(SU|MO|TU|WE|TH|FR|SA)$/)).filter(Boolean)
        .map(m => ({ nth: +m[1] || 0, day: ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].indexOf(m[2]) }));
      const plain = !byDate.length && !byDay.length;
      // the days of one month that fit the rule, in order
      const inMonth = (y, m) => {
        const size = new Date(y, m + 1, 0).getDate(), days = [];
        for (let n = 1; n <= size; n++) {
          const d = new Date(y, m, n);
          if (plain ? n === first.getDate()
            : (!byDate.length || byDate.some(x => x === n || x === n - size - 1))
              && (!byDay.length || byDay.some(x => x.day === d.getDay() && (!x.nth || x.nth === Math.ceil(n / 7) || x.nth === -Math.ceil((size - n + 1) / 7))))) days.push(d);
        }
        return days;
      };
      for (let i = 0, count = 0; i < 1200; i++) {
        const period = new Date(first.getFullYear() + (yearly ? i * every : 0), yearly ? 0 : first.getMonth() + i * every, 1);
        if (!(iso(period) <= stop) || (r.COUNT && count >= +r.COUNT)) break; // also ends on an impossible date
        const months = yearly ? (byMonth.length ? byMonth : [first.getMonth() + 1]).map(m => m - 1)
          : !byMonth.length || byMonth.includes(period.getMonth() + 1) ? [period.getMonth()] : [];
        let days = months.flatMap(m => inMonth(period.getFullYear(), m));
        // BYSETPOS picks from the whole month (or year): 2 is the second, -1 the last
        if (positions.length && !plain) days = days.filter((d, k) => positions.some(p => p === k + 1 || p === k - days.length));
        for (const d of days) {
          if (iso(d) < iso(first)) continue;
          if (iso(d) > stop || (r.COUNT && count >= +r.COUNT)) break;
          count++; add(d);
        }
      }
      return;
    }
    if (!r || !['DAILY', 'WEEKLY'].includes(r.FREQ)) return add(first);
    const every = +r.INTERVAL || 1;
    const days = r.BYDAY ? r.BYDAY.split(',').map(d => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'].indexOf(d)) : [first.getDay()];
    const week0 = addDays(first, -((first.getDay() + 6) % 7));
    let count = 0;
    for (let i = 0; i < 20000; i++) { // over 50 years, so old weekly events still show
      const d = addDays(first, i);
      if (iso(d) > stop || (r.COUNT && count >= +r.COUNT)) break;
      const due = r.FREQ === 'DAILY' ? i % every === 0 && (!r.BYDAY || days.includes(d.getDay()))
        : days.includes(d.getDay()) && Math.floor(Math.round((d - week0) / 86400000) / 7) % every === 0;
      if (due) { count++; add(d); }
    }
  }
  return out.sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}
// Self-check, run parseICSCheck() in the console: true when end times, places and monthly or yearly rules are still read.
function parseICSCheck() {
  const ev = (...lines) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT'];
  const got = parseICS([
    ...ev('SUMMARY:a', 'DTSTART;TZID=GMT Standard Time:20260105T100000', 'DTEND;TZID=GMT Standard Time:20260105T120000', 'LOCATION;ALTREP="http://x":Room 1\\, Block\\; A\\nLeeds'),
    ...ev('SUMMARY:b', 'DTSTART:20260106T090000', 'DURATION:PT1H30M'),
    ...ev('SUMMARY:c', 'DTSTART:20260107T140000', 'DTEND:20260107T150000', 'LOCATION:Lab', 'RRULE:FREQ=WEEKLY;COUNT=2'),
    ...ev('SUMMARY:d', 'DTSTART:20260120T230000', 'DTEND:20260121T010000')
  ].join('\r\n'), '2026-01-01', '2026-01-31');
  const rule = (title, start, text) => ev(`SUMMARY:${title}`, `DTSTART;VALUE=DATE:${start}`, `RRULE:${text}`);
  const repeats = parseICS([
    ...rule('2nd Tue', '20260113', 'FREQ=MONTHLY;BYDAY=2TU;COUNT=3'),
    ...rule('last Fri', '20260130', 'FREQ=MONTHLY;BYDAY=-1FR;COUNT=2'),
    ...rule('last weekday', '20260130', 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1;COUNT=3'),
    ...rule('month end', '20260131', 'FREQ=MONTHLY;BYMONTHDAY=-1;COUNT=3'),
    ...rule('clocks', '20250330', 'FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU')
  ].join('\r\n'), '2026-01-01', '2026-03-31');
  const dates = title => repeats.filter(e => e.title === title).map(e => e.date.slice(5)).join(' ');
  const rules = [['2nd Tue', '01-13 02-10 03-10'], ['last Fri', '01-30 02-27'], ['last weekday', '01-30 02-27 03-31'],
    ['month end', '01-31 02-28 03-31'], ['clocks', '03-29']].every(([title, want]) => dates(title) === want);
  return rules && JSON.stringify(got.map(e => [e.title, e.date, e.time, e.end || '', e.place || ''])) === JSON.stringify([
    ['a', '2026-01-05', '10:00', '12:00', 'Room 1, Block; A Leeds'], ['b', '2026-01-06', '09:00', '10:30', ''],
    ['c', '2026-01-07', '14:00', '15:00', 'Lab'], ['c', '2026-01-14', '14:00', '15:00', 'Lab'], ['d', '2026-01-20', '23:00', '', '']]);
}

// ---- Today's events against the clock ----
// list: today's timed events in start order, as { time, end }; now: "HH:MM". Without an end an event counts as an hour.
// Gives { over, label } for each. Only the current or next one has a label, plus one later leave time.
// travel: minutes to get there (leave.js). With it, that label says when to set off, unless that was yesterday.
function eventClock(list, now) {
  const mins = t => +t.slice(0, 2) * 60 + +t.slice(3), at = mins(now);
  let labelled = false, extra = false;
  // minutes since midnight to set off for one not yet started, or -1
  const leaveFor = e => (e.travel > 0 && mins(e.time) > at ? mins(e.time) - e.travel : -1);
  const clockOf = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  return list.map(e => {
    const over = at >= (e.end ? mins(e.end) : mins(e.time) + 60), wait = mins(e.time) - at;
    if (over) return { over, label: '' };
    if (labelled) { // one later event also says when to set off
      const soon = extra ? -1 : leaveFor(e);
      if (soon < 0) return { over, label: '' };
      extra = true;
      return { over, label: at >= soon ? 'Leave now' : `Leave by ${clockOf(soon)}` };
    }
    labelled = true;
    const label = wait <= 0 ? (e.end ? `Now, until ${e.end}` : 'Now')
      : wait < 60 ? `In ${wait} min` : `In ${Math.floor(wait / 60)} h${wait % 60 ? ` ${wait % 60} min` : ''}`;
    const leave = leaveFor(e);
    if (leave < 0) return { over, label };
    const by = clockOf(leave);
    return { over, label: at >= leave ? 'Leave now' : leave - at > 60 ? `${label}, leave by ${by}` : `Leave by ${by}` };
  });
}
