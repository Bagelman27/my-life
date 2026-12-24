// Messages from iPhone Shortcuts and other programs. The "connect" server function leaves them in inbox| records;
// here each line is checked and filed, then the message is cleared. One item per line:
//   steps,2026-12-23,8500   weight,75.2   Deep,<start>,<end>      as in the Apple Health paste
//   todo,Buy milk           todo,Buy milk,2026-12-24
//   show,Phone battery,80%                                        any label and value, on Today
const FEED_MAX = 30;
const feedKey = label => 'feed|' + label.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 40);

function fileMessage({ at, text }) {
  const day = iso(new Date(at)), health = [], n = { todos: 0, shown: 0, skipped: 0 };
  text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach((line, i) => {
    const [, kind, rest] = line.match(/^(todo|show)\s*,\s*(.+)$/i) || [];
    if (!kind) return void health.push(line);
    if (kind.toLowerCase() === 'todo') {
      const [, title, due = ''] = rest.match(/^(.*?)(?:\s*,\s*(\d{4}-\d\d-\d\d)(?:T\S*)?)?$/);
      // the id comes from the message, so two devices filing the same one make one to-do
      const key = `todo|in${at.toString(36)}-${i}`;
      if (!title) n.skipped++;
      else if (!db[key] && !list('todo').some(t => !t.done && t.title === title.slice(0, 200))) { set(key, { title: title.slice(0, 200), due, done: false }); n.todos++; }
      return;
    }
    const cut = rest.indexOf(','), label = rest.slice(0, cut).trim().slice(0, 40), value = rest.slice(cut + 1).trim().slice(0, 80);
    const key = feedKey(label), old = get(key);
    if (cut < 1 || !value || key === 'feed|' || (!old && list('feed').length >= FEED_MAX)) n.skipped++;
    else if (!old || old.at <= at) { set(key, { label, value, at }); n.shown++; }
  });
  const h = health.length ? fileHealth(health.join('\n'), day, true) : { figures: 0, nights: 0, skipped: 0 };
  return { figures: h.figures, nights: h.nights, todos: n.todos, shown: n.shown, skipped: n.skipped + h.skipped };
}

// After each sync. Returns true when something had arrived.
function takeInbox() {
  const slots = list('inbox');
  if (!slots.length) return false;
  const total = { figures: 0, nights: 0, todos: 0, shown: 0, skipped: 0 };
  let last = 0;
  slots.flatMap(s => (Array.isArray(s.m) ? s.m : [])).filter(m => isObject(m) && Number.isFinite(m.at) && isText(m.text)).sort((a, b) => a.at - b.at).forEach(m => {
    const r = fileMessage(m);
    for (const k in total) total[k] += r[k];
    last = Math.max(last, m.at);
  });
  slots.forEach(s => set(s.key, null));
  if (last) set('cfg|received', { at: last, ...total });
  return true;
}

const receivedNote = r => [[r.figures, 'figure'], [r.nights, 'night of sleep', 'nights of sleep'], [r.todos, 'to-do'], [r.shown, 'other item']]
  .filter(([n]) => n).map(([n, ...words]) => plural(n, ...words)).concat(r.skipped ? plural(r.skipped, 'line') + ' not understood' : []).join(', ') || 'nothing new';
const whenSent = at => new Date(at).toLocaleString('en-GB', iso(new Date(at)) === today() ? { timeStyle: 'short' } : { dateStyle: 'medium', timeStyle: 'short' });

function feedCard() {
  const rows = list('feed').sort((a, b) => a.label.localeCompare(b.label));
  return rows.length ? card('From your apps', rows.map(f => `<div class="row"><span class="grow">${esc(f.label)}<br><span class="muted">${whenSent(f.at)}</span></span><strong>${esc(f.value)}</strong><button class="icon" data-del="${f.key}" aria-label="Remove ${esc(f.label)}">${ic('close')}</button></div>`).join(''), 'feed') : '';
}

