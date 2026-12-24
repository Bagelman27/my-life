// Rings, sleep gauge and stages, long-range trends, baselines and the Apple Health paste.
// Loaded before app.js; everything here runs only when app.js calls it.
const ring = (pct, full) => `<svg class="ring ${full ? 'full' : ''}" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" pathLength="100"/><circle class="fill" cx="18" cy="18" r="15" pathLength="100" stroke-dasharray="${pct.toFixed(1)} 100"/></svg>`;
const hours = min => `${Math.floor(Math.round(min) / 60)} h ${Math.round(min) % 60} min`;

// ---- Which day is being looked at and edited (null = today, so it rolls over at midnight) ----
let pickedDay = null;
const viewDay = () => pickedDay || today();
const pickDay = date => { pickedDay = date && date < today() ? date : null; };
function dayBar() {
  const d = viewDay(), past = d !== today();
  return `<div class="daybar"><button data-shift="-1" aria-label="Previous day">${ic('left')}</button><input type="date" data-viewday="1" max="${today()}" value="${d}" aria-label="Day shown"><button data-shift="1" aria-label="Next day" ${past ? '' : 'disabled'}>${ic('right')}</button>
    ${past ? `<button data-shift="0">Back to today</button><p class="late">Editing ${nice(d)}. Changes save to that day.</p>` : ''}</div>`;
}

// ---- Sleep ----
const STAGES = [['awake', 'Awake'], ['rem', 'REM'], ['core', 'Core'], ['deep', 'Deep'], ['asleep', 'Asleep']];
const minutesOf = (parts, stage) => parts.filter(p => p[0] === stage).reduce((s, p) => s + p[2], 0);
const nights = () => list('sleep').sort((a, b) => a.id.localeCompare(b.id));

function sleepCard() {
  const target = metric(METRICS.find(m => m.id === 'sleep')).target;
  const slept = dayVal(today(), 'sleep'), pct = Math.min(100, target ? slept / target * 100 : 0);
  const gauge = `<div class="gauge"><svg viewBox="0 0 120 66" role="img" aria-label="Last night ${slept || 'no'} hours of ${target}">
    <path d="M10 60a50 50 0 0 1 100 0" pathLength="100"/><path class="fill" d="M10 60a50 50 0 0 1 100 0" pathLength="100" stroke-dasharray="${pct.toFixed(1)} 100"/></svg>
    <strong>${slept ? slept + ' h' : 'No entry'}</strong><span class="muted">of ${target} h last night</span></div>`;
  const all = nights(), last = all[all.length - 1];
  if (!last) return card('Sleep', gauge + empty('Sleep stages appear here after you paste data from Apple Health. They need a watch that records them.'));
  const from = Math.min(...last.parts.map(p => p[1])), span = Math.max(...last.parts.map(p => p[1] + p[2])) - from || 1;
  const shown = STAGES.filter(([id]) => minutesOf(last.parts, id));
  const lanes = shown.map(([id, name]) => `<div class="lane"><span>${name}</span><div>${last.parts.filter(p => p[0] === id).map(p => `<i class="s-${id}" style="left:${((p[1] - from) / span * 100).toFixed(2)}%;width:${(p[2] / span * 100).toFixed(2)}%"></i>`).join('')}</div><span class="muted">${hours(minutesOf(last.parts, id))}</span></div>`).join('');
  const recent = all.slice(-14), longest = Math.max(...recent.map(n => n.parts.reduce((s, p) => s + p[2], 0)));
  const bars = recent.map(n => `<div title="${nice(n.id)}">${STAGES.map(([id]) => { const m = minutesOf(n.parts, id); return m ? `<i class="s-${id}" style="height:${(m / longest * 100).toFixed(1)}%"></i>` : ''; }).join('')}</div>`).join('');
  return card('Sleep', `${gauge}<p class="muted">Stages, night ending ${nice(last.id)}</p>${lanes}
    ${recent.length > 1 ? `<p class="muted">Last ${recent.length} recorded nights</p><div class="nights" role="img" aria-label="Sleep stages for the last ${recent.length} recorded nights">${bars}</div>` : ''}`);
}

