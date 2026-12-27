// The day plan: Calendar's Day view, planned blocks on Today and the sheet that makes them. Loaded after evening.js.
// Records: block|<id> { date, time 'HH:MM', min, title, ref? (a to-do or deadline) }. A block never moves a due date,
// and only backups carry them (remind.js does not read them). All sums are in clock minutes, so clock changes shift nothing.
const PX = 0.8; // 48px an hour
const SHORT = 38; // minutes of height the shortest item is given (28px and its gap)
const LENGTHS = [15, 30, 45, 60, 90, 120];
const DAY_FROM = 480, DAY_TO = 1320; // free time is looked for from 08:00 to 22:00

// the only place the time is read, so it can be replaced to try another time of day
function planNow() { return new Date(); }
const planDate = () => iso(planNow());
const nowMins = () => { const d = planNow(); return d.getHours() * 60 + d.getMinutes(); };

const toMin = t => +t.slice(0, 2) * 60 + +t.slice(3, 5);
const toTime = m => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
// an event with no end lasts an hour; one that ends after midnight stops at midnight
function eventSpan(time, end) {
  const start = toMin(time), to = end ? toMin(end) : start + 60;
  return { start, end: Math.min(1440, end && to <= start ? 1440 : to) };
}

// Side by side where they overlap. from and to are what is drawn: never shorter than SHORT, never past midnight.
function layoutDay(items) {
  const out = items.map(x => { const from = Math.min(x.start, 1440 - SHORT); return { ...x, from, to: Math.max(x.end, from + SHORT) }; })
    .sort((a, b) => a.from - b.from || b.to - a.to);
  let group = [], ends = [], last = 0;
  const close = () => { group.forEach(x => { x.columns = ends.length; }); group = []; ends = []; };
  out.forEach(x => {
    if (x.from >= last) close();
    let column = ends.findIndex(e => e <= x.from);
    if (column < 0) column = ends.length;
    ends[column] = x.to;
    x.column = column;
    last = Math.max(last, x.to);
    group.push(x);
  });
  close();
  return out;
}
// stretches of at least `min` minutes with nothing in them
function freeGaps(items, from, to, min = 30) {
  const gaps = [];
  let at = from;
  [...items].sort((a, b) => a.start - b.start).concat({ start: to, end: to }).forEach(x => {
    const stop = Math.min(x.start, to);
    if (stop - at >= min) gaps.push({ start: at, end: stop });
    at = Math.max(at, x.end);
  });
  return gaps;
}
// today, only what is still ahead counts
const gapsOn = (day, items) => freeGaps(items, day === planDate() ? Math.max(DAY_FROM, Math.ceil(nowMins() / 5) * 5) : DAY_FROM, DAY_TO);
// a dragged block: 15-minute steps, kept inside the day
const movedStart = (start, by, len) => Math.max(0, Math.min(1440 - len, start + (Math.round(by / 15) * 15 || 0)));

// ids go into the markup, so only letters and digits are shown
const blocks = () => list('block').filter(b => /^[a-z0-9]+$/i.test(b.id) && isDay(b.date) && /^\d\d:\d\d$/.test(b.time) && b.min > 0)
  .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
// the to-do or deadline a block was made from, if it is still there
function refTask(ref) {
  if (!ref) return null;
  if (ref.startsWith('mdone|')) return minervaTasks().find(t => t.key === ref) || null;
  return /^(todo|school)\|/.test(ref) && get(ref) ? { ...get(ref), key: ref } : null;
}
function blockView(b) {
  const task = refTask(b.ref), start = toMin(b.time);
  return { ...b, task, start, end: Math.min(1440, start + b.min), title: task ? shortTitle(task.title) : String(b.title), done: !!(task && task.done) };
}
// everything with a time on a day: events and blocks
const dayItems = day => events(day, day).filter(e => /^\d\d:\d\d/.test(e.time)).map(e => ({ ...eventSpan(e.time, e.end), title: shortTitle(e.title), key: e.key || '', event: e }))
  .concat(blocks().filter(b => b.date === day).map(b => { const v = blockView(b); return { start: v.start, end: v.end, title: v.title, key: v.key, block: v }; }));
function overlapNote(day, start, len, except) {
  const hits = dayItems(day).filter(x => (!except || x.key !== except) && x.start < start + len && x.end > start);
  return hits.length ? `Overlaps ${hits[0].title}${hits.length > 1 ? ` and ${hits.length - 1} more` : ''}` : '';
}

