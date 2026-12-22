// Focus timer, module grades, poker session tracker and the app icon badge. Loaded before app.js.
// New record kinds: uni|id {date,min}, module|id {name,parts:[{n,w,s}]}, sess|id {date,stake,hours,result},
// bank|id {date,kind:'in'|'out',amount}. Poker focus minutes are ordinary study| records.

const field = (label, control) => `<label class="field"><span>${label}</span>${control}</label>`;

// ---- Focus timer ----
// The running timer is only a saved start time, so locking or reloading changes nothing.
// It is kept on this device; the record id comes from the start time, so it can only be logged once.
const FOCUS_KEY = 'life:focus';
const FOCUS_KINDS = { uni: 'Uni', poker: 'Poker' };
const focusState = () => {
  const f = readJSON(FOCUS_KEY, null);
  return f && FOCUS_KINDS[f.kind] && f.start > 0 && f.mins > 0 ? f : null;
};
// whole minutes to log: never more than the chosen length, nothing under a minute
const focusMinutes = (f, now) => Math.max(0, Math.min(f.mins, Math.floor((now - f.start) / 60000)));
const focusClock = (f, now) => { const s = Math.max(0, Math.ceil((f.start + f.mins * 60000 - now) / 1000)); return `${Math.floor(s / 60)}:${pad(s % 60)}`; };

