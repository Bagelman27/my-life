// Weekly aims: up to three, chosen around the start of the week and seen all week. Loaded after revise.js.
// Records: aims|<monday> { list: [{ t: words, d: done }] (1 to 3), at }, null once emptied.
const AIMS_MAX = 3, AIMS_LENGTH = 80;

// the only place the time is read, so it can be replaced to try another time of week
function aimsNow() { return new Date(); }
const aimsMonday = (now = aimsNow()) => iso(mondayOf(now));
const aimsStep = (monday, days) => iso(addDays(fromIso(monday), days));
// the week it is time to choose for: the coming one from Sunday noon, this one on Monday and Tuesday, else none
function aimsOffer(now = aimsNow()) {
  const day = now.getDay();
  return day === 0 && now.getHours() >= 12 ? iso(addDays(now, 1)) : day === 1 || day === 2 ? aimsMonday(now) : '';
}
function aimsGet(monday) {
  const r = get('aims|' + monday);
  return r && (RECORD_OK.aims || isObject)(r) ? r : null;
}
// typed words to a list: blanks and repeats dropped, and words that are unchanged keep their tick
function aimsList(texts, old = []) {
  const out = [];
  texts.forEach(text => {
    const t = String(text || '').trim().slice(0, AIMS_LENGTH).trim();
    if (t && out.length < AIMS_MAX && !out.some(a => a.t.toLowerCase() === t.toLowerCase())) out.push({ t, d: old.some(a => a.t === t && a.d) });
  });
  return out;
}
function aimsSave(monday, texts) {
  const key = 'aims|' + monday, old = aimsGet(monday), next = aimsList(texts, old ? old.list : []);
  if (JSON.stringify(next) === JSON.stringify(old ? old.list : [])) return false;
  set(key, next.length ? { list: next, at: Date.now() } : null);
  return true;
}
// up to three from what is already there
function aimsSuggest(monday, now = iso(aimsNow()), sessions = gymSessions) {
  const sunday = aimsStep(monday, 6), from = now > monday ? now : monday, out = [];
  const due = tasks().filter(t => !t.done && t.due >= monday && t.due <= sunday).sort((a, b) => a.due.localeCompare(b.due))[0];
  if (due) out.push(`Finish ${shortTitle(due.title)}`);
  const exam = typeof exams === 'function' && exams().find(e => e.date >= from && e.date <= aimsStep(from, 21));
  if (exam) out.push(`Revise for ${exam.name}`);
  const n = sessions(monday).length;
  if (n) out.push(n === 1 ? 'Do the gym session' : `Do all ${n} gym sessions`);
  return out.map(t => t.slice(0, AIMS_LENGTH).trim());
}

// ---- Today ----
const aimsAsk = () => { const offer = aimsOffer(); return offer && !aimsGet(offer) ? offer : ''; };
const aimsShown = () => !!(aimsGet(aimsMonday()) || aimsAsk());
function aimsAskRow(monday) {
  return `<button type="button" class="gymrow" data-aimsedit="${monday}">${ic('star')}<span class="grow muted">Choose ${monday > aimsMonday() ? 'next' : 'this'} week’s aims</span>${ic('right')}</button>`;
}
function aimsCard(day) {
  if (day !== today()) return '';
  const monday = aimsMonday(), r = aimsGet(monday), ask = aimsAsk();
  if (!r) return ask ? `<section class="group aims"><div class="panel">${aimsAskRow(ask)}</div></section>` : '';
  const done = r.list.filter(a => a.d).length, n = r.list.length;
  return card('This week', r.list.map((a, i) => `<div class="row habit"><span class="grow">${esc(a.t)}</span><button type="button" class="tick ${a.d ? 'on' : ''}" data-aim="${monday}|${i}" aria-pressed="${a.d}" aria-label="${esc(a.t)}, ${a.d ? 'done' : 'not done'}">${ic('check')}</button></div>`).join('')
    + `<div class="row"><span class="grow muted">${done < n ? `${done} of ${n} done` : ['Done.', 'Both done.', 'All three done.'][n - 1]}</span><button type="button" data-aimsedit="${monday}" aria-label="Edit this week’s aims">Edit</button></div>`
    + (ask && ask !== monday ? aimsAskRow(ask) : ''), 'aims');
}
// the way in from the Also list when there is no card
function aimsLink(day) {
  const hidden = look.hide.includes('aims');
  if (!hidden && day === today() && aimsShown()) return '';
  const ask = aimsAsk(), monday = ask && (hidden || !aimsGet(aimsMonday())) ? ask : aimsMonday();
  return `<a class="row area-calendar planrow" href="#today" data-aimsedit="${monday}">${ic('star')}<span class="grow">Aims for ${monday > aimsMonday() ? 'next' : 'this'} week</span>${ic('right')}</a>`;
}
// for weekReview (find.js)
function aimsLine(monday) {
  const r = aimsGet(monday);
  return r ? ['Aims', `${r.list.filter(a => a.d).length} of ${r.list.length} done`] : null;
}

