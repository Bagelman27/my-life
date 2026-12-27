// "Type anything": one line, typed or dictated, read into one of the records the other screens already make.
// Loaded after plan.js. No record kinds of its own.
const TYPE_EXAMPLES = ['Spent 4.50 lunch', 'Dentist tue 14:00', 'Buy milk'];
const typeSaid = {}; // what was just saved, for each box: { said, undo }

// ---- Reading ----
const TIME = '(?:(?:[01]?\\d|2[0-3]):[0-5]\\d(?:\\s?[ap]m)?|(?:1[0-2]|0?[1-9])(?:\\.[0-5]\\d)?\\s?[ap]m)';
const HOURS = '\\d+(?:\\.\\d+)?\\s?(?:h|hr|hrs|hours?)(?:\\s?\\d{1,2}\\s?(?:m|mins?|minutes)?)?';
const MONTHS = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DATE = `(?:(\\d{1,2})(?:st|nd|rd|th)?\\s+${MONTHS}|(\\d{1,2})/(\\d{1,2}))`;
const tidy = s => s.replace(/\s+/g, ' ').trim();
const trimJoins = s => tidy(s).replace(/^(?:(?:at|on|by)(?:\s+|$)|[,:\-–]\s*)+/i, '').replace(/(?:(?:^|\s+)(?:at|on|by|from)|\s*[,:\-–])+$/i, '');

