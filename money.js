// Spending: a card on Today, the Money screen and a line in the weekly review. Loaded after habits.js.
// Records: spend|<id> { date, amount, what, cat } and cfg|budget { week }. Poker money is kept apart.
const SPEND_CATS = { food: 'Food and drink', shop: 'Groceries', travel: 'Travel', out: 'Going out', uni: 'Uni', home: 'Bills and rent', other: 'Other' };
// first match wins, so "cinema ticket" is going out and "train ticket" travel
const SPEND_WORDS = [
  ['home', /\b(rent|bills?|electric(ity)?|gas|broadband|internet|wifi|council|insurance|subscription|phone)\b/],
  ['shop', /\b(tesco|sainsbury|sainsburys|asda|aldi|lidl|morrisons|waitrose|co-?op|grocery|groceries|supermarket|food shop)\b/],
  ['out', /\b(pub|bar|drinks?|beer|pint|wine|club|cinema|gig|night out)\b/],
  ['travel', /\b(train|bus|uber|taxi|bolt|petrol|fuel|flight|parking|rail|ticket|travel)\b/],
  ['uni', /\b(books?|textbook|print(ing)?|stationery|library|course|uni)\b/],
  ['food', /\b(lunch|dinner|breakfast|coffee|cafe|sandwich|meal|takeaway|pizza|snack|greggs|costa|starbucks|kebab|sushi)\b/]
];
let moneyMonth = null, moneyAll = false; // the month shown (null = this one), and whether every entry is

const toPence = n => Math.round(n * 100);
const cash = p => money(p / 100);
const priced = p => esc(cash(p)); // for markup: the currency symbol is a saved setting
const catOf = r => (Object.prototype.hasOwnProperty.call(SPEND_CATS, r.cat) ? r.cat : 'other');
const spendName = r => r.what || SPEND_CATS[catOf(r)];
// newest day first, then newest added; ids go into the markup, so only letters and digits are shown
const spends = () => list('spend').filter(r => /^[a-z0-9]+$/i.test(r.id) && isDay(r.date) && Number.isFinite(r.amount) && r.amount > 0)
  .sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
const between = (rows, from, to) => rows.filter(r => r.date >= from && r.date <= to);
const total = rows => rows.reduce((s, r) => s + toPence(r.amount), 0);
const budgetPence = () => { const w = (get('cfg|budget') || {}).week; return Number.isFinite(w) && w > 0 ? toPence(w) : 0; };
const moneyUsed = () => !!budgetPence() || spends().length > 0;

// "4.5", "4,50" or "£4.50" as a number, else null
function readAmount(text) {
  let t = String(text ?? '').trim();
  for (const s of [symbol().trim(), '£', '$', '€']) if (s && t.startsWith(s)) { t = t.slice(s.length).trim(); break; }
  if (!/^(\d+([.,]\d{0,2})?|[.,]\d{1,2})$/.test(t)) return null;
  const n = toPence(Number(t.replace(',', '.'))) / 100;
  return n > 0 && n <= 100000 ? n : null;
}
// the category last used for the same words, else a guess from them
function guessCat(what) {
  const typed = String(what ?? '').trim().toLowerCase();
  if (!typed) return 'other';
  const same = spends().filter(r => String(r.what).trim().toLowerCase() === typed).sort((a, b) => db[b.key].u - db[a.key].u)[0];
  if (same) return catOf(same);
  return (SPEND_WORDS.find(([, words]) => words.test(typed)) || ['other'])[0];
}

// ---- One week, Monday to Sunday. With a budget, bills and rent are left out. ----
function moneyWeek(date, now = today()) {
  const monday = mondayOf(fromIso(date)), from = iso(monday), to = iso(addDays(monday, 6)), budget = budgetPence();
  const rows = between(spends(), from, to).filter(r => !budget || catOf(r) !== 'home'), spent = total(rows);
  const over = !!budget && spent > budget, when = now > to || now < from ? 'that week' : 'this week';
  const figure = budget ? Math.abs(budget - spent) : spent;
  const words = `${budget ? (over ? 'over' : 'left') : 'spent'} ${when}`;
  let note = '';
  if (budget) {
    note = `${cash(spent)} of ${cash(budget)} spent`;
    const days = Math.round((fromIso(to) - fromIso(now)) / 86400000) + 1; // today included
    if (spent < budget && when === 'this week') note += `, about ${cash(Math.floor((budget - spent) / days))} ${days === 1 ? 'for today' : 'a day until Sunday'}`;
  }
  return { from, to, rows, spent, budget, over, figure, words, note };
}
function weekSummary(date) {
  const w = moneyWeek(date), share = w.budget ? Math.min(100, w.spent / w.budget * 100) : 0;
  return `<div class="big ${w.over ? 'late' : ''}">${priced(w.figure)} <small>${w.words}</small></div>`
    + (w.budget ? `<div class="bar" role="img" aria-label="${Math.round(w.spent / w.budget * 100)}% of the weekly budget spent"><i class="${w.over ? 'over' : ''}" style="width:${share.toFixed(1)}%"></i></div><p class="muted">${esc(w.note)}</p>` : '');
}
// for a link row's detail
function moneyShort() {
  if (!moneyUsed()) return '';
  const w = moneyWeek(today());
  return `${priced(w.figure)} ${w.budget ? (w.over ? 'over' : 'left') : 'this week'}`;
}