// ---- Trends and baselines ----
const SERIES = [['weight', 'Weight', 'kg'], ['sleep', 'Sleep', 'h'], ['steps', 'Steps', ''], ['water', 'Water', 'ml'], ['protein', 'Protein', 'g'], ['calories', 'Calories', 'kcal']];
const RANGES = [[30, '1 month'], [90, '3 months'], [365, '1 year']];
let trendId = 'weight', trendDays = 90;

// Logged values only, oldest first, between `back` and `until` days ago.
function points(id, back, until = 0, end = new Date()) {
  const out = [];
  for (let i = back - 1; i >= until; i--) {
    const date = iso(addDays(end, -i));
    const y = id === 'weight' ? (get('weight|' + date) || {}).kg : dayVal(date, id);
    if (y) out.push({ x: date, y });
  }
  return out;
}
// Each weigh-in averaged with the others from the six days before it, to smooth out daily swings.
function weekAverage(days) {
  const all = points('weight', days + 6), from = iso(addDays(new Date(), 1 - days));
  return all.filter(p => p.x >= from).map(p => {
    const since = iso(addDays(fromIso(p.x), -6)), week = all.filter(q => q.x >= since && q.x <= p.x);
    return { x: p.x, y: Math.round(week.reduce((s, q) => s + q.y, 0) / week.length * 10) / 10 };
  });
}
const chips = (kind, options, chosen) => `<div class="chips">${options.map(([id, name]) => `<button data-${kind}="${id}" aria-pressed="${id === chosen}">${name}</button>`).join('')}</div>`;
function trendCard() {
  const unit = SERIES.find(s => s[0] === trendId)[2];
  return card('Trends', `${chips('trend', SERIES, trendId)}${chips('range', RANGES, trendDays)}<div>${chart(points(trendId, trendDays), unit, trendId === 'weight' ? weekAverage(trendDays) : null)}</div>`, 'trends');
}
function baselineCard() {
  const average = ps => ps.reduce((s, p) => s + p.y, 0) / ps.length;
  const show = (n, unit) => `${unit === 'h' || unit === 'kg' ? n.toFixed(1) : Math.round(n)} ${unit}`;
  const rows = SERIES.map(([id, name, unit]) => {
    const week = points(id, 7), usual = points(id, 67, 7); // this week against the 60 days before it
    if (!week.length || usual.length < 3) return '';
    const now = average(week), before = average(usual), diff = now - before;
    const same = show(Math.abs(diff), unit) === show(0, unit); // no visible difference
    return `<div class="row"><span class="grow">${name}<br><span class="muted">usually ${show(before, unit)}</span></span><span class="versus"><strong>${show(now, unit)}</strong><span class="muted">${same ? 'about the same' : show(Math.abs(diff), unit) + (diff > 0 ? ' higher' : ' lower')}</span></span></div>`;
  }).join('');
  return card('This week against your usual', rows || empty('Appears once you have entries this week and at least three from the two months before.'));
}

