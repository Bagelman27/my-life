// Your own habits: a card on Today and on Health, ticked a day at a time. Loaded before widgets.js and app.js.
// Records: habit|<id> { name, goal (times a week, 7 = every day), at, order } and did|<date>|<id> true.
// They do not change targets, the streak or the score.
const HABIT_MAX = 12;
const HABIT_IDEAS = [['Read 10 pages', 7], ['Stretch', 3], ['No phone in bed', 7], ['Tidy room', 2], ['Call home', 1], ['Walk outside', 5]];
let habitEditing = null;

// ids go into the markup, so only letters and digits are shown
const habits = () => list('habit').filter(h => /^[a-z0-9]+$/i.test(h.id) && isText(h.name)).sort((a, b) => a.order - b.order || a.at - b.at);
const goalText = goal => (goal === 7 ? 'Every day' : `${plural(goal, 'time')} a week`);

// One Monday-to-Sunday week. Every day: each rest day lowers the goal by one, and one miss is forgiven.
function habitWeek(h, monday) {
  const dates = Array.from({ length: 7 }, (_, i) => iso(addDays(monday, i)));
  const days = dates.map(d => !!get(`did|${d}|${h.id}`)), count = days.filter(Boolean).length;
  const goal = h.goal === 7 ? Math.max(1, 7 - dates.filter(resting).length) : h.goal;
  return { dates, days, count, goal, met: count >= (h.goal === 7 ? Math.max(1, goal - 1) : goal) };
}
// Weeks in a row that met the goal, up to the week of `date`. A week still going only adds to it.
function habitRun(h, date, now = today()) {
  let monday = mondayOf(fromIso(date)), n = 0;
  if (habitWeek(h, monday).met) n = 1;
  else if (iso(addDays(monday, 6)) < now) return 0;
  while (n < 520 && habitWeek(h, monday = addDays(monday, -7)).met) n++;
  return n;
}
function habitText(h, date, now = today()) {
  const w = habitWeek(h, mondayOf(fromIso(date))), run = habitRun(h, date, now);
  return (h.goal < 7 && w.met ? 'Done for the week' : `${Math.min(w.count, w.goal)} of ${w.goal} this week`) + (run >= 2 ? `, ${run} weeks running` : '');
}

// ---- Today ----
function habitsCard(date) {
  const all = habits();
  if (!all.length) return '';
  return card('Habits', all.map(h => {
    const w = habitWeek(h, mondayOf(fromIso(date))), done = w.days[w.dates.indexOf(date)], name = esc(h.name);
    return `<div class="row habit"><span class="grow">${name}<br><span class="muted">${habitText(h, date)}</span><span class="habitdots" aria-hidden="true">${w.dates.map((d, i) => `<i class="${w.days[i] ? 'on' : ''} ${d === date ? 'now' : ''}"></i>`).join('')}</span></span><button type="button" class="tick ${done ? 'on' : ''}" data-did="did|${date}|${h.id}" aria-pressed="${done}" aria-label="${name}, ${done ? 'done' : 'not done'}">${ic('check')}</button></div>`;
  }).join(''), 'habits');
}
// the one way in from Today until there is a habit
const habitsLink = () => (habits().length ? '' : linkRow('health', 'Your own habits', '', 'Habits'));