// ---- Markup ----
const amountBox = (value = '') => `<input type="text" inputmode="decimal" name="amount" required value="${esc(value)}" placeholder="Amount" aria-label="Amount" autocomplete="off">`;
const whatBox = (value = '') => `<input type="text" name="what" maxlength="60" value="${esc(value)}" placeholder="What (optional)" aria-label="What it was">`;
const catSelect = cat => `<select name="cat" aria-label="Category">${Object.entries(SPEND_CATS).map(([id, name]) => `<option value="${id}" ${id === cat ? 'selected' : ''}>${name}</option>`).join('')}</select>`;
const spendRow = r => `<div class="row"><button type="button" class="rowedit grow" data-spendedit="${r.key}" aria-label="Edit ${esc(spendName(r))}, ${priced(toPence(r.amount))}">${esc(spendName(r))}<br><span class="muted">${SPEND_CATS[catOf(r)]}</span></button><strong>${priced(toPence(r.amount))}</strong><button type="button" class="icon" data-del="${r.key}" aria-label="Delete ${priced(toPence(r.amount))} ${esc(spendName(r))}">${ic('close')}</button></div>`;

// ---- Today ----
function spendCard(date) {
  if (!moneyUsed()) return '';
  const rows = spends().filter(r => r.date === date);
  return card('Spending', weekSummary(date)
    + `<form data-form="spend" data-group="today" class="spendform">${amountBox()}${whatBox()}<button class="primary">Add</button></form>`
    + rows.slice(0, 3).map(spendRow).join('')
    + linkRow('money', rows.length > 3 ? `${rows.length - 3} more` : 'All spending', ''), 'spend');
}
// the Also card: the way in before anything is recorded, or when the card is hidden
const spendLink = () => (!moneyUsed() ? linkRow('money', 'Track spending', '') : look.hide.includes('spend') ? linkRow('money', 'Spending', moneyShort()) : '');

// ---- Money screen ----
const monthName = m => fromIso(m + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const monthStep = (m, by) => { const d = fromIso(m + '-01'); return iso(new Date(d.getFullYear(), d.getMonth() + by, 1)).slice(0, 7); };
const daysIn = m => { const d = fromIso(m + '-01'); return new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); };
// The month, and the one before over the same number of days (or all of it, if it is shorter).
function moneyMonthSums(month, now = today()) {
  const before = monthStep(month, -1), so = month === now.slice(0, 7) ? +now.slice(8) : daysIn(month), days = Math.min(so, daysIn(before));
  const all = spends(), rows = between(all, month + '-01', month + '-31'), cats = {};
  rows.forEach(r => { cats[catOf(r)] = (cats[catOf(r)] || 0) + toPence(r.amount); });
  return { rows, total: total(rows), cats: Object.entries(cats).sort((a, b) => b[1] - a[1]), before, days,
    whole: days === daysIn(before), previous: total(between(all, before + '-01', `${before}-${pad(days)}`)) };
}
function moneyView() {
  const now = today(), month = moneyMonth || now.slice(0, 7), m = moneyMonthSums(month), budget = budgetPence();
  const summary = card('This week', weekSummary(now)
    + `<form data-form="budget"><input type="text" inputmode="decimal" name="week" value="${budget ? (budget / 100).toFixed(2) : ''}" placeholder="Weekly budget" aria-label="Weekly budget, empty for none" autocomplete="off"><button>Save budget</button></form>`
    + empty('Bills and rent do not count towards the weekly budget. Leave it empty for no budget.'), 'spendsum');
  const add = card('Add spending', `<form data-form="spend" data-group="add" class="spendform">${amountBox()}${whatBox()}${catSelect('other')}<input type="date" name="date" required max="${now}" value="${now}" aria-label="Date"><button class="primary">Add</button></form>`, 'spendadd');
  const step = (by, icon, label, off) => `<button type="button" data-spendmonth="${by}" aria-label="${label}" ${off ? 'disabled' : ''}>${ic(icon)}</button>`;
  const monthCard = card(month === now.slice(0, 7) ? 'This month' : monthName(month), `<div class="spendnav">${step(-1, 'left', 'Previous month')}<span>${monthName(month)}</span>${step(1, 'right', 'Next month', month >= now.slice(0, 7))}</div>
    <div class="big">${priced(m.total)}</div>${m.previous ? `<p class="muted">${priced(m.previous)} in ${m.whole ? '' : `the first ${plural(m.days, 'day')} of `}${monthName(m.before)}</p>` : ''}
    ${m.cats.map(([id, p]) => `<div class="row"><div class="grow">${SPEND_CATS[id]}<div class="bar" aria-hidden="true"><i style="width:${(p / m.total * 100).toFixed(1)}%"></i></div></div><strong>${priced(p)}</strong></div>`).join('')}`, 'spendmonth');
  const some = moneyAll ? m.rows : m.rows.slice(0, 30);
  const entries = card('Entries', some.map((r, i) => (i && some[i - 1].date === r.date ? '' : `<h3 class="when">${nice(r.date)}</h3>`) + spendRow(r)).join('')
    + (m.rows.length > some.length ? '<div class="btns"><button type="button" data-spendall="1">Show all</button></div>' : '')
    || empty('Nothing recorded this month.'), 'spendlist');
  return `<div class="grid">${summary}${add}${monthCard}${entries}</div>`;
}