// ---- Calendar, Day view ----
const span = x => `${toTime(x.start)}–${toTime(x.end)}`;
function tlItem(x, lo) {
  const b = x.block, cls = `tlitem ${b ? 'tlblock' : 'tlev'} ${b && b.done ? 'done' : ''}`;
  const style = `top:${((x.from - lo) * PX).toFixed(1)}px;height:${((x.to - x.from) * PX - 2).toFixed(1)}px;left:${(x.column / x.columns * 100).toFixed(2)}%;width:calc(${(100 / x.columns).toFixed(2)}% - 2px)`;
  // an event's time to set off, where the block is tall enough for it
  const place = !b && x.event && x.event.place, off = place && x.end - x.start >= 60 && typeof leaveAt === 'function' ? leaveAt(x.event.time, place) : '';
  const body = `<b>${esc(x.title)}</b> <span>${span(x)}</span>${off ? ` <span class="muted">Leave ${off}</span>` : ''}`, label = esc(`${x.title}, ${span(x)}${b ? `, planned${b.done ? ', done' : ''}` : ''}`);
  if (b) return `<button type="button" class="${cls}" style="${style}" data-block="${b.key}" aria-label="${label}">${body}</button>`;
  return x.key ? `<button type="button" class="${cls}" style="${style}" data-edititem="${esc(x.key)}" aria-label="Edit ${label}">${body}</button>`
    : place && typeof leaveOpen === 'function' ? `<button type="button" class="${cls}" style="${style}" data-leaveplace="${esc(place)}" aria-label="${label}${off ? `, leave ${off}` : ''}. Travel time to ${esc(place)}">${body}</button>` : `<div class="${cls}" style="${style}">${body}</div>`;
}
function dayGrid(day) {
  const items = layoutDay(dayItems(day)), isToday = day === planDate(), gaps = gapsOn(day, items);
  const lo = Math.max(0, Math.min(DAY_FROM, ...items.map(x => Math.floor((x.from - 60) / 60) * 60)));
  const hi = Math.min(1440, Math.max(DAY_TO, ...items.map(x => Math.ceil((x.to + 60) / 60) * 60)));
  const top = m => ((m - lo) * PX).toFixed(1);
  const above = events(day, day).filter(e => !/^\d\d:\d\d/.test(e.time)).map(e => `<div class="witem event">${titleBox(e.key, e.title, `<span class="muted">all day</span> ${esc(shortTitle(e.title))}`)}</div>`)
    .concat((typeof reviseDates === 'function' ? reviseDates(day, day) : []).map(e => `<div class="witem due"><span class="grow">${esc(e.title)}</span></div>`))
    .concat(tasks().filter(t => t.due === day).map(t => `<div class="witem due">${titleBox(t.minerva ? '' : t.key, t.title, `<span class="muted">Due${t.time ? ' ' + esc(t.time) : ''}</span> ${esc(shortTitle(t.title))}`, t.done ? 'struck' : '')}</div>`));
  const free = gaps.map(g => {
    // start below anything short that is drawn taller than it is
    const from = Math.max(g.start, ...items.filter(x => x.end <= g.start).map(x => x.to)), height = (g.end - from) * PX - 2;
    return height < 20 ? '' : `<button type="button" class="tlfree" style="top:${top(from)}px;height:${height.toFixed(1)}px" data-planfree="${g.start}" data-planend="${g.end}">${ic('plus')}Free ${span(g)}, ${gymSpan(g.end - g.start)}</button>`;
  }).join('');
  const hoursShown = Array.from({ length: (hi - lo) / 60 + 1 }, (_, i) => lo + i * 60).map(m => `<i class="tlhour" style="top:${top(m)}px" aria-hidden="true"><span>${toTime(m)}</span></i>`).join('');
  const now = nowMins(), line = isToday ? `<div class="tlnow" data-lo="${lo}" data-hi="${hi}" style="top:${top(now)}px" ${now < lo || now > hi ? 'hidden' : ''} aria-hidden="true"></div>` : '';
  const planned = items.filter(x => x.block).reduce((s, x) => s + x.end - x.start, 0), left = gaps.reduce((s, g) => s + g.end - g.start, 0);
  return `<div class="monthbar daynav"><button type="button" data-planday="-1" aria-label="Previous day">${ic('left')}</button><strong>${nice(day)}</strong><button type="button" data-planday="1" aria-label="Next day">${ic('right')}</button></div>`
    + (isToday ? '' : '<div class="btns daynav"><button type="button" data-planday="0">Today</button></div>')
    + above.join('') + `<div class="tl" style="height:${top(hi)}px">${hoursShown}${free}${items.map(x => tlItem(x, lo)).join('')}${line}</div>`
    + `<p class="muted">${gymSpan(planned)} planned, ${gymSpan(left)} free</p><div class="btns daynav"><button type="button" data-planadd="1">Add a block</button></div>`;
}
// every half minute (app.js): move the line without redrawing
function planTick() {
  const line = document.querySelector('#view .tlnow');
  if (!line) return;
  const now = nowMins(), lo = +line.dataset.lo;
  line.hidden = now < lo || now > +line.dataset.hi;
  line.style.top = `${((now - lo) * PX).toFixed(1)}px`;
}

