// Search across everything, and the weekly review. Loaded before app.js, so only the functions here use what is there.

// ---- Search ----
// Only the record kinds named below are read: never private or settings records, or calendar link addresses.
const FIND_GROUPS = ['To-dos', 'Deadlines', 'Events', 'Plan', 'Habits', 'Aims', 'Checklists', 'Revision', 'Meals', 'Meal plan', 'Shopping', 'Spending', 'Links', 'Module grades', 'Study notes', 'Daily notes', 'Poker sessions', 'Uni focus', 'Gym exercises', 'Gym notes'];
const plainText = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// today and later soonest first, then the past latest first, then things with no date
function dateRank(date, now = today()) {
  if (!date) return 1e9;
  const days = Math.round((fromIso(date) - fromIso(now)) / 86400000);
  return days >= 0 ? days : 1e6 - days;
}
// every word must be somewhere in the item; grouped, at most 6 in a group and 30 in all
function findIn(items, query) {
  const words = plainText(query).split(/\s+/).filter(Boolean);
  if (query.trim().length < 2) return [];
  const hits = items.filter(x => { const all = plainText(`${x.title} ${x.detail} ${x.more || ''}`); return words.every(w => all.includes(w)); });
  let left = 30;
  return FIND_GROUPS.map(name => {
    const rows = hits.filter(x => x.group === name).sort((a, b) => dateRank(a.date) - dateRank(b.date)).slice(0, Math.min(6, left));
    left -= rows.length;
    return { name, rows };
  }).filter(g => g.rows.length);
}

