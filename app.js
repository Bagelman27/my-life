// Screens. Data lives in core.js.
const TABS = [['today', '☀️', 'Today'], ['health', '❤️', 'Health'], ['gym', '🏋️', 'Gym'], ['food', '🛒', 'Food'], ['money', '💷', 'Money'],
  ['school', '🎓', 'School'], ['calendar', '📅', 'Calendar'], ['poker', '♠️', 'Poker'], ['settings', '⚙️', 'Settings']];
const METRICS = [
  { id: 'water', name: 'Water', unit: 'ml', target: 2500, quick: [250, 500] },
  { id: 'protein', name: 'Protein', unit: 'g', target: 140, quick: [20, 40] },
  { id: 'calories', name: 'Calories', unit: 'kcal', target: 2600, quick: [250, 500] },
  { id: 'sleep', name: 'Sleep', unit: 'h', target: 8 },
  { id: 'steps', name: 'Steps', unit: '', target: 8000 },
  { id: 'supplements', name: 'Supplements', check: true },
  { id: 'workout', name: 'Workout done', check: true }
];
const GAPS_MIN = [10, 1440, 4320, 10080, 30240, 86400]; // same review gaps as Poker Review

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => (/^https?:\/\//i.test(u || '') ? u : '');
let tab = location.hash.slice(1) || 'today', drill = null, picked = null;

const PATHS = {
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M18.7 5.3l-1.8 1.8M7.1 16.9l-1.8 1.8"/>',
  health: '<path d="M12 20s-8-4.9-8-10.6A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8 2.4C20 15.1 12 20 12 20z"/>',
  gym: '<path d="M7 7v10M17 7v10M3.5 9.5v5M20.5 9.5v5M7 12h10"/>',
  food: '<path d="M4 9h16l-1.6 10H5.6L4 9zM9 9l2-5M15 9l-2-5"/>',
  school: '<path d="M2.5 9L12 4.5 21.5 9 12 13.5 2.5 9zM7 11.5V16c3 2.4 7 2.4 10 0v-4.5M21.5 9v5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  poker: '<path d="M12 3.5C9 7.5 4.5 9.8 4.5 13.3a3.6 3.6 0 0 0 6.2 2.5L9.5 20h5l-1.2-4.2a3.6 3.6 0 0 0 6.2-2.5C19.5 9.8 15 7.5 12 3.5z"/>',
  settings: '<path d="M4 7h9M18 7h2M4 17h2M11 17h9"/><circle cx="15.5" cy="7" r="2.3"/><circle cx="8.5" cy="17" r="2.3"/>',
  more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  left: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
  right: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  money: '<path d="M18 7.5V6a1.5 1.5 0 0 0-1.5-1.5h-11A2 2 0 0 0 3.5 6.5v11a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-13a2 2 0 0 1-2-1M16.5 13.5h.01"/>',
  water: '<path d="M12 3.5c3.5 4.2 6 7.4 6 10.5a6 6 0 0 1-12 0c0-3.1 2.5-6.300 6-10.5z"/>',
  protein: '<circle cx="14.5" cy="9.5" r="5.5"/><path d="M10.500 13.500L6 18M4.5 17a1.8 1.8 0 1 0 2.5 2.500"/>',
  calories: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.5 2-4.5.3 1.5 1 2.3 2 2.800C9.500 9 10.500 5.500 12 3z"/>',
  sleep: '<path d="M19.500 14.5A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z"/>',
  steps: '<path d="M3.500 16.500v-7c2 0 3 2.500 6 3.500l8 1.800c2 .5 3 1.500 3 3.200h-17zM3.5 19.500h17"/>',
  supplements: '<rect x="3.5" y="9" width="17" height="6" rx="3" transform="rotate(-35 12 12)"/><path d="M10.300 9.600l3.400 4.800"/>',
  star: '<path d="M12 4l2.4 5 5.4.7-4 3.8 1 5.4-4.8-2.7-4.8 2.7 1-5.4-4-3.8 5.4-.7z"/>'
};
const ic = (name, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${PATHS[name]}</svg>`;
const PHONE_TABS = ['today', 'gym', 'calendar', 'school'];

const metric = m => ({ on: true, ...m, ...get('cfg|' + m.id, {}) });
const metrics = () => METRICS.map(metric).filter(m => m.on);
const dayVal = (date, id) => get(`day|${date}|${id}`, 0);
const met = (m, date) => (m.check ? !!dayVal(date, m.id) : dayVal(date, m.id) >= m.target);
// Calories more than a tenth over the target: how many over. Still counts as met; other measures are never "over".
const overBy = (m, v) => (m.id === 'calories' && m.target > 0 && v > m.target * 1.1 ? Math.round(v - m.target) : 0);
const gym = () => { const w = $('#gym').contentWindow; return w && w.gymToday ? w : null; };
const card = (title, body, cls = '') => `<section class="group ${cls}"><h2>${title}</h2><div class="panel">${body}</div></section>`;
const empty = t => `<p class="muted">${t}</p>`;

// On a phone the long screens show one group of cards at a time, chosen with tabs.
// The choice is remembered on this device. The laptop shows every group.
const PARTS = 'life:parts';
function parts(view, groups) {
  if (!phone.matches) return Object.values(groups).join('');
  const names = Object.keys(groups), saved = readJSON(PARTS, {})[view], on = names.includes(saved) ? saved : names[0];
  return `<div class="parts" role="group" aria-label="${view[0].toUpperCase() + view.slice(1)} sections">${names.map(n => `<button data-part="${view}|${n}" aria-pressed="${n === on}">${n}</button>`).join('')}</div>${groups[on]}`;
}
// A tab picks its group. A link with data-goto picks it before the other screen is drawn.
document.addEventListener('click', e => {
  const t = e.target.closest('[data-part],[data-goto]');
  if (!t) return;
  const [view, name] = (t.dataset.part || t.dataset.goto).split('|');
  localStorage.setItem(PARTS, JSON.stringify({ ...readJSON(PARTS, {}), [view]: name }));
  if (!t.dataset.part) return;
  render();
  document.querySelector(`[data-part="${view}|${name}"]`).focus({ preventScroll: true });
});

// ---- Health ----
function metricRow(m, date) {
  const v = dayVal(date, m.id);
  if (m.check) return `<div class="row" data-metric="${m.id}"><span class="grow">${m.name}</span><button class="tick ${v ? 'on' : ''}" data-check="day|${date}|${m.id}" aria-pressed="${!!v}" aria-label="${m.name}">${ic('check')}</button></div>`;
  const pct = Math.min(100, m.target ? v / m.target * 100 : 0), over = overBy(m, v);
  return `<div class="row metric" data-metric="${m.id}"><div class="grow"><div class="name">${m.name} <span class="${pct >= 100 ? 'done' : ''}">${v || 0} <small>of ${m.target} ${m.unit}${over ? `, ${over} over` : ''}</small></span></div></div>${ring(pct, pct >= 100)}
    ${(m.quick || []).map(q => `<button data-add="day|${date}|${m.id}" data-n="${q}">+${q}</button>`).join('')}
    <input type="number" inputmode="decimal" min="0" step="any" data-set="day|${date}|${m.id}" value="${v || ''}" aria-label="${m.name} total" placeholder="total"></div>`;
}
const checklist = date => `<div class="tiles">${metrics().map(m => metricRow(m, date)).join('')}</div>`;

// Undone or deleted records stay in db with v: null, so they don't count.
const logged = date => Object.keys(db).some(k => k.startsWith(`day|${date}|`) && db[k].v !== null);
// Share of today's targets met, or null for a day with nothing logged.
function dayShare(date) {
  const ms = metrics();
  if (!ms.length || !logged(date)) return null;
  return ms.filter(m => met(m, date)).length / ms.length;
}
// Days in a row with at least half the targets met. One miss in any seven days is forgiven
// (it doesn't count, but doesn't reset), and an unfinished today never breaks it.
// A day marked rest or sick is passed over, unless you met the targets anyway.
const resting = date => !!get('rest|' + date);
const restButton = date => `<button data-restday="${date}" aria-pressed="${resting(date)}">${resting(date) ? 'Rest day ✓' : 'Rest or sick day'}</button>`;
function streak() {
  let n = 0, missed = -7;
  for (let i = 0; i < 400; i++) {
    const date = iso(addDays(new Date(), -i));
    if (dayShare(date) >= 0.5) n++;
    else if (i > 0 && !resting(date)) {
      if (i - missed < 7) break;
      missed = i;
    }
  }
  return n;
}

// Marks targets reached since the last redraw of the same day.
let metBefore = null;
function celebrate() {
  const day = viewDay(), all = metrics(), ids = all.filter(m => met(m, day)).map(m => m.id);
  const before = metBefore;
  metBefore = { day, ids };
  if (!before || before.day !== day) return;
  const fresh = all.filter(m => ids.includes(m.id) && !before.ids.includes(m.id));
  if (!fresh.length) return;
  fresh.forEach(m => document.querySelectorAll(`#view [data-metric="${m.id}"]`).forEach(el => el.classList.add('hit')));
  const done = ids.length === all.length;
  if (done) document.querySelectorAll('#view .total, #view .tiles').forEach(el => el.classList.add('all-hit'));
  status(done ? 'All targets met. Great day.' : `${fresh.map(m => m.name).join(' and ')}: target met`, true);
}
function heatmap() {
  const now = new Date(), start = addDays(now, -((now.getDay() + 6) % 7) - 77);
  let cells = '';
  for (let i = 0; i < 84; i++) {
    const date = iso(addDays(start, i)), share = dayShare(date);
    const level = share === null ? 0 : share >= 1 ? 4 : share >= 0.66 ? 3 : share >= 0.33 ? 2 : 1;
    cells += `<i class="l${level} ${date > today() ? 'future' : ''}" title="${nice(date)}${share === null ? '' : ': ' + Math.round(share * 100) + '%'}"></i>`;
  }
  return `<div class="heat" role="img" aria-label="Targets met each day over the last 12 weeks">${cells}</div>`;
}

function score(days) {
  let hit = 0, all = 0;
  for (let i = 0; i < days; i++) {
    const date = iso(addDays(new Date(), -i));
    if (resting(date) || !logged(date)) continue; // only days you logged anything, not rest days
    metrics().forEach(m => { all++; if (met(m, date)) hit++; });
  }
  return all ? Math.round(hit / all * 100) : null;
}

function chart(points, unit, average) {
  if (points.length < 2) return empty(points.length ? `${points[0].y} ${unit} on ${nice(points[0].x)}. One more entry draws the line.` : 'Nothing logged yet.');
  const ys = points.map(p => p.y), all = ys.concat((average || []).map(p => p.y)), lo = Math.min(...all), hi = Math.max(...all), span = hi - lo || 1;
  const t0 = fromIso(points[0].x), t1 = fromIso(points[points.length - 1].x) - t0 || 1;
  const at = p => `${(8 + (fromIso(p.x) - t0) / t1 * 304).toFixed(1)},${(92 - (p.y - lo) / span * 76).toFixed(1)}`, xy = points.map(at);
  return `<svg viewBox="0 0 320 112" data-points="${points.map(p => p.x + '|' + p.y).join(';')}" data-unit="${unit}" role="img" aria-label="Trend from ${points[0].y} to ${ys[ys.length - 1]} ${unit}"><defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--series,var(--lime))" stop-opacity=".28"/><stop offset="1" stop-color="var(--series,var(--lime))" stop-opacity="0"/></linearGradient></defs><polygon points="${xy[0].split(',')[0]},96 ${xy.join(' ')} ${xy[xy.length - 1].split(',')[0]},96" fill="url(#area)"/><polyline points="${xy.join(' ')}" fill="none" stroke="var(--series,var(--lime))" stroke-width="2" stroke-linejoin="round"/>${average ? `<polyline points="${average.map(at).join(' ')}" fill="none" stroke="var(--ink)" stroke-width="1.5" stroke-dasharray="4 3" stroke-linejoin="round"/>` : ''}${(points.length > 45 ? [] : xy).map(p => `<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="3" fill="var(--ink)"/>`).join('')}
    <g fill="var(--muted)" font-size="10"><text x="8" y="10">${hi} ${unit}</text><text x="8" y="108">${lo} ${unit}</text><text x="312" y="108" text-anchor="end">latest ${ys[ys.length - 1]}</text></g></svg>${average ? `<p class="muted">Dashed line: 7-day average, now ${average[average.length - 1].y} ${unit}.</p>` : ''}`;
}

function jumpCard() {
  const rows = [['w0', 'Week 0'], ['w12', 'After week 12'], ['w24', 'After week 24']].map(([id, label]) => {
    const t = JSON.parse(get('gym|tests|' + id, '{}'));
    return t.standing || t.approach ? `<div class="row"><span class="grow">${label}</span><span>standing ${esc(t.standing || '–')} cm · approach ${esc(t.approach || '–')} cm</span></div>` : '';
  }).join('');
  return card('Vertical jump (main goal)', rows || empty('Add your week 0 test in Gym, under Tests.'));
}

function healthView() {
  const weights = list('weight').map(w => ({ x: w.id, y: w.kg })).sort((a, b) => a.x.localeCompare(b.x));
  const s = score(7);
  return `${dayBar()}<div class="grid">${parts('health', {
    Log: `${card(viewDay() === today() ? 'Today' : nice(viewDay()), checklist(viewDay()), 'wide day')}
    ${card('Body weight', `${weights.length ? empty('Latest ' + weights[weights.length - 1].y + ' kg on ' + nice(weights[weights.length - 1].x) + '.') : ''}<form data-form="weight"><input type="number" step="0.1" min="20" max="400" name="kg" required placeholder="kg" value="${(get('weight|' + viewDay()) || {}).kg || ''}" aria-label="Weight in kg on ${nice(viewDay())}"><button class="primary">Save weight</button></form>`)}${sleepCard()}`,
    ...(typeof habitsManage === 'function' && { Habits: habitsManage() }), // missing half-way through an update
    Trends: `${weekCard(false)}${typeof daysCard === 'function' ? daysCard() : ''}${trendCard()}${phone.matches ? activityCard() : ''}${progressCard()}${weeklyCard()}${baselineCard()}`,
    More: `${card('Consistency', `<div class="big">${streak()} <small>day streak</small></div>${empty('Days in a row with at least half your targets met. One missed day a week is forgiven, and rest or sick days are passed over.')}<div class="btns">${restButton(viewDay())}</div>${heatmap()}${empty('Last 12 weeks. Stronger colour means more targets met. This week: ' + (s === null ? 'no entries yet' : s + '%') + '.')}`)}
    ${jumpCard()}${healthImportCard()}`
  })}</div>`;
}

// ---- Gym on the Today screen ----
// Either a note saying why there is no session, or the session. w is only given while the programme is running.
function gymDay(date) {
  const start = get('cfg|start'), w = gym(), week = programmeWeek(start, date), dow = DOW[fromIso(date).getDay()];
  if (!start) return { note: `<p>Tell me when week 1 of your jump block starts.</p><form data-form="start"><input type="date" name="start" required><button class="primary">Save date</button></form>` };
  if (!w) return { note: empty('Loading your tracker…') };
  if (week < 1) return { note: empty(`Your programme starts ${nice(start)}.`) };
  if (week > 24) return { note: empty('The 24 weeks are finished. Change the start date in Settings to run it again.') };
  const got = w.gymToday(week, dow), s = got && { ...got, skipped: got.skipped || [] }; // an older tracker has no skipped
  return { w, week, dow, s, note: s ? '' : empty(dow === 'Wed' && week > 4 ? 'Game day. No gym session.' : 'No gym session today.') };
}
const nightRow = n => `<div class="row"><span class="grow">${esc(n.name)} <span class="muted">${esc(n.rx)}</span></span>${n.skip ? '<span class="muted">skip</span>' : `<button class="tick ${n.done ? 'on' : ''}" data-night="${esc(n.id)}" aria-pressed="${n.done}" aria-label="${esc(n.name)}">${ic('check')}</button>`}</div>`;
function gymCards(date) {
  const g = gymDay(date);
  if (!g.w) return card('Gym', g.note);
  const session = g.s ? card(esc(g.s.title), g.s.list.map(x => `<div class="row"><span class="grow ${x.done ? 'done' : ''}">${x.done ? '✓ ' : ''}${esc(x.name)}</span><span class="muted">${esc(x.rx)}</span></div>`).join('') + (g.s.skipped.length ? `<p class="muted">${g.s.list.length ? `${g.s.skipped.length} skipped` : 'Skipped'}</p>` : '') + (g.s.time ? `<p class="muted">${g.s.time.running ? 'In progress' : `Workout done, ${gymSpan(g.s.time.minutes)}`}</p>` : '') + `<div class="btns"><button class="primary" data-opengym="${g.dow}">${g.s.time?.running ? 'Continue workout' : 'Log this session'}</button></div>`)
    : card('Gym', g.note);
  return session + card('Nightly routine', g.w.gymNight(g.week, g.dow).map(nightRow).join(''));
}
// The workout timer, in words. No time: no change.
const gymSpan = m => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
const gymTime = t => (!t ? '' : t.running ? `. In progress since ${new Date(t.start).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : `, ${gymSpan(t.minutes)}`);
// Phone: the session is one row, and the nightly routine folds into one.
const gymRow = g => (g.s ? `<button class="gymrow" data-opengym="${g.dow}">${ic('gym')}<span class="grow">${esc(g.s.title)}<br><span class="muted">${g.s.list.length || !g.s.skipped.length ? `${plural(g.s.list.length, 'exercise')}, ${g.s.list.filter(x => x.done).length} done${g.s.skipped.length ? `, ${g.s.skipped.length} skipped` : ''}` : 'Skipped'}${gymTime(g.s.time)}</span></span>${ic('right')}</button>` : g.note);
let nightOpen = false;
function nightCard(g) {
  if (!g.w) return '';
  const night = g.w.gymNight(g.week, g.dow), due = night.filter(n => !n.skip), done = due.filter(n => n.done).length;
  if (!night.length) return '';
  const said = !due.length ? 'Nothing tonight' : done === due.length ? '<span class="done">Done</span>' : `${done} of ${due.length} done`;
  return card('Nightly routine', `<button class="gymrow fold-row" data-nightopen="1" aria-expanded="${nightOpen}"><span class="grow">${said}</span>${ic('right')}</button>${nightOpen ? night.map(nightRow).join('') : ''}`, 'night');
}

// Every exercise in today's session done in the gym tracker ticks "Workout done", and so does a workout
// finished today (any day's session of this week) with a set ticked.
// Only while there is no record at all, so a tick you removed is never put back.
function autoWorkout() {
  const d = today(), key = `day|${d}|workout`, week = programmeWeek(get('cfg|start'), d), w = gym();
  if (db[key] || !w || !(week >= 1 && week <= 24) || !metric(METRICS.find(m => m.id === 'workout')).on) return;
  const s = w.gymToday(week, DOW[fromIso(d).getDay()]);
  const timed = () => Object.values(DOW).some(day => {
    const t = w.gymToday(week, day)?.time;
    return t && !t.running && t.sets > 0 && iso(new Date(t.end)) === d;
  });
  if ((s && s.list.length && s.list.every(x => x.done)) || timed()) set(key, 1);
}

// habits.js may be missing half-way through an update
const todayHabits = day => (typeof habitsCard === 'function' ? habitsCard(day) : '');
const habitsEntry = () => (typeof habitsLink === 'function' ? habitsLink() : '');
// the same for money.js
const todayMoney = day => (typeof spendCard === 'function' ? spendCard(day) : '');
const moneyEntry = () => (typeof spendLink === 'function' ? spendLink() : '');
// and evening.js
const todayWrapup = day => (typeof wrapCard === 'function' ? wrapCard(day) : '');
// and plan.js
const todayBlocks = () => (typeof planToday === 'function' ? planToday() : []);
const planEntry = () => (typeof planRow === 'function' ? planRow() : '');

// and lists.js
const todayLists = day => (typeof clToday === 'function' ? clToday(day) : '');
// and aims.js
const todayAims = day => (typeof aimsCard === 'function' ? aimsCard(day) : '');
const aimsEntry = day => (typeof aimsLink === 'function' ? aimsLink(day) : '');
// and revise.js
const todayRevision = day => (typeof reviseToday === 'function' ? reviseToday(day) : '');
const examDates = (from, to) => (typeof reviseDates === 'function' ? reviseDates(from, to) : []);

// ---- Food ----
// a name already on the list, or among the regulars, is put back on it
function addToShop(name) {
  const wanted = name.trim(), same = list('shop').find(i => i.name.toLowerCase() === wanted.toLowerCase());
  if (same) set(same.key, { ...get(same.key), need: true, got: false });
  else if (wanted) set('shop|' + newId(), { name: wanted, need: true, got: false, usual: false });
}
function foodView() {
  const items = list('shop').sort((a, b) => a.got - b.got || a.name.localeCompare(b.name));
  const shown = items.filter(i => i.need);
  const usual = items.filter(i => !i.need && i.usual);
  return `${dayBar()}<div class="grid">${mealsCard()}${planCard()}${card('Shopping list', (shown.map(i => `<div class="row"><button class="tick ${i.got ? 'on' : ''}" data-got="${i.key}" aria-label="Got ${esc(i.name)}">${ic('check')}</button><span class="grow ${i.got ? 'struck' : ''}">${esc(i.name)}</span><button class="icon" data-usual="${i.key}" aria-pressed="${!!i.usual}" title="Keep as a regular">${ic('star', i.usual ? 'solid' : '')}</button><button class="icon" data-unneed="${i.key}" aria-label="Remove ${esc(i.name)}">${ic('close')}</button></div>`).join('') || empty('The list is empty.') + startButton('shop', 'Add an item'))
    + `<form data-form="shop"><input type="text" name="name" required maxlength="80" placeholder="Add an item"><button class="primary">Add</button></form>${shown.some(i => i.got) ? '<div class="btns"><button data-clearbought="1">Clear ticked items</button></div>' : ''}`)}
    ${card('Regulars', usual.map(i => `<div class="row"><span class="grow">${esc(i.name)}</span><button data-need="${i.key}">Add to list</button><button class="icon" data-del="${i.key}" aria-label="Delete ${esc(i.name)}">${ic('close')}</button></div>`).join('') || empty('Star an item to keep it here after you buy it.'))}</div>`;
}

// ---- School and links ----
// A calendar file and the links share cal|import: linked events carry src, the file's don't.
// An event both provide (same uid, date and time) is kept once, from the link.
function mergeEvents(linked, file) {
  const id = e => `${e.uid}|${e.date}|${e.time}`, taken = new Set(linked.map(id));
  return linked.concat(file.filter(e => !taken.has(id(e))));
}
function saveCalendarFile(text) {
  if (!text.includes('BEGIN:VCALENDAR')) throw new Error('not a calendar file');
  const found = parseICS(text, iso(addDays(new Date(), -7)), iso(addDays(new Date(), 200)), true);
  const last = get('cal|import', { events: [] }), linked = last.events.filter(e => e.src);
  const events = mergeEvents(linked, found), added = events.length - linked.length;
  // synced and f stay, so loading a file does not put off or force a refresh of the links
  set('cal|import', { ...last, at: today(), events: events.slice(0, 1500), note: `Loaded ${plural(added, 'event')} from the file` });
  return added;
}
function saveMinerva(text) {
  if (!text.includes('BEGIN:VCALENDAR')) throw new Error('not a calendar file');
  const items = parseICS(text, iso(addDays(new Date(), -30)), iso(addDays(new Date(), 300)));
  set('cal|minerva', { at: Date.now(), items: items.slice(0, 1000) });
  return items.length;
}
async function refreshMinerva(force) {
  const url = get('cfg|minerva'), last = get('cal|minerva');
  if (!url || !auth() || !navigator.onLine || (!force && last && Date.now() - last.at < 6 * 3600000)) return;
  try {
    status(`Minerva: ${plural(saveMinerva(await fetchMinerva(url)), 'item')}`, true);
    if (!typing()) refresh();
  } catch (e) { status('Minerva failed: ' + e.message); }
}
// Deadlines from Minerva sit in the same list as your own. Ones more than a week old drop off.
function minervaTasks() {
  const from = iso(addDays(new Date(), -7));
  return get('cal|minerva', { items: [] }).items.filter(e => e.date >= from).map(e => {
    const key = `mdone|${e.uid}|${e.date}`;
    return { key, title: e.title, course: 'Minerva', due: e.date, time: e.time, done: !!get(key), minerva: true };
  });
}
function minervaCard() {
  const last = get('cal|minerva'), url = get('cfg|minerva', '');
  return card('Minerva', `<p class="muted">In Minerva open Calendar, then its settings, and copy the calendar share link. It is private: it shows your deadlines to anyone who has it.</p>
    <form data-form="minerva"><input type="url" name="url" required placeholder="Calendar share link" value="${esc(url)}"><button class="primary">Save and refresh</button></form>
    <div class="btns"><label class="btn">Load Minerva .ics file<input type="file" accept=".ics,text/calendar" data-file="minerva" hidden></label></div>
    <p class="muted">${last ? 'Updated ' + new Date(last.at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' }) : 'No deadlines loaded yet.'}</p>`);
}
const tasks = () => list('school').concat(minervaTasks()).sort((a, b) => a.done - b.done || a.due.localeCompare(b.due));
// The words of a row. With a key they are a button that opens the editor (autofill.js).
const titleBox = (key, title, body, cls = '') => key
  ? `<button type="button" class="rowedit grow ${cls}" data-edititem="${esc(key)}" aria-label="Edit ${esc(title)}">${body}</button>`
  : `<span class="grow ${cls}">${body}</span>`;
// steps: School's rows have the Steps button; elsewhere the count is only said
function taskRow(t, steps) {
  const late = !t.done && t.due < today(), open = steps && stepsOpen === t.key, count = steps && stepsText(t);
  return `<div class="row ${steps ? 'stepped' : ''}"><button class="tick ${t.done ? 'on' : ''}" data-done="${esc(t.key)}" aria-label="Done ${esc(t.title)}">${ic('check')}</button>${titleBox(t.minerva ? '' : t.key, t.title, `${esc(shortTitle(t.title))}<br><span class="${late ? 'late' : 'muted'}">${late ? 'Overdue ' : ''}${nice(t.due)}${t.time ? ' ' + esc(t.time) : ''}${t.course ? ', ' + esc(t.course) : ''}</span>${steps ? '' : stepsNote(t)}`, t.done ? 'struck' : '')}${steps ? `<button class="stepsbtn" data-steps="${esc(t.key)}" aria-expanded="${open}" aria-label="Steps for ${esc(t.title)}${count ? `, ${count} done` : ''}">${count || 'Steps'}</button>` : ''}${t.minerva ? '' : `<button class="icon" data-del="${t.key}" aria-label="Delete ${esc(t.title)}">${ic('close')}</button>`}</div>${open ? stepsBox(t) : ''}`;
}

// ---- Steps for a deadline: steps|<id> = { list: [{ t: words, d: done }] }, apart from the deadline itself ----
let stepsOpen = null; // the deadline whose steps are showing
// kept under the feed's own id, so a moved date keeps them
const stepsKey = t => (!t.minerva || db['steps|' + t.key] ? 'steps|' + t.key : 'steps|' + stableId(minervaTasks())(t));
const stepsOf = key => get(key, { list: [] }).list;
const addStep = (steps, words) => {
  const t = words.trim().slice(0, STEP_LENGTH);
  return t && steps.length < STEP_MAX ? [...steps, { t, d: false }] : steps;
};
function stepsText(t) {
  const steps = stepsOf(stepsKey(t));
  return steps.length ? `${steps.filter(s => s.d).length} of ${steps.length}` : '';
}
const stepsNote = t => { const n = stepsText(t); return n ? `<span class="muted stepsnote">${n} steps</span>` : ''; };
function stepsBox(t) {
  const key = stepsKey(t), steps = stepsOf(key), k = esc(key);
  return `<div class="steps" role="group" aria-label="Steps for ${esc(t.title)}">${steps.map((s, i) => `<div class="row"><button class="tick ${s.d ? 'on' : ''}" data-steptick="${k}" data-i="${i}" aria-pressed="${s.d}" aria-label="Done ${esc(s.t)}">${ic('check')}</button><span class="grow ${s.d ? 'struck' : ''}">${esc(s.t)}</span><button class="icon" data-stepdel="${k}" data-i="${i}" aria-label="Remove ${esc(s.t)}">${ic('close')}</button></div>`).join('')}
    ${steps.length < STEP_MAX ? `<form data-form="step" data-group="${k}"><input type="text" name="step" required maxlength="${STEP_LENGTH}" placeholder="Add a step" aria-label="Add a step" autocomplete="off"><button>Add</button></form>` : empty(`${STEP_MAX} steps is the most.`)}</div>`;
}
// a redraw that leaves the keyboard or screen reader where it was
function redrawKeeping() {
  const again = sameControl(document.activeElement);
  render();
  const el = again && document.querySelector(again);
  if (el) el.focus({ preventScroll: true });
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-steps],[data-steptick],[data-stepdel]');
  if (!t) return;
  const d = t.dataset;
  if (d.steps) stepsOpen = stepsOpen === d.steps ? null : d.steps;
  else {
    const key = d.steptick || d.stepdel, i = +d.i;
    set(key, { list: d.stepdel ? stepsOf(key).filter((_, n) => n !== i) : stepsOf(key).map((s, n) => (n === i ? { ...s, d: !s.d } : s)) });
  }
  redrawKeeping();
});
// Self-check, run stepsCheck() in the console. Saves nothing.
function stepsCheck() {
  const full = Array.from({ length: STEP_MAX }, () => ({ t: 'x', d: false })), one = addStep([], '  Read the brief  ');
  const id = stableId([{ key: 'mdone|a|2026-12-30', minerva: true }, { key: 'mdone|b|2026-12-01', minerva: true }, { key: 'mdone|b|2026-12-08', minerva: true }]);
  return JSON.stringify(one) === '[{"t":"Read the brief","d":false}]' && addStep(one, '  ') === one && addStep(full, 'more') === full
    && addStep([], 'y'.repeat(200))[0].t.length === STEP_LENGTH && RECORD_OK.steps({ list: full }) && !RECORD_OK.steps({ list: [...full, ...one] })
    && id({ key: 'mdone|a|2027-01-09', minerva: true }) === 'mdone|a' && id({ key: 'mdone|a|2026-12-30', minerva: true }) === 'mdone|a'
    && id({ key: 'mdone|b|2026-12-01', minerva: true }) === 'mdone|b|2026-12-01' && id({ key: 'school|c' }) === 'school|c';
}
function links(group) {
  const rows = list('link').filter(l => l.group === group);
  return rows.map(l => `<div class="row"><a class="btn grow" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.name)}</a><button class="icon" data-del="${l.key}" aria-label="Delete ${esc(l.name)}">${ic('close')}</button></div>`).join('')
    + `<form data-form="link" data-group="${group}"><input type="text" name="name" required placeholder="Name"><input type="url" name="url" required placeholder="https://…"><button>Add link</button></form>`;
}
function schoolView() {
  return `<div class="split school"><div class="main">${card('Assignments and deadlines', (groupedTasks(tasks(), true) || empty('Nothing due.') + startButton('school', 'Add a deadline'))
    + (get('cfg|minerva') || get('cal|minerva') ? '' : linkRow('settings', 'Connect Minerva', '', 'Data'))
    + '<form data-form="school"><input type="text" name="title" required placeholder="What is due"><input type="text" name="course" placeholder="Module"><input type="date" name="due" aria-label="Due date, or end the title with a day"><button class="primary">Add</button></form>', 'deadlines')}${typeof reviseCard === 'function' ? reviseCard() : ''}${gradeCard()}</div>
    <div class="rail">${focusCard('school')}${uniCard()}
    ${card('School sites', links('school'))}</div></div>`;
}

// ---- Calendar ----
function events(from, to) {
  const own = list('event').filter(e => e.date >= from && e.date <= to);
  const imported = get('cal|import', { events: [] }).events.filter(e => e.date >= from && e.date <= to);
  return own.concat(imported).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}
// Feed titles repeat the due date, which is shown separately.
const shortTitle = s => String(s).replace(/\s+-\s+Due\b.*$/i, '');
const eventTime = e => (e.time ? e.time + (e.end ? '–' + e.end : '') : 'all day');
// live: the row follows the clock (tickEvents)
// leave.js may be missing half-way through an update
const travelTo = e => (typeof leaveMins === 'function' ? leaveMins(e.place) : 0);
const leaveNote = e => (typeof leaveText === 'function' ? leaveText(e) : '');
// tap: an imported event's place opens its travel time (the Calendar's day list)
const placeBox = (e, tap) => (tap && !e.key && typeof leaveOpen === 'function' ? `<button type="button" class="muted place placebtn" data-leaveplace="${esc(e.place)}" aria-label="Travel time to ${esc(e.place)}">${esc(e.place)}</button>` : `<span class="muted place">${esc(e.place)}</span>`);
const eventRow = (e, live, cls = '', tap) => `<div class="row${cls}"${live && e.time ? ` data-at="${esc(e.time)}" data-end="${esc(e.end || '')}"${travelTo(e) ? ` data-leave="${travelTo(e)}"` : ''}` : ''}><span class="muted when">${esc(eventTime(e))}</span>${titleBox(e.key, e.title, esc(shortTitle(e.title))
  + (e.place ? placeBox(e, tap) : '') + (live && e.time ? '<span class="next"></span>' : ''))}${e.key ? `<button class="icon" data-del="${e.key}" aria-label="Delete ${esc(e.title)}">${ic('close')}</button>` : ''}</div>`;
let calMonth = today().slice(0, 7), calDay = today();
// The choices in the add form and the edit sheet.
const repeatSelect = (chosen, label = '') => `<select name="repeat"${label}>${[['', 'Doesn’t repeat'], ['day', 'Every day'], ['week', 'Every week']].map(([v, text]) => `<option value="${v}" ${v === (chosen || '') ? 'selected' : ''}>${text}</option>`).join('')}</select>`;
const todos = () => list('todo').sort((a, b) => a.done - b.done || (a.due || '9999').localeCompare(b.due || '9999'));
function todoRow(t) {
  const late = !t.done && t.due && t.due < today();
  return `<div class="row"><button class="tick ${t.done ? 'on' : ''}" data-done="${t.key}" aria-label="Done ${esc(t.title)}">${ic('check')}</button>${titleBox(t.key, t.title, `<span class="${t.done ? 'struck' : ''}">${esc(t.title)}</span>${t.due ? `<br><span class="${late ? 'late' : 'muted'}">${late ? 'Overdue ' : ''}${nice(t.due)}${t.repeat ? (t.repeat === 'week' ? ', every week' : ', every day') : ''}</span>` : ''}`)}<button class="icon" data-del="${t.key}" aria-label="Delete ${esc(t.title)}">${ic('close')}</button></div>`;
}
// Everything with a date between two days: events, unfinished deadlines and unfinished to-dos.
function dated(from, to) {
  const open = t => !t.done && t.due && t.due >= from && t.due <= to;
  return events(from, to).map(e => ({ date: e.date, kind: 'event', title: e.title }))
    .concat(tasks().filter(open).map(t => ({ date: t.due, kind: 'due', title: t.title })))
    .concat(todos().filter(open).map(t => ({ date: t.due, kind: 'todo', title: t.title })))
    .concat(examDates(from, to).map(e => ({ ...e, kind: 'due' })));
}
function monthGrid() {
  const first = fromIso(calMonth + '-01'), start = addDays(first, -((first.getDay() + 6) % 7));
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = Math.ceil(((first.getDay() + 6) % 7 + length) / 7) * 7;
  const items = dated(iso(start), iso(addDays(start, cells - 1)));
  let grid = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span class="dow">${d}</span>`).join('');
  for (let i = 0; i < cells; i++) {
    const day = iso(addDays(start, i)), mine = items.filter(x => x.date === day);
    grid += `<button class="cell ${day.startsWith(calMonth) ? '' : 'other'} ${day === today() ? 'now' : ''} ${day === calDay ? 'sel' : ''}" data-day="${day}" aria-pressed="${day === calDay}" aria-label="${nice(day)}, ${plural(mine.length, 'item')}">
      <b>${fromIso(day).getDate()}</b>${mine.slice(0, 3).map(x => `<i class="${x.kind}">${esc(x.title)}</i>`).join('')}${mine.length > 3 ? `<small>+${mine.length - 3}</small>` : ''}</button>`;
  }
  return `<div class="monthbar"><button data-month="-1" aria-label="Previous month">${ic('left')}</button><strong>${first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</strong><button data-month="1" aria-label="Next month">${ic('right')}</button></div>
    <div class="cal">${grid}</div><p class="key"><i class="event"></i> Event <i class="due"></i> Deadline <i class="todo"></i> To-do</p>`;
}
// ---- Week view ----
const CALVIEW = 'life:calview'; // per device
const calView = () => { const v = localStorage.getItem(CALVIEW); return v === 'week' || (v === 'day' && typeof dayGrid === 'function') ? v : 'month'; };
// Monday to Sunday of the week holding a day
const weekDays = day => { const monday = mondayOf(fromIso(day)); return Array.from({ length: 7 }, (_, i) => iso(addDays(monday, i))); };
function weekLabel(days) {
  const [a, b] = [fromIso(days[0]), fromIso(days[6])], short = d => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return `${a.getMonth() === b.getMonth() ? a.getDate() : short(a)} to ${short(b)}`;
}
// Self-check, run weekCheck() in the console. 2027-01-01 is a Friday.
function weekCheck() {
  const days = weekDays('2027-01-01');
  return days.join() === '2026-12-28,2026-12-29,2026-12-30,2026-12-31,2027-01-01,2027-01-02,2027-01-03'
    && weekDays('2026-12-28').join() === days.join() && weekDays('2027-01-03').join() === days.join() && weekDays('2027-01-04')[0] === '2027-01-04'
    && weekLabel(days) === '28 Dec to 3 Jan' && weekLabel(weekDays('2026-12-23')) === '21 to 27 Dec';
}
// the month shown and the chosen day stay together when the view changes
function setCalView(view) {
  localStorage.setItem(CALVIEW, view);
  if (view === 'month') calMonth = calDay.slice(0, 7);
  else if (!calDay.startsWith(calMonth)) calDay = today().startsWith(calMonth) ? today() : calMonth + '-01';
}
// a day's events, deadlines and to-dos in time order (no time first), then the gym session
function weekItems(day) {
  const at = (time, kind, body) => ({ time: time || '', html: `<div class="witem ${kind}">${body}</div>` });
  const items = events(day, day).map(e => at(e.time, 'event', titleBox(e.key, e.title, `<span class="muted">${esc(eventTime(e))}</span> ${esc(shortTitle(e.title))}${e.place ? `<span class="muted place">${esc(e.place)}</span>` : ''}`)))
    .concat(tasks().filter(t => !t.done && t.due === day).map(t => at(t.time, 'due', titleBox(t.minerva ? '' : t.key, t.title, `<span class="muted">Due${t.time ? ' ' + esc(t.time) : ''}</span> ${esc(shortTitle(t.title))}${stepsNote(t)}`))))
    .concat(todos().filter(t => !t.done && t.due === day).map(t => at('', 'todo', `<button class="tick" data-done="${t.key}" aria-label="Done ${esc(t.title)}">${ic('check')}</button>${titleBox(t.key, t.title, esc(t.title))}`)))
    .sort((a, b) => a.time.localeCompare(b.time)).map(x => x.html);
  examDates(day, day).forEach(e => items.unshift(`<div class="witem due"><span class="grow">${esc(e.title)}</span></div>`));
  if (typeof blocks === 'function') blocks().filter(b => b.date === day).map(blockView).forEach(v => items.push(`<div class="witem"><button type="button" class="rowedit grow ${v.done ? 'struck' : ''}" data-block="${v.key}" aria-label="Edit ${esc(v.title)}, planned"><span class="muted">${esc(v.time)}</span> ${esc(v.title)}</button></div>`));
  const w = gym(), week = programmeWeek(get('cfg|start'), day), dow = DOW[fromIso(day).getDay()];
  const session = w && week >= 1 && week <= 24 && w.gymToday(week, dow);
  if (session) items.push(`<div class="witem gym"><button class="rowedit grow" data-opengym="${dow}" data-gymweek="${week}" aria-label="Open gym session ${esc(session.title)}"><span class="muted">Gym</span> ${esc(session.title)}</button></div>`);
  return items;
}
function weekGrid() {
  const days = weekDays(calDay);
  return `<div class="monthbar"><button data-calweek="-1" aria-label="Previous week">${ic('left')}</button><strong>${weekLabel(days)}</strong><button data-calweek="1" aria-label="Next week">${ic('right')}</button></div>
    <div class="week">${days.map(day => {
    const items = weekItems(day), now = day === today();
    return `<div class="wday ${now ? 'now' : ''} ${day === calDay ? 'sel' : ''}"><button class="whead" data-day="${day}" aria-pressed="${day === calDay}" aria-label="${nice(day)}${now ? ', today' : ''}, ${plural(items.length, 'item')}">${DOW[fromIso(day).getDay()]} <b>${fromIso(day).getDate()}</b>${now ? ' <span>Today</span>' : ''}</button>${items.join('') || '<p class="muted">Nothing</p>'}</div>`;
  }).join('')}</div>`;
}
function calendarView() {
  const connected = calendarLinks().length || get('cal|import', { events: [] }).events.length, view = calView();
  const open = tasks().filter(t => !t.done), most = phone.matches ? 4 : 8, mine = todos(), finished = mine.filter(t => t.done);
  const onDay = examDates(calDay, calDay).map(e => `<div class="row"><span class="grow">${esc(e.title)}</span></div>`).join('')
    + events(calDay, calDay).map(e => eventRow(e, false, '', true)).join('')
    + tasks().filter(t => t.due === calDay).map(t => taskRow(t)).join('')
    + todos().filter(t => t.due === calDay).map(todoRow).join('');
  const views = `<div class="parts calview" role="group" aria-label="Calendar view">${[['month', 'Month'], ['week', 'Week'], ...(typeof dayGrid === 'function' ? [['day', 'Day']] : [])].map(([id, name]) => `<button data-calview="${id}" aria-pressed="${view === id}">${name}</button>`).join('')}</div>`;
  return `<div class="split month"><section class="group" aria-label="${view === 'day' ? 'Day' : view === 'week' ? 'Week' : 'Month'}"><div class="panel">${views}${view === 'day' ? dayGrid(calDay) : view === 'week' ? weekGrid() : monthGrid()}</div></section><div class="rail">
    ${card(nice(calDay), (onDay || empty('Nothing on this day.') + startButton('event', 'Add an event'))
      + (connected ? '' : linkRow('settings', 'Connect a calendar', '', 'Data'))
      + `<form data-form="event"><input type="text" name="title" required placeholder="New event"><input type="date" name="date" required value="${calDay}"><input type="time" name="time"><input type="text" name="place" maxlength="120" placeholder="Place (optional)" aria-label="Place, optional"><button class="primary">Add event</button></form>`)}
    ${card('Deadlines', (groupedTasks(open.slice(0, most)) || empty('No deadlines. Add them under School.'))
      + (open.length > most ? linkRow('school', `${open.length - most} more`, '') : ''))}
    ${card('Things to do', (mine.filter(t => !t.done).map(todoRow).join('') || empty('Nothing to do.') + startButton('todo', 'Add a to-do'))
      + (finished.length ? doneFold('todo', finished.length, finished.map(todoRow).join('') + '<div class="btns"><button data-cleardone="1">Clear finished</button></div>') : '')
      + '<form data-form="todo"><input type="text" name="title" required placeholder="Something to do"><input type="date" name="due" aria-label="Due date, optional">' + repeatSelect('', ' aria-label="Repeat"') + '<button class="primary">Add</button></form>')}${typeof clCard === 'function' ? clCard() : ''}</div></div>`;
}
function calendarsCard() {
  const imp = get('cal|import');
  return card('Apple and other calendars', `<p class="muted">Add a public Apple calendar (webcal) or your Leeds timetable, one link at a time. Treat these links as private.</p>${linkList()}
    <form data-form="apple"><input type="text" name="url" required placeholder="Paste a calendar link" aria-label="Calendar link"><button class="primary">Add link</button></form>
    <p class="muted">Or load a calendar file (.ics). Loading a new one replaces the last.</p>
    <label class="btn">Load calendar file<input type="file" accept=".ics,text/calendar" data-file="ics" hidden></label>
    ${imp ? `<p class="muted">${esc(imp.note || `Loaded ${plural(imp.events.length, 'event')}`)}. Last tried ${nice(imp.at)}.</p>` : ''}`);
}

// Calendars published by link (Apple, university timetable), one link per line.
// They arrive through the same small server function as Minerva.
const calendarLinks = () => (get('cfg|apple') || '').split(/\s+/).filter(Boolean);
const linkName = url => (url.includes('icloud.com') ? 'Apple calendar' : url.includes('mytimetable') ? 'Leeds timetable' : 'Calendar');
function linkList() {
  const links = calendarLinks();
  return links.map((url, i) => `<div class="row"><span class="grow">${linkName(url)}<br><span class="muted">link ending ${esc(url.slice(-6))}</span></span>${removeButton('data-unlink', i, linkName(url))}</div>`).join('')
    + (links.length ? '<div class="btns"><button data-relink="1">Refresh now</button></div>' : '');
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-unlink],[data-relink]');
  if (!t) return;
  if (t.dataset.relink) return refreshLinked(true);
  const links = calendarLinks(), [gone] = links.splice(+t.dataset.unlink, 1), last = get('cal|import');
  set('cfg|apple', links.join('\n'));
  if (last) set('cal|import', { ...last, events: last.events.filter(ev => ev.src !== gone), note: 'Link removed' });
  render();
});
// Raise when parseICS keeps more about an event, so saved linked calendars are fetched again (2: end and place,
// 3: every day of an all-day event, and time zones; 4: this app's own reminders left out;
// 5: monthly and yearly rules such as the second Tuesday).
const ICS_FORMAT = 5;
async function refreshLinked(force) {
  const links = calendarLinks(), last = get('cal|import', { events: [] });
  if (!links.length || !auth() || !navigator.onLine || (!force && last.f === ICS_FORMAT && Date.now() - (last.synced || 0) < 6 * 3600000)) return;
  const events = [], problems = [];
  for (const [i, url] of links.entries()) {
    try {
      const text = await fetchMinerva(url);
      events.push(...parseICS(text, iso(addDays(new Date(), -7)), iso(addDays(new Date(), 200)), true).map(e => ({ ...e, src: url })));
    } catch (e) {
      problems.push(`Link ${i + 1}: ${e.message}`);
      events.push(...last.events.filter(e => e.src === url)); // keep what it gave last time
    }
  }
  const note = problems.join('. ') || `${plural(events.length, 'event')} from ${plural(links.length, 'link')}`;
  const file = get('cal|import', { events: [] }).events.filter(e => !e.src); // read now: one may have been loaded meanwhile
  set('cal|import', { at: today(), synced: Date.now(), f: ICS_FORMAT, events: mergeEvents(events, file).slice(0, 1500), note });
  status(problems.length ? 'Calendar failed: ' + note : note, !problems.length);
  if (!typing()) refresh();
}

// ---- Poker ----
const drillKey = d => `${d.date}|${d.hero.join('')}|${d.board.join('')}${d.kind === 'vs3' ? '|vs3' : ''}`;
const pokerData = () => get('poker|summary', null);
function dueDrills() {
  const p = pokerData();
  if (!p) return [];
  const now = Date.now();
  return p.drills.filter(d => { const c = get('card|' + drillKey(d)); return !c || c.due <= now; });
}
const cards = cs => cs.map(c => `<span class="${/[hd]$/.test(c) ? 'red' : ''}">${esc(c[0])}${{ s: '♠', h: '♥', d: '♦', c: '♣' }[c[1]] || ''}</span>`).join(' ');
function drillCard() {
  if (!pokerData()) return card('Drills', empty('Load your Poker Review summary to practise here.') + (phone.matches ? '<div class="btns"><button data-part="poker|Study">Go to Load summary</button></div>' : ''), 'wide');
  const due = dueDrills();
  if (!drill) drill = due[0] || null;
  if (!drill) return card('Drills', empty('Nothing due. Come back later.'), 'wide');
  return card(`Drill · ${due.length} due`, `<p class="muted">${esc(drill.pos)} · pot ${esc(drill.pot)}bb</p>
    <p class="playing">You ${cards(drill.hero)}${drill.board.length ? ` &nbsp; Board ${cards(drill.board)}` : ''}</p>
    ${(drill.action || []).map(a => `<p class="muted">${esc(a[0])}: ${esc(a[1])}</p>`).join('')}<p><strong>${esc(drill.q)}</strong></p>
    ${drill.opts.map((o, i) => `<button class="opt ${picked !== null && (i === picked || o[1] === 'best') ? esc(o[1]) : ''}" data-opt="${i}" ${picked !== null ? 'disabled' : ''}>${esc(o[0])}</button>`).join('')}
    ${picked !== null ? `<p>${esc(drill.why)}</p><p class="muted">${esc(drill.take)}</p><button class="primary" data-next="1">Next drill</button>` : ''}`, 'wide');
}
function pokerView() {
  const p = pokerData();
  const spots = p ? Object.entries(p.spots).map(([how, rows]) => card(`Costliest by ${esc(how.toLowerCase())}`, rows.slice(0, 5).map(r => `<div class="row"><span class="grow">${esc(r.name)} <span class="muted">${esc(plural(r.count, 'hand'))}${r.few ? ', few' : ''}</span></span><span>${r.lost.toFixed(1)} bb</span></div>`).join('') || empty('Grade some hands in Poker Review first.'))).join('') : '';
  const log = list('study').sort((a, b) => b.date.localeCompare(a.date));
  const weekMin = log.filter(l => l.date > iso(addDays(new Date(), -7))).reduce((s, l) => s + l.min, 0);
  // the open button only works on the laptop
  const review = card('Poker Review', `${phone.matches ? '' : '<a class="btn" href="pokerreview:open">Open Poker Review</a> '}<label class="btn">Load summary<input type="file" accept=".json" data-file="poker" hidden></label>
      ${phone.matches ? '' : '<p class="muted">The open button works on the laptop after the one-time setup.</p>'}${p ? `<p>${esc(plural(p.graded, 'graded hand'))} · ${esc(plural(p.mistakes, 'mistake'))}<br><span class="muted">Summary made ${esc(p.made)}${p.lastSession ? ' · last hand played ' + esc(p.lastSession) : ''}</span></p>` : ''}`);
  return `<div class="grid">${parts('poker', {
    Drills: `${drillCard()}
    ${p && p.worst.length ? card('Mistakes to revisit', p.worst.map(m => `<div class="row"><span class="grow">${cards(m.hero)} <span class="muted">${esc(m.pos)} · ${esc(m.street)} · ${esc(m.date)}</span></span><span>${m.lost.toFixed(1)} bb</span></div>`).join('')) : ''}
    ${spots}`,
    // with no bankroll yet, the card goes after your own figures
    Results: (p && p.bankroll ? [reviewCard(), sessionCards()] : [sessionCards(), reviewCard()]).join(''),
    Study: `${card('Study log', `<div class="big">${weekMin} min</div>${empty('In the last 7 days.')}${log.slice(0, 8).map(l => `<div class="row"><span class="muted">${nice(l.date)}</span><span class="grow">${l.min} min · ${esc(l.note)}</span><button class="icon" data-del="${l.key}" aria-label="Delete entry">${ic('close')}</button></div>`).join('')}
      <form data-form="study"><input type="number" name="min" min="1" required placeholder="min"><input type="text" name="note" placeholder="What you studied"><button class="primary">Log</button></form>`)}
    ${focusCard('poker')}${card('Study tools', links('poker'))}${review}`
  })}</div>`;
}

// ---- Today ----
function daysUntil(date) { return Math.round((fromIso(date) - fromIso(today())) / 86400000); }
function nextUp() {
  const all = tasks().filter(t => !t.done).sort((a, b) => a.due.localeCompare(b.due)), open = all.slice(0, 3);
  if (!open.length) return '';
  const late = t => t.due < today(), more = all.filter(late).length - open.filter(late).length;
  return card('Due next', open.map(t => {
    const n = daysUntil(t.due);
    return `<div class="row"><span class="count ${n <= 3 ? 'soon' : ''}">${Math.abs(n)}<small>${Math.abs(n) === 1 ? 'day' : 'days'}${n < 0 ? ' late' : ''}</small></span>
      ${titleBox(t.minerva ? '' : t.key, t.title, `<span class="title">${esc(shortTitle(t.title))}</span><span class="muted">${nice(t.due)}${t.time ? ' at ' + esc(t.time) : ''}</span>${stepsNote(t)}`)}
      <button class="tick" data-done="${esc(t.key)}" aria-label="Done ${esc(t.title)}">${ic('check')}</button></div>`;
  }).join('') + (more > 0 ? linkRow('school', `${more} more overdue`, '') : ''), 'due');
}
// Today's events, then tomorrow's first timed one, shown once nothing with a time is left today.
function onToday(live) {
  const d = today(), ev = events(d, d), next = iso(addDays(new Date(), 1));
  const first = live && events(next, next).find(e => e.time);
  const planned = todayBlocks();
  if (!ev.length && !first && !planned.length) return '';
  return card('On today', ev.map(e => ({ time: e.time, html: eventRow(e, live) })).concat(planned).sort((a, b) => a.time.localeCompare(b.time)).map(x => x.html).join('')
    + (first ? `<p class="muted tomorrow">Tomorrow: ${esc(eventTime(first))} ${esc(shortTitle(first.title))}${first.place ? ', ' + esc(first.place) : ''}${leaveNote(first)}</p>` : '') + planEntry(), 'onday');
}
// Mutes what has ended and labels what is current or next, without redrawing the screen.
function tickEvents() {
  if (today() !== shownDay) return; // the redraw for the new day does it
  widgetsTick();
  const rows = [...document.querySelectorAll('#view .row[data-at]')], now = new Date();
  const states = eventClock(rows.map(r => ({ time: r.dataset.at, end: r.dataset.end, travel: +r.dataset.leave || 0 })), `${pad(now.getHours())}:${pad(now.getMinutes())}`);
  rows.forEach((row, i) => {
    row.classList.toggle('over', states[i].over);
    row.querySelector('.next').textContent = states[i].label;
  });
  const line = document.querySelector('#view .tomorrow');
  if (line) line.hidden = states.some(s => !s.over);
  // the phone's Next card shows the first three still to come
  const next = document.querySelector('#view .nextup .more-events');
  if (!next) return;
  let shown = 0, more = 0;
  document.querySelectorAll('#view .nextup .row.ev').forEach(row => {
    const over = row.classList.contains('over');
    row.hidden = over || shown === 3;
    if (!over) { if (shown < 3) shown++; else more++; }
  });
  next.hidden = !more;
  next.querySelector('.grow').textContent = `${more} more today`;
}
// part: which tab to open on the other screen (phones)
const linkRow = (id, label, detail, part) => `<a class="row area-${id}" href="#${id}"${part ? ` data-goto="${id}|${part}"` : ''}>${ic(id)}<span class="grow">${label}</span><span class="muted">${detail}</span>${ic('right')}</a>`;
const toBuy = () => list('shop').filter(i => i.need && !i.got).length;
// ---- Today on a phone: what is next, then logging, then the rest ----
function dueRow(t) {
  const n = daysUntil(t.due), when = n < 0 ? `${plural(-n, 'day')} late` : n ? `Due in ${plural(n, 'day')}` : 'Due today';
  return `<div class="row">${titleBox(t.minerva ? '' : t.key, t.title, `<span class="title">${esc(shortTitle(t.title))}</span><span class="${n < 0 ? 'late' : 'muted'}">${when}${t.time ? ' at ' + esc(t.time) : ''}</span>${stepsNote(t)}`)}<button class="tick" data-done="${esc(t.key)}" aria-label="Done ${esc(t.title)}">${ic('check')}</button></div>`;
}
function nextCard(day, g) {
  const d = today();
  if (day !== d) return card('Gym', gymRow(g), 'nextup');
  // ended events are hidden by tickEvents, as is anything after the third; timed ones first, so all-day ones never push out a class
  const ev = events(d, d).sort((a, b) => !a.time - !b.time), next = iso(addDays(new Date(), 1)), first = events(next, next).find(e => e.time);
  const all = look.hide.includes('due') ? [] : tasks().filter(t => !t.done).sort((a, b) => a.due.localeCompare(b.due)), open = all.slice(0, 3);
  const late = t => t.due < d, more = all.filter(late).length - open.filter(late).length;
  const rows = ev.map(e => ({ time: e.time, html: eventRow(e, true, ' ev') })).concat(todayBlocks()).sort((a, b) => !a.time - !b.time || a.time.localeCompare(b.time));
  return card('Next', rows.map(x => x.html).join('')
    + (rows.length ? `<a class="row more-events" href="#calendar" hidden><span class="grow"></span>${ic('right')}</a>` : '')
    + (first ? `<p class="muted tomorrow">Tomorrow: ${esc(eventTime(first))} ${esc(shortTitle(first.title))}${first.place ? ', ' + esc(first.place) : ''}${leaveNote(first)}</p>` : '')
    + open.map(dueRow).join('') + (more > 0 ? linkRow('school', `${more} more overdue`, '') : '') + gymRow(g) + planEntry(), 'nextup');
}
function phoneToday(d, day, open) {
  const g = gymDay(day), buy = toBuy(), drills = dueDrills().length;
  return `${dayBar()}${day === d ? summaryLine() : ''}${phoneHero(day)}${weekCard(true)}${day === d ? bestsCard() : ''}${nextCard(day, g)}${todayWrapup(day)}${phoneLog(day)}${todayAims(day)}${todayRevision(day)}${todayHabits(day)}${todayMoney(day)}
    ${open.length || todayLists(day) ? card('Things to do', todayLists(day) + open.slice(0, 4).map(todoRow).join('') + (open.length > 4 ? linkRow('calendar', `${open.length - 4} more`, '') : ''), 'todos') : ''}
    ${nightCard(g)}${alertsCard(day === d && !!g.s)}${todaysMeals()}${day === d ? feedCard() : ''}
    ${card('Also', (buy ? linkRow('food', 'Shopping', buy + ' to buy') : '') + (drills ? linkRow('poker', 'Poker drills', drills + ' due', 'Drills') : '') + linkRow('health', 'Trends and activity', '', 'Trends') + habitsEntry() + aimsEntry(day) + moneyEntry(), 'also')}`;
}
function todayView() {
  const d = today(), day = viewDay(), open = todos().filter(t => !t.done && !(t.repeat && t.due > d)); // a repeat waits for its day
  if (phone.matches) return phoneToday(d, day, open);
  if (widgetsOn()) return widgetToday(d, day, open);
  const on = onToday(day === d); // without that card, the way to the plan is in Also
  return `${dayBar()}${day === d ? summaryLine() : ''}${hero(day)}${weekCard(true)}${day === d ? bestsCard() : ''}${alertsCard()}<div class="board">${trendCard()}${activityCard()}${nextUp()}</div><div class="cols">
    <div>${todaysMeals()}${on}
    ${open.length || todayLists(day) ? card('Things to do', todayLists(day) + open.slice(0, 6).map(todoRow).join(''), 'todos') : ''}${day === d ? feedCard() : ''}
    ${card('Also', linkRow('food', 'Shopping', toBuy() + ' to buy') + linkRow('poker', 'Poker drills', dueDrills().length + ' due', 'Drills') + linkRow('calendar', 'Add a to-do or event', '') + habitsEntry() + aimsEntry(day) + moneyEntry() + (on ? '' : planEntry()), 'also')}</div>
    <div>${todayWrapup(day)}${card('Health', checklist(day), 'day')}${todayAims(day)}${todayRevision(day)}${todayHabits(day)}${todayMoney(day)}</div>
    <div>${gymCards(day)}</div></div>`;
}
function moreView() {
  const s = score(7);
  return `<div class="grid">${card('Everything else', linkRow('health', 'Health', s === null ? 'No entries yet' : s + '% this week')
    + linkRow('food', 'Food', toBuy() + ' to buy') + (typeof moneyShort === 'function' ? linkRow('money', 'Money', moneyShort()) : '') + linkRow('poker', 'Poker study', plural(dueDrills().length, 'drill') + ' due', 'Drills')
    + linkRow('settings', 'Settings', auth() ? 'Sync on' : 'Sync off'))}</div>`;
}

// ---- Settings ----
function settingsView() {
  const c = config(), a = auth();
  return `<div class="grid">${parts('settings', {
    Look: lookCard() + (typeof keysCard === 'function' ? keysCard() : ''),
    Targets: `${card('Daily targets', METRICS.map(metric).map(m => `<div class="row"><span class="grow">${m.name}</span>${m.check ? '' : `<input type="number" min="0" step="any" data-target="${m.id}" value="${m.target}" aria-label="${m.name} target"> ${m.unit}`}<button class="tick ${m.on ? 'on' : ''}" data-toggle="${m.id}" aria-pressed="${m.on}" aria-label="Track ${m.name}">${m.on ? 'On' : 'Off'}</button></div>`).join(''))}
    ${card('Jump block', `<form data-form="start"><label>Week 1 starts <input type="date" name="start" required value="${esc(get('cfg|start', ''))}"></label><button class="primary">Save</button></form>`)}
    ${remindCard()}${typeof leaveCard === 'function' ? leaveCard() : ''}`,
    Data: `${card('Sync between iPhone and laptop', `${a ? `<p>Signed in as ${esc(a.email)}.</p><div class="btns"><button class="primary" data-sync="1">Sync now</button><button data-signout="1">Sign out</button></div>`
      : `<p class="muted">Follow SETUP.md, then fill these in on each device.</p><form data-form="signin"><input type="url" name="url" required placeholder="Supabase project URL" value="${esc(c.url)}"><input type="text" name="key" required placeholder="Publishable (anon) key" value="${esc(c.key)}"><input type="email" name="email" required placeholder="Email" autocomplete="username"><input type="password" name="password" required placeholder="Password" autocomplete="current-password"><button class="primary">Sign in and sync</button></form>`}`)}
    ${minervaCard()}${calendarsCard()}${connectCard()}
    ${card('Backup', `<p class="muted">Everything in one file, including gym logs.</p><div class="btns"><button data-backup="1">Save backup</button><label class="btn">Load private gym settings<input type="file" accept=".json" data-file="private" hidden></label><label class="btn">Restore dashboard backup<input type="file" accept=".json" data-file="backup" hidden></label><label class="btn">Import old jump tracker backup<input type="file" accept=".json" data-file="gym" hidden></label></div><p class="muted">Last backup: ${esc(localStorage.getItem('life:lastBackup') || 'never')}</p>`)}
    ${badgeCard()}`
  })}</div>`;
}

// Half-typed forms are kept on this device (never passwords), so leaving the app loses nothing.
const DRAFTS = 'life:drafts';
const draftKey = f => `${f.dataset.form}|${f.dataset.group || ''}|`;
// these two belong to the day on screen: the day is noted with them, and another day drops them
const DRAFT_DAY = { 'event||date': () => calDay, 'weight||kg': () => viewDay() };
function restoreDrafts() {
  const drafts = readJSON(DRAFTS, {});
  Object.entries(DRAFT_DAY).forEach(([key, day]) => {
    if (!(key in drafts) || drafts[key + '@'] === day()) return;
    delete drafts[key]; delete drafts[key + '@'];
    localStorage.setItem(DRAFTS, JSON.stringify(drafts));
  });
  document.querySelectorAll('#view form[data-form]').forEach(f => [...f.elements].forEach(el => {
    const v = el.name && drafts[draftKey(f) + el.name];
    if (v !== undefined && v !== '' && el.type !== 'password') el.value = v;
  }));
}
function dropDrafts(f) {
  const drafts = readJSON(DRAFTS, {});
  Object.keys(drafts).filter(k => k.startsWith(draftKey(f))).forEach(k => delete drafts[k]);
  localStorage.setItem(DRAFTS, JSON.stringify(drafts));
}
document.addEventListener('input', e => {
  const el = e.target, d = el.dataset, f = el.closest('form[data-form]');
  if (f && el.name && el.type !== 'password') {
    const key = draftKey(f) + el.name;
    localStorage.setItem(DRAFTS, JSON.stringify({ ...readJSON(DRAFTS, {}), [key]: el.value, ...(DRAFT_DAY[key] && { [key + '@']: DRAFT_DAY[key]() }) }));
  } else if (el.value !== '') { // number boxes save as you type, not only when you tap elsewhere
    if (d.set) set(d.set, Math.max(0, +el.value || 0));
    else if (d.target) set('cfg|' + d.target, { ...get('cfg|' + d.target, {}), target: Math.max(0, +el.value || 0) });
  }
});

const VIEWS = { more: moreView, today: todayView, health: healthView, food: foodView, school: schoolView, calendar: calendarView, poker: pokerView, settings: settingsView, money: () => (typeof moneyView === 'function' ? moneyView() : '') };
// On a phone the less-used forms fold behind a labelled row. A half-filled one stays open.
const phone = matchMedia('(max-width:799px)');
const FOLDS = { school: 'Add a deadline', event: 'Add an event', todo: 'Add a to-do', study: 'Log study time', link: 'Add a link', meal: 'Add a new meal', habit: 'Add a habit', cl: 'Add a list', exam: 'Add an exam' };
function foldForms() {
  if (!phone.matches) return;
  document.querySelectorAll('#view form[data-form]').forEach(f => {
    const label = FOLDS[f.dataset.form];
    if (!label) return;
    const fold = document.createElement('details');
    fold.className = 'fold';
    fold.innerHTML = `<summary>${label}</summary>`;
    fold.open = [...f.querySelectorAll('input:not([type=date]):not([type=time])')].some(el => el.value);
    f.replaceWith(fold);
    fold.append(f);
  });
}
phone.addEventListener('change', () => render());
const typing = () => !!document.activeElement && document.activeElement.matches('input,textarea,select');
// A redraw you did not ask for (sync, new day): opened help panels and pasted text stay as they were.
function refresh() {
  const open = [...document.querySelectorAll('#view details[open]:not(.fold) > summary')].map(s => s.textContent);
  const pasted = [...document.querySelectorAll('#view textarea[id]')].filter(t => t.value).map(t => [t.id, t.value]);
  render();
  document.querySelectorAll('#view details:not(.fold) > summary').forEach(s => { if (open.includes(s.textContent)) s.parentElement.open = true; });
  pasted.forEach(([id, value]) => { const box = document.getElementById(id); if (box) box.value = value; });
}
// A redraw after typing in a box. "change" fires between pressing and releasing whatever is tapped next, so
// redrawing at once would swallow that click: wait until it has been delivered, then put focus back.
let pointerIsDown = false;
document.addEventListener('pointerdown', () => { pointerIsDown = true; }, true);
['pointerup', 'pointercancel'].forEach(type => document.addEventListener(type, () => { pointerIsDown = false; }, true));
// how to find the same control again after a redraw
function sameControl(el) {
  if (!el || !el.closest('#view')) return '';
  const data = [...el.attributes].filter(a => a.name.startsWith('data-') && a.name !== 'data-auto').map(a => `[${a.name}="${CSS.escape(a.value)}"]`).join('');
  if (data) return '#view ' + el.tagName + data;
  const f = el.closest('form[data-form]');
  return f && el.name ? `#view form[data-form="${f.dataset.form}"] [name="${el.name}"]` : '';
}
function redrawLater() {
  const draw = () => {
    const again = sameControl(document.activeElement);
    render();
    const el = again && document.querySelector(again);
    if (el) el.focus({ preventScroll: true });
  };
  if (!pointerIsDown) return void setTimeout(draw);
  const released = () => {
    document.removeEventListener('pointerup', released); document.removeEventListener('pointercancel', released);
    setTimeout(draw, 50); // the click follows the release
  };
  document.addEventListener('pointerup', released); document.addEventListener('pointercancel', released);
}
// Sideways chips and scrolling lists, named by their card so a redraw can find them again.
const scrollers = () => [...document.querySelectorAll('#view .chips, #view .scroll')].map(el => {
  const group = el.closest('.group'), mine = group ? [...group.querySelectorAll('.chips, .scroll')] : [el];
  return { el, name: `${group ? group.querySelector('h2').textContent : ''}|${mine.indexOf(el)}` };
});
let shownDay = today();
function render() {
  // left open past midnight: a calendar still on "today" moves with it
  if (shownDay !== today() && calDay === shownDay) { calDay = today(); calMonth = calDay.slice(0, 7); }
  shownDay = today();
  autoWorkout();
  if (tab !== 'gym' && !VIEWS[tab]) tab = 'today';
  const current = PHONE_TABS.includes(tab) ? tab : 'more';
  const late = tasks().filter(t => !t.done && t.due < today()).length;
  const buttons = TABS.concat([['more', '', 'More']]).map(([id, , name]) => {
    const phone = PHONE_TABS.includes(id), cls = phone ? '' : id === 'more' ? 'more' : 'side';
    // on a phone "More" stands in for the screens behind it; on a laptop each has its own entry
    const here = id === 'more' ? current === 'more' : id === tab;
    return `<button class="${cls}" data-tab="${id}" ${here ? 'aria-current="page"' : ''}>${ic(id)}${name}${id === 'school' && late ? `<b class="badge" aria-label="${late} overdue">${late}</b>` : ''}</button>`;
  });
  // quick add: floats at the bottom right on a phone, at the end of the bar on a laptop
  buttons.push(`<button class="navadd" data-openquick="1" aria-label="Quick add">${ic('plus')}</button>`);
  $('#nav').innerHTML = buttons.join('');
  if (tab === 'today') $('#title').innerHTML = `Today <span>${fromIso(today()).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })}</span>`;
  else $('#title').textContent = tab === 'more' ? 'More' : TABS.find(t => t[0] === tab)[2];
  // laptop only: swap between the two designs of this screen
  const swap = $('#designbtn');
  if (swap) { // an older index.html, half-way through an update, has no button
    swap.hidden = tab !== 'today' || phone.matches;
    if (swap.hidden) delete swap.dataset.look; // so Settings finds its own button
    else swap.dataset.look = `design:${widgetsOn() ? 'classic' : 'widgets'}`;
    swap.textContent = widgetsOn() ? 'Classic design' : 'Widgets design';
  }
  $('#gym').hidden = tab !== 'gym';
  $('#view').hidden = tab === 'gym';
  const kept = $('#view').dataset.tab === tab && new Map(scrollers().map(s => [s.name, [s.el.scrollLeft, s.el.scrollTop]]));
  $('#view').dataset.tab = tab;
  if (tab !== 'gym') {
    $('#view').innerHTML = VIEWS[tab](); restoreDrafts();
    if (typeof moneyReady === 'function') moneyReady();
    if (typeof typeReady === 'function') typeReady();
    // words brought back into the meal form need their figures again (typed ones stay)
    document.querySelectorAll('#view form[data-form=meal]').forEach(f => { if (f.elements.name.value || f.elements.items.value) autofill(f); });
    foldForms(); tickEvents();
    if (tab === 'today' && widgetsOn()) widgetsReady();
    if (kept) scrollers().forEach(s => { if (kept.has(s.name)) [s.el.scrollLeft, s.el.scrollTop] = kept.get(s.name); });
  }
  else showCurrentWeek();
  celebrate();
  updateBadge();
}
function flushGym() { const w = gym(); if (w) w.gymFlush(); }
let gymShown = '';
function showCurrentWeek() {
  const w = gym(), week = programmeWeek(get('cfg|start'), today());
  if (!w || week < 1 || week > 24 || week === null || gymShown === today()) return;
  gymShown = today(); w.gymOpen(week, DOW[new Date().getDay()]);
}
// The header message. Sync, save, offline and failure texts stay; a brief one (anything else) gives way
// to the last of those after a few seconds, or on another screen.
let lasting = '', briefTimer = null;
function status(t, brief) {
  clearTimeout(briefTimer); briefTimer = null;
  if (brief) briefTimer = setTimeout(endBrief, 6000); else lasting = t;
  $('#status').textContent = t;
}
function endBrief() { if (briefTimer) status(lasting); }
// a reload of our own brings the tracker back to the week and day it was showing
let gymPlace = null;
function reloadGym() {
  const w = gym();
  gymPlace = gymPlace || (w && w.gymWhere && w.gymWhere()); // two reloads in a row: the first one knew the place
  $('#gym').contentWindow.location.reload();
}

// ---- Sync scheduling ----
// Sends a second after any change, when leaving the app, and checks for the other device's changes
// every 30 seconds while open. A change made while a sync is running gets its own run afterwards.
let timer = null, running = false, again = false;
function schedule(ms) { clearTimeout(timer); timer = setTimeout(doSync, ms); }
onChange = () => { updateBadge(); status(auth() ? 'Saved. Syncing soon' : 'Saved on this device'); schedule(1000); };
async function doSync() {
  clearTimeout(timer); timer = null;
  if (!auth()) return;
  if (!navigator.onLine) return status('Offline. Will sync later.');
  if (running) { again = true; return; }
  running = true;
  try {
    const r = await sync(), arrived = takeInbox();
    status('Synced ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
    if (r.gymChanged) reloadGym();
    if ((r.pulled || r.gymChanged || arrived) && !typing()) refresh();
  } catch (e) {
    status('Sync failed: ' + e.message);
    schedule(15000);
  } finally {
    running = false;
    if (again) { again = false; schedule(300); }
  }
}
setInterval(() => {
  if (document.visibilityState !== 'visible') return;
  if (today() !== shownDay && !typing()) refresh(); // left open past midnight: the buttons must mean the new day
  tickEvents();
  if (typeof eveningTick === 'function') eveningTick();
  if (typeof planTick === 'function') planTick();
  if (gymReloadDue && !trackerBusy()) { gymReloadDue = false; reloadGym(); }
  if (!running) doSync();
}, 30000);
window.addEventListener('pagehide', () => { if (timer) doSync(); });

// ---- Events ----
async function saveFile(name, text, type = 'application/json') {
  const file = new File([text], name, { type });
  if (navigator.canShare && /iPhone|iPad/.test(navigator.userAgent) && navigator.canShare({ files: [file] })) return navigator.share({ files: [file] });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

document.addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.tab) { location.hash = d.tab; return; }
  if (d.month) { const m = fromIso(calMonth + '-01'); calMonth = iso(new Date(m.getFullYear(), m.getMonth() + +d.month, 1)).slice(0, 7); }
  else if (d.day && !d.mood && !d.wrapmove) { calDay = d.day; calMonth = d.day.slice(0, 7); redrawKeeping(); return; }
  else if (d.calview) { setCalView(d.calview); redrawKeeping(); return; }
  else if (d.calweek) { calDay = iso(addDays(fromIso(calDay), 7 * d.calweek)); calMonth = calDay.slice(0, 7); redrawKeeping(); return; }
  else if (d.cleardone) todos().filter(t => t.done).forEach(t => set(t.key, null));
  else if (d.check) set(d.check, get(d.check, 0) ? 0 : 1);
  else if (d.restday) set('rest|' + d.restday, resting(d.restday) ? null : true);
  else if (d.add) set(d.add, get(d.add, 0) + +d.n);
  else if (d.got) set(d.got, { ...get(d.got), got: !get(d.got).got });
  else if (d.usual) set(d.usual, { ...get(d.usual), usual: !get(d.usual).usual });
  else if (d.need) set(d.need, { ...get(d.need), need: true, got: false });
  else if (d.unneed) set(d.unneed, get(d.unneed).usual ? { ...get(d.unneed), need: false, got: false } : null);
  else if (d.clearbought) list('shop').filter(i => i.need && i.got).forEach(i => set(i.key, i.usual ? { ...get(i.key), need: false, got: false } : null));
  else if (d.done) {
    const item = get(d.done);
    if (d.done.startsWith('mdone|')) set(d.done, item ? null : { done: true });
    else if (item.repeat && !item.done) { // ticking a repeat moves it on instead of finishing it
      const due = nextDue(item.due, item.repeat);
      offerUndo(`Done. Back ${nice(due)}`);
      set(d.done, { ...item, due });
    } else set(d.done, { ...item, done: !item.done });
  }
  else if (d.del) {
    set(d.del, null);
    if (d.del.startsWith('school|') && get('steps|' + d.del)) set('steps|' + d.del, null); // Undo brings both back
  }
  else if (d.nightopen) nightOpen = !nightOpen;
  else if (d.night) { const w = gym(); w.gymToggleNight(programmeWeek(get('cfg|start'), viewDay()), DOW[fromIso(viewDay()).getDay()], d.night); captureGym(); onChange(); }
  else if (d.opengym) { gymShown = today(); gym().gymOpen(+d.gymweek || programmeWeek(get('cfg|start'), viewDay()), d.opengym); location.hash = 'gym'; return; }
  else if (d.opt) {
    picked = +d.opt;
    const k = 'card|' + drillKey(drill), old = get(k, { box: 0 }), grade = drill.opts[picked][1];
    const box = grade === 'best' ? Math.min(5, old.box + 1) : grade === 'ok' ? Math.max(1, old.box) : 0;
    set(k, { box, due: Date.now() + GAPS_MIN[box] * 60000, answer: drill.opts[picked][0], grade, at: Date.now() });
  }
  else if (d.next) { drill = null; picked = null; }
  else if (d.toggle) set('cfg|' + d.toggle, { ...get('cfg|' + d.toggle, {}), on: !metric(METRICS.find(m => m.id === d.toggle)).on });
  else if (d.sync) { checked = null; status('Syncing…'); await doSync(); return; }
  else if (d.signout) localStorage.removeItem(AUTH_KEY);
  else if (d.backup) {
    captureGym();
    try {
      await saveFile(`life-backup-${today()}.json`, JSON.stringify({ app: 'life', db }));
      localStorage.setItem('life:lastBackup', nice(today()));
      localStorage.setItem('life:lastBackupAt', today());
    } catch (err) { status('Backup cancelled', true); }
  }
  else return;
  render();
});

document.addEventListener('change', async e => {
  const t = e.target, d = t.dataset;
  if (d.viewday) { if (t.value && t.value < '2000') return; pickDay(t.value); }
  else if (d.set) { set(d.set, Math.max(0, +t.value || 0)); return redrawLater(); }
  else if (d.target) { set('cfg|' + d.target, { ...get('cfg|' + d.target, {}), target: Math.max(0, +t.value || 0) }); return redrawLater(); }
  else if (d.file && t.files[0]) {
    const text = await t.files[0].text();
    try {
      if (d.file === 'minerva') {
        status(`Loaded ${plural(saveMinerva(text), 'Minerva item')}`, true);
      } else if (d.file === 'ics') {
        status(`Loaded ${plural(saveCalendarFile(text), 'event')}`, true);
      } else {
        const data = JSON.parse(text);
        if (d.file === 'poker') {
          if (data.app !== 'poker-summary') throw new Error('not a poker summary');
          applyLink(data);
        } else if (d.file === 'private') {
          if (data.app !== 'gym-private') throw new Error('not a private gym settings file');
          set('private|gym', data); reloadGym();
        } else if (d.file === 'gym') {
          const w = gym();
          if (!w) throw new Error('Gym is still loading, try again');
          w.gymCheck(data);
          if (!data.logs) throw new Error('not a jump tracker backup');
          if (!confirm(`This gym backup holds ${plural(Object.keys(data.logs).length, 'logged exercise')}, saved up to week ${data.week || 1}.\nReplace the gym data on this device with it?`)) { t.value = ''; return; }
          captureGym();
          localStorage.setItem(GYM_KEY, JSON.stringify(data));
          captureGym(); reloadGym(); onChange();
        } else {
          const w = gym();
          if (!w) throw new Error('Gym is still loading, try again');
          const records = readBackup(data, w.gymCheck);
          if (!confirm(`This backup holds:\n${backupSummary(records)}\n\nRestore it? Its entries replace matching ones here. Anything else stays.`)) { t.value = ''; return; }
          captureGym();
          // Restored records count as new, so a later sync keeps them instead of the server copy.
          for (const k in records) {
            if (records[k].v === null && get(k) !== null) continue; // a deletion in the file doesn't remove what is here
            db[k] = { v: records[k].v, u: stampFor(k) };
          }
          persist(); applyGym(); reloadGym(); onChange();
        }
        status('Loaded', true);
      }
    } catch (err) { status('Could not load that file: ' + err.message); }
  } else return;
  render();
});

document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, v = Object.fromEntries(new FormData(f)), kind = f.dataset.form;
  if (f.dataset.barcodeform) return; // foods.js looks it up; a redraw now would drop the keyboard
  if (kind === 'habit' || kind === 'habitedit') return habitSubmit(f, v); // habits.js
  if (kind === 'type') return; // type.js has its own listener
  if (kind === 'spend' || kind === 'spendedit' || kind === 'budget') return moneySubmit(f, v); // money.js
  if (kind === 'note') return typeof keepNote === 'function' && keepNote(); // evening.js: Enter saves, with no redraw
  if (kind === 'block') return planSubmit(f, v); // plan.js
  if (kind === 'aims') return aimsSubmit(f, v); // aims.js
  if (kind === 'cl' || kind === 'cledit') return clSubmit(f, v); // lists.js
  if (kind === 'walk' || kind === 'leave') return leaveSubmit(f, v); // leave.js
  if (kind === 'exam' || kind === 'topics' || kind === 'topicedit') return reviseSubmit(f, v); // revise.js
  // with no date picked, a day typed at the end of the title is used
  if ((kind === 'todo' || kind === 'school') && !v.due) {
    const typed = readDate(v.title);
    if (typed.date) { v.title = typed.title; v.due = typed.date; }
    else if (kind === 'school') return toast('Add a date, or end the title with a day such as fri.');
  }
  if (kind === 'todo' && v.repeat && !v.due) v.due = today();
  dropDrafts(f);
  if (kind === 'step') { // the box keeps focus, so several can be typed one after another
    set(f.dataset.group, { list: addStep(stepsOf(f.dataset.group), v.step) });
    render();
    const box = document.querySelector('#view form[data-form="step"] input');
    if (box) box.focus({ preventScroll: true });
    return;
  }
  if (kind === 'minerva') {
    set('cfg|minerva', v.url.trim());
    if (!auth()) status('Link saved. It refreshes once sync is set up.', true);
    else await refreshMinerva(true);
  }
  else if (kind === 'apple') {
    set('cfg|apple', [...new Set([...calendarLinks(), ...v.url.split(/\s+/).filter(Boolean)])].join('\n'));
    if (!auth()) status('Link saved. It refreshes once sync is set up.', true);
    else await refreshLinked(true);
  }
  else if (kind === 'weight') set('weight|' + viewDay(), { kg: +v.kg });
  else if (kind === 'start') set('cfg|start', v.start);
  else if (kind === 'shop') {
    addToShop(v.name);
  }
  else if (kind === 'school') set('school|' + newId(), { title: v.title, course: v.course, due: v.due, done: false });
  else if (kind === 'event') set('event|' + newId(), { title: v.title, date: v.date, time: v.time, ...(v.place && v.place.trim() && { place: v.place.trim().slice(0, 120) }) });
  else if (kind === 'todo') set('todo|' + newId(), { title: v.title, due: v.due, done: false, ...(v.repeat && { repeat: v.repeat }) });
  else if (kind === 'study') {
    // quick add has a Uni button; everything else is poker study
    if (e.submitter && e.submitter.value === 'uni') set('uni|' + newId(), { date: today(), min: +v.min });
    else set('study|' + newId(), { date: today(), min: +v.min, note: v.note });
  }
  else if (kind === 'focus') focusStart(v);
  else if (kind === 'module') { if (v.name.trim()) set('module|' + newId(), { name: v.name.trim(), parts: [] }); }
  else if (kind === 'part') addPart(f.dataset.group, v);
  else if (kind === 'sess') addSession(v);
  else if (kind === 'bank') addBank(v);
  else if (kind === 'link') set('link|' + newId(), { group: f.dataset.group, name: v.name, url: v.url });
  else if (kind === 'signin') {
    localStorage.setItem('life:config', JSON.stringify({ url: v.url.trim(), key: v.key.trim() }));
    status('Signing in…');
    try { await signIn(v.email, v.password); await doSync(); } catch (err) { status('Sign in failed: ' + err.message); return; }
  }
  render();
});