// ---- Today ----
// what is still to come today, as rows that sit among the events (tickEvents follows their times)
function planToday() {
  const now = nowMins();
  return blocks().filter(b => b.date === planDate()).map(blockView).filter(v => v.end > now).map(v => ({ time: v.time,
    html: `<div class="row ev planned" data-at="${toTime(v.start)}" data-end="${toTime(v.end)}"><span class="muted when">${span(v)}</span><button type="button" class="rowedit grow" data-block="${v.key}" aria-label="Edit ${esc(v.title)}, planned"><span class="${v.done ? 'struck' : ''}">${esc(v.title)}</span><span class="muted place">planned</span><span class="next"></span></button>`
      + (v.task ? `<button type="button" class="tick ${v.done ? 'on' : ''}" data-done="${esc(v.ref)}" aria-label="Done ${esc(v.title)}">${ic('check')}</button>` : '') + '</div>' }));
}
function planRow() {
  const day = planDate(), gap = gapsOn(day, dayItems(day))[0];
  return `<a class="row area-calendar planrow" href="#calendar" data-plango="${day}">${ic('calendar')}<span class="grow">Plan your day</span><span class="muted">${gap ? `Free ${span(gap)}` : ''}</span>${ic('right')}</a>`;
}
// for the wrap-up (evening.js)
const planLink = (day, label) => `<div class="btns"><button type="button" data-plango="${day}">${label}</button></div>`;
function showDay(day) {
  calDay = day; calMonth = day.slice(0, 7);
  setCalView('day');
}

// ---- The sheet ----
function pickList(day) {
  const now = planDate(), rank = t => (!t.due ? 2 : t.due < now ? 0 : t.due === now ? 1 : 3);
  const mine = todos().filter(t => !t.done).sort((a, b) => rank(a) - rank(b) || (a.due || '').localeCompare(b.due || '')).slice(0, 8);
  return mine.concat(tasks().filter(t => !t.done && t.due >= now).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5));
}
// key: a block to change, or none for a new one
function openPlan(day, start, len, key) {
  const b = key ? get(key) : null;
  if (key && !b) return;
  const v = b ? blockView({ ...b, key }) : null, heading = v ? 'Edit block' : 'Plan ' + toTime(start);
  if (v) { start = v.start; len = b.min; day = b.date; }
  const lengths = [...new Set(LENGTHS.concat(len))].sort((x, y) => x - y);
  const picks = v ? '' : pickList(day).map(t => `<button type="button" class="planpick" data-planpick="${esc(t.key)}" data-name="${esc(shortTitle(t.title).slice(0, 200))}" aria-pressed="false">${esc(shortTitle(t.title))} <span class="muted">${t.key.startsWith('todo|') ? (t.due ? nice(t.due) : 'No date') : 'Due ' + nice(t.due)}</span></button>`).join('');
  const revision = !v && typeof revisePick === 'function' ? revisePick(day) : '';
  const box = editSheet();
  box.innerHTML = `<div class="sheet-head"><h2>${heading}</h2><button type="button" class="icon" data-closeedit="1" aria-label="Close">${ic('close')}</button></div>
    <form data-form="block" data-date="${day}" ${v ? `data-key="${key}"` : ''}>${revision}${picks}
      <label>Title<input type="text" name="title" required maxlength="200" value="${v ? esc(v.title.slice(0, 200)) : ''}" autocomplete="off"></label><input type="hidden" name="ref" value="${v && b.ref ? esc(b.ref) : ''}">
      <label>Starts<input type="time" name="time" required value="${toTime(start)}"></label><input type="hidden" name="min" value="${len}">
      <div class="planlens" role="group" aria-label="Length">${lengths.map(m => `<button type="button" data-planmin="${m}" aria-pressed="${m === len}">${gymSpan(m)}</button>`).join('')}</div>
      <p class="muted" data-overlap role="status">${overlapNote(day, start, len, key) ? esc(overlapNote(day, start, len, key)) : ''}</p><p class="late" role="alert"></p>
      <button class="primary">${v ? 'Save changes' : 'Add'}</button>
      ${v && v.task ? `<button type="button" data-done="${esc(b.ref)}" data-planclose="1">${v.done ? 'Not done' : 'Done'}</button>` : ''}
      ${v ? `<button type="button" data-del="${key}" data-planclose="1" aria-label="Delete ${esc(v.title)}">Delete</button>` : ''}</form>`;
  box.setAttribute('aria-label', heading);
  box.showModal();
}
// a new block: an hour, or as much as fits in the free time
function openNew(day, start, end) {
  const room = end - start;
  openPlan(day, start, room >= 60 ? 60 : LENGTHS.filter(m => m <= room).pop() || LENGTHS[0]);
}
function planNote(f) {
  const time = f.elements.time.value;
  f.querySelector('[data-overlap]').textContent = time ? overlapNote(f.dataset.date, toMin(time), +f.elements.min.value, f.dataset.key) : '';
}
function planSubmit(f, v) {
  const key = f.dataset.key, title = String(v.title || '').trim().slice(0, 200), min = +v.min;
  if (!title || !/^\d\d:\d\d/.test(v.time) || !(min >= 5 && min <= 720)) return void (f.querySelector('[role=alert]').textContent = 'Give it a title and a start time.');
  dropDrafts(f);
  const saved = key || 'block|' + newId();
  if (!key || get(key)) set(saved, { date: f.dataset.date, time: v.time.slice(0, 5), min, title, ...(v.ref && { ref: v.ref }) });
  editSheet().close();
  render();
  const el = document.querySelector(`#view [data-block="${saved}"]`);
  if (el) el.focus({ preventScroll: true });
}