// ---- Changes ----
// the category follows what is typed until one is chosen by hand (which leaves a draft)
function moneyReady() {
  const f = document.querySelector('#view form[data-form="spend"][data-group="add"]');
  if (f && readJSON(DRAFTS, {})['spend|add|cat'] === undefined) f.elements.cat.value = guessCat(f.elements.what.value);
}
document.addEventListener('input', e => {
  const f = e.target.name === 'what' && e.target.form;
  if (f && f.dataset.form === 'spend' && f.dataset.group === 'add') moneyReady();
});
function moneySubmit(f, v) {
  const kind = f.dataset.form;
  if (kind === 'budget') {
    const typed = v.week.trim(), week = typed ? readAmount(typed) : null;
    if (typed && week === null) return toast('Type a budget such as 70, or leave it empty.');
    dropDrafts(f);
    if (!typed) offerUndo('Budget removed');
    set('cfg|budget', week === null ? null : { week });
    render();
    return status(week === null ? 'Budget removed' : 'Budget saved', true);
  }
  const amount = readAmount(v.amount), what = String(v.what || '').trim().slice(0, 60);
  if (kind === 'spendedit') {
    const old = get(f.dataset.key);
    // the message is in the sheet: the toast would be behind it
    if (amount === null) return void (f.querySelector('[role=alert]').textContent = 'Type an amount such as 4.50.');
    dropDrafts(f);
    if (old) set(f.dataset.key, { ...old, date: v.date, amount, what, cat: v.cat });
    editSheet().close();
    render();
    const again = old && document.querySelector(`#view [data-spendedit="${f.dataset.key}"]`);
    if (again) again.focus({ preventScroll: true });
    return;
  }
  if (amount === null) return toast('Type an amount such as 4.50.');
  const cat = v.cat || guessCat(what);
  dropDrafts(f);
  offerUndo(`${cash(toPence(amount))} added`);
  set('spend|' + newId(), { date: v.date || viewDay(), amount, what, cat });
  render();
  const box = document.querySelector(`#view form[data-form="spend"][data-group="${f.dataset.group}"] [name="amount"]`);
  if (box) box.focus({ preventScroll: true });
}
function openSpend(key) {
  const r = get(key);
  if (!r) return;
  const box = editSheet();
  box.innerHTML = `<div class="sheet-head"><h2>Edit spending</h2><button type="button" class="icon" data-closeedit="1" aria-label="Close">${ic('close')}</button></div>
    <form data-form="spendedit" data-key="${esc(key)}"><label>Amount${amountBox(Number(r.amount).toFixed(2))}</label><label>What, optional${whatBox(r.what)}</label><label>Category${catSelect(catOf(r))}</label>
      <label>Date<input type="date" name="date" required max="${today()}" value="${esc(r.date)}"></label><p class="late" role="alert"></p><button class="primary">Save changes</button></form>`;
  box.setAttribute('aria-label', 'Edit spending');
  box.showModal();
}
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.spendedit) return openSpend(d.spendedit);
  if (d.spendall) moneyAll = true;
  else if (d.spendmonth) {
    const now = today().slice(0, 7), next = monthStep(moneyMonth || now, +d.spendmonth);
    moneyMonth = next < now ? next : null;
    moneyAll = false;
  } else return;
  render();
  const again = d.spendmonth && document.querySelector(`#view [data-spendmonth="${d.spendmonth}"]:not(:disabled)`);
  if (again) again.focus({ preventScroll: true });
});