// "3 jan" or "3/1" (day first): the next time it comes round, or nothing if there is no such day
function calendarDate(d, month, d2, m2, today_) {
  const day = +(d || d2), m = month ? ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'].indexOf(month.slice(0, 3).toLowerCase()) : m2 - 1;
  const year = +today_.slice(0, 4);
  for (let y = year; y <= year + 4; y++) {
    const date = new Date(y, m, day);
    if (date.getMonth() === m && date.getDate() === day && iso(date) >= today_) return iso(date);
  }
  return '';
}
// a day at the end of some words: { rest, date }, or null
function dayAtEnd(text, today_) {
  const m = text.match(new RegExp(`(?:^|\\s)${DATE}$`, 'i'));
  if (m) {
    const date = calendarDate(m[1], m[2], m[3], m[4], today_);
    return date ? { rest: text.slice(0, m.index).replace(/\s+(on|by|due|for)$/i, ''), date } : null;
  }
  const r = readDate('x ' + text, today_); // the x: readDate wants a word before the day
  return r.date ? { rest: r.title.slice(1).trim(), date: r.date } : null;
}
// and at the start, leaving out "sat", "sun" and "wed", which are words too
function dayAtStart(text, today_) {
  const m = text.match(new RegExp(`^(?:${DATE}|(today|tonight|tomorrow|tmrw|mon|tue|tues|thu|thur|thurs|fri|(?:mon|tues|wednes|thurs|fri|satur|sun)day))(?=\\s|$)`, 'i'));
  if (!m) return null;
  const date = m[5] ? readDate('x ' + m[5], today_).date : calendarDate(m[1], m[2], m[3], m[4], today_);
  return date ? { rest: text.slice(m[0].length).trim(), date } : null;
}
// minutes since midnight
function clockMins(text, half) {
  const m = text.match(/^(\d{1,2})(?:[:.](\d\d))?\s?([ap]m)?$/i), ap = (m[3] || half || '').toLowerCase();
  let h = +m[1];
  if (ap && h <= 12) h = h % 12 + (ap === 'pm' ? 12 : 0);
  return h * 60 + +(m[2] || 0);
}
// the first time (or, for a plan, range) in the words: { before, after, start, end }, or null
function findTime(text, range) {
  let m = range && text.match(new RegExp(`(^|\\s)(?:(?:from|at)\\s+)?(${TIME}|\\d{1,2})\\s?(?:-|–|to)\\s?(${TIME})(?=$|\\s|,)`, 'i'));
  let start, end = null;
  if (m) {
    const half = (m[3].match(/[ap]m$/i) || [''])[0];
    end = clockMins(m[3]);
    start = clockMins(m[2], /[ap]m$/i.test(m[2]) ? '' : half);
    if (start >= end && half && !/[ap]m$/i.test(m[2])) start = clockMins(m[2]); // "11-1pm"
  } else {
    m = text.match(new RegExp(`(^|\\s)(?:at\\s+)?(${TIME})(?=$|\\s|,)`, 'i')) || text.match(/(^|\s)at\s+((?:[01]?\d|2[0-3])\.[0-5]\d)(?=$|\s|,)/i);
    if (!m) return null;
    start = clockMins(m[2]);
  }
  return { before: tidy(text.slice(0, m.index)), after: tidy(text.slice(m.index + m[0].length)), start, end };
}
// the day beside the time, else at either end of the line: { title, date }
function dayAround(t, today_) {
  let { before, after } = t, date = '', found;
  if ((found = dayAtEnd(before, today_))) before = found.rest;
  else if ((found = dayAtEnd(after, today_))) after = found.rest;
  else if ((found = dayAtStart(after, today_))) after = found.rest;
  else if ((found = dayAtStart(before, today_))) before = found.rest;
  if (found) date = found.date;
  return { title: trimJoins(`${trimJoins(before)} ${trimJoins(after)}`), date };
}
// "45", "45 min", "1h30", "7.5 hours": minutes. bare: what a number on its own counts, 1 or 60
function readMins(text, bare) {
  let m = text.match(/^(\d+(?:\.\d+)?)\s?(?:h|hr|hrs|hours?)(?:\s?(\d{1,2})\s?(?:m|mins?|minutes)?)?$/i);
  if (m) return Math.round(+m[1] * 60) + +(m[2] || 0);
  if ((m = text.match(/^(\d+)\s?(?:m|mins?|minutes)$/i))) return +m[1];
  return /^\d+(\.\d+)?$/.test(text) ? Math.round(+text * bare) : null;
}
const figure = text => (/^(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(text) ? Number(text.replace(/,/g, '')) : NaN);

const nothing = preview => ({ kind: 'none', label: '', preview, apply: null });
const read = (kind, label, preview, apply) => ({ kind, label, preview, apply });
const whenWords = (date, today_) => (date === today_ ? 'today' : nice(date));
const asTodo = (title, due, today_) => read('todo', title.slice(0, 200) + (due ? ', ' + whenWords(due, today_) : ''), `To-do: ${title.slice(0, 200)}${due ? ', ' + whenWords(due, today_) : ''}`,
  () => set('todo|' + newId(), { title: title.slice(0, 200), due: due || '', done: false }));

function readSpend(line, today_) {
  let text = line, date = today_;
  const earlier = text.match(/^(.*\S)\s+yesterday$/i);
  if (earlier) { text = earlier[1]; date = iso(addDays(fromIso(today_), -1)); }
  const sign = `(?:${[...new Set([symbol().trim(), '£', '$', '€'])].filter(Boolean).map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`;
  const num = '\\d+(?:[.,]\\d+)?', money_ = `${sign}\\s?${num}`;
  let m, amount, what = '';
  if ((m = text.match(new RegExp(`^(?:spent|paid)\\s+(${sign}?\\s?${num})(?:\\s+(?:(?:on|for)(?:\\s+|$))?(.*))?$`, 'i')))) [, amount, what = ''] = m;
  else if ((m = text.match(new RegExp(`^(?:spent|paid)\\s+(.+?)\\s+(${money_}|${num})$`, 'i')))) [, what, amount] = m;
  else if ((m = text.match(new RegExp(`^(${money_})(?:\\s+(?:(?:on|for)(?:\\s+|$))?(.*))?$`, 'i')))) [, amount, what = ''] = m;
  else if ((m = text.match(new RegExp(`^(.+?)\\s+(${money_})$`, 'i'))) && !/^(pay|buy|owe)\b/i.test(m[1])) [, what, amount] = m;
  else return null;
  if (/^(h|hrs?|hours?|mins?|minutes|days?)\b/i.test(what)) return null; // "spent 2 hours on it"
  const value = readAmount(amount);
  if (value === null) return nothing('Spending: that amount cannot be saved.');
  what = what.trim().slice(0, 60);
  const cat = guessCat(what), shown = `${money(value)}${what ? ', ' + what : ''}`;
  return read('spend', shown, `Spending: ${shown}, ${SPEND_CATS[cat]}${date === today_ ? '' : ', yesterday'}`,
    () => set('spend|' + newId(), { date, amount: value, what, cat }));
}

// id, what was said, and whether it adds to the day's figure or replaces it
function readFigure(id, value, adds, day, today_) {
  const m = metric(METRICS.find(x => x.id === id)), limit = { water: 20000, protein: 1000, calories: 20000, steps: 200000, sleep: 24 }[id];
  const key = `day|${day}|${id}`, total = adds ? Math.round((get(key, 0) + value) * 10) / 10 : value, unit = id === 'steps' ? '' : ' ' + m.unit;
  const name = m.name.toLowerCase(), label = id === 'steps' ? `${value} steps` : `${value}${unit} ${name}`;
  if (!(value > 0 && total <= limit)) return nothing(`${m.name}: that figure is out of range.`);
  const on = day === today_ ? '' : ' on ' + nice(day);
  return read(id, label + on, adds ? `${m.name}: add ${value}${unit}${on}, ${total}${unit} in total` : `${m.name}: set to ${value}${unit}${on}`, () => set(key, total));
}
function readHealthLine(line, day, today_) {
  const n = '(\\d[\\d,]*(?:\\.\\d+)?)';
  let m = line.match(new RegExp(`^(?:(?:weight|weigh)\\s+${n}(?:\\s?kg)?|${n}\\s?kg)$`, 'i'));
  if (m) {
    const kg = figure(m[1] || m[2]), on = day === today_ ? '' : ' on ' + nice(day);
    if (!(kg >= 20 && kg <= 400)) return nothing('Weight: between 20 and 400 kg.');
    return read('weight', `weight ${kg} kg${on}`, `Weight: set to ${kg} kg${on}`, () => set('weight|' + day, { kg }));
  }
  if ((m = line.match(new RegExp(`^(?:water\\s+${n}\\s?(ml|l)?|${n}\\s?(ml|l)(?:\\s+(?:of\\s+)?water)?)$`, 'i')))) {
    const amount = figure(m[1] || m[3]), unit = (m[2] || m[4] || '').toLowerCase();
    if (!unit && amount < 10) return nothing('Water: say ml or l.');
    return readFigure('water', Math.round(amount * (unit === 'l' ? 1000 : 1)), true, day, today_);
  }
  if ((m = line.match(new RegExp(`^(?:protein\\s+${n}(?:\\s?g)?|${n}\\s?g\\s+(?:of\\s+)?protein|${n}\\s+protein)$`, 'i')))) return readFigure('protein', figure(m[1] || m[2] || m[3]), true, day, today_);
  if ((m = line.match(new RegExp(`^(?:calories\\s+${n}(?:\\s?kcal)?|${n}\\s?(?:kcal|calories|cals))$`, 'i')))) return readFigure('calories', figure(m[1] || m[2]), true, day, today_);
  if ((m = line.match(new RegExp(`^(?:steps\\s+${n}|${n}\\s+steps)$`, 'i')))) return readFigure('steps', Math.round(figure(m[1] || m[2])), false, day, today_);
  if ((m = line.match(/^(?:slept|sleep)\s+(.+)$/i))) {
    const mins = readMins(m[1], 60);
    if (mins !== null) return readFigure('sleep', Math.round(mins / 6) / 10, false, day, today_);
  }
  return null;
}
function readStudy(line, today_) {
  const m = line.match(/^(uni|studied|study|poker study|poker)\s+(.+)$/i), min = m && readMins(m[2], 1);
  if (!m || min === null) return null;
  const poker = /^poker/i.test(m[1]), name = poker ? 'poker study' : 'uni';
  if (!(min >= 1 && min <= 720)) return nothing('Study: from 1 to 720 minutes.');
  return read(poker ? 'study' : 'uni', `${min} min ${name}`, `${poker ? 'Poker study' : 'Uni focus'}: ${min} min today`,
    () => set((poker ? 'study|' : 'uni|') + newId(), { date: today_, min, ...(poker && { note: 'Study' }) }));
}
function readNote(line, today_) {
  const m = line.match(/^note(?!\s+to\s+self\b)(?:\s*:\s*|\s+)(.+)$/i);
  if (!m) return null;
  const old = (get('note|' + today_) || {}).text || '', text = old ? `${old.replace(/\.$/, '')}. ${m[1]}` : m[1];
  if (text.length > NOTE_LENGTH) return nothing(`Daily note: that would pass ${NOTE_LENGTH} characters, so nothing is changed.`);
  return read('note', 'daily note', `Daily note: ${old ? 'add ' : ''}${m[1]}`, () => saveNote(today_, { text }));
}
function readHabit(line, today_) {
  const bare = s => tidy(s).replace(/\.$/, '').toLowerCase(), said = bare(line);
  const h = habits().find(x => bare(x.name) === said) || habits().find(x => 'done ' + bare(x.name) === said || 'did ' + bare(x.name) === said || 'ticked ' + bare(x.name) === said);
  if (!h) return null;
  if (get(`did|${today_}|${h.id}`)) return nothing(`Habit: ${h.name} is already ticked today.`);
  return read('habit', `tick for ${h.name}`, `Habit: tick ${h.name} today`, () => set(`did|${today_}|${h.id}`, true));
}
function readShop(line, today_) {
  const m = line.match(/^(?:(?:shopping|shop)(?:\s*:\s*|\s+)|buy\s+)(.+)$/i);
  // with a day, a time or a price it is something to do, not just something to get
  if (!m || typeof addToShop !== 'function' || /[£$€]\s?\d/.test(line) || dayAtEnd(line, today_) || findTime(line)) return null;
  const items = m[1].split(',').map(s => s.trim().slice(0, 80)).filter(Boolean);
  if (!items.length) return null;
  return read('shop', `${items.join(', ')} to shopping`, `Shopping: ${items.join(', ')}`, () => items.forEach(addToShop));
}
function readBlock(line, today_) {
  const m = line.match(/^plan\s+(.+)$/i), t = m && findTime(m[1], true);
  if (!t) return null;
  let length = null;
  const lasting = new RegExp(`(^|\\s)(?:for\\s+)?(${HOURS}|\\d{1,3}\\s?(?:m|mins?|minutes))(?=$|\\s)`, 'i');
  for (const side of ['after', 'before']) {
    const found = length === null && t[side].match(lasting);
    if (found) { length = readMins(found[2], 1); t[side] = tidy(t[side].replace(lasting, '$1')); }
  }
  const { title, date = '' } = dayAround(t, today_), day = date || today_;
  const min = t.end !== null ? t.end - t.start : length === null ? 60 : length;
  if (!title) return nothing('Plan: say what it is for.');
  if (!(min >= 5 && min <= 720)) return nothing('Plan: a block lasts from 5 minutes to 12 hours.');
  const time = toTime(t.start);
  return read('block', `${title.slice(0, 200)} at ${time}`, `Plan: ${title.slice(0, 200)}, ${whenWords(day, today_)}, ${time}–${toTime(Math.min(1440, t.start + min))}`,
    () => set('block|' + newId(), { date: day, time, min, title: title.slice(0, 200) }));
}
function readEvent(line, today_) {
  const t = findTime(line);
  if (!t) return null;
  const { title, date } = dayAround(t, today_), day = date || today_, time = toTime(t.start);
  if (!title) return nothing('Event: say what it is.');
  const name = title.slice(0, 200);
  return read('event', `${name}, ${nice(day)} at ${time}`, `Event: ${name}, ${nice(day)} at ${time}`, () => set('event|' + newId(), { title: name, date: day, time }));
}
function readDeadline(line, today_) {
  const marks = /\b(due|deadline|hand[ -]in)\b/i;
  const found = marks.test(line) && (dayAtEnd(line, today_) || dayAtEnd(line.replace(/\s+(due|deadline)$/i, ''), today_));
  if (!found) return null;
  const title = trimJoins(found.rest.replace(/^(deadline|hand[ -]in)\b\s*:?/i, '').replace(/(^|\s)(due|deadline)(\s+(on|by))?$/i, '')).slice(0, 200);
  if (!title) return null;
  // a module's whole name, or its code, anywhere in the line
  const has = words => ` ${line.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `.includes(` ${words.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `);
  const module_ = list('module').find(x => has(x.name) || (x.name.match(/\b[a-z]{3,5}\d{4}\b/ig) || []).some(has)), course = module_ ? module_.name : '';
  return read('school', `deadline ${title}, ${whenWords(found.date, today_)}`, `Deadline: ${title}, ${whenWords(found.date, today_)}${course ? ', ' + course : ''}`,
    () => set('school|' + newId(), { title, course, due: found.date, done: false }));
}

// a checklist's name, or "list <name>" or "open <name>": nothing is saved, Add only opens it
function readList(line) {
  if (typeof clAll !== 'function') return null;
  const said = line.toLowerCase(), c = clAll().find(x => [x.name, 'list ' + x.name, 'open ' + x.name].some(w => tidy(w).replace(/\.$/, '').toLowerCase() === said));
  return c ? read('list', c.name, `Checklist: open ${c.name}`, () => clOpen(c.key)) : null;
}

// What a line would save: { kind, label, preview, apply }. Nothing is written until apply() runs.
function readLine(text, now = new Date()) {
  const line = tidy(String(text ?? '').replace(/\b([ap])\.m\.?/gi, '$1m')).replace(/\s*\.$/, '');
  if (!line) return nothing('');
  const today_ = iso(now), day = pickedDay || today_; // health figures go to the day being looked at
  const found = readList(line) || readSpend(line, today_) || readHealthLine(line, day, today_) || readStudy(line, today_) || readNote(line, today_) || readHabit(line, today_)
    || readShop(line, today_) || readBlock(line, today_) || readEvent(line, today_) || readDeadline(line, today_);
  if (found) return found;
  const due = dayAtEnd(line, today_);
  return due && due.rest ? asTodo(due.rest, due.date, today_) : asTodo(line, '', today_);
}

// ---- The box ----
const typeInput = () => '<input type="text" name="line" required maxlength="500" placeholder="Spent 4.50 lunch, dentist tue 14:00" aria-label="Add anything" autocomplete="off" enterkeyhint="done">';
const typeText = () => '<p role="status" aria-live="polite"></p>';
const typeButtons = () => '<button type="button" data-typetodo="1" hidden>Save as a to-do instead</button><button type="button" data-typeundo="1" hidden>Undo</button>';
// the Quick add sheet's form; the Widgets tile builds its own around the parts above
const typeForm = group => `<form data-form="type" data-group="${group}" class="typebox"><div class="typerow">${typeInput()}<button class="primary">Add</button></div><div class="typesaid">${typeText()}${typeButtons()}</div>
  <div class="chips typeeg">${TYPE_EXAMPLES.map(x => `<button type="button" data-typeeg="${esc(x)}">${esc(x)}</button>`).join('')}</div></form>`;
const typeBox = group => document.querySelector(`${group === 'quick' ? '#quick' : '#view'} form[data-form="type"]`);
function typeShow(f) {
  if (!f) return;
  const text = f.elements.line.value, empty_ = !text.trim(), r = empty_ ? null : readLine(text), done = empty_ ? typeSaid[f.dataset.group] : null;
  const said = r ? r.preview : done ? done.said : '';
  const p = f.querySelector('[role=status]');
  if (p.textContent !== said) p.textContent = said;
  f.querySelector('[data-typetodo]').hidden = !r || r.kind === 'todo';
  f.querySelector('[data-typeundo]').hidden = !(done && done.undo);
  const examples = f.querySelector('.typeeg');
  if (examples) examples.hidden = !empty_;
}
// after a redraw (app.js has put drafts back), and when the sheet opens
function typeReady() {
  const sheet_ = typeBox('quick');
  if (sheet_ && !sheet_.elements.line.value) sheet_.elements.line.value = readJSON(DRAFTS, {})['type|quick|line'] || '';
  typeShow(sheet_);
  typeShow(typeBox('widgets'));
}
function typeSave(f, forceTodo) {
  const group = f.dataset.group, text = f.elements.line.value;
  if (!text.trim()) return;
  const r = forceTodo ? asTodo(text.trim(), '', today()) : readLine(text);
  if (!r.apply) return typeShow(f);
  f.elements.line.value = '';
  dropDrafts(f);
  if (r.kind === 'list') { // no record, so no Undo and no "Added"
    delete typeSaid[group];
    if (group === 'quick') sheet().close();
    typeShow(f);
    return r.apply();
  }
  const mine = typeSaid[group] = { said: `Added: ${r.label}` };
  offerUndo(`Added ${r.label}`, undo => { mine.undo = undo; if (typeSaid[group] === mine) typeShow(typeBox(group)); });
  r.apply();
  render();
  typeFocus(group);
}
function typeFocus(group) {
  const f = typeBox(group);
  if (!f) return;
  typeShow(f);
  f.elements.line.focus({ preventScroll: true });
}
// its own listener, which leaves the sheet open (extras.js, app.js)
document.addEventListener('submit', e => {
  if (!e.target.dataset || e.target.dataset.form !== 'type') return;
  e.preventDefault();
  typeSave(e.target);
});
document.addEventListener('input', e => {
  const f = e.target.form;
  if (!f || f.dataset.form !== 'type') return;
  delete typeSaid[f.dataset.group];
  typeShow(f);
});
document.addEventListener('click', e => {
  const t = e.target.closest('[data-typetodo],[data-typeundo],[data-typeeg]');
  if (!t) return;
  const f = t.closest('form'), group = f.dataset.group, d = t.dataset;
  if (d.typetodo) return typeSave(f, true);
  if (d.typeundo) {
    const done = typeSaid[group];
    if (!done || !done.undo) return;
    typeSaid[group] = { said: 'Undone' };
    done.undo(); // puts the records back and redraws
  } else { // an example only fills the box
    delete typeSaid[group];
    f.elements.line.value = d.typeeg;
  }
  typeFocus(group);
});

// Self-check, run typeCheck() in the console. Reads made-up lines and saves nothing. 2026-12-28 10:00 is a Monday.
function typeCheck() {
  const real = db, told = onChange, save = persist, viewed = pickedDay;
  db = {}; onChange = () => {}; persist = () => {}; pickedDay = null;
  try {
    set('habit|h1', { name: 'Stretch', goal: 3, at: 1, order: 0 });
    set('habit|h2', { name: 'Read', goal: 7, at: 1, order: 1 });
    set('did|2026-12-28|h2', true);
    set('module|m1', { name: 'MATH1010 Calculus', parts: [] });
    set('check|c1', { name: 'Match day', items: [], at: 1, used: '' });
    const now = new Date(2026, 11, 28, 10), stored = JSON.stringify(db);
    // line, kind, words the preview must hold
    const lines = [
      ...(typeof clAll === 'function' ? [['match day.', 'list', 'Checklist: open Match day'], ['list Match day', 'list', 'open Match day'], ['open match day', 'list', 'open Match day'], ['open the window', 'todo', 'open the window']] : []),
      ['spent 4.50 lunch', 'spend', '4.50, lunch, Food and drink'], ['Spent £4.50 on lunch.', 'spend', '4.50, lunch'], ['£4.50 lunch', 'spend', 'lunch'],
      ['lunch £4.50', 'spend', 'lunch'], ['paid 20 train yesterday', 'spend', 'yesterday'], ['pay £20 rent fri', 'todo', 'To-do: pay £20 rent, Fri'],
      ['weight 75.2', 'weight', 'set to 75.2 kg'], ['Weigh 75.2kg', 'weight', '75.2'], ['75.2 kg', 'weight', '75.2'], ['weight 4', 'none', 'between'],
      ['water 500', 'water', 'add 500 ml'], ['500 ml water', 'water', 'add 500'], ['500ml', 'water', 'add 500'], ['0.5 l water', 'water', 'add 500'],
      ['30g protein', 'protein', 'add 30 g'], ['protein 30', 'protein', 'add 30'], ['400 kcal', 'calories', 'add 400'], ['calories 400', 'calories', 'add 400'],
      ['steps 9000', 'steps', 'set to 9000'], ['9,000 steps', 'steps', 'set to 9000'], ['slept 7.5', 'sleep', 'set to 7.5 h'], ['sleep 7h30', 'sleep', '7.5'], ['slept 7 hours', 'sleep', 'set to 7 h'],
      ['uni 45', 'uni', '45 min'], ['studied 45', 'uni', '45 min'], ['study 45 min', 'uni', '45 min'], ['uni 1h30', 'uni', '90 min'], ['poker 30', 'study', '30 min'], ['Poker study 30.', 'study', '30 min'], ['uni 900', 'none', '720'],
      ['note had a good day', 'note', 'had a good day'], ['note: tired', 'note', 'tired'],
      ['Stretch.', 'habit', 'tick Stretch'], ['done stretch', 'habit', 'tick Stretch'], ['read', 'none', 'already ticked'],
      ['buy milk', 'shop', 'Shopping: milk'], ['shop milk', 'shop', 'milk'], ['shopping: milk, eggs', 'shop', 'milk, eggs'], ['buy 2 lemons', 'shop', '2 lemons'], ['buy milk fri', 'todo', 'milk, Fri'], ['buy milk £2', 'todo', 'buy milk £2'],
      ['plan revise 14:00 45m', 'block', 'today, 14:00–14:45'], ['plan revise 2pm-3:30pm tomorrow', 'block', '14:00–15:30'], ['plan revise at 2pm', 'block', '14:00–15:00'], ['plan holiday', 'todo', 'plan holiday'],
      ['dentist tue 14:00', 'event', 'dentist, Tue'], ['Dentist Tuesday at 2 p.m.', 'event', 'Dentist, Tue'], ['call mum 18:00', 'event', 'call mum'], ['gym 9am', 'event', '09:00'], ['fri dentist 2:30pm', 'event', 'dentist, Fri'],
      ['dentist at 14.00 3 jan', 'event', 'dentist, Sun'], ['party 3rd january 8pm', 'event', 'party, Sun'], ['sit in the sun 14:00', 'event', 'sit in the sun, Mon'],
      ['essay due fri', 'school', 'Deadline: essay, Fri'], ['deadline essay fri', 'school', 'Deadline: essay'], ['hand in essay fri', 'school', 'Deadline: essay'], ['MATH1010 sheet due 3/1', 'school', 'MATH1010 Calculus'],
      ['call 4 people', 'todo', 'call 4 people'], ['read chapter 5', 'todo', 'chapter 5'], ['run 5k', 'todo', 'run 5k'], ['7 habits book', 'todo', '7 habits'], ['water the plants', 'todo', 'water the plants'],
      ['sleep early', 'todo', 'sleep early'], ['weight training fri', 'todo', 'weight training, Fri'], ['steps for essay', 'todo', 'steps for essay'], ['poker night fri', 'todo', 'poker night, Fri'],
      ['note to self buy milk', 'todo', 'note to self'], ['sit in the sun', 'todo', 'To-do: sit in the sun'], ['essay 31/2', 'todo', 'To-do: essay 31/2'], ['meet at 14', 'todo', 'meet at 14'],
      ['essay 3/1', 'todo', 'essay, Sun'], ['lunch 4.50', 'todo', 'lunch 4.50'], ['', 'none', ''], ['   ', 'none', ''], ['x'.repeat(500), 'todo', 'xxx'], ['<b>x</b>', 'todo', '<b>x</b>']];
    const wrong = lines.filter(([text, kind, holds]) => { const r = readLine(text, now); return r.kind !== kind || !r.preview.includes(holds) || (kind === 'none') !== !r.apply; });
    if (wrong.length) console.warn('typeCheck', wrong.map(([text]) => [text, readLine(text, now)]));
    set('note|2026-12-28', { text: 'x'.repeat(275), at: 1 });
    const full = readLine('note too long now', now).kind === 'none';
    set('note|2026-12-28', null);
    const dated = readLine('call mum fri', now).label === `call mum, ${nice('2027-01-01')}` && readLine('essay due fri', now).label === `deadline essay, ${nice('2027-01-01')}`;
    return !wrong.length && full && dated && readLine('x'.repeat(500), now).label.length === 200 && JSON.stringify({ ...JSON.parse(stored), 'note|2026-12-28': db['note|2026-12-28'] }) === JSON.stringify(db);
  } finally { db = real; onChange = told; persist = save; pickedDay = viewed; }
}