let focusLock = null;
async function focusAwake(on) {
  if (!navigator.wakeLock) return;
  try {
    if (!on) { const held = focusLock; focusLock = null; if (held) await held.release(); return; }
    if (focusLock && !focusLock.released) return;
    const lock = await navigator.wakeLock.request('screen');
    if (focusState() && (!focusLock || focusLock.released)) focusLock = lock; else await lock.release();
  } catch (e) { /* low battery or a hidden page: the timer still works */ }
}
// ---- Chime when the time is up: iPhones cannot vibrate. No sound file, and audio errors are ignored. ----
let focusAudio = null;
// iOS only lets sound start from a tap: called on Start, and on taps while a timer runs (after a reload, or a call)
function focusUnlock() {
  try {
    focusAudio = focusAudio || new (window.AudioContext || window.webkitAudioContext)();
    if (focusAudio.state !== 'running') focusAudio.resume().catch(() => {});
  } catch (e) { /* no sound on this device */ }
}
['click', 'touchend'].forEach(type => document.addEventListener(type, () => { if (focusState()) focusUnlock(); }, true));
// two rising notes; end: when the timer ran out. More than a minute ago is old news, so stay quiet.
function focusChime(end) {
  const late = () => Date.now() - end > 60000;
  if (!focusAudio || late()) return;
  const play = () => {
    if (late()) return; // resume can wait for a tap much later
    try {
      [660, 880].forEach((pitch, i) => {
        const o = focusAudio.createOscillator(), g = focusAudio.createGain(), at = focusAudio.currentTime + i * 0.25;
        o.frequency.value = pitch;
        g.gain.setValueAtTime(0.3, at);
        g.gain.exponentialRampToValueAtTime(0.001, at + 0.4);
        o.connect(g); g.connect(focusAudio.destination);
        o.start(at); o.stop(at + 0.4);
      });
    } catch (e) { /* the toast still says it finished */ }
  };
  try { focusAudio.state === 'running' ? play() : focusAudio.resume().then(play, () => {}); } catch (e) { /* as above */ }
}
// The countdown in the page header, on every screen. Its label stays the same, so the ticking is not read out.
function focusPill() {
  const f = focusState(), pill = document.getElementById('focuspill');
  if (!pill) return; // an older index.html, half-way through an update
  pill.hidden = !f;
  if (!f) return;
  pill.textContent = `${FOCUS_KINDS[f.kind]} ${focusClock(f, Date.now())}`;
  pill.setAttribute('aria-label', `${FOCUS_KINDS[f.kind]} focus timer, open`);
  if (f.kind === 'poker') pill.dataset.goto = 'poker|Study'; else delete pill.dataset.goto;
}
function focusStart(values) {
  const custom = String(values.custom || '').trim(), mins = custom ? Number(custom) : Number(values.length);
  if (!Number.isInteger(mins) || mins < 1 || mins > 240) return toast('Choose a length from 1 to 240 minutes.');
  if (!FOCUS_KINDS[values.kind] || focusState()) return;
  localStorage.setItem(FOCUS_KEY, JSON.stringify({ kind: values.kind, start: Date.now(), mins }));
  focusUnlock();
  focusAwake(true);
  focusPill();
}
function focusFinish() {
  const f = focusState();
  if (!f) return;
  localStorage.removeItem(FOCUS_KEY);
  focusAwake(false);
  focusPill();
  const min = focusMinutes(f, Date.now()), date = iso(new Date(Math.min(Date.now(), f.start + f.mins * 60000)));
  if (!min) return toast('Stopped before a minute, so nothing was logged.');
  const key = (f.kind === 'poker' ? 'study' : 'uni') + '|f' + f.start;
  if (!db[key]) set(key, f.kind === 'poker' ? { date, min, note: 'Focus timer' } : { date, min });
  toast(`${FOCUS_KINDS[f.kind]} focus: ${min} min logged`);
}
function focusTick() {
  const f = focusState(), shown = document.querySelector('[data-focusleft]');
  focusPill();
  if (!f) { if (shown) render(); return; } // finished in another tab
  if (Date.now() >= f.start + f.mins * 60000) {
    focusFinish();
    if (navigator.vibrate) navigator.vibrate(300);
    focusChime(f.start + f.mins * 60000);
    if (!typing()) render();
  } else if (shown) shown.textContent = focusClock(f, Date.now());
}
function focusCard(view) {
  const f = focusState();
  if (f) return card('Focus timer', `<div class="big" role="timer" data-focusleft>${focusClock(f, Date.now())}</div>
    <p class="muted">${FOCUS_KINDS[f.kind]}, ${f.mins} minutes. Keeps counting if the screen locks.</p>
    <div class="btns tool"><button class="primary" data-focusstop="1">Stop and log</button></div>`, 'focus');
  const own = view === 'school' ? 'uni' : 'poker';
  return card('Focus timer', `<form class="tool" data-form="focus" data-group="${view}">
    ${field('For', `<select name="kind">${Object.entries(FOCUS_KINDS).map(([id, name]) => `<option value="${id}" ${id === own ? 'selected' : ''}>${name}</option>`).join('')}</select>`)}
    ${field('Length', '<select name="length"><option value="25">25 minutes</option><option value="50">50 minutes</option></select>')}
    ${field('Or your own (min)', '<input type="number" name="custom" min="1" max="240" step="1" inputmode="numeric">')}
    <button class="primary">Start</button></form>`, 'focus');
}
function uniCard() {
  const log = list('uni').sort((a, b) => b.date.localeCompare(a.date));
  if (!log.length) return '';
  const week = log.filter(l => l.date > iso(addDays(new Date(), -7))).reduce((s, l) => s + l.min, 0);
  return card('Uni focus', `<div class="big">${week} min</div>${empty('In the last 7 days.')}${log.slice(0, 5).map(l => `<div class="row"><span class="grow">${nice(l.date)}</span><span>${l.min} min</span><button class="icon tool" data-del="${esc(l.key)}" aria-label="Delete ${l.min} minute entry">${ic('close')}</button></div>`).join('')}`);
}

