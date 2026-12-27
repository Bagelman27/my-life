// The evening wrap-up on Today, and "How your days went" on Health. Loaded after money.js.
// Records: note|<date> { mood: 1 to 5 or absent, text, at } and cfg|wrapped, the last day put away. Private: only backups carry them.
const MOODS = ['Rough', 'Meh', 'OK', 'Good', 'Great'];
const NOTE_LENGTH = 280;
let eveningLate = '', eveningSeen = '', daysShown = 5;

// the only place the hour is read, so it can be replaced to try another time of day
function eveningNow() { return new Date(); }

// Which card shows, and for which day. late: after midnight, for a yesterday still without a note.
function eveningWhen(hour, now, viewed) {
  if (viewed !== now) return { mode: 'past', day: viewed };
  if (hour >= 18) return { mode: 'evening', day: now };
  const yesterday = iso(addDays(fromIso(now), -1));
  if (hour < 4 && (!get('note|' + yesterday) || eveningLate === yesterday)) return { mode: 'late', day: yesterday };
  return { mode: '', day: now };
}
// today's and overdue to-dos; repeating ones move themselves, and undated ones have no day to miss
const unfinished = day => todos().filter(t => !t.done && !t.repeat && t.due && t.due <= day);
function saveNote(day, change) {
  const old = get('note|' + day) || { text: '' }, next = { ...old, ...change, at: Date.now() };
  next.text = String(next.text || '').trim().slice(0, NOTE_LENGTH);
  if (!next.mood) delete next.mood;
  if (next.mood === old.mood && next.text === old.text) return;
  set('note|' + day, next.mood || next.text ? next : null);
}
// all of them to the day after, with the app's Undo
function moveUnfinished(rows, to, label) {
  offerUndo(label);
  rows.forEach(t => set(t.key, { ...get(t.key), due: to }));
}

// ---- The card ----
const moodButtons = (day, mood, label) => `<div class="moods" role="group" aria-label="${label}">${MOODS.map((name, i) => `<button type="button" data-mood="${i + 1}" data-day="${day}" aria-pressed="${mood === i + 1}"><b aria-hidden="true">${i + 1}</b><span>${name}</span></button>`).join('')}</div>`;
const noteForm = (day, text) => `<form data-form="note" data-group="${day}"><input type="text" name="text" data-note="${day}" maxlength="${NOTE_LENGTH}" value="${esc(text)}" placeholder="One line about ${day === today() ? 'today' : 'the day'}" aria-label="One line about ${day === today() ? 'today' : nice(day)}" autocomplete="off" enterkeyhint="done"></form>`;
// what is coming the day after `day`, in a few lines
function comingLines(next) {
  const lines = [], first = events(next, next).find(e => e.time);
  if (first) lines.push(`${eventTime(first)} ${shortTitle(first.title)}${first.place ? ', ' + first.place : ''}${typeof leaveText === 'function' ? leaveText(first) : ''}`);
  const session = gymDay(next).s;
  if (resting(next)) lines.push('Rest day');
  else if (session && session.list.length) lines.push('Gym: ' + session.title);
  const due = tasks().filter(t => !t.done && t.due === next);
  if (due.length) lines.push(`Due: ${due.slice(0, 2).map(t => shortTitle(t.title)).join(', ')}${due.length > 2 ? ` and ${due.length - 2} more` : ''}`);
  const count = todos().filter(t => !t.done && t.due === next).length;
  if (count) lines.push(plural(count, 'to-do'));
  return lines.length ? lines : ['Nothing planned'];
}
function wrapCard(date) {
  const { mode, day } = eveningWhen(eveningNow().getHours(), today(), date);
  eveningSeen = `${mode} ${day}`;
  if (!mode) return '';
  if (mode === 'late') eveningLate = day;
  const note = get('note|' + day) || {}, text = note.text || '';
  if (mode === 'past') return card('How was it?', moodButtons(day, note.mood, 'How was it?') + noteForm(day, text), 'wrapup');
  const late = mode === 'late', title = late ? 'Wrap up yesterday' : 'Wrap up the day';
  if (get('cfg|wrapped') === day) return card(title, `<div class="row"><span class="grow">Day wrapped up${note.mood ? ': ' + MOODS[note.mood - 1] : ''}</span><button type="button" data-wrapopen="1">Open</button></div>`, 'wrapup');
  const next = iso(addDays(fromIso(day), 1)), when = late ? 'today' : 'tomorrow', rows = unfinished(day);
  const question = late ? 'How was yesterday?' : 'How was today?';
  return card(title, `<p>${question}</p>${moodButtons(day, note.mood, question)}${noteForm(day, text)}`
    + (rows.length ? `<h3 class="when">Not done yet</h3>`
      + (rows.length > 1 ? `<div class="btns"><button type="button" data-wrapall="${day}">Move all to ${when}</button></div>` : '')
      + rows.slice(0, 5).map(t => `<div class="row"><button type="button" class="tick" data-done="${esc(t.key)}" aria-label="Done ${esc(t.title)}">${ic('check')}</button><span class="grow">${esc(t.title)}<br><span class="${t.due < day ? 'late' : 'muted'}">${t.due < day ? 'Overdue ' : ''}${nice(t.due)}</span></span><button type="button" data-wrapmove="${esc(t.key)}" data-day="${day}" aria-label="Move ${esc(t.title)} to ${when}">${late ? 'Today' : 'Tomorrow'}</button></div>`).join('')
      + (rows.length > 5 ? linkRow('calendar', `${rows.length - 5} more`, '') : '') : '')
    + `<h3 class="when">${late ? 'Today' : 'Tomorrow'}</h3>${comingLines(next).map(line => `<p class="muted">${esc(line)}</p>`).join('')}${typeof planLink === 'function' ? planLink(next, late ? 'Plan today' : 'Plan tomorrow') : ''}`
    + (note.mood && !rows.length ? '<p>All wrapped up</p>' : '')
    + `<div class="btns"><button type="button" class="primary" data-wrapdone="${day}">Done for ${late ? 'yesterday' : 'today'}</button></div>`, 'wrapup');
}
// every half minute (app.js): show or drop the card as the hour passes, but never under someone typing
function eveningTick() {
  if (tab !== 'today' || typing()) return;
  const { mode, day } = eveningWhen(eveningNow().getHours(), today(), viewDay());
  if (`${mode} ${day}` !== eveningSeen) refresh();
}