// ---- Weekly review ----
// a line for weekReview (find.js), or nothing
function spendLine(monday, end) {
  const w = moneyWeek(monday, end), all = between(spends(), monday, end);
  if (!all.length) return null;
  const rows = between(w.rows, monday, end), by = {};
  rows.forEach(r => { by[catOf(r)] = (by[catOf(r)] || 0) + toPence(r.amount); });
  const most = Object.keys(by).sort((a, b) => by[b] - by[a])[0];
  return ['Spending', w.budget ? `${cash(total(rows))} of ${cash(w.budget)}` : `${cash(total(rows))} spent`, most ? `Mostly ${SPEND_CATS[most].toLowerCase()}` : ''];
}

// Self-check, run moneyCheck() in the console. Works on a copy and saves nothing.
// 2026-12-28 is a Monday, and its week runs into 2027.
function moneyCheck() {
  const real = db, told = onChange, save = persist;
  db = {}; onChange = () => {}; persist = () => {};
  try {
    const amounts = readAmount('4.5') === 4.5 && readAmount('4,50') === 4.5 && readAmount(' £4.50 ') === 4.5 && readAmount('.5') === 0.5 && readAmount('100000') === 100000
      && ['abc', '0', '-3', '1e9', '', '4.567', '1,000', '100000.01'].every(t => readAmount(t) === null);
    let n = 0;
    const put = (date, amount, what, cat) => set('spend|t' + n++, { date, amount, what, cat });
    put('2026-12-27', 9, 'old', 'other'); put('2026-12-28', 0.1, 'a', 'food'); put('2027-01-01', 0.2, 'b', 'food');
    put('2027-01-03', 46.3, 'c', 'shop'); put('2027-01-02', 500, 'rent', 'home'); put('2027-01-04', 8, 'next', 'other');
    const none = moneyWeek('2026-12-30', '2026-12-31');
    const plain = none.spent === 54660 && none.words === 'spent this week';
    set('cfg|budget', { week: 70 });
    const w = moneyWeek('2027-01-01', '2026-12-31'), sum = moneyWeek('2026-12-28', '2027-01-03');
    const left = w.spent === 4660 && w.figure === 2340 && w.words === 'left this week' && w.note === `${cash(4660)} of ${cash(7000)} spent, about ${cash(585)} a day until Sunday`
      && sum.note.endsWith(`about ${cash(2340)} for today`) && moneyWeek('2026-12-28', '2027-01-04').words === 'left that week';
    set('cfg|budget', { week: 42.4 });
    const over = moneyWeek('2026-12-28', '2026-12-31');
    const more = over.over && over.figure === 420 && over.words === 'over this week' && !over.note.includes('a day');
    const line = spendLine('2026-12-28', '2027-01-03');
    const review = line[1] === `${cash(4660)} of ${cash(4240)}` && line[2] === 'Mostly groceries' && spendLine('2026-12-14', '2026-12-20') === null;
    const guess = guessCat('Coffee') === 'food' && guessCat('Tesco') === 'shop' && guessCat('train ticket') === 'travel' && guessCat('cinema ticket') === 'out'
      && guessCat('textbook') === 'uni' && guessCat('rent') === 'home' && guessCat('mystery') === 'other' && guessCat('') === 'other';
    put('2027-01-05', 3, 'Coffee ', 'out');
    const learned = guessCat('coffee') === 'out';
    db = {};
    put('2027-02-01', 1, '', 'food'); put('2027-02-28', 2, '', 'food'); put('2027-03-31', 4, '', 'travel'); put('2027-01-31', 8, '', 'food');
    const march = moneyMonthSums('2027-03', '2027-03-31'), feb = moneyMonthSums('2027-02', '2027-02-10');
    const months = march.total === 400 && march.days === 28 && march.whole && march.previous === 300 && feb.days === 10 && !feb.whole && feb.previous === 0
      && monthStep('2027-01', -1) === '2026-12';
    const ok = RECORD_OK.spend, good = { date: '2027-01-01', amount: 4.5, what: '', cat: 'food' };
    const valid = ok(good) && [{ amount: 0 }, { amount: 100001 }, { amount: '4' }, { date: 'x' }, { what: 'x'.repeat(61) }, { cat: 'poker' }].every(bad => !ok({ ...good, ...bad }));
    return amounts && plain && left && more && review && guess && learned && months && valid;
  } finally { db = real; onChange = told; persist = save; }
}