// ---- Module grades ----
const GRADE_TARGETS = [40, 50, 60, 70];
// parts: {w: weight %, s: score % or null}. Weight not yet marked, listed or not, counts as still to come.
function gradeSums(parts) {
  const total = parts.reduce((s, p) => s + p.w, 0), marked = parts.filter(p => p.s !== null);
  const done = marked.reduce((s, p) => s + p.w, 0), got = marked.reduce((s, p) => s + p.w * p.s / 100, 0);
  const left = Math.max(0, 100 - done), over = total > 100.001;
  const needed = GRADE_TARGETS.map(t => {
    if (over) return { t, state: 'over' };
    if (got >= t - 1e-9) return { t, state: 'secured' };
    if (left < 0.001) return { t, state: 'missed' };
    const mark = Math.ceil((t - got) / left * 1000 - 1e-6) / 10;
    return { t, state: mark > 100 ? 'impossible' : 'needed', mark };
  });
  return { total, done, got, left, over, average: done ? got / done * 100 : null, needed };
}
// Self-check, run gradeCheck() in the console.
function gradeCheck() {
  const a = gradeSums([{ w: 40, s: 55 }, { w: 60, s: null }]);
  const b = gradeSums([{ w: 80, s: 30 }, { w: 20, s: null }]);
  const c = gradeSums([{ w: 70, s: 50 }, { w: 50, s: null }]);
  return Math.abs(a.average - 55) < 1e-9 && a.needed[0].mark === 30 && a.needed[3].mark === 80 && b.needed[0].mark === 80
    && b.needed[1].state === 'impossible' && c.over && gradeSums([{ w: 100, s: 45 }]).needed[1].state === 'missed'
    && gradeSums([]).average === null;
}
const percent = n => `${Math.round(n * 10) / 10}%`;
function moduleBlock(m) {
  const g = gradeSums(m.parts), k = esc(m.key), name = esc(m.name);
  const said = { secured: () => 'already reached', missed: () => 'not reached', impossible: n => `not possible (would need ${percent(n.mark)})`, needed: n => `need ${percent(n.mark)}` };
  const note = g.over ? `<p class="late">Weights add up to ${percent(g.total)}. Fix them to see the marks needed.</p>`
    : m.parts.length && g.total < 99.999 ? `<p class="muted">Listed weights add up to ${percent(g.total)}. The missing ${percent(100 - g.total)} counts as still to come.</p>` : '';
  return `<div class="module"><div class="row"><h3 class="grow">${name}</h3><button class="icon tool" data-del="${k}" aria-label="Delete ${name}">${ic('close')}</button></div>
    ${m.parts.map((p, i) => `<div class="row"><span class="grow">${esc(p.n)}<br><span class="muted">weight ${percent(p.w)}</span></span>
      <label class="score"><span>Score %</span><input type="number" min="0" max="100" step="any" inputmode="decimal" data-score="${k}" data-i="${i}" value="${p.s === null ? '' : p.s}" aria-label="${esc(p.n)} score, percent"></label>
      <button class="icon tool" data-unpart="${k}" data-i="${i}" aria-label="Remove ${esc(p.n)}">${ic('close')}</button></div>`).join('')}
    <p>${g.average === null ? 'No marks yet.' : `Average so far <strong>${percent(g.average)}</strong>, on ${percent(g.done)} of the module.`}</p>${note}
    ${!g.over && m.parts.length ? `<p class="muted">${g.left > 0.001 ? `On the remaining ${percent(g.left)}:` : `Final mark ${percent(g.got)}:`}</p><ul class="targets">${g.needed.map(n => `<li><span>${n.t}%</span> ${said[n.state](n)}</li>`).join('')}</ul>` : ''}
    <details data-mod="${k}"><summary>Add an assessment to ${name}</summary><form class="tool" data-form="part" data-group="${k}">
      ${field('Assessment', '<input type="text" name="n" required maxlength="60">')}
      ${field('Weight %', '<input type="number" name="w" required min="0.1" max="100" step="any" inputmode="decimal">')}
      ${field('Score % (if marked)', '<input type="number" name="s" min="0" max="100" step="any" inputmode="decimal">')}
      <button class="primary">Add assessment</button></form></details></div>`;
}
function gradeCard() {
  const modules = list('module').sort((a, b) => a.name.localeCompare(b.name));
  return card('Module grades', `${modules.map(moduleBlock).join('') || empty('Add a module, then its assessments and their weights.')}
    <form class="tool" data-form="module">${field('New module', '<input type="text" name="name" required maxlength="80">')}<button>Add module</button></form>`, 'grades');
}
const scoreValue = text => (String(text).trim() === '' ? null : Math.min(100, Math.max(0, Number(text) || 0)));
function addPart(key, v) {
  const m = get(key), n = v.n.trim(), w = Number(v.w);
  if (!m || !n || !(w > 0 && w <= 100)) return toast('Give a name and a weight from 0 to 100.');
  set(key, { ...m, parts: [...m.parts, { n, w, s: scoreValue(v.s || '') }] });
}
function setScore(key, i, text) {
  const m = get(key);
  if (m && m.parts[i]) set(key, { ...m, parts: m.parts.map((p, at) => (at === i ? { ...p, s: scoreValue(text) } : p)) });
}

