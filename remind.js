// Calendar alerts: a calendar file of deadlines and the nightly routine, to add to Apple Calendar,
// which then does the alerting. Loaded before app.js.

const REMINDED = 'life:reminded'; // per device: uid -> [what was exported, how many times it has changed]
const OURS = 'Added by My Life'; // in each event's notes too, in case a calendar gives events new ids
let remindSaid = '';

// ---- Writing the file ----
const icsText = s => String(s).replace(/\\/g, '\\\\').replace(/[;,]/g, '\\$&').replace(/\r\n|\r|\n/g, '\\n').replace(/[\x00-\x1f\x7f]/g, ' ');
// lines hold at most 75 bytes; a longer one carries on after a space, never splitting a character
function icsFold(line) {
  let out = '', used = 0;
  for (const c of line) {
    const code = c.codePointAt(0), bytes = code < 128 ? 1 : code < 2048 ? 2 : code < 65536 ? 3 : 4;
    if (used + bytes > 75) { out += '\r\n '; used = 1; }
    out += c;
    used += bytes;
  }
  return out;
}
// Times are "floating": the clock time wherever the phone is. UTC is only used here to do the sums.
const icsWhen = (date, time, add = 0) => {
  const [y, m, d] = date.split('-').map(Number), [h, mi] = time.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, h, mi + add)).toISOString().replace(/[-:]|\.\d{3}Z/g, '');
};
const icsDay = (date, add = 0) => icsWhen(date, '00:00', add * 1440).slice(0, 8);

// items: { uid, title, date, time, seq, desc, until }. With `until` it repeats daily to that day (the routine).
function buildICS(items, now) {
  const stamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//My life//Reminders//EN', 'CALSCALE:GREGORIAN'];
  for (const x of items) {
    const timed = /^\d\d:\d\d$/.test(x.time || '');
    // a deadline's time is when it ends; the routine's is when it starts
    const when = x.until ? [`DTSTART:${icsWhen(x.date, x.time)}`, `DTEND:${icsWhen(x.date, x.time, 15)}`, `RRULE:FREQ=DAILY;UNTIL=${icsDay(x.until)}T235959`]
      : timed ? [`DTSTART:${icsWhen(x.date, x.time, -30)}`, `DTEND:${icsWhen(x.date, x.time)}`]
      : [`DTSTART;VALUE=DATE:${icsDay(x.date)}`, `DTEND;VALUE=DATE:${icsDay(x.date, 1)}`];
    // from the start: at it; 1 day and 2 hours before the due time; 18:00 the day before and 09:00 on the day
    const alarms = x.until ? ['PT0S'] : timed ? ['-PT23H30M', '-PT1H30M'] : ['-PT6H', 'PT9H'];
    lines.push('BEGIN:VEVENT', `UID:${x.uid}`, `DTSTAMP:${stamp}`, `SEQUENCE:${x.seq || 0}`, `SUMMARY:${icsText(x.title)}`, ...when,
      `DESCRIPTION:${icsText((x.desc ? x.desc + '\n' : '') + OURS)}`, 'TRANSP:TRANSPARENT',
      ...alarms.flatMap(t => ['BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(x.title)}`, `TRIGGER:${t}`, 'END:VALARM']),
      'END:VEVENT');
  }
  return lines.concat('END:VCALENDAR').map(icsFold).join('\r\n') + '\r\n';
}

// ---- What goes in it ----
// A Minerva item keeps its id when its date moves, unless the feed uses that id more than once. Own items keep their key.
// Also used for a deadline's steps (app.js).
function stableId(rows) {
  const bare = t => t.key.split('|').slice(0, -1).join('|'), times = {};
  rows.filter(t => t.minerva).forEach(t => { times[bare(t)] = (times[bare(t)] || 0) + 1; });
  return t => (t.minerva && times[bare(t)] === 1 ? bare(t) : t.key);
}
// Unfinished deadlines and one-off to-dos dated today or later. "mylife-" marks them as ours,
// so parseICS leaves them out when the Apple calendar is read back in.
function remindItems() {
  const d = today(), mine = tasks().concat(todos().filter(t => !t.repeat)).filter(t => !t.done && t.due && t.due >= d);
  const id = stableId(mine);
  return mine.map(t => ({ uid: 'mylife-' + id(t).replace(/[^\w.@-]/g, '-'), title: shortTitle(t.title), date: t.due, time: t.time || '' }));
}
// Each with its sequence number, and whether it has changed or was never exported.
function remindState() {
  const sent = readJSON(REMINDED, {});
  return remindItems().map(x => {
    const was = sent[x.uid], sig = `${x.date}|${x.time}|${x.title}`, changed = !!was && was[0] !== sig;
    return { ...x, sig, changed, fresh: !was || changed, seq: was ? was[1] + (changed ? 1 : 0) : 0 };
  });
}
function routineItem(time) {
  const start = get('cfg|start');
  if (!start) return null;
  const s = fromIso(start), end = iso(addDays(s, 167 - ((s.getDay() + 6) % 7))); // Sunday of week 24
  if (today() > end) return null;
  const w = gym(), week = Math.min(24, Math.max(1, programmeWeek(start, today())));
  return { uid: 'mylife-nightly', title: 'Nightly routine', date: today(), time, until: end, desc: w ? w.gymNight(week, 'Mon').map(n => n.name).join('\n') : '' };
}

// ---- The Settings card ----
const nightTime = () => { const t = get('cfg|nighttime'); return /^\d\d:\d\d$/.test(t) ? t : '21:30'; };
function remindCard() {
  const all = remindState(), fresh = all.filter(x => x.fresh).length;
  return card('Reminders', `<p class="muted">Apple Calendar can alert you for deadlines and the nightly routine.</p>
    <div class="btns"><button class="primary" data-remind="new" ${fresh ? '' : 'disabled'}>Add deadlines to Calendar (${fresh} new)</button><button data-remind="all" ${all.length ? '' : 'disabled'}>Add all again</button></div>
    ${routineItem(nightTime()) ? `<label class="row"><span class="grow">Nightly routine at</span><input type="time" data-nighttime="1" value="${nightTime()}"></label><div class="btns"><button data-remind="night">Add nightly routine</button></div>`
      : `<p class="muted">${get('cfg|start') ? 'The 24-week block is over, so there is no routine to add.' : 'Set the jump block start date to add the nightly routine.'}</p>`}
    <p class="muted">On iPhone: Save to Files, open the file, then Add All. It’s a copy, so add changed deadlines again.</p>
    <p role="status">${esc(remindSaid)}</p>`);
}
async function remindExport(kind) {
  const night = kind === 'night' && routineItem(nightTime());
  const all = kind === 'night' ? [] : remindState();
  const items = night ? [night] : kind === 'new' ? all.filter(x => x.fresh) : all;
  if (!items.length) return;
  try { await saveFile('my-life-reminders.ics', buildICS(items, new Date()), 'text/calendar'); }
  catch (e) { remindSaid = e.name === 'AbortError' ? 'Cancelled, so nothing was added.' : 'The file could not be shared.'; return render(); }
  if (night) remindSaid = 'Calendar file ready: the nightly routine.';
  else {
    // only now is it counted as exported; entries no longer open are forgotten
    const sent = readJSON(REMINDED, {}), out = new Set(items.map(x => x.uid));
    localStorage.setItem(REMINDED, JSON.stringify(Object.fromEntries(all.map(x => [x.uid, out.has(x.uid) ? [x.sig, x.seq] : sent[x.uid]]).filter(e => e[1]))));
    const moved = items.filter(x => x.changed).length;
    remindSaid = `Calendar file ready: ${plural(items.length, 'deadline')}.${moved ? ` ${moved} changed since last time: delete the old ${moved === 1 ? 'copy' : 'copies'} in Calendar.` : ''}`;
  }
  render();
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-remind]');
  if (t) remindExport(t.dataset.remind);
});
document.addEventListener('change', e => {
  if (e.target.matches('[data-nighttime]') && e.target.value) set('cfg|nighttime', e.target.value);
});

