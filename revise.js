// The revision planner: exams, their topics, and a few to go over each day. Loaded after plan.js.
// Records: exam|<id> { name, date, at }  topic|<id> { exam, name, step 0-6, due, last '' or day, at, first? (day first answered) }.
// A topic with no `last` is new. A few new ones are offered each day; that number is worked out when shown, never stored.
const REV_GAPS = [3, 7, 14, 30, 60, 90]; // days, after "Got it"
const REV_NEW = 4; // new topics a day for each exam, more when the exam is near
const REV_MIN = 10; // minutes a topic
const REV_ANSWERS = [['forgot', 'Forgot'], ['shaky', 'Shaky'], ['got', 'Got it']];

// ---- Rules (the date is always passed in) ----
const revShift = (day, n) => iso(addDays(fromIso(day), n));
const revDays = (from, to) => Math.round((fromIso(to) - fromIso(from)) / 86400000);
// the record after an answer. A due date on or after the exam means nothing more is needed for it.
function reviseAnswer(t, answer, exam, now) {
  const step = answer === 'got' ? Math.min(6, t.step + 1) : answer === 'shaky' ? t.step : 0;
  let due = revShift(now, answer === 'got' ? REV_GAPS[Math.min(step, REV_GAPS.length) - 1] : answer === 'shaky' ? 2 : 1);
  if (exam >= now) {
    const eve = revShift(exam, -1);
    due = now >= eve ? revShift(exam, 1) : due > eve ? eve : due;
  }
  return { ...t, step, due, last: now, first: t.first || now };
}
// What is due on a day, in order: soonest exam first, then the most overdue, then new ones as typed.
function reviseDue(exams, topics, now) {
  return exams.filter(e => e.date >= now).sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at).flatMap(e => {
    const mine = topics.filter(t => t.exam === e.id);
    const again = mine.filter(t => t.last && t.due <= now && t.due < e.date).sort((a, b) => a.due.localeCompare(b.due) || a.at - b.at);
    const unseen = mine.filter(t => !t.last && t.due <= now).sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
    const started = mine.filter(t => t.first === now).length; // already begun today, so they count against today's few
    const room = Math.max(REV_NEW, Math.ceil((unseen.length + started) / Math.max(1, revDays(now, e.date)))) - started;
    return again.concat(unseen.slice(0, Math.max(0, room)));
  });
}
// a pasted list: one topic a line, without bullets or numbers, blanks or repeats
function reviseLines(text, have = [], most = 100) {
  const seen = new Set(have.map(n => n.toLowerCase())), out = [];
  for (const line of String(text).split(/\r?\n/)) {
    const name = line.replace(/^\s*(?:(?:[-*•◦▪‣–—]|\(?\d{1,3}[.)])(?:\s+|$))+/, '').replace(/\s+/g, ' ').trim().slice(0, 120).trim();
    if (!name || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push(name);
    if (out.length === most) break;
  }
  return out;
}

// ---- Records ----
// ids go into the markup, so only letters and digits are shown
const exams = () => list('exam').filter(e => /^[a-z0-9]+$/i.test(e.id) && (RECORD_OK.exam || isObject)(e)).sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at);
const topics = () => list('topic').filter(t => /^[a-z0-9]+$/i.test(t.id) && (RECORD_OK.topic || isObject)(t));
const reviseNow = (now = today()) => reviseDue(exams(), topics(), now);
const revLabel = n => `Revision, ${plural(n, 'topic')}`;
const revState = (t, exam, now) => (!t.last ? 'Not started' : t.due >= exam.date ? 'Done until the exam' : t.due <= now ? 'Due today' : `Next ${nice(t.due)}`);
// the next day something will be due, and how much
function reviseNext(now = today()) {
  const all = exams(), mine = topics(), tomorrow = revShift(now, 1);
  const days = all.filter(e => e.date > now).flatMap(e => mine.filter(t => t.exam === e.id).map(t => (!t.last ? tomorrow : t.due > now && t.due < e.date ? t.due : '')));
  const day = days.filter(Boolean).sort()[0];
  return day ? { day, count: reviseDue(all, mine, day).length } : null;
}