// ---- Health ----
const goalSelect = goal => `<select name="goal" aria-label="Times a week">${[7, 1, 2, 3, 4, 5, 6].map(n => `<option value="${n}" ${n === goal ? 'selected' : ''}>${goalText(n)}</option>`).join('')}</select>`;
const nameBox = value => `<input type="text" name="name" required maxlength="40" value="${esc(value)}" placeholder="New habit" aria-label="Habit name" autocomplete="off">`;
function habitsManage() {
  const all = habits(), monday = mondayOf(new Date());
  const rows = all.map((h, i) => {
    const open = habitEditing === h.id, counts = [3, 2, 1, 0].map(back => habitWeek(h, addDays(monday, -7 * back)).count);
    return `<div class="row"><span class="grow">${esc(h.name)}<br><span class="muted">${goalText(h.goal)}. Last 4 weeks: ${counts.join(', ')}</span></span><button type="button" data-habitedit="${h.id}" aria-expanded="${open}" aria-label="Edit ${esc(h.name)}">Edit</button></div>`
      + (open ? `<form data-form="habitedit" data-group="${h.id}">${nameBox(h.name)}${goalSelect(h.goal)}<button class="primary">Save</button><button type="button" data-habitup="${h.id}" ${i ? '' : 'disabled'}>Move up</button><button type="button" data-del="${h.key}" aria-label="Delete ${esc(h.name)}">Delete</button></form>` : '');
  }).join('');
  const ideas = `<p class="muted">Tick things off a day at a time. Start with one of these, or add your own.</p><div class="chips">${HABIT_IDEAS.map(([name], i) => `<button type="button" data-habitidea="${i}">${name}</button>`).join('')}</div>`;
  return card('Habits', (rows || ideas) + (all.length < HABIT_MAX ? `<form data-form="habit">${nameBox('')}${goalSelect(7)}<button class="primary">Add</button></form>` : empty(`${HABIT_MAX} habits is the most.`)), 'habitlist');
}

// ---- Changes ----
// why a name cannot be saved, or nothing. id: the habit being renamed
function habitProblem(name, id) {
  const typed = name.trim().toLowerCase();
  if (!typed) return 'Give the habit a name.';
  if (habits().some(h => h.id !== id && h.name.toLowerCase() === typed)) return 'You already have that habit.';
  return !id && habits().length >= HABIT_MAX ? `${HABIT_MAX} habits is the most.` : '';
}
// id: an existing habit, or none for a new one. Returns the id saved.
function habitSave(name, goal, id) {
  const old = id ? get('habit|' + id) : null, key = id || newId();
  if (id && !old) return null; // removed on the other device meanwhile
  set('habit|' + key, { ...(old || { at: Date.now(), order: Math.max(-1, ...habits().map(h => h.order)) + 1 }), name: name.trim().slice(0, 40), goal: Math.min(7, Math.max(1, Math.round(+goal) || 7)) });
  return key;
}
function habitMoveUp(id) {
  const all = habits(), i = all.findIndex(h => h.id === id);
  if (i < 1) return;
  [all[i - 1], all[i]] = [all[i], all[i - 1]];
  all.forEach((h, order) => { if (h.order !== order) set(h.key, { ...get(h.key), order }); });
}
// redraw, then put focus back on the first of these that can take it
function habitRedraw(...wanted) {
  render();
  const el = wanted.map(s => document.querySelector('#view ' + s)).find(x => x && !x.disabled);
  if (el) el.focus({ preventScroll: true });
}
function habitSubmit(f, v) {
  const id = f.dataset.group, problem = habitProblem(v.name, id);
  if (problem) return status(problem, true); // no redraw, so what was typed stays
  dropDrafts(f);
  habitSave(v.name, v.goal, id);
  habitEditing = null;
  habitRedraw(id ? `[data-habitedit="${id}"]` : 'form[data-form="habit"] [name="name"]');
}
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.did) {
    set(d.did, get(d.did) ? null : true);
    habitRedraw(`[data-did="${d.did}"]`);
  } else if (d.habitedit) {
    const form = document.querySelector('#view form[data-form="habitedit"]');
    if (form) dropDrafts(form); // closing without saving forgets what was typed
    habitEditing = habitEditing === d.habitedit ? null : d.habitedit;
    habitRedraw(`[data-habitedit="${d.habitedit}"]`);
  } else if (d.habitup) {
    habitMoveUp(d.habitup);
    habitRedraw(`[data-habitup="${d.habitup}"]`, `[data-habitedit="${d.habitup}"]`);
  } else if (d.habitidea) {
    const [name, goal] = HABIT_IDEAS[d.habitidea], problem = habitProblem(name);
    if (problem) return status(problem, true);
    habitRedraw(`[data-habitedit="${habitSave(name, goal)}"]`);
  } else if (d.del && d.del.startsWith('habit|')) habitEditing = null; // app.js removes it and redraws
});