// The header countdown opens the timer's card. Its data-goto has already picked the phone's Study group.
let afterShow = null;
// go to a screen (or redraw it), then scroll to something on it
function showScreen(view, then) {
  if (location.hash === '#' + view) { render(); then(); }
  else { afterShow = then; location.hash = view; }
}
const scrollToTimer = () => { const c = document.querySelector('#view .group.focus'); if (c) c.scrollIntoView(); };
$('#focuspill')?.addEventListener('click', () => setTimeout(() => { // after data-goto is saved
  const f = focusState();
  if (!f) return;
  showScreen(f.kind === 'poker' ? 'poker' : 'school', scrollToTimer);
}));
window.addEventListener('hashchange', () => {
  if (!['', 'today', 'health', 'food'].includes(location.hash.slice(1))) pickedDay = null; // other screens always mean today
  const go = () => {
    tab = location.hash.slice(1); endBrief(); render(); window.scrollTo(0, 0);
    if (afterShow) { const then = afterShow; afterShow = null; then(); }
  };
  // a short cross-fade where the browser can do it
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(go).ready.catch(() => {}); // a quick second tap skips the fade
  else go();
});
window.addEventListener('storage', e => {
  if (e.key === GYM_KEY) { if (captureGym()) onChange(); autoWorkout(); }
  // the app open in a second tab: take its changes, or the next save here would wipe them
  if (e.key === DB_KEY && e.newValue && merge(JSON.parse(e.newValue)) && !typing()) refresh();
});
window.addEventListener('online', doSync);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (!typing() || today() !== shownDay) refresh(); doSync().then(() => { refreshMinerva(); refreshLinked(); }); } else { if (captureGym() || timer) doSync(); } });
$('#gym').addEventListener('load', () => {
  const place = gymPlace, w = gym();
  gymPlace = null;
  if (place && place.tab && w) w.gymOpen(place.week, place.tab);
  else gymShown = '';
  captureGym(); if (['today', 'gym', 'health', 'calendar'].includes(tab)) render(); });

// First run: a few starting links, with u = 1 so anything from another device wins.
[['gto', 'poker', 'GTO Wizard', 'https://app.gtowizard.com/'], ['minerva', 'school', 'Minerva', 'https://minerva.leeds.ac.uk/']].forEach(([id, group, name, url]) => {
  if (!db['link|' + id]) db['link|' + id] = { v: { group, name, url }, u: 1 };
});
persist();
// Ask the browser not to clear this app's data when space runs low.
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
toolsStart();
doSync().then(() => { refreshMinerva(); refreshLinked(); });