// ---- Progress over the programme ----
let progressId = null;
function progressSeries() {
  const out = [], start = get('cfg|start'), w = gym();
  if (start) {
    const monday = mondayOf(fromIso(start)), on = (week, day) => iso(addDays(monday, (week - 1) * 7 + day));
    if (w && w.gymProgress) w.gymProgress().forEach(ex => out.push({ name: ex.name, unit: { bw: 'reps', s: 's', cm: 'cm' }[ex.unit] || 'kg',
      points: ex.points.map(p => ({ x: on(p.week, GYM_DAYS.indexOf(p.day)), y: p.top })) }));
    [['standing', 'Standing jump'], ['approach', 'Approach jump']].forEach(([kind, name]) => {
      const points = [['w0', 0], ['w12', 12], ['w24', 24]].map(([id, weeks]) => ({ x: on(weeks + 1, 0), y: parseFloat(JSON.parse(get('gym|tests|' + id, '{}'))[kind]) })).filter(p => p.y);
      if (points.length) out.push({ name, unit: 'cm', points });
    });
    out.push({ name: 'Total gym sets', unit: 'sets', points: runningTotal(tickedSets().map(s => ({ x: on(s.week, s.day), y: s.sets }))) });
  }
  out.push({ name: 'Total poker study', unit: 'min', points: runningTotal(list('study').map(s => ({ x: s.date, y: s.min }))) });
  out.push({ name: 'Total uni focus', unit: 'min', points: runningTotal(list('uni').map(s => ({ x: s.date, y: s.min }))) });
  return out.filter(s => s.points.length).map(s => ({ ...s, points: s.points.sort((a, b) => a.x.localeCompare(b.x)) }));
}
// one point a day, each the sum of everything up to then
function runningTotal(rows) {
  const byDay = {};
  rows.forEach(r => { byDay[r.x] = (byDay[r.x] || 0) + r.y; });
  let sum = 0;
  return Object.keys(byDay).sort().map(x => ({ x, y: sum += byDay[x] }));
}
// Points that beat everything logged before them. The first entry isn't a record, and totals always rise.
function records(series) {
  let best = -Infinity;
  return series.points.filter((p, i) => { const beat = i > 0 && p.y > best; best = Math.max(best, p.y); return beat; });
}
function bestsCard() {
  const since = iso(addDays(new Date(), -6));
  const rows = progressSeries().filter(s => !s.name.startsWith('Total ')).map(s => {
    const p = records(s).filter(r => r.x >= since && r.x <= today()).pop();
    return p ? `<div class="row">${ic('star', 'solid')}<span class="grow">${esc(s.name)}</span><strong>${p.y} ${s.unit}</strong></div>` : '';
  }).join('');
  return rows ? card('New personal bests', rows, 'bests') : '';
}
function progressCard() {
  const all = progressSeries();
  if (!all.length) return card('Progress', empty('Charts appear here once you log weights in Gym, a jump test or poker study.'), 'trends');
  const now = all.find(s => s.name === progressId) || all[0], p = now.points, change = Math.round((p[p.length - 1].y - p[0].y) * 100) / 100;
  return card('Progress', `${chips('prog', all.map(s => [esc(s.name), esc(s.name)]), esc(now.name))}${p.length > 1 ? `<p class="muted">${change > 0 ? 'Up ' + change : change < 0 ? 'Down ' + -change : 'No change,'} ${now.unit} since ${nice(p[0].x)}${!now.name.startsWith('Total ') && records(now).includes(p[p.length - 1]) ? ' <span class="pb">Personal best</span>' : ''}</p>` : ''}${chart(p, now.unit)}`, 'trends');
}