// ---- Weekly review ----
// Each habit counts up to its goal. Returns a line for weekReview (find.js), or nothing.
function habitLine(monday, end) {
  const sunday = iso(addDays(fromIso(monday), 6));
  let done = 0, total = 0;
  const short = [];
  habits().forEach(h => {
    const w = habitWeek(h, fromIso(monday)), count = w.days.filter((d, i) => d && w.dates[i] <= end).length;
    if (!count && iso(new Date(h.at)) > sunday) return; // not started yet that week
    done += Math.min(count, w.goal);
    total += w.goal;
    if (!w.met) short.push(h.name);
  });
  return total ? ['Habits', `${done} of ${total} done`, short.length ? `To go: ${short.slice(0, 3).join(', ')}${short.length > 3 ? ` and ${short.length - 3} more` : ''}` : ''] : null;
}

// Self-check, run habitCheck() in the console. Works on a copy and saves nothing.
// 2026-12-28 is a Monday, and its week runs into 2027.
function habitCheck() {
  const real = db, told = onChange, save = persist;
  db = {}; onChange = () => {}; persist = () => {};
  try {
    const made = new Date(2026, 11, 14).getTime();
    set('habit|a', { name: 'Read', goal: 7, at: made, order: 0 });
    set('habit|b', { name: 'Stretch', goal: 3, at: made, order: 1 });
    const [a, b] = habits(), tick = (h, ...dates) => dates.forEach(d => set(`did|${d}|${h.id}`, true));
    const week = (from, n) => Array.from({ length: n }, (_, i) => iso(addDays(fromIso(from), i)));
    const text = (h, d) => habitText(h, d, d);
    tick(a, ...week('2026-12-14', 6), ...week('2026-12-21', 6), ...week('2026-12-28', 4));
    tick(b, '2026-12-27', '2026-12-28', '2026-12-31', '2027-01-03', '2027-01-04');
    // counts and the year end; two weeks of 6 in 7 before it, from the week the habit was made
    const counts = habitWeek(b, fromIso('2026-12-28')).count === 3 && habitWeek(b, fromIso('2026-12-21')).count === 1
      && text(a, '2027-01-01') === '4 of 7 this week, 2 weeks running' && text(b, '2027-01-03') === 'Done for the week';
    // a finished week that missed ends the run; 5 of 7 misses
    const ended = habitRun(a, '2027-01-03', '2027-01-04') === 0 && habitRun(a, '2026-12-27', '2027-01-04') === 2;
    set('rest|2027-01-01', true); set('rest|2027-01-02', true); // goal 5, so the 4 ticked are enough
    const rested = text(a, '2027-01-03') === '4 of 5 this week, 3 weeks running' && habitWeek(b, fromIso('2026-12-28')).goal === 3;
    week('2026-12-28', 7).forEach(d => set('rest|' + d, true));
    const least = habitWeek(a, fromIso('2026-12-28')).goal === 1;
    const names = habitProblem(' read ') !== '' && habitProblem('READ', 'a') === '' && habitProblem('stretch', 'a') !== '' && habitProblem('  ') !== '' && habitProblem('Swim') === '';
    habitMoveUp('b');
    const moved = habits().map(h => h.id).join('') === 'ba';
    const line = habitLine('2026-12-28', '2027-01-03');
    const review = line[1] === '4 of 4 done' && line[2] === '';
    const ok = RECORD_OK.habit, good = { name: 'x', goal: 7, at: 1, order: 0 };
    const valid = ok(good) && !ok({ ...good, name: '' }) && !ok({ ...good, name: 'x'.repeat(41) }) && !ok({ ...good, goal: 8 }) && !ok({ ...good, goal: 1.5 })
      && !ok({ ...good, order: '0' }) && RECORD_OK.did(true) && !RECORD_OK.did(1);
    return counts && ended && rested && least && names && moved && review && valid;
  } finally { db = real; onChange = told; persist = save; }
}