// ---- Looking back ----
const notes = () => list('note').filter(n => isDay(n.id)).sort((a, b) => b.id.localeCompare(a.id));
// average mood of the rated days from one date to another; days with only words are left out
function moodAverage(from, to) {
  const rated = notes().filter(n => n.id >= from && n.id <= to && n.mood >= 1 && n.mood <= 5);
  return { days: rated.length, mean: rated.length ? rated.reduce((s, n) => s + n.mood, 0) / rated.length : 0 };
}
function daysCard() {
  const all = notes();
  if (!all.length) return '';
  const dates = Array.from({ length: 30 }, (_, i) => iso(addDays(new Date(), i - 29))), { days, mean } = moodAverage(dates[0], dates[29]);
  const said = days ? `Average ${mean.toFixed(1)} over ${plural(days, 'day')}` : 'No days rated in the last 30';
  const bars = dates.map(d => { const mood = (get('note|' + d) || {}).mood; return `<i class="${mood ? 'l' + mood : ''}" title="${nice(d)}: ${mood ? MOODS[mood - 1] : 'not rated'}"></i>`; }).join('');
  return card('How your days went', `<div class="daysrow" role="img" aria-label="Mood over the last 30 days. ${said}">${bars}</div><p class="muted">${said}</p>`
    + all.slice(0, daysShown).map(n => `<div class="row"><button type="button" class="rowedit grow" data-wrapday="${n.id}">${nice(n.id)}${n.mood ? ', ' + MOODS[n.mood - 1] : ''}${n.text ? `<br><span class="muted">${esc(n.text)}</span>` : ''}</button></div>`).join('')
    + (all.length > daysShown ? '<div class="btns"><button type="button" data-wrapmore="1">Show more</button></div>' : ''), 'dayslist');
}