// ---- Poker sessions (a record of what happened, nothing more) ----
const CURRENCIES = [['£', 'GBP £'], ['$', 'USD $'], ['€', 'EUR €'], ['¥', 'JPY ¥'], ['₹', 'INR ₹'], ['CHF ', 'CHF'], ['kr ', 'kr']];
const symbol = () => String(get('cfg|currency', '£'));
const money = n => `${n < -0.004 ? '-' : ''}${symbol()}${Math.abs(n).toFixed(2)}`;
const cents = n => Math.round(n * 100) / 100 || 0;

function sumSessions(rows) {
  const result = cents(rows.reduce((s, r) => s + r.result, 0)), hours = cents(rows.reduce((s, r) => s + r.hours, 0));
  return { count: rows.length, result, hours, hourly: hours > 0 ? cents(result / hours) : null };
}
function groupSessions(rows, keyOf) {
  const groups = {};
  rows.forEach(r => (groups[keyOf(r)] = groups[keyOf(r)] || []).push(r));
  return Object.entries(groups).map(([name, mine]) => ({ name, ...sumSessions(mine) }));
}
// running total at the end of each day played
function runningResult(rows) {
  let total = 0;
  const days = {};
  [...rows].sort((a, b) => a.date.localeCompare(b.date)).forEach(r => { total = cents(total + r.result); days[r.date] = total; });
  return Object.entries(days).map(([x, y]) => ({ x, y }));
}
// Self-check, run sessionCheck() in the console.
function sessionCheck() {
  const rows = [{ date: '2026-01-02', stake: 'A', hours: 2, result: -10.1 }, { date: '2026-01-02', stake: 'B', hours: 1, result: 40.1 }, { date: '2026-02-01', stake: 'A', hours: 1, result: 0.2 }];
  const all = sumSessions(rows), a = groupSessions(rows, r => r.stake)[0], line = runningResult(rows);
  return all.result === 30.2 && all.hours === 4 && all.hourly === 7.55 && a.result === -9.9 && a.count === 2
    && line.length === 2 && line[0].y === 30 && line[1].y === 30.2 && sumSessions([]).hourly === null;
}

