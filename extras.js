// Quick add, the daily summary line and deadline grouping. Loaded before app.js.

// Saved meals, most recently eaten first.
function recentMeals() {
  const last = {};
  list('eaten').forEach(e => { last[e.name] = Math.max(last[e.name] || 0, db[e.key].u); });
  return savedMeals().sort((a, b) => (last[b.name] || 0) - (last[a.name] || 0));
}

// ---- One line about today ----
function summaryLine() {
  const d = today(), parts = [];
  const slept = dayVal(d, 'sleep');
  if (slept) parts.push(`slept ${slept} h`);
  const start = get('cfg|start'), week = programmeWeek(start, d), w = gym();
  if (w && week >= 1 && week <= 24) {
    const session = w.gymToday(week, DOW[new Date().getDay()]);
    parts.push(!session ? 'no gym today' : session.list.length && session.list.every(x => x.done) ? 'gym done' : !session.list.length && session.skipped?.length ? 'gym skipped' : 'gym day');
  }
  // deadlines have their own "Due next" card, so they are only said here when that is hidden
  if (look.hide.includes('due')) {
    const open = tasks().filter(t => !t.done), late = open.filter(t => t.due < d).length, now = open.filter(t => t.due === d).length;
    if (late) parts.push(`${late} deadline${late === 1 ? '' : 's'} overdue`);
    if (now) parts.push(`${now} deadline${now === 1 ? '' : 's'} due today`);
    if (!late && !now && open.length) {
      const days = daysUntil(open.map(t => t.due).sort()[0]);
      parts.push(`next deadline in ${days} day${days === 1 ? '' : 's'}`);
    }
  }
  const text = parts.join(', ');
  return text ? `<p class="summary">${text[0].toUpperCase() + text.slice(1)}.</p>` : '';
}

// ---- Deadlines under headings ----
// school: the finished ones fold away, newest first
function groupedTasks(rows, school) {
  const d = today(), week = iso(addDays(new Date(), 7));
  return [['Overdue', t => !t.done && t.due < d], ['Today', t => !t.done && t.due === d],
    ['Next 7 days', t => !t.done && t.due > d && t.due <= week], ['Later', t => !t.done && t.due > week], ['Done', t => t.done]]
    .map(([name, test]) => {
      const mine = rows.filter(test);
      if (!mine.length) return '';
      const draw = some => some.map(t => taskRow(t, school)).join('');
      if (!school || name !== 'Done') return `<h3 class="when">${name}</h3>${draw(mine)}`;
      // a tick has no date of its own, so the record's last change is taken as when it was done
      mine.sort((a, b) => ((db[b.key] || {}).u || 0) - ((db[a.key] || {}).u || 0));
      return doneFold('school', mine.length, draw(mine.slice(0, 30)) + (mine.length > 30 ? empty('The newest 30 are shown.') : ''));
    }).join('');
}
// A folded "Done (n)" list. Whether it is open is remembered while the app is, so a redraw leaves it alone.
const openFolds = new Set();
document.addEventListener('toggle', e => {
  const id = e.target.dataset && e.target.dataset.fold;
  if (id) openFolds[e.target.open ? 'add' : 'delete'](id);
}, true);
const doneFold = (id, count, body) => `<details class="donefold" data-fold="${id}" ${openFolds.has(id) ? 'open' : ''}><summary>${ic('right')}Done (${count})</summary>${body}</details>`;

// ---- Quick add ----
const sheet = () => document.getElementById('quick');
function openQuick() {
  const meals = recentMeals().slice(0, 3);
  // type.js may be missing half-way through an update
  const typed = typeof typeForm === 'function';
  if (typed) delete typeSaid.quick;
  sheet().innerHTML = `<div class="sheet-head"><h2>Quick add</h2><button class="icon" data-closequick="1" aria-label="Close">${ic('close')}</button></div>
    ${typed ? typeForm('quick') : '<form data-form="todo" data-group="quick"><input type="text" name="title" required placeholder="Something to do" aria-label="New to-do"><input type="hidden" name="due" value=""><button>Add</button></form>'}
    <div class="btns"><button data-add="day|${viewDay()}|water" data-n="250">+250 ml water</button><button data-add="day|${viewDay()}|water" data-n="500">+500 ml water</button></div>
    ${meals.map(m => `<div class="row"><span class="grow">${esc(m.name)}<br><span class="muted">${brief(m)}</span></span><button data-eat="${m.key}">Ate this</button></div>`).join('')}
    <div class="btns"><button data-newmeal="1">${meals.length ? 'Another meal' : 'Add a meal'}</button></div>
    <form data-form="weight" data-group="quick"><input type="number" step="0.1" min="20" max="400" name="kg" required placeholder="Weight, kg" aria-label="Weight in kg"><button>Save</button></form>
    <form data-form="study" data-group="quick"><input type="number" name="min" min="1" required placeholder="Study minutes" aria-label="Study minutes"><input type="hidden" name="note" value="Study"><button value="uni">Uni</button><button value="poker">Poker</button></form>`;
  sheet().showModal();
  if (!typed) return;
  typeReady();
  // no keyboard jumping up on a touch screen
  if (matchMedia('(hover:hover) and (pointer:fine)').matches) sheet().querySelector('[name=line]').focus();
}

document.addEventListener('click', e => {
  if (e.target === sheet()) return sheet().close(); // tapped outside the panel
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.openquick) return openQuick();
  if (d.newmeal) { builderOpen = true; location.hash = 'food'; }
  if (d.yesterday) {
    eatenOn(iso(addDays(fromIso(viewDay()), -1))).forEach(m => eat(m, viewDay()));
    render(); status('Added what you ate the day before', true);
  }
  if (sheet().open && (d.closequick || d.newmeal || d.eat || d.add)) sheet().close();
});
// the "type anything" box stays open, so several things can be added
document.addEventListener('submit', e => { if (sheet().open && e.target.dataset.form !== 'type') sheet().close(); });
// adding something redraws the nav, so the + that opened the sheet is gone: put focus on the new one
sheet().addEventListener('close', () => { if (document.activeElement === document.body) document.querySelector('#nav .navadd').focus({ preventScroll: true }); });

// Drag the sheet down by its top to close it (phone layout only).
let pull = null;
document.addEventListener('pointerdown', e => {
  if (e.target.closest('#quick .sheet-head') && !e.target.closest('button') && matchMedia('(max-width: 799px)').matches) {
    pull = { y: e.clientY, by: 0 };
  }
});
document.addEventListener('pointermove', e => {
  if (!pull) return;
  pull.by = Math.max(0, e.clientY - pull.y);
  sheet().style.transform = `translateY(${pull.by}px)`;
});
function endPull(close) {
  if (!pull) return;
  if (close && pull.by > 90) sheet().close();
  pull = null;
  sheet().style.transform = '';
}
document.addEventListener('pointerup', () => endPull(true));
document.addEventListener('pointercancel', () => endPull(false));
