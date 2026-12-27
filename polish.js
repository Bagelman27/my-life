// Undo, swipe actions, tap-a-chart and the buttons on empty screens. Loaded before app.js.

// ---- Message bar, with an optional Undo ----
let toastTimer = null;
function toast(text, undo) {
  let bar = document.getElementById('toast');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'toast';
    bar.setAttribute('role', 'status');
    document.body.append(bar);
  }
  bar.textContent = text;
  if (undo) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = 'Undo';
    button.onclick = () => { bar.hidden = true; undo(); };
    bar.append(button);
  }
  bar.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { bar.hidden = true; }, undo ? 7000 : 3500);
}

// Remember every record, let the action happen, then offer to put back what it changed.
function offerUndo(label, offered) { // offered: also given the Undo, for a button inside a dialog
  const before = new Map(Object.keys(db).map(k => [k, JSON.stringify(db[k].v)]));
  setTimeout(() => {
    // includes records the action created, such as ticking off a Minerva deadline
    const changed = Object.keys(db).map(k => [k, before.get(k) ?? 'null']).filter(([k, v]) => JSON.stringify(db[k].v) !== v);
    if (!changed.length) return;
    const undo = () => { changed.forEach(([k, v]) => set(k, JSON.parse(v))); render(); };
    toast(label, undo);
    if (offered) offered(undo);
  });
}
// Capture phase, so the records are read before anything is removed.
document.addEventListener('click', e => {
  const t = e.target.closest('[data-del],[data-uneat],[data-unneed],[data-cleardone],[data-clearbought],[data-stepdel]');
  if (!t) return;
  const label = t.getAttribute('aria-label');
  offerUndo(label ? label.replace(/^(Delete|Remove) (.*)$/, '$2 removed') : 'Cleared');
}, true);

document.addEventListener('click', e => {
  const t = e.target.closest('[data-add],[data-eat],[data-planeat],[data-yesterday]');
  if (!t) return;
  const d = t.dataset;
  if (d.add) {
    const m = METRICS.find(x => x.id === d.add.split('|')[2]);
    offerUndo(`+${d.n} ${m.unit} ${m.name.toLowerCase()}`);
  } else offerUndo(d.yesterday ? 'Meals added' : `${get(d.eat || d.planeat).name} added`);
}, true);

// ---- Swipe a row: right to tick, left to remove ----
let swipe = null;
const TICKS = 'button[data-done],button[data-got]', REMOVES = 'button[data-del],button[data-unneed]';
document.addEventListener('pointerdown', e => {
  const control = e.target.closest('button,input,select,a,label');
  if (e.pointerType !== 'touch' || (control && !control.matches('.rowedit'))) return;
  const row = e.target.closest('#view .row');
  if (row && row.querySelector(`${TICKS},${REMOVES}`)) swipe = { row, x: e.clientX, y: e.clientY, dx: 0, sideways: false };
});
document.addEventListener('pointermove', e => {
  if (!swipe) return;
  const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y;
  if (!swipe.sideways) {
    if (Math.abs(dy) > 10) swipe = null;
    else if (Math.abs(dx) > 10) swipe.sideways = true;
    return;
  }
  // only move towards a side that has an action
  swipe.dx = swipe.row.querySelector(dx > 0 ? TICKS : REMOVES) ? dx : 0;
  swipe.row.style.transform = `translateX(${swipe.dx}px)`;
  swipe.row.classList.toggle('swipe-tick', swipe.dx > 80);
  swipe.row.classList.toggle('swipe-remove', swipe.dx < -80);
});
// The browser's own click after a sideways swipe must not open the editor.
let swiped = false;
document.addEventListener('click', e => { if (swiped && e.target.closest('.rowedit')) { e.preventDefault(); e.stopPropagation(); } }, true);
function endSwipe(cancelled) {
  if (!swipe) return;
  const { row, dx, sideways } = swipe;
  swipe = null;
  row.style.transform = '';
  row.classList.remove('swipe-tick', 'swipe-remove');
  if (!cancelled && Math.abs(dx) > 80) swipeAction(row, dx);
  if (sideways) { swiped = true; setTimeout(() => { swiped = false; }, 300); }
}
function swipeAction(row, dx) {
  const button = row.querySelector(dx > 0 ? TICKS : REMOVES);
  if (dx > 0) offerUndo(button.classList.contains('on') ? 'Unticked' : 'Ticked off');
  button.click();
}
document.addEventListener('pointerup', () => endSwipe(false));
document.addEventListener('pointercancel', () => endSwipe(true));

// ---- Tap a chart to read it ----
document.addEventListener('click', e => {
  const bar = e.target.closest('.weekbars [title], .week-grid [title], .heat [title], .daysrow [title]');
  if (bar) return toast(bar.title);
  const svg = e.target.closest('svg[data-points]');
  if (!svg) return;
  const points = svg.dataset.points.split(';').map(p => p.split('|'));
  const box = svg.getBoundingClientRect(), tapped = (e.clientX - box.left) / box.width * 320;
  const first = fromIso(points[0][0]), span = fromIso(points[points.length - 1][0]) - first || 1;
  const at = ([date]) => 8 + (fromIso(date) - first) / span * 304;
  const nearest = points.reduce((best, p) => (Math.abs(at(p) - tapped) < Math.abs(at(best) - tapped) ? p : best));
  let mark = svg.querySelector('.mark');
  if (!mark) {
    mark = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    mark.setAttribute('class', 'mark');
    svg.append(mark);
  }
  for (const [name, value] of [['x1', at(nearest)], ['x2', at(nearest)], ['y1', 14], ['y2', 96]]) mark.setAttribute(name, value);
  toast(`${nice(nearest[0])}: ${nearest[1]} ${svg.dataset.unit}`);
});

// ---- Buttons on empty screens ----
const startButton = (form, label) => `<div class="btns"><button type="button" data-start="${form}">${label}</button></div>`;
document.addEventListener('click', e => {
  const t = e.target.closest('[data-start]');
  if (!t) return;
  const form = document.querySelector(`#view form[data-form="${t.dataset.start}"]`);
  if (!form) return;
  const fold = form.closest('details');
  if (fold) fold.open = true;
  form.scrollIntoView({ block: 'center' });
  form.querySelector('input:not([type=hidden])').focus({ preventScroll: true });
});
