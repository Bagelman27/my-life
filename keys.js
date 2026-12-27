// Single-key shortcuts for a keyboard, the list of them, and the switch in Settings. Loaded after type.js.
// Nothing is saved with the data: whether they are on is kept on this device only.
const KEYS_STORE = 'life:keys';
const keysOn = () => localStorage.getItem(KEYS_STORE) !== 'off';
const KEYS_DAYS = ['today', 'health', 'food', 'calendar']; // screens with a day, week or month to step through

// What a key press means, or ''. ctx: { on, screen, screens (how many are in the bar), typing, arrows (something
// focused wants them), dialog: false, true, or 'keys' for the list of keys }
function keysAction(e, ctx) {
  if (e.isComposing || e.defaultPrevented) return '';
  const key = String(e.key || ''), letter = key.toLowerCase();
  // search by Ctrl or Cmd K works from a box too, and with the single keys switched off
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && letter === 'k') return e.repeat || ctx.dialog ? '' : 'search';
  if (!ctx.on || e.ctrlKey || e.metaKey || e.altKey || ctx.typing) return '';
  if (ctx.dialog) return ctx.dialog === 'keys' && key === '?' && !e.repeat ? 'close' : '';
  if (key === 'ArrowLeft' || key === 'ArrowRight') return e.shiftKey || ctx.arrows || !KEYS_DAYS.includes(ctx.screen) ? '' : key === 'ArrowLeft' ? 'prev' : 'next';
  if (e.repeat) return '';
  if (/^[1-9]$/.test(key)) return +key <= ctx.screens ? 'screen:' + key : '';
  if (letter === 'n' || key === '+') return 'quick';
  if (key === '/') return 'search';
  if (key === '?') return 'help';
  if (letter === 't') return KEYS_DAYS.includes(ctx.screen) ? 'today' : '';
  if (letter === 'p') return 'plan';
  return letter === 'w' && ctx.screen === 'today' ? 'design' : '';
}

// the screens in the bar as it is shown now
const keysScreens = () => [...document.querySelectorAll('#nav button[data-tab]')].filter(b => b.getClientRects().length);
function keysContext(target) {
  const is = s => !!target.matches?.(s), dialog = document.querySelector('dialog[open]') || target.ownerDocument?.querySelector('dialog[open]');
  const row = target.closest?.('.chips,.scroll');
  return {
    on: keysOn(), screen: tab, screens: keysScreens().length,
    typing: is('input:not([type=checkbox],[type=radio],[type=range],[type=button],[type=submit],[type=file],[type=color]),textarea,select') || !!target.isContentEditable,
    arrows: !!target.closest?.('input[type=range],input[type=radio],[role=radiogroup],[role=slider],.w-wheel') || !!(row && row.scrollWidth > row.clientWidth) || (typeof drag !== 'undefined' && !!drag),
    dialog: !dialog ? false : dialog.querySelector('.keyshelp') ? 'keys' : true
  };
}
// press the first of these that is on screen and not switched off
function keysPress(selector) {
  const el = [...document.querySelectorAll(selector)].find(x => !x.disabled && x.getClientRects().length);
  if (el) el.click();
}
function keysRun(action) {
  if (action.startsWith('screen:')) return keysScreens()[action.slice(7) - 1].click();
  if (action === 'quick') {
    openQuick();
    return void document.querySelector('#quick [name=line], #quick input')?.focus();
  }
  if (action === 'search') return document.getElementById('findbtn').click();
  if (action === 'help') return keysHelp();
  if (action === 'close') return editSheet().close();
  if (action === 'prev' || action === 'next') {
    const by = action === 'prev' ? -1 : 1;
    const what = tab !== 'calendar' ? 'shift' : calView() === 'day' ? 'planday' : calView() === 'week' ? 'calweek' : 'month';
    return keysPress(`#view [data-${what}="${by}"]`);
  }
  if (action === 'today') {
    if (tab !== 'calendar') return keysPress('#view [data-shift="0"]');
    calDay = today(); calMonth = calDay.slice(0, 7);
    return redrawKeeping();
  }
  if (action === 'plan' && typeof showDay === 'function') {
    showDay(planDate());
    return showScreen('calendar', () => {});
  }
  if (action === 'design') keysPress('#designbtn');
}
function keysDown(e) {
  const action = keysAction(e, keysContext(e.target));
  if (!action) return;
  e.preventDefault();
  if (e.target.ownerDocument !== document) window.focus(); // out of the gym frame, so the next key lands here
  keysRun(action);
}
document.addEventListener('keydown', keysDown);
// the gym has its own document. The same function is never added twice.
const keysFrame = document.getElementById('gym');
const keysAttach = () => keysFrame?.contentDocument?.addEventListener('keydown', keysDown);
keysFrame?.addEventListener('load', keysAttach);
keysAttach();