// ---- Today's headline and activity ----
const PHASE_NAMES = ['Volume', 'Specific strength', 'Absolute strength', 'Bar speed and eccentrics', 'Speed and elasticity', 'Peak and taper'];
const stripes = (total, filled, now) => `<div class="stripes">${Array.from({ length: total }, (_, i) => `<i class="${i === now ? 'now' : i < filled ? 'on' : ''}"></i>`).join('')}</div>`;
function hero(date) {
  const ms = metrics(), done = ms.filter(m => met(m, date)).length;
  const water = ms.find(m => m.id === 'water');
  const columns = ms.filter(m => ['water', 'protein', 'calories'].includes(m.id) && m.target).map(m => {
    const v = dayVal(date, m.id), share = Math.min(1, v / m.target);
    return `<div class="col"><span class="figure">${v} ${m.unit}</span><span class="label"><strong>${Math.round(share * 100)}%</strong> ${m.name}${overBy(m, v) ? `, ${overBy(m, v)} over` : ''}</span>${v ? stripes(16, Math.round(share * 16)) : ''}</div>`;
  });
  const week = programmeWeek(get('cfg|start'), date);
  if (week >= 1 && week <= 24) columns.push(`<div class="col block"><span class="figure">Week ${week} of 24</span><span class="label">${PHASE_NAMES[Math.floor((week - 1) / 4)]}</span>${stripes(24, week - 1, week - 1)}</div>`);
  return `<section class="hero" aria-label="Day at a glance"><div class="total"><p>Targets met ${date === today() ? 'today' : 'on ' + nice(date)}</p><strong>${done}<span> of ${ms.length}</span></strong>
    <p>Streak: <b>${plural(streak(), 'day')}</b></p><div class="btns">${water ? `<button class="primary" data-add="day|${date}|water" data-n="${water.quick[0]}">+${water.quick[0]} ml water</button>` : ''}<button data-tab="gym">Open gym</button>${restButton(date)}</div></div>
    <div class="columns">${columns.join('')}</div></section>`;
}
// ---- Today on a phone: three rings and a grid of tiles, one colour for each measure ----
const TINT = Object.fromEntries(['water', 'protein', 'calories', 'sleep', 'steps', 'supplements', 'workout'].map(id => [id, `var(--t-${id})`])); // colours in style.css
let openMetric = null;
function phoneHero(date) {
  const ms = metrics(), done = ms.filter(m => met(m, date)).length, three = ms.filter(m => ['water', 'protein', 'calories'].includes(m.id) && m.target);
  const rings = three.map((m, i) => {
    const pct = Math.min(100, dayVal(date, m.id) / m.target * 100), r = 52 - i * 13;
    return `<circle cx="60" cy="60" r="${r}" style="stroke:${TINT[m.id]}" opacity=".2"/>${pct ? `<circle cx="60" cy="60" r="${r}" style="stroke:${TINT[m.id]}" pathLength="100" stroke-dasharray="${pct.toFixed(1)} 100"/>` : ''}`;
  }).join('');
  const values = three.map(m => `<p><span class="muted">${m.name}</span><strong style="color:${TINT[m.id]}">${dayVal(date, m.id)} <small>of ${m.target} ${m.unit}</small></strong></p>`).join('');
  const week = programmeWeek(get('cfg|start'), date);
  return `<section class="hero phone-hero" aria-label="Day at a glance">${three.length ? `<div class="total trio"><svg viewBox="0 0 120 120" aria-hidden="true">${rings}</svg><div>${values}</div></div>` : ''}
    <p class="muted">${done} of ${ms.length} targets met${date === today() ? '' : ' on ' + nice(date)}, streak ${plural(streak(), 'day')}${week >= 1 && week <= 24 ? `<br>Week ${week} of 24, ${PHASE_NAMES[Math.floor((week - 1) / 4)].toLowerCase()}` : ''}</p><div class="btns">${restButton(date)}</div></section>`;
}
function phoneTile(m, date) {
  const v = dayVal(date, m.id), done = met(m, date), key = `day|${date}|${m.id}`, open = !m.check && openMetric === m.id;
  const value = m.check ? (done ? 'Done' : 'Not yet') : `<span>${v}</span> <span>/ ${m.target}</span>`;
  const does = m.check ? `data-check="${key}" aria-pressed="${done}" aria-label="${m.name}, ${done ? 'done' : 'not yet'}"`
    : `data-openmetric="${m.id}" aria-expanded="${open}" aria-label="Log ${m.name}, ${[v, 'of', m.target, m.unit].join(' ').trim()}"`;
  return `<button class="mtile ${done ? 'done' : ''}" data-metric="${m.id}" ${does}><span class="dot" style="color:${TINT[m.id]}">${ic(m.id === 'workout' ? 'gym' : m.id)}</span><span>${m.name}</span><span class="muted">${value}</span>${done ? ic('check', 'met') : ''}</button>`;
}
// the open tile's amounts, full width under the grid
function phoneAmounts(m, date) {
  const v = dayVal(date, m.id), key = `day|${date}|${m.id}`, over = overBy(m, v);
  const left = met(m, date) ? (over ? `${over} over` : 'Done') : `${[Math.round((m.target - v) * 10) / 10, m.unit].join(' ').trim()} to go`;
  return `<div class="amounts">${(m.quick || []).map(q => `<button data-add="${key}" data-n="${q}">+${q}</button>`).join('')}<input type="number" inputmode="decimal" min="0" step="any" data-set="${key}" value="${v || ''}" aria-label="${m.name} total" placeholder="total"><span>${m.unit}</span><p class="muted">${m.name}: ${left}</p></div>`;
}
function phoneLog(date) {
  const ms = metrics(), open = ms.find(m => !m.check && m.id === openMetric);
  return card('Log', `<div class="log">${ms.map(m => phoneTile(m, date)).join('')}</div>${open ? phoneAmounts(open, date) : ''}`, 'day');
}