// ---- The sheet ----
function aimsOpen(monday) {
  const r = aimsGet(monday), last = aimsGet(aimsStep(monday, -7)), heading = 'Aims for ' + weekLabel(weekDays(monday));
  const fill = t => `<button type="button" class="planpick" data-aimsfill="${esc(t)}">${esc(t)}</button>`;
  const left = last ? last.list.filter(a => !a.d) : [], ideas = aimsSuggest(monday).filter(t => !left.some(a => a.t === t));
  const box = editSheet();
  box.innerHTML = `<div class="sheet-head"><h2>${heading}</h2><button type="button" class="icon" data-closeedit="1" aria-label="Close">${ic('close')}</button></div>
    <form data-form="aims" data-group="${monday}">${left.length ? `<p class="muted">Not finished last week</p>${left.map(a => fill(a.t)).join('')}` : ''}${ideas.length ? `<p class="muted">Suggestions</p>${ideas.map(fill).join('')}` : ''}
      ${Array.from({ length: AIMS_MAX }, (_, i) => `<label>Aim ${i + 1}<input type="text" name="a${i}" maxlength="${AIMS_LENGTH}" value="${esc(r && r.list[i] ? r.list[i].t : '')}" autocomplete="off"></label>`).join('')}
      <p class="muted" role="status"></p><button class="primary">Save</button></form>`;
  box.setAttribute('aria-label', heading);
  box.showModal();
}
// a suggestion goes in the next empty box
function aimsFill(f, text) {
  const boxes = Array.from({ length: AIMS_MAX }, (_, i) => f.elements['a' + i]), t = text.slice(0, AIMS_LENGTH);
  const there = boxes.some(b => b.value.trim().toLowerCase() === t.toLowerCase()), free = boxes.find(b => !b.value.trim());
  if (!there && free) free.value = t;
  f.querySelector('[role=status]').textContent = there ? 'Already in a box.' : free ? '' : 'All three boxes are full.';
}
function aimsSubmit(f, v) {
  const monday = f.dataset.group;
  dropDrafts(f);
  offerUndo('Aims saved');
  aimsSave(monday, [v.a0, v.a1, v.a2]);
  editSheet().close();
  render();
  const el = document.querySelector(`#view [data-aimsedit="${monday}"]`);
  if (el) el.focus({ preventScroll: true });
}
function aimsTick(at) {
  const [monday, i] = at.split('|'), r = aimsGet(monday);
  if (!r || !r.list[i]) return;
  offerUndo(r.list[i].d ? 'Unticked' : 'Ticked off');
  set('aims|' + monday, { ...r, list: r.list.map((a, n) => (n === +i ? { ...a, d: !a.d } : a)) });
  render();
  const el = document.querySelector(`#view [data-aim="${at}"]`);
  if (el) el.focus({ preventScroll: true });
}
document.addEventListener('click', e => {
  const t = e.target.closest('button,[data-aimsedit]'); if (!t) return;
  const d = t.dataset;
  if (d.aimsedit) { e.preventDefault(); aimsOpen(d.aimsedit); }
  else if (d.aim) aimsTick(d.aim);
  else if (d.aimsfill) aimsFill(t.closest('form'), d.aimsfill);
});

// Self-check, run aimsCheck() in the console. Works on a copy and saves nothing.
// 2026-12-28 is a Monday, and its week runs into 2027.
function aimsCheck() {
  const real = db, told = onChange, save = persist, clock = aimsNow;
  db = {}; onChange = () => {}; persist = () => {};
  try {
    const at = (day, h = 9, m = 0) => aimsOffer(new Date(2026, 11, day, h, m));
    const offers = at(27, 11, 59) === '' && at(27, 12) === '2026-12-28' && at(28) === '2026-12-28' && at(29, 23, 59) === '2026-12-28' && at(30, 0) === '';
    const year = aimsOffer(new Date(2027, 0, 3, 13)) === '2027-01-04' && aimsMonday(new Date(2027, 0, 1)) === '2026-12-28' && aimsStep('2026-12-28', 7) === '2027-01-04';
    const ok = RECORD_OK.aims, one = { t: 'x', d: false }, good = { list: [one], at: 1 };
    const valid = ok(good) && ok(good, 'aims|2026-12-28') && !ok(good, 'aims|2026-12-29') && !ok(good, 'aims|x')
      && [{ list: [] }, { list: [one, one, one, one] }, { list: [{ t: '', d: false }] }, { list: [{ t: 'x'.repeat(81), d: false }] }, { list: [{ t: 'x', d: 1 }] }, { at: 'x' }].every(bad => !ok({ ...good, ...bad }));
    aimsSave('2026-12-28', ['Read', ' ', 'read']);
    const dropped = aimsGet('2026-12-28').list.length === 1;
    set('aims|2026-12-28', { list: [{ t: 'Read', d: true }, { t: 'Run', d: true }], at: 1 });
    aimsSave('2026-12-28', ['Swim', 'Read', 'run']);
    const kept = aimsGet('2026-12-28').list.map(a => a.t + +a.d).join() === 'Swim0,Read1,run0' && aimsLine('2026-12-28')[1] === '1 of 3 done';
    aimsSave('2026-12-28', ['', '', '']);
    const emptied = get('aims|2026-12-28') === null && aimsLine('2026-12-28') === null;
    set('school|a', { title: 'Essay', due: '2027-01-02', done: false });
    set('school|b', { title: 'Later', due: '2027-01-03', done: false });
    set('exam|x', { name: 'Biology', date: '2027-01-18', at: 1 });
    const three = aimsSuggest('2026-12-28', '2026-12-27', () => [true, false]).join('|') === 'Finish Essay|Revise for Biology|Do all 2 gym sessions';
    set('exam|x', { name: 'Biology', date: '2027-01-19', at: 1 });
    const none = aimsSuggest('2027-01-11', '2026-12-27', () => []).join('|') === 'Revise for Biology' && aimsSuggest('2026-12-28', '2026-12-27', () => []).join('|') === 'Finish Essay';
    return offers && year && valid && dropped && kept && emptied && three && none;
  } finally { db = real; onChange = told; persist = save; aimsNow = clock; }
}