// ---- Taps and typing ----
document.addEventListener('click', e => {
  const t = e.target.closest('button,[data-plango]'); if (!t) return;
  const d = t.dataset;
  if (d.plango) {
    e.preventDefault();
    showDay(d.plango);
    showScreen('calendar', () => {});
  } else if (d.planday) {
    const day = +d.planday ? iso(addDays(fromIso(calDay), +d.planday)) : planDate();
    calDay = day; calMonth = day.slice(0, 7);
    redrawKeeping();
  } else if (d.planfree) openNew(calDay, +d.planfree, +d.planend);
  else if (d.planadd) {
    const gap = gapsOn(calDay, dayItems(calDay))[0];
    openNew(calDay, gap ? gap.start : DAY_FROM, gap ? gap.end : DAY_FROM + 60);
  } else if (d.block) openPlan(null, 0, 0, d.block);
  else if (d.planpick) {
    const f = t.closest('form');
    f.elements.title.value = d.name; f.elements.ref.value = d.planpick;
    f.querySelectorAll('.planpick').forEach(x => x.setAttribute('aria-pressed', x === t));
  } else if (d.revpick) { // revise.js: a 45 minute block with no ref
    const f = t.closest('form');
    f.elements.title.value = d.revpick; f.elements.ref.value = ''; f.elements.min.value = 45;
    f.querySelectorAll('.planpick').forEach(x => x.setAttribute('aria-pressed', x === t));
    f.querySelectorAll('[data-planmin]').forEach(x => x.setAttribute('aria-pressed', x.dataset.planmin === '45'));
    planNote(f);
  } else if (d.planmin) {
    const f = t.closest('form');
    f.elements.min.value = d.planmin;
    f.querySelectorAll('[data-planmin]').forEach(x => x.setAttribute('aria-pressed', x === t));
    planNote(f);
  } else if (d.planclose) { // app.js does the ticking or deleting
    if (d.done) offerUndo('Ticked off');
    editSheet().close();
  }
});
document.addEventListener('input', e => {
  const f = e.target.form;
  if (!f || f.dataset.form !== 'block') return;
  if (e.target.name === 'title') { // typed words are no longer the picked thing
    f.elements.ref.value = '';
    f.querySelectorAll('.planpick').forEach(x => x.setAttribute('aria-pressed', 'false'));
  } else if (e.target.name === 'time') planNote(f);
});

