// "Leave by" times: minutes typed once, for events with a place. No map and no location. Loaded after lists.js.
// Records: cfg|leave { usual: minutes, 0 to 180 } and walk|<id> { place, min, at }, one place's own minutes (0: never).
const LEAVE_ONLINE = /\b(teams|zoom|online|virtual|google meet|webex)\b|http/i;
const leavePlace = place => String(place || '').replace(/\s+/g, ' ').trim().toLowerCase();
const leaveNumber = v => (Number.isInteger(v) && v >= 0 && v <= 180 ? v : 0);
const leaveUsual = () => leaveNumber((get('cfg|leave') || {}).usual);
// newest first, so two devices that both added one give the same answer
const leaveWalks = place => list('walk').filter(w => (RECORD_OK.walk || isObject)(w) && leavePlace(w.place) === leavePlace(place)).sort((a, b) => b.at - a.at);
// minutes to a place, or 0 for none
function leaveMins(place) {
  if (!leavePlace(place)) return 0;
  const own = leaveWalks(place)[0];
  return own ? own.min : LEAVE_ONLINE.test(place) ? 0 : leaveUsual();
}
// when to set off for something at 'HH:MM', or '' (also when that would be the day before)
function leaveAt(time, place) {
  const min = /^\d\d:\d\d/.test(time) ? leaveMins(place) : 0, at = min ? +time.slice(0, 2) * 60 + +time.slice(3, 5) - min : -1;
  return at < 0 ? '' : `${pad(Math.floor(at / 60))}:${pad(at % 60)}`;
}
// added to the "Tomorrow: …" lines
const leaveText = e => { const at = leaveAt(e.time, e.place); return at ? `, leave by ${at}` : ''; };
// text: typed minutes, empty for the usual time. False when it cannot be read.
function leaveSave(place, text) {
  const name = String(place || '').replace(/\s+/g, ' ').trim().slice(0, 120), typed = String(text).trim(), min = Number(typed);
  if (!name || (typed && !(Number.isInteger(min) && min >= 0 && min <= 180))) return false;
  const [own, ...spare] = leaveWalks(name);
  spare.forEach(w => set(w.key, null));
  if (!typed) { if (own) set(own.key, null); }
  else if (!own || own.min !== min) set(own ? own.key : 'walk|' + newId(), { place: name, min, at: Date.now() });
  return true;
}

// ---- Where it is set ----
const leaveOwn = place => { const w = leaveWalks(place)[0]; return w ? String(w.min) : ''; };
const leaveBox = (name, value, hint) => `<input type="number" name="${name}" min="0" max="180" step="1" inputmode="numeric" value="${esc(value)}" placeholder="${esc(hint)}">`;
const leaveHint = () => (leaveUsual() ? `${leaveUsual()} (usual)` : 'None');
// in the edit sheet of one of my own events (autofill.js)
const leaveField = item => `<label>Place, optional<input type="text" name="place" maxlength="120" value="${esc(item.place || '')}" autocomplete="off"></label>
  <label>Travel time, minutes${leaveBox('travel', leaveOwn(item.place), leaveHint())}</label><p class="muted leavenote">Travel time applies to every event at that place.</p>`;
function leaveOpen(place) {
  const box = editSheet(), heading = `Travel time to ${place}`;
  box.innerHTML = `<div class="sheet-head"><h2>${esc(heading)}</h2><button type="button" class="icon" data-closeedit="1" aria-label="Close">${ic('close')}</button></div>
    <form data-form="walk" data-place="${esc(place)}"><label>Minutes${leaveBox('min', leaveOwn(place), leaveHint())}</label><p class="muted leavenote">Applies to every event at this place. 0 means no leave time.</p><p class="late" role="alert"></p>
      ${leaveWalks(place).length ? `<button type="button" data-leaveusual="1">Use my usual time (${leaveUsual() ? leaveUsual() + ' min' : 'none'})</button>` : ''}<button class="primary">Save</button></form>`;
  box.setAttribute('aria-label', heading);
  box.showModal();
}
function leaveCard() {
  return card('Leave by', `<form data-form="leave"><label>Usual travel time, minutes ${leaveBox('usual', leaveUsual() || '', '')}</label><button class="primary">Save</button></form>
    <p class="muted">For events that have a place. Leave empty for none.</p>`, 'leaveby');
}
function leaveDone(place) {
  editSheet().close();
  render();
  document.querySelector(`#view [data-leaveplace="${CSS.escape(place)}"]`)?.focus({ preventScroll: true });
}
// app.js sends both forms here
function leaveSubmit(f, v) {
  if (f.dataset.form === 'walk') {
    offerUndo('Travel time saved');
    if (!leaveSave(f.dataset.place, v.min)) return void (f.querySelector('[role=alert]').textContent = 'Type whole minutes from 0 to 180.');
    dropDrafts(f);
    return leaveDone(f.dataset.place);
  }
  const typed = String(v.usual).trim(), usual = Number(typed);
  if (typed && !(Number.isInteger(usual) && usual >= 0 && usual <= 180)) return toast('Type whole minutes from 0 to 180.');
  dropDrafts(f);
  offerUndo('Travel time saved');
  if (usual) set('cfg|leave', { usual }); else if (get('cfg|leave')) set('cfg|leave', null);
  render();
}
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.leaveplace) leaveOpen(t.dataset.leaveplace);
  else if (t.dataset.leaveusual) {
    const place = t.closest('form').dataset.place;
    offerUndo('Using your usual time');
    leaveSave(place, '');
    leaveDone(place);
  }
});