const groupRow = g => `<div class="row"><span class="grow">${esc(g.name)}<br><span class="muted">${g.count} session${g.count === 1 ? '' : 's'}, ${g.hours} h${g.hourly === null ? '' : `, ${money(g.hourly)} an hour`}</span></span><span class="${g.result < 0 ? 'late' : ''}">${money(g.result)}</span></div>`;
function sessionCards() {
  const rows = list('sess').sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const bank = list('bank').sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const all = sumSessions(rows), sum = kind => cents(bank.filter(b => b.kind === kind).reduce((s, b) => s + b.amount, 0));
  const stakes = [...new Set(rows.map(r => r.stake))];
  const month = m => fromIso(m + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const stat = (label, value) => `<div class="row"><span class="grow">${label}</span><strong>${value}</strong></div>`;
  const entry = (r, label, detail, amount) => `<div class="row"><span class="grow">${label}<br><span class="muted">${detail}</span></span><span class="${amount < 0 ? 'late' : ''}">${money(amount)}</span><button class="icon tool" data-del="${esc(r.key)}" aria-label="Delete ${label}">${ic('close')}</button></div>`;
  const dateInput = `<input type="date" name="date" required max="${today()}" value="${today()}">`;
  const amountInput = name => `<input type="number" name="${name}" required min="0" step="0.01" inputmode="decimal">`;
  const summary = card('Session results', `<div class="big ${all.result < 0 ? 'late' : ''}">${money(all.result)}</div>
    ${stat('Sessions', all.count)}${stat('Hours', all.hours)}${stat('Per hour', all.hourly === null ? '–' : money(all.hourly))}
    ${rows.length ? chart(runningResult(rows), '') : empty('Add a session to see the running total.')}
    ${field('Currency', `<select class="tool" data-currency>${CURRENCIES.map(([s, name]) => `<option value="${s}" ${symbol() === s ? 'selected' : ''}>${name}</option>`).join('')}</select>`)}`, 'results');
  const add = card('Sessions', `<form class="tool" data-form="sess">
      ${field('Date', dateInput)}
      ${field('Stake', `<input type="text" name="stake" required maxlength="30" list="stakes" placeholder="e.g. NL10"><datalist id="stakes">${stakes.map(s => `<option value="${esc(s)}">`).join('')}</datalist>`)}
      ${field('Hours', '<input type="number" name="hours" required min="0.05" max="24" step="any" inputmode="decimal">')}
      ${field('Won or lost', '<select name="sign"><option value="1">Won</option><option value="-1">Lost</option></select>')}
      ${field(`Amount (${esc(symbol().trim())})`, amountInput('amount'))}
      <button class="primary">Add session</button></form>
    ${rows.slice(0, 10).map(r => entry(r, `${esc(r.stake)} session`, `${nice(r.date)}, ${r.hours} h`, r.result)).join('')}`);
  const cash = card('Deposits and withdrawals', `${stat('Deposited', money(sum('in')))}${stat('Withdrawn', money(sum('out')))}
    <p class="muted">Kept apart from session results.</p>
    <form class="tool" data-form="bank">${field('Date', dateInput)}${field('Type', '<select name="kind"><option value="in">Deposit</option><option value="out">Withdrawal</option></select>')}${field(`Amount (${esc(symbol().trim())})`, amountInput('amount'))}<button>Add</button></form>
    ${bank.slice(0, 6).map(b => entry(b, b.kind === 'in' ? 'Deposit' : 'Withdrawal', nice(b.date), b.amount)).join('')}`);
  const breakdown = rows.length ? card('By stake', groupSessions(rows, r => r.stake).sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).map(groupRow).join(''))
    + card('By month', groupSessions(rows, r => r.date.slice(0, 7)).sort((a, b) => b.name.localeCompare(a.name)).map(g => groupRow({ ...g, name: month(g.name) })).join('')) : '';
  return summary + add + breakdown + cash;
}
function addSession(v) {
  const stake = v.stake.trim(), hours = Number(v.hours), amount = Number(v.amount);
  if (!isDay(v.date) || !stake || !(hours > 0 && hours <= 24) || !(v.amount !== '' && amount >= 0 && Number.isFinite(amount))) return toast('Check the date, stake, hours and amount.');
  set('sess|' + newId(), { date: v.date, stake, hours, result: cents(amount * (v.sign === '-1' ? -1 : 1)) });
}
function addBank(v) {
  const amount = cents(Number(v.amount));
  if (!isDay(v.date) || !(amount > 0 && Number.isFinite(amount)) || !['in', 'out'].includes(v.kind)) return toast('Check the date and amount.');
  set('bank|' + newId(), { date: v.date, kind: v.kind, amount });
}