// ---- Changes ----
// what is in the box, if it was typed into: a redraw must not lose it, and not every tap blurs the box first
function keepNote() {
  const el = document.querySelector('#view [data-note]');
  if (!el || readJSON(DRAFTS, {})[`note|${el.dataset.note}|text`] === undefined) return;
  dropDrafts(el.form);
  saveNote(el.dataset.note, { text: el.value });
}
function wrapRedraw(wanted) {
  render();
  const el = document.querySelector('#view ' + wanted);
  if (el) el.focus({ preventScroll: true });
}
// no redraw here: it would swallow the tap that left the box
document.addEventListener('change', e => { if (e.target.dataset.note) keepNote(); });
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.mood) {
    keepNote();
    saveNote(d.day, { mood: (get('note|' + d.day) || {}).mood === +d.mood ? undefined : +d.mood });
    wrapRedraw(`[data-mood="${d.mood}"]`);
  } else if (d.wrapmove) {
    keepNote();
    moveUnfinished([{ key: d.wrapmove }], iso(addDays(fromIso(d.day), 1)), 'To-do moved');
    wrapRedraw('[data-wrapmove]');
  } else if (d.wrapall) {
    keepNote();
    const rows = unfinished(d.wrapall);
    moveUnfinished(rows, iso(addDays(fromIso(d.wrapall), 1)), `${plural(rows.length, 'to-do')} moved`);
    wrapRedraw('[data-wrapdone]');
  } else if (d.wrapdone) {
    keepNote();
    set('cfg|wrapped', d.wrapdone);
    wrapRedraw('[data-wrapopen]');
  } else if (d.wrapopen) {
    set('cfg|wrapped', null);
    wrapRedraw('[data-wrapdone]');
  } else if (d.wrapday) {
    pickDay(d.wrapday);
    location.hash = 'today';
  } else if (d.wrapmore) {
    daysShown += 20;
    render();
  }
});

// ---- Weekly review ----
function moodLine(monday, end) {
  const { days, mean } = moodAverage(monday, end);
  return days ? ['Days', `Average mood ${mean.toFixed(1)} of 5`, `${plural(days, 'day')} rated`] : null;
}

// Self-check, run eveningCheck() in the console. Works on a copy and saves nothing.
// 2026-12-28 is a Monday.
function eveningCheck(now = '2026-12-28') {
  const real = db, told = onChange, save = persist, later = setTimeout, say = toast, draw = render, late = eveningLate;
  db = {}; onChange = () => {}; persist = () => {}; eveningLate = '';
  try {
    const day = n => iso(addDays(fromIso(now), n)), at = (h, m) => { const w = eveningWhen(new Date(2026, 11, 28, h, m).getHours(), now, now); return `${w.mode} ${w.day}`; };
    const times = at(17, 59) === ` ${now}` && at(18, 0) === `evening ${now}` && at(23, 59) === `evening ${now}` && at(0, 30) === `late ${day(-1)}` && at(4, 0) === ` ${now}`
      && eveningWhen(12, now, day(-3)).mode === 'past';
    saveNote(day(-1), { mood: 2 });
    const noted = at(0, 30) === ` ${now}`;
    const todo = (id, due, more) => set('todo|' + id, { title: id, due, done: false, ...more });
    todo('a', now); todo('b', day(-5)); todo('c', day(1)); todo('d', ''); todo('e', now, { done: true }); todo('f', now, { repeat: 'day' });
    const counted = unfinished(now).map(t => t.id).sort().join('') === 'ab';
    let pending, undo;
    setTimeout = f => { pending = f; }; toast = (text, u) => { undo = u; }; render = () => {};
    moveUnfinished(unfinished(now), day(1), 'x');
    pending();
    const moved = get('todo|a').due === day(1) && get('todo|b').due === day(1) && !unfinished(now).length;
    undo();
    const undone = get('todo|a').due === now && get('todo|b').due === day(-5) && get('todo|c').due === day(1);
    const ok = RECORD_OK.note, good = { mood: 3, text: '', at: 1 };
    const valid = ok(good) && ok({ text: 'x', at: 1 }) && [{ mood: 6 }, { mood: 0 }, { mood: 2.5 }, { mood: undefined }, { text: 'x'.repeat(281) }, { at: 'now' }, { text: 5 }].every(bad => !ok({ ...good, ...bad }));
    db = {};
    saveNote(now, { mood: 4 }); saveNote(day(1), { mood: 3 }); saveNote(day(2), { text: 'words only' }); saveNote(day(7), { mood: 1 });
    const mean = moodAverage(now, day(6)), line = moodLine(now, day(6));
    const averages = mean.days === 2 && mean.mean === 3.5 && line.join('; ') === 'Days; Average mood 3.5 of 5; 2 days rated' && moodLine(day(14), day(20)) === null;
    saveNote(day(2), { text: '  ' }); saveNote(now, { text: 'hi' }); saveNote(now, { mood: undefined });
    const half = get('note|' + now).text === 'hi' && !('mood' in get('note|' + now));
    saveNote(now, { text: '' });
    const cleared = half && get('note|' + now) === null && get('note|' + day(2)) === null;
    return times && noted && counted && moved && undone && valid && averages && cleared;
  } finally { db = real; onChange = told; persist = save; setTimeout = later; toast = say; render = draw; eveningLate = late; }
}