// Self-check, run remindCheck() in the console: true when the file is well formed and reads back. Saves nothing.
function remindCheck() {
  const long = 'Essay: cells, genes; and \\ a very long title – with accents é and 😀 repeated, repeated and repeated';
  const file = buildICS([{ uid: 'mylife-a', title: long, date: '2026-03-31', time: '' },
    { uid: 'mylife-b', title: 'Lab\nreport', date: '2026-04-01', time: '00:15', seq: 2 },
    { uid: 'mylife-nightly', title: 'Nightly routine', date: '2026-04-03', time: '21:30', until: '2026-04-05', desc: 'One\nTwo' }], new Date(Date.UTC(2026, 0, 2, 3, 4, 5)));
  const got = parseICS(file, '2026-03-01', '2026-04-30', true, true).map(x => [x.title, x.date, x.time, x.end || '']);
  return file.split('\r\n').every(l => new TextEncoder().encode(l).length <= 75 && !l.includes('\n'))
    && file.includes('\r\nDTSTAMP:20260102T030405Z\r\n') && file.includes('\r\nSEQUENCE:2\r\n')
    && JSON.stringify(got) === JSON.stringify([[long, '2026-03-31', '', ''], ['Lab report', '2026-03-31', '23:45', ''], ['Nightly routine', '2026-04-03', '21:30', '21:45'],
      ['Nightly routine', '2026-04-04', '21:30', '21:45'], ['Nightly routine', '2026-04-05', '21:30', '21:45']])
    && parseICS(file, '2026-03-01', '2026-04-30', true).length === 0
    && parseICS(file.replace(/UID:mylife-/g, 'UID:new-'), '2026-03-01', '2026-04-30', true).length === 0;
}
