// Checklists used again and again: tick things off, then reset for next time. Loaded after aims.js.
// Records: check|<id> { name, items: [{ t: words, d: done }] (0 to 40), at, used: day of the last tick or '' }.
// Two devices ticking different items at once keep the newest whole list; that is accepted.
const CL_MAX = 40, CL_LENGTH = 80;
const CL_STARTERS = [
  ['Match day', ['Boots', 'Shin pads', 'Kit and socks', 'Water bottle', 'Snack', 'Towel']],
  ['Going home', ['Keys', 'Phone and charger', 'Laptop and charger', 'Washing', 'Bins out', 'Windows shut', 'Heating off']],
  ['Exam day', ['Student card', 'Pens', 'Calculator', 'Water', 'Room and time checked', 'Phone off']]
];

// ids go into the markup, so only letters and digits are shown
const clAll = () => list('check').filter(c => /^[a-z0-9]+$/i.test(c.id) && (RECORD_OK.check || isObject)(c)).sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
const clDone = c => c.items.filter(x => x.d).length;
const clSize = c => (clDone(c) ? `${clDone(c)} of ${c.items.length}` : plural(c.items.length, 'thing'));
// ticked on today or yesterday, and not finished
const clRunning = (c, now = today()) => clDone(c) > 0 && clDone(c) < c.items.length && (c.used === now || c.used === iso(addDays(fromIso(now), -1)));
// typed lines to items; unchanged words keep their tick. revise.js cleans pasted lists.
function clItems(text, old = []) {
  const lines = typeof reviseLines === 'function' ? reviseLines(text, [], Infinity) : String(text).split('\n').map(s => s.trim()).filter(Boolean);
  return lines.map(line => line.slice(0, CL_LENGTH).trim()).map(t => ({ t, d: old.some(o => o.t === t && o.d) }));
}

// ---- Calendar and Today ----
function clCard() {
  const rows = clAll().map(c => `<button type="button" class="gymrow" data-clopen="${c.key}"><span class="grow">${esc(c.name)}</span><span class="muted">${clSize(c)}</span>${ic('right')}</button>`).join('');
  const starters = `<p class="muted">Lists to use again and again. Start with one of these, or add your own.</p><div class="btns">${CL_STARTERS.map(([name], i) => `<button type="button" data-clstarter="${i}">${name}</button>`).join('')}</div>`;
  return card('Checklists', (rows || starters) + '<form data-form="cl"><input type="text" name="name" required maxlength="40" placeholder="New list" aria-label="New list name" autocomplete="off"><button>Add a list</button></form>', 'checklists');
}
const clGoing = day => (day === today() ? clAll().filter(c => clRunning(c)) : []);
const clOpener = c => `<button type="button" class="rowedit grow" data-clopen="${c.key}">${esc(c.name)}, ${clSize(c)}</button>`;
// rows for the Things to do card, and bubbles for the Widgets tile
const clToday = day => clGoing(day).map(c => `<div class="row clrow">${clOpener(c)}${ic('right')}</div>`).join('');
const clBubbles = day => clGoing(day).map(c => `<div class="w-bubble clbubble">${clOpener(c)}</div>`).join('');