// the row on screen that carries this record's key
function rowFor(key) {
  const k = CSS.escape(key);
  const el = document.querySelector(['done', 'edititem', 'del', 'got', 'need', 'eat', 'uneat'].map(a => `#view .row [data-${a}="${k}"], #view .witem [data-${a}="${k}"]`).join());
  return el && el.closest('.row, .witem');
}
function gymExercises() {
  const w = gym();
  if (!w) return [];
  const week = Math.min(24, Math.max(1, programmeWeek(get('cfg|start'), today()) || readJSON(GYM_KEY, {}).week || 1));
  const from = (new Date().getDay() + 6) % 7, days = GYM_DAYS.map((_, i) => GYM_DAYS[(from + i) % 7]), found = new Map();
  // this week first, from today on, so each exercise opens on the next day it comes up
  [week, ...Array.from({ length: 24 }, (_, i) => i + 1)].forEach(n => days.forEach((day, ahead) => {
    const s = w.gymToday(n, day);
    if (s) [...s.list.map(x => x.name), ...(s.skipped || [])].forEach(name => { if (!found.has(name)) found.set(name, { day, ahead, session: s.title }); });
  }));
  return [...found].map(([name, x]) => ({ group: 'Gym exercises', title: name, detail: `${DOW[(GYM_DAYS.indexOf(x.day) + 1) % 7]}: ${x.session}`,
    date: iso(addDays(new Date(), x.ahead)), gym: { week, day: x.day, name } }));
}
function findItems() {
  const items = [], d = today();
  const add = (group, title, detail, date, extra) => items.push({ group, title: title || '', detail: detail || '', date: date || '', ...extra });
  const on = (view, key, more) => ({ view, find: () => rowFor(key), ...more });
  todos().forEach(t => add('To-dos', t.title, [t.due ? nice(t.due) : 'No date', t.done ? 'done' : ''].filter(Boolean).join(', '), t.due, on('calendar', t.key)));
  tasks().forEach(t => add('Deadlines', shortTitle(t.title), [nice(t.due), t.course, t.done ? 'done' : ''].filter(Boolean).join(', '), t.due, on('school', t.key)));

  // one result for each event title: the next one, or else the last
  const byTitle = new Map();
  list('event').concat(get('cal|import', { events: [] }).events).forEach(e => {
    const id = plainText(shortTitle(e.title)), best = byTitle.get(id);
    if (!best || dateRank(e.date) < dateRank(best.date)) byTitle.set(id, e);
  });
  byTitle.forEach(e => add('Events', shortTitle(e.title), [nice(e.date), eventTime(e), e.place].filter(Boolean).join(', '), e.date, {
    view: 'calendar', before: () => { calDay = e.date; calMonth = e.date.slice(0, 7); },
    find: () => (e.key ? rowFor(e.key) : [...document.querySelectorAll('#view .row')].find(r => r.querySelector('.when') && r.querySelector('.grow').textContent.startsWith(shortTitle(e.title))))
  }));

  // one result for each meal name; a saved meal is shown in preference to the day it was eaten
  const meals = new Map();
  list('eaten').sort((a, b) => a.date.localeCompare(b.date)).forEach(m => meals.set(plainText(m.name), { eaten: m }));
  list('meal').forEach(m => meals.set(plainText(m.name), { ...meals.get(plainText(m.name)), saved: m }));
  meals.forEach(({ eaten, saved }) => {
    const m = saved || eaten;
    add('Meals', m.name, eaten ? 'Eaten ' + nice(eaten.date) : 'Saved meal', eaten && eaten.date,
      on('food', m.key, { more: m.items, before: () => pickDay(saved ? null : eaten.date) }));
  });
  list('plan').filter(p => p.date >= d).forEach(p => add('Meal plan', p.name, `${p.slot}, ${nice(p.date)}`, p.date, on('food', p.key, { more: p.items, before: () => { pickDay(null); planDay = p.date; } })));
  list('shop').forEach(i => add('Shopping', i.name, i.need ? (i.got ? 'Ticked' : 'To buy') : 'Regular', '', on('food', i.key)));
  list('link').forEach(l => {
    const view = l.group === 'poker' ? 'poker' : 'school', web = /^https?:\/\//i.test(String(l.url).trim());
    add('Links', l.name, view === 'poker' ? 'Study tools' : 'School sites', '', web ? { href: safeUrl(l.url) } : on(view, l.key, { part: view === 'poker' ? 'Study' : '' }));
  });
  list('module').forEach(m => add('Module grades', m.name, m.parts.map(p => p.n).join(', '), '', on('school', m.key)));
  list('study').forEach(s => add('Study notes', s.note || 'Poker study', `${s.min} min, ${nice(s.date)}`, s.date, on('poker', s.key, { part: 'Study' })));
  list('sess').forEach(s => add('Poker sessions', `${s.stake} session`, `${nice(s.date)}, ${s.hours} h, ${money(s.result)}`, s.date, on('poker', s.key, { part: 'Results' })));
  list('uni').forEach(u => add('Uni focus', 'Uni focus', `${u.min} min, ${nice(u.date)}`, u.date, on('school', u.key)));
  if (typeof habits === 'function') habits().forEach(h => add('Habits', h.name, goalText(h.goal), '', { view: 'health', part: 'Habits', find: () => document.querySelector(`#view [data-habitedit="${h.id}"]`)?.closest('.row') }));
  if (typeof spends === 'function') spends().forEach(r => add('Spending', spendName(r), `${money(r.amount)}, ${nice(r.date)}`, r.date, on('money', r.key, { before: () => { moneyMonth = r.date.slice(0, 7); moneyAll = true; } })));
  // only a snippet is shown; the whole line is searched
  if (typeof notes === 'function') notes().filter(n => n.text).forEach(n => add('Daily notes', n.text.length > 60 ? n.text.slice(0, 59) + '…' : n.text, nice(n.id), n.id, { more: n.text, view: 'today', before: () => pickDay(n.id), find: () => document.querySelector('#view .wrapup') }));
  if (typeof blocks === 'function') blocks().map(blockView).forEach(b => add('Plan', b.title, `${nice(b.date)}, ${b.time}`, b.date, { view: 'calendar', before: () => showDay(b.date), find: () => document.querySelector(`#view [data-block="${b.key}"]`) }));
  if (typeof aimsGet === 'function') [0, 7].forEach(ahead => {
    const monday = aimsStep(aimsMonday(), ahead), r = aimsGet(monday);
    if (r) r.list.forEach(a => add('Aims', a.t, [`Week of ${nice(monday)}`, a.d ? 'done' : ''].filter(Boolean).join(', '), monday, { view: 'today', find: () => aimsOpen(monday) })); // the sheet opens; there is no row to outline
  });
  // the sheet opens; there is no row to outline
  if (typeof clAll === 'function') clAll().forEach(c => add('Checklists', c.name, plural(c.items.length, 'thing'), '', { more: c.items.map(x => x.t).join(' '), view: 'calendar', find: () => clOpen(c.key) }));
  if (typeof exams === 'function') {
    const all = exams(), mine = topics();
    all.forEach(e => {
      add('Revision', e.name, 'Exam ' + nice(e.date), e.date, { view: 'school', find: () => document.querySelector(`#view [data-exam="${e.id}"] .row, #view [data-del="${e.key}"]`) });
      if (e.date >= d) mine.filter(t => t.exam === e.id).forEach(t => add('Revision', t.name, `${e.name}, ${revState(t, e, d).replace(/^./, c => c.toLowerCase())}`, e.date, { view: 'school', find: () => document.querySelector(`#view [data-topicedit="${t.key}"]`)?.closest('.row') }));
    });
  }
  items.push(...gymExercises());
  const start = get('cfg|start');
  Object.keys(db).filter(k => k.startsWith('gym|notes|') && db[k].v !== null).forEach(k => {
    const [week, day] = k.slice(10).split('|'), note = String(JSON.parse(db[k].v));
    if (!note.trim()) return;
    const date = start ? iso(addDays(mondayOf(fromIso(start)), (week - 1) * 7 + GYM_DAYS.indexOf(day))) : '';
    add('Gym notes', note.length > 80 ? note.slice(0, 80) + '…' : note, `Week ${week}, ${DOW[(GYM_DAYS.indexOf(day) + 1) % 7]}`, date, { more: note, gym: { week: +week, day } });
  });
  return items;
}