// ---- Drag a block to move it (laptop, mouse or pen) ----
let drag = null, dragged = false;
document.addEventListener('pointerdown', e => {
  const el = e.target.closest('#view .tlblock');
  if (!el || e.pointerType === 'touch' || e.button !== 0 || !matchMedia('(min-width:800px)').matches) return;
  const b = get(el.dataset.block);
  if (b) drag = { el, key: el.dataset.block, y: e.clientY, start: toMin(b.time), at: toMin(b.time), min: b.min, top: el.style.top, label: el.querySelector('span').textContent };
});
function dragShow(start) {
  drag.at = start;
  drag.el.style.top = `${parseFloat(drag.top) + (start - drag.start) * PX}px`;
  drag.el.querySelector('span').textContent = span({ start, end: Math.min(1440, start + drag.min) });
}
document.addEventListener('pointermove', e => {
  if (!drag || drag.off) return;
  if (Math.abs(e.clientY - drag.y) > 4) drag.moved = true;
  if (drag.moved) dragShow(movedStart(drag.start, (e.clientY - drag.y) / PX, drag.min));
});
function dragCancel() {
  if (!drag) return;
  dragShow(drag.start);
  drag.el.style.top = drag.top;
  drag.el.querySelector('span').textContent = drag.label;
  drag.off = drag.moved = true;
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') dragCancel(); });
document.addEventListener('pointercancel', () => { dragCancel(); drag = null; });
document.addEventListener('pointerup', () => {
  if (!drag) return;
  const { key, at, start, moved, off } = drag;
  drag = null;
  if (!moved) return;
  dragged = true;
  setTimeout(() => { dragged = false; }, 300);
  if (off || at === start || !get(key)) return;
  offerUndo('Block moved');
  set(key, { ...get(key), time: toTime(at) });
  render();
});
// the click that follows a drag must not open the sheet
document.addEventListener('click', e => { if (dragged && e.target.closest('.tlblock')) { e.preventDefault(); e.stopPropagation(); } }, true);

// Self-check, run planCheck() in the console. Works on a copy and saves nothing.
// The clocks go forward on 2027-03-28.
function planCheck() {
  const real = db, told = onChange, save = persist, clock = planNow;
  db = {}; onChange = () => {}; persist = () => {};
  try {
    const item = (start, end) => ({ start, end }), cols = items => layoutDay(items).map(x => `${x.column}/${x.columns}`).join(' ');
    const layout = cols([item(600, 660), item(630, 690), item(660, 720)]) === '0/2 1/2 0/2' && cols([item(600, 660), item(660, 720)]) === '0/1 0/1'
      && cols([item(600, 605), item(610, 670)]) === '0/2 1/2' && layoutDay([item(600, 605)])[0].to === 600 + SHORT && layoutDay([item(1430, 1440)])[0].to === 1440;
    const ends = eventSpan('10:00').end === 660 && eventSpan('23:30').end === 1440 && eventSpan('23:00', '01:00').end === 1440 && eventSpan('09:00', '10:30').end === 630;
    const gaps = items => freeGaps(items, DAY_FROM, DAY_TO).map(span).join();
    const free = gaps([]) === '08:00–22:00' && gaps([item(420, 1400)]) === '' && gaps([item(0, 500), item(530, 600), item(625, 700), item(1330, 1400)]) === '08:20–08:50,11:40–22:00';
    planNow = () => new Date(2027, 2, 28, 12, 2);
    const day = '2027-03-28', rounded = gapsOn(day, [])[0].start === 725 && gapsOn('2027-03-29', [])[0].start === DAY_FROM;
    set('todo|a', { title: 'Old name', due: day, done: false });
    set('block|x', { date: day, time: '01:30', min: 60, title: 'Kept', ref: 'todo|a' });
    const view = () => blockView(blocks()[0]);
    set('todo|a', { ...get('todo|a'), title: 'New name' });
    const renamed = view().title === 'New name';
    set('todo|a', { ...get('todo|a'), done: true });
    const done = view().done && get('todo|a').due === day;
    set('todo|a', null);
    const gone = view().title === 'Kept' && !view().done;
    const summer = view().start === 90 && view().end === 150 && toTime(view().start) === '01:30' && span(eventSpan('00:30', '02:30')) === '00:30–02:30';
    const moves = movedStart(600, 22, 60) === 615 && movedStart(600, -7, 60) === 600 && movedStart(30, -600, 60) === 0 && movedStart(1380, 600, 90) === 1350;
    const overlap = overlapNote(day, 120, 30) === 'Overlaps Kept' && overlapNote(day, 150, 30) === '' && overlapNote(day, 90, 30, 'block|x') === '';
    const ok = RECORD_OK.block, good = { date: day, time: '09:00', min: 60, title: 't' };
    const valid = ok(good) && ok({ ...good, ref: 'mdone|u|2027-01-01' }) && [{ time: '24:00' }, { time: '9:00' }, { min: 4 }, { min: 721 }, { min: 7.5 }, { title: '' }, { title: 'x'.repeat(201) }, { ref: 'cfg|x' }, { date: 'x' }].every(bad => !ok({ ...good, ...bad }));
    return layout && ends && free && rounded && renamed && done && gone && summer && moves && overlap && valid;
  } finally { db = real; onChange = told; persist = save; planNow = clock; }
}