function activityCard() {
  const now = new Date(), start = addDays(now, -((now.getDay() + 6) % 7) - 35);
  let cells = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => `<span>${d}</span>`).join('');
  for (let i = 0; i < 42; i++) {
    const date = iso(addDays(start, i)), share = dayShare(date);
    const level = share === null ? 0 : share >= 1 ? 4 : share >= 0.66 ? 3 : share >= 0.33 ? 2 : 1;
    cells += `<i class="l${level} ${date > today() ? 'future' : ''}" title="${nice(date)}${share === null ? '' : ': ' + Math.round(share * 100) + '%'}"></i>`;
  }
  return card('Activity', `<div class="week-grid" role="img" aria-label="Targets met each day over the last 6 weeks">${cells}</div><p class="legend">Less <i class="l0"></i><i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i> More</p>`, 'activity');
}

// ---- Weekly totals and alerts ----
const GYM_DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const mondayOf = date => addDays(date, -((date.getDay() + 6) % 7));
const minutesBetween = (log, from, to) => log.filter(s => s.date >= from && s.date <= to).reduce((s, x) => s + x.min, 0);
// Ticked sets from the gym tracker. Logs are kept by programme week and day: "3|mon|back-squat".
function tickedSets() {
  return Object.keys(db).filter(k => k.startsWith('gym|logs|') && db[k].v !== null).map(k => {
    const [week, day] = k.slice(9).split('|');
    return { week: +week, day: GYM_DAYS.indexOf(day), sets: JSON.parse(db[k].v).filter(s => s && s.d).length };
  }).filter(x => x.sets);
}
function weekBars(title, rows, unit) {
  const most = Math.max(1, ...rows.map(r => r[1]));
  return `<p class="muted">${title}</p><div class="weekbars">${rows.map(([label, value]) => `<div title="${label}: ${value} ${unit}"><b>${value || ''}</b><i style="height:${(value / most * 100).toFixed(0)}%"></i><span>${label}</span></div>`).join('')}</div>`;
}
function weeklyCard() {
  const week = programmeWeek(get('cfg|start'), today()), logged = tickedSets();
  let gymPart = empty('Set your jump block start date to see gym sets by week.');
  if (week >= 1) {
    const last = Math.min(week, 24), first = Math.max(1, last - 7);
    gymPart = weekBars('Gym sets ticked, by programme week', Array.from({ length: last - first + 1 }, (_, i) => [`W${first + i}`, logged.filter(x => x.week === first + i).reduce((s, x) => s + x.sets, 0)]), 'sets');
  }
  const monday = mondayOf(new Date()), uni = list('uni');
  // minutes in each of the last 8 weeks
  const weekRows = log => Array.from({ length: 8 }, (_, i) => {
    const from = iso(addDays(monday, (i - 7) * 7)), to = iso(addDays(monday, (i - 7) * 7 + 6));
    return [`${+from.slice(8)}/${+from.slice(5, 7)}`, minutesBetween(log, from, to)];
  });
  return card('Weekly totals', gymPart + weekBars('Poker study minutes, by week starting', weekRows(list('study')), 'min')
    + (uni.length ? weekBars('Uni focus minutes, by week starting', weekRows(uni), 'min') : ''));
}
// Older versions only kept the date as words ("Mon, 21 Dec"), so read that if it is all there is.
function lastBackupDay() {
  const at = localStorage.getItem('life:lastBackupAt');
  if (at) return at;
  const words = (localStorage.getItem('life:lastBackup') || '').replace(/^\D+/, '');
  if (!words) return null;
  const year = new Date().getFullYear(), read = new Date(`${words} ${year}`);
  if (isNaN(read)) return null;
  if (read > new Date()) read.setFullYear(year - 1);
  return iso(read);
}
// Only things that are true right now; the card disappears when there are none.
function alertRows(gymSaid) {
  const d = today(), rows = [];
  // with no sync, the backup file is the only other copy (u = 1 marks the starting links)
  if (!auth() && Object.values(db).some(r => r.v !== null && r.u > 1)) {
    const at = lastBackupDay(), since = at ? Math.round((fromIso(d) - fromIso(at)) / 86400000) : null;
    if (since === null || since >= 14) rows.push(linkRow('settings', since === null ? 'Not backed up yet' : `Last backed up ${since} days ago`, '', 'Data'));
  }
  const soon = iso(addDays(new Date(), 3)), open = tasks().filter(t => !t.done);
  const late = open.filter(t => t.due < d).length, near = open.filter(t => t.due >= d && t.due <= soon).length;
  // deadlines, to-dos and drills have their own cards, so they are only repeated here when that card is hidden
  if (late && look.hide.includes('due')) rows.push(linkRow('school', plural(late, 'deadline') + ' overdue', ''));
  if (near && look.hide.includes('due')) rows.push(linkRow('school', plural(near, 'deadline') + ' due within 3 days', ''));
  const lateTodos = todos().filter(t => !t.done && t.due && t.due < d).length;
  if (lateTodos && look.hide.includes('todos')) rows.push(linkRow('calendar', plural(lateTodos, 'to-do') + ' overdue', ''));
  const start = get('cfg|start'), week = programmeWeek(start, d);
  if (!gymSaid && week >= 1 && week <= 24) {
    const monday = mondayOf(fromIso(start));
    const done = tickedSets().map(x => iso(addDays(monday, (x.week - 1) * 7 + x.day))).filter(x => x <= d).sort().pop();
    const since = Math.round((fromIso(d) - fromIso(done || start)) / 86400000);
    if (since >= 5) rows.push(linkRow('gym', done ? `No gym session logged for ${since} days` : 'No gym session logged yet', ''));
  }
  const drills = dueDrills().length;
  if (drills && look.hide.includes('also')) rows.push(linkRow('poker', plural(drills, 'poker drill') + ' due', '', 'Drills'));
  const target = metric(METRICS.find(m => m.id === 'sleep')), nightsLogged = points('sleep', 7);
  const average = nightsLogged.reduce((s, p) => s + p.y, 0) / (nightsLogged.length || 1);
  if (target.on && nightsLogged.length >= 3 && average < target.target * 0.9) rows.push(linkRow('health', `Sleep is averaging ${average.toFixed(1)} h this week`, '', 'Log'));
  return rows;
}
function alertsCard(gymSaid) {
  const rows = alertRows(gymSaid);
  return rows.length ? card('Needs attention', rows.join(''), 'alerts') : '';
}