// an outline for two seconds, with no movement
function reveal(el) {
  if (!el) return;
  const fold = el.closest('details');
  if (fold) fold.open = true;
  el.scrollIntoView({ block: 'center' });
  el.style.outline = '2px solid var(--accent)';
  el.style.outlineOffset = '2px';
  setTimeout(() => { el.style.outline = el.style.outlineOffset = ''; }, 2000);
}
function openResult(r) {
  if (r.gym) {
    const w = gym(), { week, day, name } = r.gym;
    if (w) { gymShown = today(); w.gymOpen(week, day[0].toUpperCase() + day.slice(1)); }
    return showScreen('gym', () => {
      const page = $('#gym').contentDocument;
      reveal(name ? [...page.querySelectorAll('.ex')].find(x => x.querySelector('.exname').textContent === name) : page.querySelector('.notes'));
    });
  }
  if (r.part) localStorage.setItem(PARTS, JSON.stringify({ ...readJSON(PARTS, {}), [r.view]: r.part }));
  if (r.before) r.before();
  showScreen(r.view, () => reveal(r.find()));
}

let searchable = [], shown = [];
const findDialog = document.getElementById('search'), findBox = document.getElementById('findq');
function drawResults() {
  const q = findBox.value, groups = findIn(searchable, q);
  shown = groups.flatMap(g => g.rows);
  let n = 0;
  const row = r => {
    const inside = `<span class="grow">${esc(r.title)}<br><span class="muted">${esc(r.detail)}</span></span>`;
    return r.href ? `<a class="row" href="${esc(r.href)}" target="_blank" rel="noopener" data-result="${n++}">${inside}</a>` : `<button type="button" class="row" data-result="${n++}">${inside}</button>`;
  };
  document.getElementById('findresults').innerHTML = groups.map(g => `<h3 class="when">${g.name}</h3>${g.rows.map(row).join('')}`).join('')
    || (q.trim().length < 2 ? '' : `<p class="muted" role="status">No matches for “${esc(q.trim())}”.</p>`);
}
document.getElementById('findbtn').addEventListener('click', () => {
  searchable = findItems();
  findBox.value = '';
  drawResults();
  findDialog.showModal();
  findBox.focus();
});
findBox.addEventListener('input', drawResults);
findBox.addEventListener('keydown', e => {
  const first = e.key === 'Enter' && document.querySelector('#findresults [data-result]');
  if (first) { e.preventDefault(); first.click(); }
});
findDialog.addEventListener('click', e => {
  if (e.target === findDialog || e.target.closest('[data-closesearch]')) return findDialog.close();
  const t = e.target.closest('[data-result]');
  if (!t) return;
  const r = shown[+t.dataset.result];
  if (r.href) return void setTimeout(() => findDialog.close()); // after the browser has followed the link
  findDialog.close();
  openResult(r);
});