// ---- School ----
function topicRow(t, e, now) {
  return `<div class="row"><button type="button" class="rowedit grow" data-topicedit="${t.key}" aria-label="Edit ${esc(t.name)}">${esc(t.name)}<br><span class="muted">${revState(t, e, now)}</span></button><button type="button" class="icon" data-del="${t.key}" aria-label="Delete ${esc(t.name)}">${ic('close')}</button></div>`;
}
const revFold = (id, label, body) => `<details class="donefold" data-fold="${id}" ${openFolds.has(id) ? 'open' : ''}><summary>${ic('right')}${label}</summary>${body}</details>`;
const examDelete = e => `<button type="button" class="icon" data-del="${e.key}" aria-label="Delete ${esc(e.name)} and its topics">${ic('close')}</button>`;
function examBlock(e, mine, now) {
  const left = revDays(now, e.date), secure = mine.filter(t => t.step >= 3).length, words = `${secure} of ${plural(mine.length, 'topic')} secure`;
  return `<div class="exam" data-exam="${e.id}"><div class="row"><span class="grow"><strong>${esc(e.name)}</strong><br><span class="muted">${nice(e.date)}, ${left ? plural(left, 'day') : 'today'}</span></span>${examDelete(e)}</div>`
    + (mine.length ? `<div class="bar" aria-hidden="true"><i style="width:${(secure / mine.length * 100).toFixed(1)}%"></i></div><p class="muted">${words}</p>`
      + revFold('rev' + e.id, 'Topics', mine.sort((a, b) => a.at - b.at).map(t => topicRow(t, e, now)).join('')) : '')
    + revFold('add' + e.id, 'Add topics', `<form data-form="topics" data-group="${e.id}"><textarea name="lines" required rows="4" aria-label="Topics for ${esc(e.name)}, one on each line" placeholder="One topic on each line"></textarea><button class="primary">Add topics</button></form>`) + '</div>';
}
function reviseCard() {
  const now = today(), all = exams(), mine = topics(), due = reviseDue(all, mine, now).length;
  const past = all.filter(e => e.date < now).reverse();
  const names = [...new Set(list('module').map(m => String(m.name)))];
  return card('Revision', (due ? `<div class="btns"><button type="button" class="primary" data-revise="1">Revise now, ${plural(due, 'topic')}</button></div>` : '')
    + (all.filter(e => e.date >= now).map(e => examBlock(e, mine.filter(t => t.exam === e.id), now)).join('') || empty('Add an exam and its topics. Each comes back before the day.'))
    + `<form data-form="exam"><input type="text" name="name" required maxlength="80" list="revmodules" placeholder="Exam subject" aria-label="Exam subject" autocomplete="off"><datalist id="revmodules">${names.map(n => `<option value="${esc(n)}">`).join('')}</datalist><input type="date" name="date" required min="${now}" aria-label="Exam date"><button>Add exam</button></form>`
    + (past.length ? revFold('pastexams', `Past exams (${past.length})`, past.map(e => `<div class="row"><span class="grow">${esc(e.name)}<br><span class="muted">${nice(e.date)}</span></span>${examDelete(e)}</div>`).join('')) : ''), 'revise');
}