// Self-check, run leaveCheck() in the console. Works on a copy and saves nothing.
function leaveCheck() {
  const real = db, told = onChange, save = persist;
  db = {}; onChange = () => {}; persist = () => {};
  try {
    const off = !leaveMins('Room 4') && !leaveAt('09:00', 'Room 4');
    set('cfg|leave', { usual: 15 });
    const usual = leaveMins('Room 4') === 15 && leaveAt('09:00', 'Room 4') === '08:45' && !leaveMins('') && !leaveAt('', 'Room 4')
      && ['Microsoft Teams', 'ZOOM', 'Online', 'Virtual room', 'Google  Meet'.replace('  ', ' '), 'Webex', 'https://x.y/z'].every(p => !leaveMins(p)) && leaveMins('Steamship House') === 15;
    leaveSave('  Room   4 ', '30'); leaveSave('Zoom', '5');
    const own = leaveMins('room 4') === 30 && leaveMins('zoom') === 5 && list('walk').length === 2;
    leaveSave('ROOM 4', '0');
    const never = leaveMins('Room 4') === 0 && !leaveAt('09:00', 'Room 4') && list('walk').length === 2;
    leaveSave('Room 4', '');
    const back = leaveMins('Room 4') === 15 && !leaveSave('Room 4', '181') && !leaveSave('Room 4', '1.5') && !leaveSave('', '5');
    set('cfg|leave', { usual: 20 });
    const midnight = !leaveAt('00:10', 'Hall') && leaveAt('00:20', 'Hall') === '00:00';
    const at = (now, travel, end) => eventClock([{ time: '14:00', end, travel }, { time: '16:00', travel: 20 }], now).map(s => s.label).join('|');
    const later = '|Leave by 15:40';
    const words = at('10:43', 20) === 'In 3 h 17 min, leave by 13:40' + later && at('12:39', 20) === 'In 1 h 21 min, leave by 13:40' + later && at('12:40', 20) === 'Leave by 13:40' + later
      && at('13:39', 20) === 'Leave by 13:40' + later && at('13:40', 20) === 'Leave now' + later && at('13:59', 20) === 'Leave now' + later && at('14:00', 20, '15:00') === 'Now, until 15:00' + later;
    // a block first, or an event on now: the first later one with travel, and only that one
    const day = (first, now) => eventClock([first, { time: '14:00' }, { time: '15:00', travel: 20 }, { time: '16:00', travel: 20 }], now).map(s => s.label).join('|');
    const second = day({ time: '13:00', end: '14:00' }, '13:10') === 'Now, until 14:00||Leave by 14:40|' && day({ time: '13:00', end: '14:45' }, '14:45') === '|Now|Leave now|'
      && day({ time: '12:00', end: '13:00' }, '15:10') === '||Now|Leave by 15:40' && day({ time: '13:00', end: '16:00' }, '14:40') === 'Now, until 16:00||Leave now|';
    const plain = JSON.stringify(eventClock([{ time: '14:00', end: '15:00', travel: 0 }, { time: '16:00' }], '13:45')) === '[{"over":false,"label":"In 15 min"},{"over":false,"label":""}]'
      && eventClock([{ time: '14:00' }, { time: '16:00' }], '10:00').map(s => s.label).join('|') === 'In 4 h|' && eventClock([{ time: '00:10', travel: 20 }], '00:05')[0].label === 'In 5 min';
    const ok = RECORD_OK.walk, good = { place: 'x', min: 0, at: 1 };
    const valid = ok(good) && ok({ ...good, min: 180 }) && [{ place: '' }, { place: 'x'.repeat(121) }, { min: -1 }, { min: 181 }, { min: 1.5 }, { at: 'x' }].every(bad => !ok({ ...good, ...bad }))
      && RECORD_OK.event({ title: 't', date: '2027-01-01', place: 'x' }) && !RECORD_OK.event({ title: 't', date: '2027-01-01', place: 'x'.repeat(121) });
    return off && usual && own && never && back && midnight && words && second && plain && valid;
  } finally { db = real; onChange = told; persist = save; }
}