// ---- The list and the switch ----
const keysRows = rows => rows.map(([keys, what]) => `<div class="keyrow"><span>${keys.map(k => `<kbd>${esc(k)}</kbd>`).join(' ')}</span><span>${esc(what)}</span></div>`).join('');
function keysHelp() {
  const mac = /Mac|iP/.test(navigator.platform);
  const groups = [
    ['Screens', keysScreens().slice(0, 9).map((b, i) => [[String(i + 1)], b.textContent.trim().replace(/\d+$/, '')])],
    ['Anywhere', [[['N', '+'], 'Quick add'], [['/', mac ? '⌘ K' : 'Ctrl K'], 'Search'], [['P'], 'Plan the day'], [['?'], 'These keys']]],
    ['Days', [[['←', '→'], 'Back or on'], [['T'], 'Back to today'], [['W'], 'Classic or Widgets, on Today']]]
  ];
  const box = editSheet();
  box.innerHTML = `<div class="sheet-head"><h2>Keys</h2><button type="button" class="icon" data-closeedit="1" aria-label="Close">${ic('close')}</button></div>
    <div class="keyshelp">${groups.map(([name, rows]) => `<section><h3 class="when">${name}</h3>${keysRows(rows)}</section>`).join('')}</div>`;
  box.setAttribute('aria-label', 'Keys');
  if (!box.open) box.showModal();
}
function keysCard() {
  if (!matchMedia('(hover:hover) and (pointer:fine)').matches) return '';
  const on = keysOn();
  return card('Keyboard', `<div class="row"><span class="grow">Single-key shortcuts${on ? '<br><span class="muted">Press ? for keys</span>' : ''}</span><button type="button" class="tick ${on ? 'on' : ''}" data-keyson="1" aria-pressed="${on}" aria-label="Single-key shortcuts">${ic('check')}</button></div>
    <div class="btns"><button type="button" data-keyshelp="1">Show the keys</button></div>`, 'keyboard');
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-keyson],[data-keyshelp]');
  if (!t) return;
  if (t.dataset.keyshelp) return keysHelp();
  if (keysOn()) localStorage.setItem(KEYS_STORE, 'off'); else localStorage.removeItem(KEYS_STORE);
  render();
  document.querySelector('#view [data-keyson]')?.focus({ preventScroll: true });
});

// Self-check, run keysCheck() in the console.
function keysCheck() {
  const base = { on: true, screen: 'today', screens: 9, typing: false, arrows: false, dialog: false };
  const is = (key, want, ctx = {}, e = {}) => keysAction({ key, ...e }, { ...base, ...ctx }) === want;
  const plain = is('1', 'screen:1') && is('9', 'screen:9') && is('9', '', { screens: 8 }) && is('0', '') && is('n', 'quick') && is('+', 'quick', {}, { shiftKey: true })
    && is('/', 'search') && is('?', 'help', {}, { shiftKey: true }) && is('t', 'today') && is('p', 'plan', { screen: 'poker' }) && is('w', 'design') && is('w', '', { screen: 'food' })
    && is('t', '', { screen: 'poker' }) && is('ArrowLeft', 'prev') && is('ArrowRight', 'next', { screen: 'calendar' }) && is('ArrowLeft', '', { screen: 'school' }) && is('x', '') && is('Enter', '');
  const capitals = is('N', 'quick') && is('T', 'today') && is('P', 'plan') && is('W', 'design') && is('K', 'search', {}, { ctrlKey: true });
  const held = is('k', 'search', {}, { ctrlKey: true }) && is('k', 'search', { typing: true }, { metaKey: true }) && is('k', 'search', { on: false }, { ctrlKey: true })
    && is('k', '', {}, { ctrlKey: true, shiftKey: true }) && is('k', '', {}, { ctrlKey: true, altKey: true }) && is('k', '') && is('n', '', {}, { ctrlKey: true })
    && is('1', '', {}, { metaKey: true }) && is('ArrowLeft', '', {}, { altKey: true }) && is('ArrowLeft', '', {}, { shiftKey: true });
  const quiet = ['1', 'n', '/', '?', 't', 'p', 'w', 'ArrowLeft'].every(k => is(k, '', { typing: true }) && is(k, '', { dialog: true }) && is(k, '', { on: false }) && is(k, '', {}, { isComposing: true }))
    && is('?', 'close', { dialog: 'keys' }) && is('n', '', { dialog: 'keys' }) && is('k', '', { dialog: true }, { ctrlKey: true }) && is('n', '', {}, { defaultPrevented: true });
  const repeat = is('ArrowLeft', 'prev', {}, { repeat: true }) && is('ArrowRight', 'next', {}, { repeat: true }) && ['1', 'n', '/', '?', 't'].every(k => is(k, '', {}, { repeat: true }))
    && is('ArrowRight', '', { arrows: true });
  return plain && capitals && held && quiet && repeat;
}