// ---- Today, the day plan, Calendar, the week ----
function reviseToday(day) {
  const n = day === today() ? reviseNow().length : 0;
  return n ? card('Revision', `<button type="button" class="gymrow" data-revise="1">${ic('school')}<span class="grow">${revLabel(n)}, about ${gymSpan(n * REV_MIN)}</span>${ic('right')}</button>`, 'revise') : '';
}
// for the pick list in plan.js
function revisePick(day) {
  const n = day >= today() ? reviseNow(day).length : 0;
  return n ? `<button type="button" class="planpick" data-revpick="${revLabel(n)}" aria-pressed="false">${revLabel(n)}</button>` : '';
}
const reviseDates = (from, to) => exams().filter(e => e.date >= from && e.date <= to).map(e => ({ date: e.date, title: `Exam: ${e.name}` }));
// for weekReview (find.js)
function reviseLine(monday, end) {
  const n = topics().filter(t => t.last >= monday && t.last <= end).length;
  return n ? ['Revision', plural(n, 'topic')] : null;
}

// ---- The sheet: one topic at a time ----
let revRun = null; // { keys, at, undo: { key, was, said } }
function reviseOpen() {
  const keys = reviseNow().map(t => t.key);
  if (!keys.length) return;
  revRun = { keys, at: 0, undo: null };
  const box = editSheet();
  box.innerHTML = `<div class="sheet-head"><h2>Revision</h2><button type="button" class="icon" data-closeedit="1" aria-label="Close">${ic('close')}</button></div>
    <div class="revhead" role="status" aria-live="polite"></div><div class="revbody"></div><div class="revsaid"><p class="muted"></p><button type="button" data-revundo="1" hidden>Undo</button></div>`;
  revDraw();
  box.setAttribute('aria-label', 'Revision');
  box.showModal();
  box.querySelector('[data-revans=got]')?.focus({ preventScroll: true });
}
function revDraw() {
  const r = revRun, now = today();
  while (r.at < r.keys.length && !(get(r.keys[r.at]) && get('exam|' + get(r.keys[r.at]).exam))) r.at++; // deleted elsewhere
  const t = r.at < r.keys.length ? get(r.keys[r.at]) : null;
  let head, body;
  if (t) {
    const e = get('exam|' + t.exam), f = typeof focusState === 'function' && focusState();
    head = `<p class="muted revexam">${esc(e.name)}, ${r.at + 1} of ${r.keys.length}</p><p class="revtopic">${esc(t.name)}</p>`;
    body = `<p class="muted">Say or write what you remember before you check your notes.</p>
      <div class="revans">${REV_ANSWERS.map(([id, name]) => { const next = reviseAnswer(t, id, e.date, now).due; return `<button type="button" data-revans="${id}"><strong>${name}</strong><small>${next >= e.date ? 'Done' : nice(next)}</small></button>`; }).join('')}</div>
      <div class="btns"><button type="button" data-revfocus="1" ${f ? 'disabled' : ''}>${f ? 'Focus timer running' : 'Start 25 min focus'}</button></div>`;
  } else {
    const next = reviseNext(now);
    head = '<p class="revtopic">Done for today</p>';
    body = `<p class="muted">${next ? `Next: ${nice(next.day)}, ${plural(next.count, 'topic')}.` : 'Nothing more is due before your exams.'}</p>
      <div class="btns"><button type="button" class="primary" data-closeedit="1">Close</button></div>`;
  }
  const box = editSheet();
  box.querySelector('.revhead').innerHTML = head;
  box.querySelector('.revbody').innerHTML = body;
  box.querySelector('.revsaid p').textContent = r.undo ? r.undo.said : '';
  box.querySelector('[data-revundo]').hidden = !r.undo;
}
function reviseTap(answer) {
  const r = revRun, key = r && r.keys[r.at], t = key && get(key), e = t && get('exam|' + t.exam);
  if (!e) return;
  r.undo = { key, was: t, said: `${REV_ANSWERS.find(a => a[0] === answer)[1]}: ${t.name}` };
  set(key, reviseAnswer(t, answer, e.date, today()));
  r.at++;
  revDraw();
  render();
  editSheet().querySelector(`[data-revans="${answer}"], .btns [data-closeedit]`)?.focus({ preventScroll: true });
}
function reviseBack() {
  const r = revRun, u = r && r.undo;
  if (!u) return;
  if (get(u.key)) set(u.key, u.was);
  r.at = r.keys.indexOf(u.key);
  r.undo = null;
  revDraw();
  render();
  editSheet().querySelector('[data-revans=got]')?.focus({ preventScroll: true });
}
function topicOpen(key) {
  const t = get(key), e = t && get('exam|' + t.exam);
  if (!e) return;
  const box = editSheet();
  box.innerHTML = `<div class="sheet-head"><h2>Edit topic</h2><button type="button" class="icon" data-closeedit="1" aria-label="Close">${ic('close')}</button></div>
    <form data-form="topicedit" data-key="${esc(key)}"><label>Topic<input type="text" name="name" required maxlength="120" value="${esc(t.name)}" autocomplete="off"></label><button class="primary">Save changes</button>
      ${t.last && t.due > today() && e.date >= today() ? `<button type="button" data-revtoday="${esc(key)}">Move to due today</button>` : ''}</form>`;
  box.setAttribute('aria-label', 'Edit topic');
  box.showModal();
}
function topicFocus(key) {
  const el = document.querySelector(`#view [data-topicedit="${key}"]`);
  if (el) el.focus({ preventScroll: true });
}