// ---- App icon badge ----
const BADGE_KEY = 'life:badge';
const badgeOn = () => localStorage.getItem(BADGE_KEY) === '1';
const badgeCount = () => todos().concat(tasks()).filter(t => !t.done && t.due && t.due <= today()).length;
function updateBadge() {
  if (!badgeOn() || !navigator.setAppBadge) return;
  const n = badgeCount();
  Promise.resolve(n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
}
function badgeCard() {
  const body = !navigator.setAppBadge ? empty('This browser cannot put a number on the app icon. On iPhone, add the app to the Home Screen first.')
    : `<div class="btns tool"><button data-badge="${badgeOn() ? 'off' : 'on'}" aria-pressed="${badgeOn()}">${badgeOn() ? 'Turn badge off' : 'Turn badge on'}</button></div>`;
  return card('App icon badge', `<p class="muted">Shows how many to-dos and deadlines are due today or overdue. It only updates while the app is opened. This device only.</p>${body}`);
}
async function setBadge(on) {
  if (!on) {
    localStorage.removeItem(BADGE_KEY);
    if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {});
    return;
  }
  // asked straight from the tap, as browsers require
  if (window.Notification && (await Notification.requestPermission()) !== 'granted') return toast('Allow notifications for this app to show the badge.');
  localStorage.setItem(BADGE_KEY, '1');
  updateBadge();
}

// ---- Events ----
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-focusstop],[data-unpart],[data-badge]');
  if (!t) return;
  if (t.dataset.focusstop) focusFinish();
  else if (t.dataset.unpart) {
    const key = t.dataset.unpart, m = get(key);
    if (!m) return;
    offerUndo('Assessment removed');
    set(key, { ...m, parts: m.parts.filter((_, i) => i !== +t.dataset.i) });
  } else await setBadge(t.dataset.badge === 'on');
  render();
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.matches('[data-currency]')) { set('cfg|currency', t.value); render(); }
  else if (t.matches('[data-score]')) {
    setScore(t.dataset.score, +t.dataset.i, t.value);
    redrawLater(); // after the tap that moved on, so it is not lost and the next box keeps focus
  }
});

