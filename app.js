// Screens. Data lives in core.js.
const TABS = [['today', '☀️', 'Today'], ['health', '❤️', 'Health'], ['gym', '🏋️', 'Gym'], ['food', '🛒', 'Food'],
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

const metric = m => ({ on: true, ...m, ...get('cfg|' + m.id, {}) });
const metrics = () => METRICS.map(metric).filter(m => m.on);
const dayVal = (date, id) => get(`day|${date}|${id}`, 0);
const met = (m, date) => (m.check ? !!dayVal(date, m.id) : dayVal(date, m.id) >= m.target);
const gym = () => { const w = $('#gym').contentWindow; return w && w.gymToday ? w : null; };
const card = (title, body, cls = '') => `<section class="card ${cls}"><h2>${title}</h2>${body}</section>`;
const empty = t => `<p class="muted">${t}</p>`;

// ---- Health ----
function metricRow(m, date) {
  const v = dayVal(date, m.id);
  if (m.check) return `<div class="row"><span class="grow">${m.name}</span><button class="${v ? 'on' : ''}" data-check="day|${date}|${m.id}" aria-pressed="${!!v}" aria-label="${m.name}">✓</button></div>`;
  const pct = Math.min(100, m.target ? v / m.target * 100 : 0);
  return `<div class="row metric"><div class="grow"><div>${m.name} <span class="${pct >= 100 ? 'done' : 'muted'}">${v || 0} / ${m.target} ${m.unit}</span></div><div class="bar"><i class="${pct >= 100 ? 'full' : ''}" style="width:${pct}%"></i></div></div>
    ${(m.quick || []).map(q => `<button data-add="day|${date}|${m.id}" data-n="${q}">+${q}</button>`).join('')}
    <input type="number" inputmode="decimal" min="0" step="any" data-set="day|${date}|${m.id}" value="${v || ''}" aria-label="${m.name} total" placeholder="total"></div>`;
}
const checklist = date => metrics().map(m => metricRow(m, date)).join('');

function score(days) {
  let hit = 0, all = 0;
  for (let i = 0; i < days; i++) {
    const date = iso(addDays(new Date(), -i));
    if (!Object.keys(db).some(k => k.startsWith(`day|${date}|`))) continue; // only days you logged anything
    metrics().forEach(m => { all++; if (met(m, date)) hit++; });
  }
  return all ? Math.round(hit / all * 100) : null;
}

function chart(points, unit) {
  if (points.length < 2) return empty(points.length ? `${points[0].y} ${unit} on ${nice(points[0].x)}. One more entry draws the line.` : 'Nothing logged yet.');
  const ys = points.map(p => p.y), lo = Math.min(...ys), hi = Math.max(...ys), span = hi - lo || 1;
  const t0 = fromIso(points[0].x), t1 = fromIso(points[points.length - 1].x) - t0 || 1;
  const xy = points.map(p => `${(8 + (fromIso(p.x) - t0) / t1 * 304).toFixed(1)},${(92 - (p.y - lo) / span * 76).toFixed(1)}`);
  return `<svg viewBox="0 0 320 112" role="img" aria-label="Trend from ${points[0].y} to ${ys[ys.length - 1]} ${unit}"><polyline points="${xy.join(' ')}" fill="none" stroke="var(--accent)" stroke-width="3"/>${xy.map(p => `<circle cx="${p.split(',')[0]}" cy="${p.split(',')[1]}" r="3" fill="var(--ink)"/>`).join('')}
    <g fill="var(--muted)" font-size="10"><text x="8" y="10">${hi} ${unit}</text><text x="8" y="108">${lo} ${unit}</text><text x="312" y="108" text-anchor="end">latest ${ys[ys.length - 1]}</text></g></svg>`;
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
  const week = [];
  for (let i = 6; i >= 0; i--) {
    const d = iso(addDays(new Date(), -i)), ms = metrics();
    week.push(`<div class="row"><span class="grow">${nice(d)}</span><span>${ms.filter(m => met(m, d)).length} / ${ms.length}</span></div>`);
  }
  const s = score(7);
  return `<div class="grid">${card('Today', checklist(today()))}
    ${card('Body weight', `${chart(weights, 'kg')}<form data-form="weight"><input type="number" step="0.1" min="20" max="400" name="kg" required placeholder="kg today"><button class="primary">Save weight</button></form>`)}
    ${card('Consistency, last 7 days', `<div class="big">${s === null ? '–' : s + '%'}</div>${empty('Share of targets met on days you logged.')}${week.join('')}`)}
    ${jumpCard()}</div>`;
}

// ---- Gym on the Today screen ----
function gymCards(date) {
  const start = get('cfg|start'), w = gym(), week = programmeWeek(start, date), dow = DOW[fromIso(date).getDay()];
  if (!start) return card('Gym', `<p>Tell me when week 1 of your jump block starts.</p><form data-form="start"><input type="date" name="start" required><button class="primary">Save date</button></form>`);
  if (!w) return card('Gym', empty('Loading your tracker…'));
  if (week < 1) return card('Gym', empty(`Your programme starts ${nice(start)}.`));
  if (week > 24) return card('Gym', empty('The 24 weeks are finished. Change the start date in Settings to run it again.'));
  const s = w.gymToday(week, dow), night = w.gymNight(week, dow);
  const session = s ? card(`Gym · week ${week} · ${esc(s.title)}`, s.list.map(x => `<div class="row"><span class="grow ${x.done ? 'done' : ''}">${x.done ? '✓ ' : ''}${esc(x.name)}</span><span class="muted">${esc(x.rx)}</span></div>`).join('') + `<div class="btns"><button class="primary" data-opengym="${dow}">Log this session</button></div>`)
    : card(`Gym · week ${week}`, empty(dow === 'Wed' && week > 4 ? 'Game day. No gym session.' : 'No gym session today.'));
  return session + card('Nightly routine', night.map(n => `<div class="row"><span class="grow">${esc(n.name)} <span class="muted">${esc(n.rx)}</span></span>${n.skip ? '<span class="muted">skip</span>' : `<button class="${n.done ? 'on' : ''}" data-night="${esc(n.id)}" aria-pressed="${n.done}" aria-label="${esc(n.name)}">✓</button>`}</div>`).join(''));
}

// ---- Food ----
function foodView() {
  const items = list('shop').sort((a, b) => a.got - b.got || a.name.localeCompare(b.name));
  const shown = items.filter(i => i.need);
  const usual = items.filter(i => !i.need && i.usual);
  return `<div class="grid">${card('Shopping list', (shown.map(i => `<div class="row"><button class="${i.got ? 'on' : ''}" data-got="${i.key}" aria-label="Got ${esc(i.name)}">✓</button><span class="grow ${i.got ? 'struck' : ''}">${esc(i.name)}</span><button data-usual="${i.key}" aria-pressed="${!!i.usual}" title="Keep as a regular">${i.usual ? '★' : '☆'}</button><button data-unneed="${i.key}" aria-label="Remove ${esc(i.name)}">✕</button></div>`).join('') || empty('The list is empty.'))
    + `<form data-form="shop"><input type="text" name="name" required maxlength="80" placeholder="Add an item"><button class="primary">Add</button></form>${shown.some(i => i.got) ? '<div class="btns"><button data-clearbought="1">Clear ticked items</button></div>' : ''}`)}
    ${card('Regulars', usual.map(i => `<div class="row"><span class="grow">${esc(i.name)}</span><button data-need="${i.key}">Add to list</button><button data-del="${i.key}" aria-label="Delete ${esc(i.name)}">✕</button></div>`).join('') || empty('Star an item to keep it here after you buy it.'))}</div>`;
}

// ---- School and links ----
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
    status(`Minerva: ${saveMinerva(await fetchMinerva(url))} items`);
    if (!document.activeElement.matches('input,textarea,select')) render();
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
function taskRow(t) {
  const late = !t.done && t.due < today();
  return `<div class="row"><button class="${t.done ? 'on' : ''}" data-done="${t.key}" aria-label="Done ${esc(t.title)}">✓</button><span class="grow ${t.done ? 'struck' : ''}">${esc(t.title)}${t.course ? ` <span class="muted">${esc(t.course)}</span>` : ''}</span><span class="${late ? 'late' : 'muted'}">${late ? 'Overdue ' : ''}${nice(t.due)}${t.time ? ' ' + esc(t.time) : ''}</span>${t.minerva ? '' : `<button data-del="${t.key}" aria-label="Delete ${esc(t.title)}">✕</button>`}</div>`;
}
function links(group) {
  const rows = list('link').filter(l => l.group === group);
  return rows.map(l => `<div class="row"><a class="btn grow" href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener">${esc(l.name)}</a><button data-del="${l.key}" aria-label="Delete ${esc(l.name)}">✕</button></div>`).join('')
    + `<form data-form="link" data-group="${group}"><input type="text" name="name" required placeholder="Name"><input type="url" name="url" required placeholder="https://…"><button>Add link</button></form>`;
}
function schoolView() {
  return `<div class="grid">${card('Assignments and deadlines', (tasks().map(taskRow).join('') || empty('Nothing due.'))
    + '<form data-form="school"><input type="text" name="title" required placeholder="What is due"><input type="text" name="course" placeholder="Module"><input type="date" name="due" required><button class="primary">Add</button></form>')}
    ${minervaCard()}
    ${card('School sites', links('school'))}</div>`;
}

// ---- Calendar ----
function events(from, to) {
  const own = list('event').filter(e => e.date >= from && e.date <= to);
  const imported = get('cal|import', { events: [] }).events.filter(e => e.date >= from && e.date <= to);
  return own.concat(imported).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
}
const eventRow = (e, withDate) => `<div class="row"><span class="muted">${withDate ? nice(e.date) + ' ' : ''}${esc(e.time || 'all day')}</span><span class="grow">${esc(e.title)}</span>${e.key ? `<button data-del="${e.key}" aria-label="Delete ${esc(e.title)}">✕</button>` : ''}</div>`;
let calMonth = today().slice(0, 7), calDay = today();
const todos = () => list('todo').sort((a, b) => a.done - b.done || (a.due || '9999').localeCompare(b.due || '9999'));
function todoRow(t) {
  const late = !t.done && t.due && t.due < today();
  return `<div class="row"><button class="${t.done ? 'on' : ''}" data-done="${t.key}" aria-label="Done ${esc(t.title)}">✓</button><span class="grow ${t.done ? 'struck' : ''}">${esc(t.title)}</span>${t.due ? `<span class="${late ? 'late' : 'muted'}">${late ? 'Overdue ' : ''}${nice(t.due)}</span>` : ''}<button data-del="${t.key}" aria-label="Delete ${esc(t.title)}">✕</button></div>`;
}
// Everything with a date between two days: events, unfinished deadlines and unfinished to-dos.
function dated(from, to) {
  const open = t => !t.done && t.due && t.due >= from && t.due <= to;
  return events(from, to).map(e => ({ date: e.date, kind: 'event', title: e.title }))
    .concat(tasks().filter(open).map(t => ({ date: t.due, kind: 'due', title: t.title })))
    .concat(todos().filter(open).map(t => ({ date: t.due, kind: 'todo', title: t.title })));
}
function monthGrid() {
  const first = fromIso(calMonth + '-01'), start = addDays(first, -((first.getDay() + 6) % 7));
  const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = Math.ceil(((first.getDay() + 6) % 7 + length) / 7) * 7;
  const items = dated(iso(start), iso(addDays(start, cells - 1)));
  let grid = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span class="dow">${d}</span>`).join('');
  for (let i = 0; i < cells; i++) {
    const day = iso(addDays(start, i)), mine = items.filter(x => x.date === day);
    grid += `<button class="cell ${day.startsWith(calMonth) ? '' : 'other'} ${day === today() ? 'now' : ''} ${day === calDay ? 'sel' : ''}" data-day="${day}" aria-pressed="${day === calDay}" aria-label="${nice(day)}, ${mine.length} items">
      <b>${fromIso(day).getDate()}</b>${mine.slice(0, 3).map(x => `<i class="${x.kind}">${esc(x.title)}</i>`).join('')}${mine.length > 3 ? `<small>+${mine.length - 3}</small>` : ''}</button>`;
  }
  return `<div class="monthbar"><button data-month="-1" aria-label="Previous month">‹</button><strong>${first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</strong><button data-month="1" aria-label="Next month">›</button></div>
    <div class="cal">${grid}</div><p class="key"><i class="event"></i> Event <i class="due"></i> Deadline <i class="todo"></i> To-do</p>`;
}
function calendarView() {
  const imp = get('cal|import'), upcoming = tasks().filter(t => !t.done).slice(0, 8);
  const onDay = events(calDay, calDay).map(e => eventRow(e)).join('')
    + tasks().filter(t => t.due === calDay).map(taskRow).join('')
    + todos().filter(t => t.due === calDay).map(todoRow).join('');
  return `<div class="grid">${card('Calendar', monthGrid(), 'wide')}
    ${card(nice(calDay), (onDay || empty('Nothing on this day.'))
      + `<form data-form="event"><input type="text" name="title" required placeholder="New event"><input type="date" name="date" required value="${calDay}"><input type="time" name="time"><button class="primary">Add event</button></form>`)}
    ${card('Deadlines', upcoming.map(taskRow).join('') || empty('No deadlines. Add them under School.'))}
    ${card('Things to do', (todos().map(todoRow).join('') || empty('Nothing to do.'))
      + '<form data-form="todo"><input type="text" name="title" required placeholder="Something to do"><input type="date" name="due" aria-label="Due date, optional"><button class="primary">Add</button></form>'
      + (todos().some(t => t.done) ? '<div class="btns"><button data-cleardone="1">Clear finished</button></div>' : ''))}
    ${card('Load a calendar', `<p class="muted">Load a calendar file (.ics), for example from Apple Calendar or Outlook. Loading a new file replaces the last one.</p>
      <label class="btn">Load calendar file<input type="file" accept=".ics,text/calendar" data-file="ics" hidden></label>
      ${imp ? `<p class="muted">Loaded ${imp.events.length} events on ${nice(imp.at)}.</p>` : ''}`)}</div>`;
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
  if (!pokerData()) return card('Drills', empty('Load your Poker Review summary to practise here.'), 'wide');
  const due = dueDrills();
  if (!drill) drill = due[0] || null;
  if (!drill) return card('Drills', empty('Nothing due. Come back later.'), 'wide');
  return card(`Drill · ${due.length} due`, `<p class="muted">${esc(drill.pos)} · pot ${esc(drill.pot)}bb</p>
    <p class="playing">You ${cards(drill.hero)} &nbsp; Board ${cards(drill.board)}</p>
    ${(drill.action || []).map(a => `<p class="muted">${esc(a[0])}: ${esc(a[1])}</p>`).join('')}<p><strong>${esc(drill.q)}</strong></p>
    ${drill.opts.map((o, i) => `<button class="opt ${picked !== null && (i === picked || o[1] === 'best') ? esc(o[1]) : ''}" data-opt="${i}" ${picked !== null ? 'disabled' : ''}>${esc(o[0])}</button>`).join('')}
    ${picked !== null ? `<p>${esc(drill.why)}</p><p class="muted">${esc(drill.take)}</p><button class="primary" data-next="1">Next drill</button>` : ''}`, 'wide');
}
function pokerView() {
  const p = pokerData();
  const spots = p ? Object.entries(p.spots).map(([how, rows]) => card(`Costliest by ${how.toLowerCase()}`, rows.slice(0, 5).map(r => `<div class="row"><span class="grow">${esc(r.name)} <span class="muted">${r.count} hands${r.few ? ', few' : ''}</span></span><span>${r.lost.toFixed(1)} bb</span></div>`).join('') || empty('Grade some hands in Poker Review first.'))).join('') : '';
  const log = list('study').sort((a, b) => b.date.localeCompare(a.date));
  const weekMin = log.filter(l => l.date > iso(addDays(new Date(), -7))).reduce((s, l) => s + l.min, 0);
  return `<div class="grid">${card('Poker Review', `<a class="btn" href="pokerreview:open">Open Poker Review</a> <label class="btn">Load summary<input type="file" accept=".json" data-file="poker" hidden></label>
      <p class="muted">The open button works on the laptop after the one-time setup.</p>${p ? `<p>${p.graded} graded hands · ${p.mistakes} mistakes<br><span class="muted">Summary made ${esc(p.made)}${p.lastSession ? ' · last hand played ' + esc(p.lastSession) : ''}</span></p>` : ''}`)}
    ${drillCard()}
    ${p && p.worst.length ? card('Mistakes to revisit', p.worst.map(m => `<div class="row"><span class="grow">${cards(m.hero)} <span class="muted">${esc(m.pos)} · ${esc(m.street)} · ${esc(m.date)}</span></span><span>${m.lost.toFixed(1)} bb</span></div>`).join('')) : ''}
    ${spots}
    ${card('Study log', `<div class="big">${weekMin} min</div>${empty('In the last 7 days.')}${log.slice(0, 8).map(l => `<div class="row"><span class="muted">${nice(l.date)}</span><span class="grow">${l.min} min · ${esc(l.note)}</span><button data-del="${l.key}" aria-label="Delete entry">✕</button></div>`).join('')}
      <form data-form="study"><input type="number" name="min" min="1" required placeholder="min"><input type="text" name="note" placeholder="What you studied"><button class="primary">Log</button></form>`)}
    ${card('Study tools', links('poker'))}</div>`;
}

// ---- Today ----
function todayView() {
  const d = today(), due = tasks().filter(t => !t.done && t.due <= iso(addDays(new Date(), 7)));
  const ev = events(d, d), buy = list('shop').filter(i => i.need && !i.got).length, drills = dueDrills().length;
  return `<div class="grid">${card('Health', checklist(d))}${gymCards(d)}
    ${card('Today in your calendar', ev.map(e => eventRow(e)).join('') || empty('Nothing today.'))}
    ${card('School, next 7 days', due.map(taskRow).join('') || empty('Nothing due.'))}
    ${card('Things to do', todos().filter(t => !t.done).slice(0, 6).map(todoRow).join('') || empty('Nothing to do. Add items under Calendar.'))}
    ${card('Also', `<div class="row"><span class="grow">Shopping items to buy</span><a class="btn" href="#food">${buy}</a></div><div class="row"><span class="grow">Poker drills due</span><a class="btn" href="#poker">${drills}</a></div>`)}</div>`;
}

// ---- Settings ----
function settingsView() {
  const c = config(), a = auth();
  return `<div class="grid">${card('Jump block', `<form data-form="start"><label>Week 1 starts <input type="date" name="start" required value="${esc(get('cfg|start', ''))}"></label><button class="primary">Save</button></form>`)}
    ${card('Daily targets', METRICS.map(metric).map(m => `<div class="row"><span class="grow">${m.name}</span>${m.check ? '' : `<input type="number" min="0" step="any" data-target="${m.id}" value="${m.target}" aria-label="${m.name} target"> ${m.unit}`}<button class="${m.on ? 'on' : ''}" data-toggle="${m.id}" aria-pressed="${m.on}" aria-label="Track ${m.name}">${m.on ? 'On' : 'Off'}</button></div>`).join(''))}
    ${card('Sync between iPhone and laptop', `${a ? `<p>Signed in as ${esc(a.email)}.</p><div class="btns"><button class="primary" data-sync="1">Sync now</button><button data-signout="1">Sign out</button></div>`
      : `<p class="muted">Follow SETUP.md, then fill these in on each device.</p><form data-form="signin"><input type="url" name="url" required placeholder="Supabase project URL" value="${esc(c.url)}"><input type="text" name="key" required placeholder="Publishable (anon) key" value="${esc(c.key)}"><input type="email" name="email" required placeholder="Email" autocomplete="username"><input type="password" name="password" required placeholder="Password" autocomplete="current-password"><button class="primary">Sign in and sync</button></form>`}`)}
    ${card('Backup', `<p class="muted">Everything in one file, including gym logs.</p><div class="btns"><button data-backup="1">Save backup</button><label class="btn">Load private gym settings<input type="file" accept=".json" data-file="private" hidden></label><label class="btn">Restore dashboard backup<input type="file" accept=".json" data-file="backup" hidden></label><label class="btn">Import old jump tracker backup<input type="file" accept=".json" data-file="gym" hidden></label></div><p class="muted">Last backup: ${esc(localStorage.getItem('life:lastBackup') || 'never')}</p>`)}
    ${card('Reminders', empty('Set one or two daily alerts in the iPhone Reminders app, for example 13:00 “Log food and water” and 21:30 “Nightly routine”.'))}</div>`;
}

// Half-typed forms are kept on this device (never passwords), so leaving the app loses nothing.
const DRAFTS = 'life:drafts';
const draftKey = f => `${f.dataset.form}|${f.dataset.group || ''}|`;
function restoreDrafts() {
  const drafts = readJSON(DRAFTS, {});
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
    localStorage.setItem(DRAFTS, JSON.stringify({ ...readJSON(DRAFTS, {}), [draftKey(f) + el.name]: el.value }));
  } else if (el.value !== '') { // number boxes save as you type, not only when you tap elsewhere
    if (d.set) set(d.set, Math.max(0, +el.value || 0));
    else if (d.target) set('cfg|' + d.target, { ...get('cfg|' + d.target, {}), target: Math.max(0, +el.value || 0) });
  }
});

const VIEWS = { today: todayView, health: healthView, food: foodView, school: schoolView, calendar: calendarView, poker: pokerView, settings: settingsView };
function render() {
  if (tab !== 'gym' && !VIEWS[tab]) tab = 'today';
  $('#nav').innerHTML = TABS.map(([id, icon, name]) => `<button data-tab="${id}" ${id === tab ? 'aria-current="page"' : ''}><span>${icon}</span>${name}</button>`).join('');
  $('#title').textContent = tab === 'today' ? nice(today()) : TABS.find(t => t[0] === tab)[2];
  $('#gym').hidden = tab !== 'gym';
  $('#view').hidden = tab === 'gym';
  if (tab !== 'gym') { $('#view').innerHTML = VIEWS[tab](); restoreDrafts(); }
  else showCurrentWeek();
}
function flushGym() { const w = gym(); if (w) w.gymFlush(); }
let gymShown = '';
function showCurrentWeek() {
  const w = gym(), week = programmeWeek(get('cfg|start'), today());
  if (!w || week < 1 || week > 24 || week === null || gymShown === today()) return;
  gymShown = today(); w.gymOpen(week, DOW[new Date().getDay()]);
}
const status = t => { $('#status').textContent = t; };
function reloadGym() { $('#gym').contentWindow.location.reload(); }

// ---- Sync scheduling ----
// Sends a second after any change, when leaving the app, and checks for the other device's changes
// every 30 seconds while open. A change made while a sync is running gets its own run afterwards.
let timer = null, running = false, again = false;
function schedule(ms) { clearTimeout(timer); timer = setTimeout(doSync, ms); }
onChange = () => { status(auth() ? 'Saved. Syncing soon' : 'Saved on this device'); schedule(1000); };
async function doSync() {
  clearTimeout(timer); timer = null;
  if (!auth()) return;
  if (!navigator.onLine) return status('Offline. Will sync later.');
  if (running) { again = true; return; }
  running = true;
  try {
    const r = await sync();
    status('Synced ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }));
    if (r.gymChanged) reloadGym();
    const busy = document.activeElement && document.activeElement.matches('input,textarea,select');
    if ((r.pulled || r.gymChanged) && !busy) render();
  } catch (e) {
    status('Sync failed: ' + e.message);
    schedule(15000);
  } finally {
    running = false;
    if (again) { again = false; schedule(300); }
  }
}
setInterval(() => { if (document.visibilityState === 'visible' && !running) doSync(); }, 30000);
window.addEventListener('pagehide', () => { if (timer) doSync(); });

// ---- Events ----
async function saveFile(name, text) {
  const file = new File([text], name, { type: 'application/json' });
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
  else if (d.day) { calDay = d.day; calMonth = d.day.slice(0, 7); }
  else if (d.cleardone) todos().filter(t => t.done).forEach(t => set(t.key, null));
  else if (d.check) set(d.check, get(d.check, 0) ? 0 : 1);
  else if (d.add) set(d.add, get(d.add, 0) + +d.n);
  else if (d.got) set(d.got, { ...get(d.got), got: !get(d.got).got });
  else if (d.usual) set(d.usual, { ...get(d.usual), usual: !get(d.usual).usual });
  else if (d.need) set(d.need, { ...get(d.need), need: true, got: false });
  else if (d.unneed) set(d.unneed, get(d.unneed).usual ? { ...get(d.unneed), need: false, got: false } : null);
  else if (d.clearbought) list('shop').filter(i => i.need && i.got).forEach(i => set(i.key, i.usual ? { ...get(i.key), need: false, got: false } : null));
  else if (d.done) set(d.done, d.done.startsWith('mdone|') ? (get(d.done) ? null : { done: true }) : { ...get(d.done), done: !get(d.done).done });
  else if (d.del) set(d.del, null);
  else if (d.night) { const w = gym(); w.gymToggleNight(programmeWeek(get('cfg|start'), today()), DOW[new Date().getDay()], d.night); captureGym(); onChange(); }
  else if (d.opengym) { gymShown = today(); gym().gymOpen(programmeWeek(get('cfg|start'), today()), d.opengym); location.hash = 'gym'; return; }
  else if (d.opt) {
    picked = +d.opt;
    const k = 'card|' + drillKey(drill), old = get(k, { box: 0 }), grade = drill.opts[picked][1];
    const box = grade === 'best' ? Math.min(5, old.box + 1) : grade === 'ok' ? Math.max(1, old.box) : 0;
    set(k, { box, due: Date.now() + GAPS_MIN[box] * 60000 });
  }
  else if (d.next) { drill = null; picked = null; }
  else if (d.toggle) set('cfg|' + d.toggle, { ...get('cfg|' + d.toggle, {}), on: !metric(METRICS.find(m => m.id === d.toggle)).on });
  else if (d.sync) { status('Syncing…'); await doSync(); return; }
  else if (d.signout) localStorage.removeItem(AUTH_KEY);
  else if (d.backup) {
    captureGym();
    try {
      await saveFile(`life-backup-${today()}.json`, JSON.stringify({ app: 'life', db }));
      localStorage.setItem('life:lastBackup', nice(today()));
    } catch (err) { status('Backup cancelled'); }
  }
  else return;
  render();
});

document.addEventListener('change', async e => {
  const t = e.target, d = t.dataset;
  if (d.set) set(d.set, Math.max(0, +t.value || 0));
  else if (d.target) set('cfg|' + d.target, { ...get('cfg|' + d.target, {}), target: Math.max(0, +t.value || 0) });
  else if (d.file && t.files[0]) {
    const text = await t.files[0].text();
    try {
      if (d.file === 'minerva') {
        status(`Loaded ${saveMinerva(text)} Minerva items`);
      } else if (d.file === 'ics') {
        const found = parseICS(text, iso(addDays(new Date(), -7)), iso(addDays(new Date(), 200)));
        if (!text.includes('BEGIN:VCALENDAR')) throw new Error('not a calendar file');
        set('cal|import', { at: today(), events: found.slice(0, 1500) });
        status(`Loaded ${found.length} events`);
      } else {
        const data = JSON.parse(text);
        if (d.file === 'poker') {
          if (data.app !== 'poker-summary') throw new Error('not a poker summary');
          set('poker|summary', data); drill = null; picked = null;
        } else if (d.file === 'private') {
          if (data.app !== 'gym-private') throw new Error('not a private gym settings file');
          set('private|gym', data); reloadGym();
        } else if (d.file === 'gym') {
          if (!data.logs) throw new Error('not a jump tracker backup');
          captureGym();
          localStorage.setItem(GYM_KEY, JSON.stringify(data));
          captureGym(); reloadGym(); onChange();
        } else {
          if (data.app !== 'life') throw new Error('not a dashboard backup');
          // Restored records count as new, so a later sync keeps them instead of the server copy.
          for (const k in data.db) db[k] = { v: data.db[k].v, u: Date.now() };
          persist(); applyGym(); reloadGym(); onChange();
        }
        status('Loaded');
      }
    } catch (err) { status('Could not load that file: ' + err.message); }
  } else return;
  render();
});

document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, v = Object.fromEntries(new FormData(f)), kind = f.dataset.form;
  dropDrafts(f);
  if (kind === 'minerva') {
    set('cfg|minerva', v.url.trim());
    if (!auth()) status('Link saved. It refreshes once sync is set up.');
    else await refreshMinerva(true);
  }
  else if (kind === 'weight') set('weight|' + today(), { kg: +v.kg });
  else if (kind === 'start') set('cfg|start', v.start);
  else if (kind === 'shop') {
    const same = list('shop').find(i => i.name.toLowerCase() === v.name.trim().toLowerCase());
    if (same) set(same.key, { ...get(same.key), need: true, got: false });
    else if (v.name.trim()) set('shop|' + newId(), { name: v.name.trim(), need: true, got: false, usual: false });
  }
  else if (kind === 'school') set('school|' + newId(), { title: v.title, course: v.course, due: v.due, done: false });
  else if (kind === 'event') set('event|' + newId(), { title: v.title, date: v.date, time: v.time });
  else if (kind === 'todo') set('todo|' + newId(), { title: v.title, due: v.due, done: false });
  else if (kind === 'study') set('study|' + newId(), { date: today(), min: +v.min, note: v.note });
  else if (kind === 'link') set('link|' + newId(), { group: f.dataset.group, name: v.name, url: v.url });
  else if (kind === 'signin') {
    localStorage.setItem('life:config', JSON.stringify({ url: v.url.trim(), key: v.key.trim() }));
    status('Signing in…');
    try { await signIn(v.email, v.password); await doSync(); } catch (err) { status('Sign in failed: ' + err.message); return; }
  }
  render();
});

window.addEventListener('hashchange', () => { tab = location.hash.slice(1); render(); window.scrollTo(0, 0); });
window.addEventListener('storage', e => { if (e.key === GYM_KEY && captureGym()) onChange(); });
window.addEventListener('online', doSync);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { render(); doSync().then(() => refreshMinerva()); } else { if (captureGym() || timer) doSync(); } });
$('#gym').addEventListener('load', () => { gymShown = ''; captureGym(); if (tab === 'today' || tab === 'gym') render(); });

// First run: a few starting links, with u = 1 so anything from another device wins.
[['gto', 'poker', 'GTO Wizard', 'https://app.gtowizard.com/'], ['minerva', 'school', 'Minerva', 'https://minerva.leeds.ac.uk/']].forEach(([id, group, name, url]) => {
  if (!db['link|' + id]) db['link|' + id] = { v: { group, name, url }, u: 1 };
});
persist();
// Ask the browser not to clear this app's data when space runs low.
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
render();
doSync().then(() => refreshMinerva());