// ---- Settings. The key is shown once and never stored: only its fingerprint is saved. ----
let newKey = '';
const connectUrl = () => config().url.replace(/\/+$/, '') + '/functions/v1/connect';
function connectCard() {
  const on = get('cfg|connect'), last = get('cfg|received');
  if (!auth()) return card('iPhone apps and other programs', '<p class="muted">Set up sync first. Then your iPhone can send Health figures here by itself.</p>');
  return card('iPhone apps and other programs', `<p class="muted">Your iPhone, or any program, can send steps, sleep, weight, to-dos and other figures here by itself. CONNECT.md has the steps.</p>
    ${on && newKey ? `<label style="display:block">Address <input type="text" readonly style="display:block;width:100%;margin:4px 0 12px" value="${esc(connectUrl())}"></label><label style="display:block">Key <input type="text" readonly style="display:block;width:100%;margin:4px 0 12px" value="${esc(newKey)}"></label>
      <p class="muted">Copy the key now: it is not shown again. Anyone who has it can add things here, but cannot read anything.</p>
      <div class="btns"><button data-connect="url">Copy address</button><button data-connect="key">Copy key</button><button class="primary" data-connect="test">Send a test</button></div>` : ''}
    <div class="btns">${on ? '<button data-connect="new">Make a new key</button><button data-connect="off">Turn off</button>' : '<button class="primary" data-connect="new">Turn on</button>'}</div>
    ${on ? `<p class="muted">${last ? `Last received ${whenSent(last.at)}: ${receivedNote(last)}.` : 'Nothing received yet.'}</p>` : ''}`);
}
async function connectAction(what) {
  if (what === 'new') {
    if (get('cfg|connect') && !confirm('Make a new key? The old one stops working, so your Shortcut will need the new one.')) return;
    const hex = bytes => [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('');
    const key = hex(crypto.getRandomValues(new Uint8Array(32)));
    const hash = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)));
    newKey = key;
    set('cfg|connect', { hash });
  } else if (what === 'off') {
    if (!confirm('Turn off? Your Shortcut will stop working until you make a new key.')) return;
    newKey = '';
    set('cfg|connect', null);
  } else if (what === 'test') {
    status('Sending a test…');
    try {
      await sync(); // the server has to know the key first
      const res = await fetch(connectUrl(), { method: 'POST', headers: { 'x-life-key': newKey, 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'show,Connection test,It works' }) });
      if (!res.ok) throw new Error(((await res.json().catch(() => null)) || {}).message || 'server said ' + res.status);
      await doSync();
      status(get('feed|connection-test') ? 'Test arrived. It is on Today' : 'Test sent. It will show after the next sync', true);
    } catch (e) { return status('Test failed: ' + (e instanceof TypeError ? 'the connect function did not answer. Is it deployed?' : e.message)); }
  } else {
    try { await navigator.clipboard.writeText(what === 'url' ? connectUrl() : newKey); status('Copied', true); }
    catch (e) { status('Could not copy. Select the text instead.'); }
    return;
  }
  render();
}
document.addEventListener('click', e => { const t = e.target.closest('[data-connect]'); if (t) connectAction(t.dataset.connect); });

// Self-check, run inboxCheck() in the console. It works on a copy, so your records are not touched.
function inboxCheck() {
  const real = db, told = onChange, save = persist;
  db = {}; onChange = () => {}; persist = () => {};
  try {
    const at = new Date(2026, 11, 23, 9).getTime(), file = text => fileMessage({ at, text });
    set('day|2026-12-22|steps', 9000);
    const r = file('steps,2026-12-23T00:00:00+00:00,8500\nsteps,2026-12-22,100\nweight,75.2\ntodo,Milk, eggs,2026-12-24\nshow,Screen time,3 h, 20 min\nnonsense');
    file('todo,Milk, eggs\nweight,99');
    return get('day|2026-12-23|steps') === 8500 && get('day|2026-12-22|steps') === 9000 && get('weight|2026-12-23').kg === 99
      && list('todo').length === 1 && list('todo')[0].title === 'Milk, eggs' && list('todo')[0].due === '2026-12-24'
      && get('feed|screen-time').value === '3 h, 20 min' && r.skipped === 1 && r.figures === 2;
  } finally { db = real; onChange = told; persist = save; }
}