// ---- Weekly review ----
// whether each of that programme week's sessions is done, as the tracker has it
function gymSessions(monday) {
  const w = gym(), week = programmeWeek(get('cfg|start'), monday);
  if (!w || !(week >= 1 && week <= 24)) return [];
  return GYM_DAYS.map(day => w.gymToday(week, day)).filter(s => s && (s.list.length || s.skipped?.length)).map(s => s.list.length > 0 && s.list.every(x => x.done));
}
// The week starting on this Monday, up to `now`: a list of [name, figures, muted extra], only where there is something to say.
function weekReview(monday, now = today(), sessions = gymSessions) {
  const sunday = iso(addDays(fromIso(monday), 6)), end = now < sunday ? now : sunday, lines = [];
  if (end < monday) return lines;
  const days = Math.round((fromIso(end) - fromIso(monday)) / 86400000) + 1;
  const logged = id => points(id, days, 0, fromIso(end));
  const mean = ps => ps.reduce((s, p) => s + p.y, 0) / ps.length;
  const target = id => metric(METRICS.find(m => m.id === id)).target;
  const gymDone = sessions(monday);
  if (gymDone.length) lines.push(['Gym', `${gymDone.filter(Boolean).length} of ${plural(gymDone.length, 'session')} done`]);

  const kcal = logged('calories'), protein = logged('protein');
  if (kcal.length || protein.length) lines.push(['Food', [kcal.length ? `${Math.round(mean(kcal))} of ${target('calories')} kcal` : '',
    protein.length ? `${Math.round(mean(protein))} of ${target('protein')} g protein` : ''].filter(Boolean).join(', ') + ' a day',
    plural(new Set(kcal.concat(protein).map(p => p.x)).size, 'day') + ' logged']);

  const slept = logged('sleep');
  if (slept.length) lines.push(['Sleep', `${mean(slept).toFixed(1)} of ${target('sleep')} h a night`, plural(slept.length, 'night') + ' logged']);

  const uni = list('uni'), poker = list('study'), before = iso(addDays(fromIso(monday), -7)), last = iso(addDays(fromIso(monday), -1));
  const study = (from, to) => [minutesBetween(uni, from, to), minutesBetween(poker, from, to)];
  const words = ([u, p]) => `uni ${u} min, poker ${p} min`, these = study(monday, sunday), those = study(before, last);
  if (these.concat(those).some(Boolean)) lines.push(['Study', words(these), 'Last week: ' + words(those)]);

  // a ticked deadline has no date of its own, so its last change is taken as when it was done
  const done = Object.keys(db).filter(k => {
    const r = db[k];
    if (r.v === null || !((k.startsWith('school|') && r.v.done) || k.startsWith('mdone|'))) return false;
    const day = iso(new Date(r.u));
    return day >= monday && day <= sunday;
  }).length;
  const soon = iso(addDays(fromIso(now), 7)), due = tasks().filter(t => !t.done && t.due >= now && t.due <= soon).length;
  if (done || due) lines.push(['Deadlines', `${done} done this week, ${due} due in the next 7 days`]);
  const aimed = typeof aimsLine === 'function' && aimsLine(monday);
  if (aimed) lines.push(aimed);
  const habit = typeof habitLine === 'function' && habitLine(monday, end);
  if (habit) lines.push(habit);
  const spent = typeof spendLine === 'function' && spendLine(monday, end);
  if (spent) lines.push(spent);
  const revised = typeof reviseLine === 'function' && reviseLine(monday, end);
  if (revised) lines.push(revised);
  const mood = typeof moodLine === 'function' && moodLine(monday, end);
  if (mood) lines.push(mood);
  return lines;
}
// done: with the button that puts it away until next Sunday (the Today screen)
function weekCard(done) {
  const sunday = new Date().getDay() === 0, monday = iso(mondayOf(new Date()));
  if (done && (!sunday || get('cfg|reviewed') === monday)) return '';
  const lines = weekReview(monday);
  if (!lines.length) return '';
  return card(sunday ? 'Your week' : 'Your week so far', lines.map(([name, figures, extra]) => `<div class="row"><span class="grow">${name}<br>${esc(figures)}${extra ? `<br><span class="muted">${esc(extra)}</span>` : ''}</span></div>`).join('')
    + (done ? `<div class="btns"><button class="primary" data-reviewed="${monday}">Done</button></div>` : ''), 'weekcard');
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-reviewed]');
  if (!t) return;
  set('cfg|reviewed', t.dataset.reviewed);
  render();
});
// Self-check, run weekReviewCheck() in the console. Uses made-up records and saves nothing.
// 2026-12-28 is a Monday, and its week runs into 2027.
function weekReviewCheck() {
  const real = db;
  try {
    const at = day => ({ v: { title: 't', due: day, done: true }, u: fromIso(day).getTime() + 3600000 });
    const rec = v => ({ v, u: 1 });
    db = {
      'day|2026-12-27|sleep': rec(1), 'day|2026-12-28|sleep': rec(7), 'day|2027-01-03|sleep': rec(9), 'day|2027-01-04|sleep': rec(1),
      'day|2026-12-28|calories': rec(2000), 'day|2026-12-29|protein': rec(100),
      'uni|a': rec({ date: '2026-12-27', min: 5 }), 'uni|b': rec({ date: '2026-12-28', min: 25 }), 'study|c': rec({ date: '2027-01-03', min: 50 }), 'study|d': rec({ date: '2027-01-04', min: 99 }),
      'school|a': at('2026-12-27'), 'school|b': at('2026-12-28'), 'school|c': at('2027-01-03'), 'school|e': rec({ title: 'e', due: '2027-01-10', done: false })
    };
    const say = (monday, now) => weekReview(monday, now, () => [true, false]).map(l => l.filter(Boolean).join('; ')).join(' | ');
    const full = say('2026-12-28', '2027-01-03'), first = say('2026-12-28', '2026-12-28');
    const target = id => metric(METRICS.find(m => m.id === id)).target;
    return full === `Gym; 1 of 2 sessions done | Food; 2000 of ${target('calories')} kcal, 100 of ${target('protein')} g protein a day; 2 days logged | Sleep; 8.0 of ${target('sleep')} h a night; 2 nights logged | Study; uni 25 min, poker 50 min; Last week: uni 5 min, poker 0 min | Deadlines; 2 done this week, 1 due in the next 7 days`
      && first.includes('Sleep; 7.0') && first.includes('1 night logged') && !first.includes('protein');
  } finally { db = real; }
}