// ---- Apple Health paste ----
// One item per line:  steps,8500   weight,75.2   steps,2026-12-19,8500   Deep,<start>,<end>
function readHealth(text, day = today()) { // day: for lines without a date
  const days = [], sleep = {};
  let skipped = 0;
  text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).forEach(line => {
    const bits = line.split(/\s*[,;\t]\s*/), name = bits[0].toLowerCase();
    const stage = /deep/.test(name) ? 'deep' : /rem/.test(name) ? 'rem' : /core/.test(name) ? 'core' : /awake/.test(name) ? 'awake' : /asleep/.test(name) ? 'asleep' : null;
    if (stage && bits.length === 3) {
      const start = new Date(bits[1]), end = new Date(bits[2]), min = (end - start) / 60000;
      if (!(min > 0 && min < 1440)) return void skipped++;
      const night = iso(new Date(end.getTime() + 6 * 3600000)); // anything ending after 18:00 is the next night
      (sleep[night] = sleep[night] || []).push([stage, Math.round((start - fromIso(night)) / 60000), Math.round(min)]);
      return;
    }
    if (/in ?bed/.test(name)) return;
    const date = bits.length === 3 ? bits[1].replace(/^(\d{4}-\d\d-\d\d)T.*/, '$1') : day, value = parseFloat(bits[bits.length - 1]);
    const limit = { steps: 200000, weight: 400, sleep: 24, water: 20000, protein: 1000, calories: 20000 }[name];
    if (!limit || bits.length > 3 || !/^\d{4}-\d\d-\d\d$/.test(date) || !(value > 0 && value <= limit)) return void skipped++;
    days.push([name, date, value]);
  });
  return { days, sleep, skipped };
}
// Minutes actually asleep, counting overlapping records (watch and phone) once.
function asleepMinutes(parts) {
  let total = 0, end = -Infinity;
  parts.filter(p => p[0] !== 'awake').sort((a, b) => a[1] - b[1]).forEach(([, start, min]) => {
    total += Math.max(0, start + min - Math.max(start, end));
    end = Math.max(end, start + min);
  });
  return total;
}
// auto: sent by a Shortcut rather than pasted. It only raises a day's figure, and leaves what you typed for weight and sleep.
function fileHealth(text, day, auto) {
  const { days, sleep, skipped } = readHealth(text, day);
  let figures = 0, saved = 0;
  days.forEach(([name, date, value]) => {
    const key = name === 'weight' ? 'weight|' + date : `day|${date}|${name}`, old = get(key);
    if (auto && old !== null && (name === 'weight' ? !old.auto || old.kg === value : old >= value)) return;
    figures++;
    set(key, name === 'weight' ? { kg: value, ...(auto && { auto: true }) } : value);
  });
  Object.entries(sleep).forEach(([night, found]) => {
    // the plain "asleep" records only matter when there are no stages
    const staged = found.some(p => ['deep', 'rem', 'core'].includes(p[0]));
    const parts = found.filter(p => !(staged && p[0] === 'asleep'));
    const old = get('sleep|' + night);
    const longer = old ? asleepMinutes(parts) - asleepMinutes(old.parts) : 0;
    if (longer < 0 || (auto && (old ? !longer : get(`day|${night}|sleep`)))) return; // don't replace a whole night with a cut-off one
    saved++;
    set('sleep|' + night, { parts });
    set(`day|${night}|sleep`, Math.round(asleepMinutes(parts) / 6) / 10);
  });
  return { figures, nights: saved, skipped };
}
function saveHealth(text) {
  const { figures, nights, skipped } = fileHealth(text);
  return `${plural(figures, 'figure')} and ${plural(nights, 'night')} added${skipped ? `, ${plural(skipped, 'line')} not understood` : ''}`;
}
function healthImportCard() {
  return card('Apple Health', `<p class="muted">Run your Shortcut on the iPhone, then tap the button. To have it send by itself, see Settings, Data.</p>
    <div class="btns"><button class="primary" data-health="paste">Paste from Apple Health</button></div>
    <details><summary>Paste by hand, or set up the Shortcut</summary>
      <textarea id="health-text" aria-label="Health data" placeholder="steps,8500"></textarea><div class="btns"><button data-health="box">Add this</button></div>
      <ol class="muted"><li>In Shortcuts, make a new shortcut.</li>
      <li>Add Find Health Samples: type Steps, Start Date is today. Add Calculate Statistics: Sum. Add a Text action reading steps, then a comma, then that result. If you wear a watch, filter to one source so steps aren't counted twice.</li>
      <li>Add Find Health Samples: type Sleep, Start Date is in the last 1 day. Add Repeat with Each, and inside it a Text action reading Value, Start Date, End Date separated by commas, with both dates in ISO 8601 format including the time.</li>
      <li>Put both results in one Text action on separate lines, then add Copy to Clipboard.</li></ol></details>`);
}

document.addEventListener('click', async e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.trend) trendId = d.trend;
  else if (d.prog) progressId = d.prog;
  else if (d.openmetric) openMetric = openMetric === d.openmetric ? null : d.openmetric;
  else if (d.shift) pickDay(+d.shift ? iso(addDays(fromIso(viewDay()), +d.shift)) : null);
  else if (d.range) trendDays = +d.range;
  else if (d.health) {
    let text = d.health === 'box' ? $('#health-text').value : '';
    if (d.health === 'paste') {
      try { text = await navigator.clipboard.readText(); }
      catch (err) { return status('Could not read the clipboard. Paste into the box below instead.'); }
    }
    const result = saveHealth(text);
    render();
    return status(result, true);
  }
  else return;
  render();
});