// ---- Poker Review link: its bankroll, and (laptop) keeping in step with the summary file ----
function reviewCard() {
  const b = (pokerData() || {}).bankroll;
  const link = window.showOpenFilePicker ? '<div class="btns tool"><button data-linksummary="1">Link the summary file</button><button data-readsummary="1">Sync with it</button></div><p class="muted">Link it once on this laptop. Sessions and drill answers then travel both ways.</p>' : '';
  // with no figures it is only an instruction, which a phone can do without
  if (!b) return phone.matches ? '' : card('Poker Review bankroll', empty('Run "Poker Review (linked)" in the tools folder, then load or link the summary.') + link);
  const gbp = n => `${n < -0.004 ? '-' : ''}£${Math.abs(+n || 0).toFixed(2)}`;
  const stat = (label, n) => `<div class="row"><span class="grow">${label}</span><strong class="${n < 0 ? 'late' : ''}">${gbp(n)}</strong></div>`;
  return card('Poker Review bankroll', `<div class="big">${gbp(b.bankroll)}</div>${stat('Online', b.online)}${stat('Live', b.live)}
    ${chart((b.line || []).filter(p => isDay(p.x)).map(p => ({ x: p.x, y: +p.y || 0 })), '£')}
    ${(b.sessions || []).slice(0, 8).map(s => `<div class="row"><span class="grow">${esc(s.where)} ${esc(s.stake)}<br><span class="muted">${isDay(s.date) ? nice(s.date) : 'No date'}, ${+s.hours || 0} h${s.hands ? `, ${plural(+s.hands, 'hand')}` : ''}</span></span><span class="${s.result < 0 ? 'late' : ''}">${gbp(s.result)}</span></div>`).join('')}${link}`);
}
// the browser keeps the picked file's handle in its own small database
const handleStore = (mode, run) => new Promise((done, fail) => {
  const open = indexedDB.open('life-link', 1);
  open.onupgradeneeded = () => open.result.createObjectStore('h');
  open.onerror = () => fail(open.error);
  open.onsuccess = () => { const req = run(open.result.transaction('h', mode).objectStore('h')); req.onsuccess = () => done(req.result); req.onerror = () => fail(req.error); };
});
// ---- Two-way link: the file carries Poker Review's changes here and yours back to it ----
// Newest change wins. link = what Poker Review has; fromApp = what this app has, read by tools/poker_export.py.
function applyLink(data) {
  const { link, fromApp, ...summary } = data;
  let changed = false;
  const take = (k, v, at) => { db[k] = { v, u: at }; changed = true; };
  if (symbol() === '£') for (const [id, r] of Object.entries((link || {}).sess || {})) {
    const k = 'sess|' + id, v = r.v, old = db[k];
    if (!(r.at > 0) || (old && old.u >= r.at) || (!old && !v)) continue;
    if (v && !(isDay(v.date) && typeof v.stake === 'string' && Number.isFinite(v.hours) && Number.isFinite(v.result))) continue;
    if (JSON.stringify(old && old.v) !== JSON.stringify(v)) take(k, v, r.at);
  }
  for (const [key, c] of Object.entries((link || {}).cards || {})) {
    const k = 'card|' + key, mine = get(k);
    if (Number.isFinite(c.due) && c.at > 0 && (!mine || (mine.at || db[k].u) < c.at)) take(k, { box: +c.box || 0, due: c.due, at: c.at }, Math.max(c.at, db[k] ? db[k].u + 1 : 0));
  }
  if (JSON.stringify(summary) !== JSON.stringify(pokerData())) { set('poker|summary', summary); drill = null; picked = null; changed = true; }
  else if (changed) { persist(); onChange(); }
  return changed;
}
function fromApp() {
  const sess = {}, cards = {};
  for (const [k, r] of Object.entries(db)) {
    if (k.startsWith('sess|')) sess[k.slice(5)] = { v: r.v, u: r.u };
    else if (k.startsWith('card|') && r.v && r.v.answer) cards[k.slice(5)] = r.v;
  }
  return { currency: symbol(), sess, cards };
}
let linkBusy = false;
// ask = a tap, so the browser is allowed to show its permission question
async function syncLinked(ask) {
  if (linkBusy) return;
  linkBusy = true;
  try {
    const handle = await handleStore('readonly', s => s.get('poker'));
    if (!handle) { if (ask) toast('Link the summary file first.'); return; }
    let state = await handle.queryPermission({ mode: 'readwrite' });
    if (state !== 'granted' && ask) state = await handle.requestPermission({ mode: 'readwrite' });
    if (state !== 'granted') return;
    const data = JSON.parse(await (await handle.getFile()).text());
    if (data.app !== 'poker-summary') throw new Error('not a poker summary');
    const changed = applyLink(data), mine = fromApp();
    if (JSON.stringify(mine) !== JSON.stringify(data.fromApp)) {
      const out = await handle.createWritable();
      await out.write(JSON.stringify({ ...data, fromApp: mine }));
      await out.close();
    }
    if (changed) { toast('Updated from Poker Review'); if (!typing()) render(); }
    else if (ask) toast('Up to date');
  } catch (e) { if (ask) toast('Could not read or write the linked file.'); }
  finally { linkBusy = false; }
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-linksummary],[data-readsummary]');
  if (!t) return;
  if (t.dataset.readsummary) return syncLinked(true);
  try {
    const [handle] = await showOpenFilePicker({ types: [{ accept: { 'application/json': ['.json'] } }] });
    if (JSON.parse(await (await handle.getFile()).text()).app !== 'poker-summary') throw new Error('not a poker summary');
    await handleStore('readwrite', s => s.put(handle, 'poker'));
    await syncLinked(true); render();
  } catch (err) { if (err.name !== 'AbortError') toast('Could not link that file.'); }
});

// called by app.js once the screens exist
function toolsStart() {
  if (window.showOpenFilePicker) {
    syncLinked();
    setInterval(() => syncLinked(), 5000); // also while hidden: you are usually in Poker Review by then
  }
  setInterval(focusTick, 1000);
  focusTick();
  if (focusState()) focusAwake(true);
  updateBadge();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && focusState()) { focusTick(); focusAwake(true); }
    updateBadge();
  });
}