// ---- The sheet ----
let clState = null; // { key, undo: the items before a reset }
function clShow(key, html, label) {
  const box = editSheet();
  box.innerHTML = `<div class="sheet-head"><h2>${esc(label)}</h2><button type="button" class="icon" data-closeedit="1" aria-label="Close">${ic('close')}</button></div>${html}`;
  box.setAttribute('aria-label', label);
  if (!box.open) box.showModal();
}
function clDraw() {
  const c = get(clState.key);
  if (!c) return editSheet().close(); // deleted on the other device
  const done = clDone(c), all = c.items.length;
  clShow(clState.key, `<div class="clsheet">${c.items.map((x, i) => `<button type="button" class="clitem" data-cltick="${i}" aria-pressed="${x.d}"><span class="clbox" aria-hidden="true">${ic('check')}</span><span>${esc(x.t)}</span></button>`).join('') || '<p class="muted">Nothing on this list yet. Press Edit to add to it.</p>'}
    <p class="muted" role="status">${!all ? '' : done === all ? 'All done.' : `${done} of ${all}`}</p>
    <div class="btns"><button type="button" data-clreset="1" ${done ? '' : 'disabled'}>Reset</button><button type="button" data-cledit="1">Edit</button><button type="button" data-clundo="1" ${clState.undo ? '' : 'hidden'}>Undo</button></div></div>`, c.name);
}
function clOpen(key) {
  if (!get(key)) return;
  clState = { key, undo: null };
  clDraw();
}
function clEdit() {
  const c = get(clState.key);
  if (!c) return editSheet().close();
  clShow(clState.key, `<form data-form="cledit" data-group="${clState.key.slice(6)}"><label>Name<input type="text" name="name" required maxlength="40" value="${esc(c.name)}" autocomplete="off"></label>
    <label>Items, one on each line<textarea name="lines" rows="9">${esc(c.items.map(x => x.t).join('\n'))}</textarea></label>
    <p class="late" role="alert"></p><button class="primary">Save</button><button type="button" data-del="${clState.key}" data-cldel="1" aria-label="Delete ${esc(c.name)}">Delete list</button></form>`, 'Edit list');
}
// redraw in place: the sheet stays where it was scrolled to
function clRedraw(focus) {
  const box = editSheet(), top = box.scrollTop;
  clDraw();
  box.scrollTop = top;
  render();
  box.querySelector(focus)?.focus({ preventScroll: true });
}
function clTick(i) {
  const c = clState && get(clState.key);
  if (!c) return clState && clDraw();
  if (!c.items[i]) return;
  clState.undo = null;
  set(clState.key, { ...c, items: c.items.map((x, n) => (n === i ? { ...x, d: !x.d } : x)), used: today() });
  clRedraw(`[data-cltick="${i}"]`);
}
function clReset() {
  const c = clState && get(clState.key);
  if (!c) return clState && clDraw();
  clState.undo = c.items;
  set(clState.key, { ...c, items: c.items.map(x => ({ ...x, d: false })) });
  clRedraw('[data-clundo]');
}
function clUndo() {
  const c = clState && get(clState.key);
  if (!c) return clState && clDraw();
  if (!clState.undo) return;
  set(clState.key, { ...c, items: clState.undo });
  clState.undo = null;
  clRedraw('[data-clreset]');
}
function clNew(name, items) {
  const key = 'check|' + newId();
  set(key, { name, items: items.map(t => ({ t, d: false })), at: Date.now(), used: '' });
  render();
  clOpen(key);
  return key;
}
function clSubmit(f, v) {
  const name = String(v.name || '').trim().slice(0, 40);
  if (!name) return;
  if (f.dataset.form === 'cl') { dropDrafts(f); clNew(name, []); return clEdit(); }
  const key = 'check|' + f.dataset.group, c = get(key);
  if (!c) return editSheet().close();
  const items = clItems(v.lines || '', c.items), over = items.length - CL_MAX;
  // nothing is saved and the form stays as typed
  if (over > 0) return void (f.querySelector('[role=alert]').textContent = `A list holds ${CL_MAX} items. Take out ${over}.`);
  dropDrafts(f);
  set(key, { ...c, name, items });
  render();
  clOpen(key);
  editSheet().querySelector('[data-cledit]')?.focus({ preventScroll: true });
}
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.clopen) clOpen(d.clopen);
  else if (d.cltick) clTick(+d.cltick);
  else if (d.clreset) clReset();
  else if (d.clundo) clUndo();
  else if (d.cledit) clEdit();
  else if (d.clstarter) clNew(...CL_STARTERS[d.clstarter]);
  else if (d.cldel) editSheet().close(); // app.js deletes; polish.js offers Undo
});

// Self-check, run listsCheck() in the console. Works on a copy and saves nothing.
function listsCheck() {
  const real = db, told = onChange, save = persist;
  db = {}; onChange = () => {}; persist = () => {};
  try {
    const ok = RECORD_OK.check, one = { t: 'x', d: false }, good = { name: 'n', items: [one], at: 1, used: '' };
    const valid = ok(good) && ok({ ...good, items: [] }) && ok({ ...good, items: Array(40).fill(one), used: '2026-12-28' })
      && [{ name: '' }, { name: 'x'.repeat(41) }, { items: Array(41).fill(one) }, { items: [{ t: '', d: false }] }, { items: [{ t: 'x'.repeat(81), d: false }] }, { items: [{ t: 'x', d: 1 }] }, { items: 'x' }, { at: 'x' }, { used: 'x' }].every(bad => !ok({ ...good, ...bad }));
    const kept = clItems('- Boots\n2. Towel\n\nboots\nSocks', [{ t: 'Towel', d: true }, { t: 'Gone', d: true }]).map(x => x.t + +x.d).join() === 'Boots0,Towel1,Socks0'
      && clItems(Array.from({ length: 50 }, (_, i) => 'i' + i).join('\n')).length === 50 && clItems('x'.repeat(100))[0].t.length === 80;
    const run = used => clRunning({ items: [{ t: 'a', d: true }, { t: 'b', d: false }], used }, '2027-01-01');
    const days = run('2027-01-01') && run('2026-12-31') && !run('2026-12-30') && !run('') && !clRunning({ items: [{ t: 'a', d: true }], used: '2027-01-01' }, '2027-01-01')
      && !clRunning({ items: [{ t: 'a', d: false }], used: '2027-01-01' }, '2027-01-01');
    set('check|a', { name: 'Kit', items: [{ t: 'a', d: true }, { t: 'b', d: false }], at: 1, used: '2027-01-01' });
    const size = clSize(get('check|a')) === '1 of 2';
    set('check|a', { ...get('check|a'), items: get('check|a').items.map(x => ({ ...x, d: false })) });
    return valid && kept && days && size && clSize(get('check|a')) === '2 things' && !clRunning(get('check|a'), '2027-01-01');
  } finally { db = real; onChange = told; persist = save; }
}