// ---- Forms (app.js sends them here) and taps ----
function reviseSubmit(f, v) {
  const kind = f.dataset.form, name = String(v.name || '').trim();
  if (kind === 'exam') {
    if (!name || !isDay(v.date) || v.date < today()) return toast('Give a subject and a date from today on.');
    dropDrafts(f);
    const id = newId();
    openFolds.add('add' + id); // ready for its topics
    set('exam|' + id, { name: name.slice(0, 80), date: v.date, at: Date.now() });
    return render();
  }
  if (kind === 'topics') {
    const exam = f.dataset.group, names = reviseLines(v.lines, topics().filter(t => t.exam === exam).map(t => t.name));
    if (!get('exam|' + exam)) return;
    if (!names.length) return toast('No new topics there.');
    dropDrafts(f);
    offerUndo(`${plural(names.length, 'topic')} added`);
    const at = Date.now();
    names.forEach((n, i) => set('topic|' + newId(), { exam, name: n, step: 0, due: today(), last: '', at: at + i }));
    openFolds.delete('add' + exam);
    return render();
  }
  const key = f.dataset.key, old = get(key);
  if (!name) return;
  dropDrafts(f);
  if (old) set(key, { ...old, name: name.slice(0, 120) });
  editSheet().close();
  render();
  topicFocus(key);
}
// Deleting an exam takes its topics too. app.js removes the exam itself; polish.js has noted everything for Undo.
function dropTopics(examKey) {
  const id = examKey.slice(5);
  list('topic').filter(t => t.exam === id).forEach(t => set(t.key, null));
}
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.del && d.del.startsWith('exam|')) dropTopics(d.del);
  else if (d.revise) reviseOpen();
  else if (d.revans) reviseTap(d.revans);
  else if (d.revundo) reviseBack();
  else if (d.topicedit) topicOpen(d.topicedit);
  else if (d.revtoday) {
    const old = get(d.revtoday);
    if (old) { offerUndo('Moved to today'); set(d.revtoday, { ...old, due: today() }); }
    editSheet().close();
    render();
    topicFocus(d.revtoday);
  } else if (d.revfocus) {
    editSheet().close();
    focusStart({ kind: 'uni', length: '25' });
    render();
  }
});
document.addEventListener('keydown', e => {
  const answer = REV_ANSWERS[['1', '2', '3'].indexOf(e.key)];
  if (!answer || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input,textarea,select')) return;
  const button = document.querySelector(`#edit[open] [data-revans="${answer[0]}"]`);
  if (button) { e.preventDefault(); button.click(); }
});

// Self-check, run reviseCheck() in the console. Works on a copy and saves nothing.
function reviseCheck() {
  const real = db, told = onChange, save = persist;
  db = {}; onChange = () => {}; persist = () => {};
  try {
    const now = '2026-12-28', far = '2027-06-01', t = { exam: 'e', name: 'n', step: 0, due: now, last: '', at: 1 };
    const got = [0, 1, 2, 3, 4, 5, 6].map(step => reviseAnswer({ ...t, step }, 'got', far, now));
    const gaps = got.map(x => revDays(now, x.due)).join() === '3,7,14,30,60,90,90' && got.map(x => x.step).join() === '1,2,3,4,5,6,6';
    const on = (step, answer, exam) => reviseAnswer({ ...t, step }, answer, exam, now);
    const cap = on(4, 'got', '2027-01-07').due === '2027-01-06' && on(0, 'got', '2026-12-30').due === '2026-12-29'
      && on(0, 'got', '2026-12-29').due === '2026-12-30' && on(0, 'forgot', '2026-12-28').due === '2026-12-29';
    const other = on(3, 'shaky', far).step === 3 && on(3, 'shaky', far).due === '2026-12-30' && on(3, 'forgot', far).step === 0 && on(3, 'forgot', far).due === '2026-12-29';
    const rising = [0, 1, 2, 3, 4, 5, 6].every(step => on(step, 'forgot', far).due < on(step, 'shaky', far).due && on(step, 'shaky', far).due < on(step, 'got', far).due);
    const exam = (id, date, at = 1) => ({ id, date, at });
    const many = n => Array.from({ length: n }, (_, i) => ({ ...t, id: 'n' + String(i).padStart(2, '0'), at: i }));
    const count = (mine, date) => reviseDue([exam('e', date)], mine, now).length;
    const limit = count(many(30), far) === 4 && count(many(30), '2027-01-02') === 6 && count(many(9), '2026-12-28') === 9
      && count(many(30).map((x, i) => (i < 3 ? { ...x, last: now, first: now, due: far } : x)), far) === 1;
    const past = count(many(3), '2026-12-27') === 0;
    const two = [exam('late', far), exam('e', '2027-01-20')];
    const mine = [{ ...t, id: 'l', exam: 'late' }, { ...t, id: 'u2', at: 3 }, { ...t, id: 'u1', at: 2 }, { ...t, id: 'a', last: '2026-12-20', due: '2026-12-27' },
      { ...t, id: 'b', last: '2026-12-20', due: '2026-12-22' }, { ...t, id: 'c', last: '2026-12-20', due: '2026-12-29' }];
    const order = reviseDue(two, mine, now).map(x => x.id).join() === 'b,a,u1,u2,l';
    const clean = reviseLines('1. Cells\n- DNA\n\n• dna\n 2) Enzymes \n-\n3D shapes\n2024 paper\nOld', ['old']).join('|') === 'Cells|DNA|Enzymes|3D shapes|2024 paper'
      && reviseLines(Array.from({ length: 120 }, (_, i) => 'Topic ' + i).join('\n')).length === 100;
    set('exam|x', { name: 'X', date: far, at: 1 }); set('topic|p', { ...t, exam: 'x' }); set('topic|q', { ...t, exam: 'y' });
    dropTopics('exam|x'); set('exam|x', null);
    const gone = !get('exam|x') && !get('topic|p') && !!get('topic|q');
    const ok = RECORD_OK.topic, valid = ok(t) && ok({ ...t, first: now }) && RECORD_OK.exam({ name: 'x', date: now, at: 1 })
      && [{ step: 7 }, { step: 1.5 }, { name: '' }, { name: 'x'.repeat(121) }, { due: 'x' }, { last: 'x' }, { exam: 1 }].every(bad => !ok({ ...t, ...bad }));
    return gaps && rising && cap && other && limit && past && order && clean && gone && valid;
  } finally { db = real; onChange = told; persist = save; }
}
