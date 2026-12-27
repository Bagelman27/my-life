// The "Widgets" design: a second look for the laptop, chosen in Settings, Look or with the button beside the title.
// Every tile shows or changes the same records as the Classic screen. look.js decides whether it is on and works out
// its colours; its styles are in widgets.css. Loaded before app.js.
const widgetsOn = () => lookWidgets(look);

// ---- Pictures ----
// A night-time town for the next event. Always the same one: the random numbers start from a fixed seed.
let cityUrl = '';
function cityPicture() {
  if (cityUrl) return cityUrl;
  let seed = 11, out = '';
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const at = (x, y, z = 0) => [(x - y) * 26 + 300, (x + y) * 13 - z + 6], pts = list => list.map(p => p.map(n => n.toFixed(1)).join()).join(' ');
  const poly = (list, fill, extra = '') => `<polygon points="${pts(list)}" fill="${fill}"${extra}/>`;
  const box = (x, y, w, d, h, [top, left, right], lit) => {
    let s = poly([at(x, y + d), at(x + w, y + d), at(x + w, y + d, h), at(x, y + d, h)], left)
      + poly([at(x + w, y), at(x + w, y + d), at(x + w, y + d, h), at(x + w, y, h)], right)
      + poly([at(x, y, h), at(x + w, y, h), at(x + w, y + d, h), at(x, y + d, h)], top);
    for (let z = 6; z < h - 5; z += 8) for (let i = 0; i < 3; i++) {
      const a = 0.16 + i * 0.27, b = a + 0.14;
      if (rnd() < lit) s += poly([at(x + w * a, y + d, z), at(x + w * b, y + d, z), at(x + w * b, y + d, z + 4), at(x + w * a, y + d, z + 4)], '#ffd9a0');
      if (rnd() < lit) s += poly([at(x + w, y + d * a, z), at(x + w, y + d * b, z), at(x + w, y + d * b, z + 4), at(x + w, y + d * a, z + 4)], '#ffc27a', ' opacity=".8"');
    }
    return s;
  };
  for (let x = 0; x < 11; x++) for (let y = 0; y < 11; y++) {
    const home = x === 6 && y === 4, r = rnd(), X = x * 1.7 - 1, Y = y * 1.7 - 1;
    if (home) out += box(X, Y, 1, 1, 24, ['#c9bcff', '#8f7ce8', '#6d59cf'], 0.9);
    else if (r < 0.09) out += poly([at(X, Y), at(X + 1.1, Y), at(X + 1.1, Y + 1.1), at(X, Y + 1.1)], '#1d3a5c');
    else if (r < 0.2) {
      out += poly([at(X, Y), at(X + 1.1, Y), at(X + 1.1, Y + 1.1), at(X, Y + 1.1)], '#1c3330');
      for (let i = 0; i < 3; i++) { const [cx, cy] = at(X + 0.2 + rnd() * 0.7, Y + 0.2 + rnd() * 0.7, 5); out += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5" fill="#3f7d62"/>`; }
    } else out += box(X, Y, 0.85 + rnd() * 0.25, 0.85 + rnd() * 0.25, (Math.abs(x - 7) < 2 && Math.abs(y - 5) < 2 ? 10 : 18 + rnd() * 26), ['#4b4768', '#2b2840', '#383452'], 0.32);
  }
  const [px, py] = at(6 * 1.7 - 0.5, 4 * 1.7 - 0.5, 54);
  out += `<circle cx="${px}" cy="${py}" r="30" fill="#a78bfa" opacity=".22"/><path d="M${px} ${py + 24}l-9-12h18z" fill="#c9bcff"/><circle cx="${px}" cy="${py}" r="15" fill="#c9bcff"/><circle cx="${px}" cy="${py}" r="5" fill="#2a2150"/>`;
  cityUrl = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="110 55 440 270" preserveAspectRatio="xMidYMid slice"><rect width="700" height="500" fill="#15131f"/>${out}</svg>`);
  return cityUrl;
}

const LAMP = `<svg class="w-lampart" viewBox="0 0 200 190" aria-hidden="true"><defs>
  <linearGradient id="wl1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f39ac0"/><stop offset=".45" stop-color="#ffc9b8"/><stop offset="1" stop-color="#fff3d6"/></linearGradient>
  <linearGradient id="wl2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d4668"/><stop offset="1" stop-color="#57455f"/></linearGradient>
  <linearGradient id="wl3" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7b5cc4"/><stop offset=".4" stop-color="#e3c4f7"/><stop offset="1" stop-color="#7d5bc0"/></linearGradient>
  <radialGradient id="wl4"><stop offset="0" stop-color="#ffd9b8" stop-opacity=".75"/><stop offset=".5" stop-color="#f7a8b8" stop-opacity=".22"/><stop offset="1" stop-color="#f7a8b8" stop-opacity="0"/></radialGradient></defs>
  <ellipse class="lit" cx="100" cy="86" rx="100" ry="86" fill="url(#wl4)"/>
  <ellipse cx="100" cy="176" rx="46" ry="8" fill="#000" opacity=".35"/>
  <path d="M90 96h20c0 30 3 52 12 64 6 5 18 6 18 12 0 5-18 8-40 8s-40-3-40-8c0-6 12-7 18-12 9-12 12-34 12-64z" fill="url(#wl3)"/>
  <path id="wlcap" d="M22 92C22 48 56 22 100 22s78 26 78 70c0 9-34 15-78 15S22 101 22 92z" fill="url(#wl2)"/>
  <path class="lit" d="M22 92C22 48 56 22 100 22s78 26 78 70c0 9-34 15-78 15S22 101 22 92z" fill="url(#wl1)"/>
  <path d="M48 56c10-14 24-20 38-22" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="5" stroke-linecap="round"/></svg>`;

// A protein shaker. share: how full it is, 0 to 1. The marks on the side are quarters of the target.
const SHAKER = 'M44 64h72l-7 106c-.6 7-5 10-11 10H62c-6 0-10.400-3-11-10z';
const shake = share => `<svg class="w-cup" viewBox="0 0 160 190" aria-hidden="true"><defs>
  <linearGradient id="wc1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a42"/><stop offset=".3" stop-color="#dcb091"/><stop offset=".65" stop-color="#c08f70"/><stop offset="1" stop-color="#7d4f39"/></linearGradient>
  <linearGradient id="wc2" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="var(--w-deep)"/><stop offset=".3" stop-color="var(--w-pale)"/><stop offset=".65" stop-color="var(--w-soft)"/><stop offset="1" stop-color="var(--w-deep)"/></linearGradient>
  <clipPath id="wcclip"><path d="${SHAKER}"/></clipPath></defs>
  <ellipse cx="80" cy="182" rx="42" ry="6" fill="#000" opacity=".3"/>
  <path d="${SHAKER}" fill="var(--ink)" fill-opacity=".1" stroke="var(--ink)" stroke-opacity=".25"/>
  <g clip-path="url(#wcclip)"><g data-rise="shake" style="transform:translateY(${(share > 0 ? (1 - Math.min(1, share)) * 112 : 120).toFixed(1)}px)"><rect x="40" y="70" width="80" height="240" fill="url(#wc1)"/>
    <ellipse cx="80" cy="70" rx="38" ry="5" fill="#f3dac6"/><g fill="#f9e9dc"><circle cx="58" cy="70" r="4"/><circle cx="67" cy="72" r="3"/><circle cx="88" cy="71" r="4"/><circle cx="97" cy="69" r="3"/></g></g>
  <g fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="1.600"><circle cx="82" cy="163" r="13"/><ellipse cx="82" cy="163" rx="5.500" ry="13"/><ellipse cx="82" cy="163" rx="13" ry="5"/><ellipse cx="82" cy="163" rx="13" ry="5" transform="rotate(62 82 163)"/></g></g>
  <g stroke="var(--ink)" stroke-opacity=".7" stroke-width="2" stroke-linecap="round"><path d="M100 98h9M103 126h4M101 154h4"/><path d="M104 84h6M103 112h5M102 140h4" stroke-opacity=".35"/></g>
  <path d="M54 76l6 92" stroke="#fff" stroke-opacity=".35" stroke-width="5" stroke-linecap="round"/>
  <path d="M91 43V31a11 11 0 0 1 22 0v12" fill="none" stroke="var(--w-deep)" stroke-width="6" stroke-linecap="round"/>
  <path d="M58 30h20v14H58z" fill="url(#wc2)"/><rect x="53" y="17" width="30" height="16" rx="5" fill="var(--w-pale)"/>
  <path d="M46 40h68c4 0 6 2 6 6v20c0 3-2 5-5 5H45c-3 0-5-2-5-5V46c0-4 2-6 6-6z" fill="url(#wc2)"/>
  <path d="M50 50v14M60 50v14M70 50v14M80 50v14M90 50v14M100 50v14M110 50v14" stroke="#000" stroke-opacity=".16" stroke-width="3" stroke-linecap="round"/></svg>`;

const RECORD = `<svg class="w-record" viewBox="0 0 120 120" aria-hidden="true"><g class="spin"><circle cx="56" cy="62" r="54" fill="#0c0b10"/><g fill="none" stroke="#fff" stroke-opacity=".07">${[48, 43, 38, 33, 28].map(r => `<circle cx="56" cy="62" r="${r}"/>`).join('')}</g>
  <path d="M56 62L22 20A54 54 0 0 1 42 10zM56 62l34 42a54 54 0 0 1-14 10z" fill="#fff" opacity=".1"/><circle cx="56" cy="62" r="19" fill="#ee8fb5"/><path d="M56 47a15 15 0 0 1 15 15" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="3"/><circle cx="56" cy="62" r="4" fill="#0c0b10"/></g>
  <g class="arm"><circle cx="106" cy="16" r="8" fill="#8d8a9c"/><circle cx="106" cy="16" r="4" fill="#e8e6f0"/><path d="M106 16l-6 44-18 16" fill="none" stroke="#d9d6e6" stroke-width="3.500" stroke-linejoin="round"/><path d="M86 72l-10 9" stroke="var(--w-soft)" stroke-width="8" stroke-linecap="round"/></g></svg>`;

// ---- The moon on the day shown ----
// Counted from the new moon of 6 January 2000 with the average month, so it can be half a day out.
function moonOn(date) {
  const days = (fromIso(date).getTime() + 20 * 3600000 - Date.UTC(2000, 0, 6, 18, 14)) / 86400000, month = 29.530588853;
  const phase = ((days % month) + month) % month / month, lit = Math.round((1 - Math.cos(2 * Math.PI * phase)) * 50);
  const near = p => Math.abs(phase - p) < 0.02;
  const name = phase < 0.02 || phase > 0.98 ? 'New moon' : near(0.25) ? 'First quarter' : near(0.5) ? 'Full moon' : near(0.75) ? 'Last quarter'
    : phase < 0.25 ? 'Waxing crescent' : phase < 0.5 ? 'Waxing gibbous' : phase < 0.75 ? 'Waning gibbous' : 'Waning crescent';
  return { phase, lit, name };
}
const MOON = 320;
let moonGround = null; // the surface is worked out once: brightness, and the way each point faces
function drawMoon(canvas) {
  const N = MOON, R = N / 2 - 2;
  if (!moonGround) {
    let seed = 5;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    const grid = Array.from({ length: 4096 }, rnd), cell = (x, y) => grid[((y & 63) << 6) | (x & 63)], ease = t => t * t * (3 - 2 * t);
    const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = ease(x - i), v = ease(y - j); return (cell(i, j) * (1 - u) + cell(i + 1, j) * u) * (1 - v) + (cell(i, j + 1) * (1 - u) + cell(i + 1, j + 1) * u) * v; };
    const height = new Float32Array(N * N), tone = new Float32Array(N * N), facing = new Float32Array(N * N * 3);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      height[y * N + x] = noise(x / 14, y / 14) * 1.6 + noise(x / 5, y / 5) * 0.7 + noise(x / 2.2, y / 2.2) * 0.3;
      const sea = noise(x / 74 + 21, y / 74 + 7) * 0.62 + noise(x / 30 + 5, y / 30) * 0.26 + noise(x / 11, y / 11 + 8) * 0.12;
      tone[y * N + x] = 0.95 - 0.3 * ease(Math.min(1, Math.max(0, (sea - 0.36) * 3))) - 0.1 * noise(x / 6, y / 6);
    }
    for (let c = 0; c < 150; c++) {
      const r = 3 + 20 * rnd() ** 4, cx = rnd() * N, cy = rnd() * N, reach = Math.ceil(r * 1.5);
      for (let y = Math.max(0, Math.floor(cy - reach)); y < Math.min(N, cy + reach); y++) for (let x = Math.max(0, Math.floor(cx - reach)); x < Math.min(N, cx + reach); x++) {
        const d = Math.hypot(x - cx, y - cy) / r;
        if (d < 1.5) height[y * N + x] += d < 1 ? (d * d * 1.4 - 1) * r * 0.22 : (1.5 - d) * 0.8 * r * 0.22;
      }
    }
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = y * N + x, u = (x - N / 2) / R, v = (y - N / 2) / R, w = 1 - u * u - v * v;
      if (w <= 0) continue;
      const nx = u - (height[i + 1] - height[i - 1]) * 0.22, ny = v - (height[i + N] - height[i - N]) * 0.22, nz = Math.sqrt(w), l = Math.hypot(nx, ny, nz);
      facing[i * 3] = nx / l; facing[i * 3 + 1] = ny / l; facing[i * 3 + 2] = nz / l;
    }
    moonGround = { tone, facing };
  }
  const g = canvas.getContext('2d'), img = g.createImageData(N, N), a = 2 * Math.PI * canvas.dataset.moon, sx = Math.sin(a), sz = -Math.cos(a);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x, edge = R - Math.hypot(x - N / 2, y - N / 2);
    if (edge <= 0) continue;
    const light = Math.max(0, moonGround.facing[i * 3] * sx + moonGround.facing[i * 3 + 2] * sz) ** 0.75, b = moonGround.tone[i] * (0.09 + light * 0.95);
    img.data[i * 4] = Math.min(255, b * 226); img.data[i * 4 + 1] = Math.min(255, b * 222); img.data[i * 4 + 2] = Math.min(255, b * 240); img.data[i * 4 + 3] = Math.min(1, edge) * 255;
  }
  g.putImageData(img, 0, 0);
}

// ---- Tiles ----
const tile = (cls, label, body, attrs = '') => `<section class="w w-${cls}" aria-label="${label}"${attrs}>${body}</section>`;
const tileHead = (title, sub, side = '') => `<div class="w-head"><div class="grow"><h2>${title}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${side}</div>`;
const litres = ml => `${Math.round(ml / 100) / 10} L`;

// A curve through every point that never swings past one (the slope is flat at each high and low).
function smoothPath(p) {
  const slope = (a, b) => (b[1] - a[1]) / (b[0] - a[0] || 1);
  const m = p.map((q, i) => { if (!i || i === p.length - 1) return 0; const a = slope(p[i - 1], q), b = slope(q, p[i + 1]); return a * b <= 0 ? 0 : 2 * a * b / (a + b); });
  return p.map((q, i) => { if (!i) return `M${q[0].toFixed(1)} ${q[1].toFixed(1)}`; const o = p[i - 1], h = (q[0] - o[0]) / 3; return `C${(o[0] + h).toFixed(1)} ${(o[1] + m[i - 1] * h).toFixed(1)} ${(q[0] - h).toFixed(1)} ${(q[1] - m[i] * h).toFixed(1)} ${q[0].toFixed(1)} ${q[1].toFixed(1)}`; }).join('');
}
function trendTile() {
  const [, name, unit] = SERIES.find(s => s[0] === trendId), p = points(trendId, trendDays), last = p[p.length - 1];
  const pick = `<select class="w-pick" data-wtrend="1" aria-label="Measure shown">${SERIES.map(s => `<option value="${s[0]}" ${s[0] === trendId ? 'selected' : ''}>${s[1]}</option>`).join('')}</select>`;
  const range = `<div class="w-seg" role="group" aria-label="Range">${[[30, '1M'], [90, '3M'], [365, '1Y']].map(([n, t]) => `<button data-range="${n}" aria-pressed="${n === trendDays}" aria-label="${RANGES.find(r => r[0] === n)[1]}">${t}</button>`).join('')}</div>`;
  let body = `<p class="w-none">${p.length ? 'One more entry draws the line.' : `No ${name.toLowerCase()} logged in this time.`}</p>`, change = '';
  if (p.length > 1) {
    const mean = trendId === 'weight' ? weekAverage(trendDays) : [], ys = p.concat(mean).map(q => q.y), lo = Math.min(...ys), span = Math.max(...ys) - lo || 1;
    const t0 = fromIso(p[0].x), t1 = fromIso(last.x) - t0 || 1, at = q => [8 + (fromIso(q.x) - t0) / t1 * 304, 90 - (q.y - lo) / span * 72], xy = p.map(at), end = xy[xy.length - 1], line = smoothPath(xy);
    const diff = Math.round((last.y - p[0].y) * 10) / 10, day = iso2 => fromIso(iso2).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    change = `<span class="w-change">${diff > 0 ? '+' : diff < 0 ? '−' : ''}${Math.abs(diff).toLocaleString('en-GB')}</span>`;
    body = `<svg viewBox="0 0 320 108" data-points="${p.map(q => q.x + '|' + q.y).join(';')}" data-unit="${unit}" role="img" aria-label="${name} from ${p[0].y} to ${last.y} ${unit}"><defs><linearGradient id="warea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--w-soft)" stop-opacity=".34"/><stop offset="1" stop-color="var(--w-soft)" stop-opacity="0"/></linearGradient></defs>
      <path d="${line}L${end[0].toFixed(1)} 94L8 94z" fill="url(#warea)"/>${mean.length > 1 ? `<path d="${smoothPath(mean.map(at))}" fill="none" stroke="var(--muted)" stroke-width="1" stroke-dasharray="1.500 3"/>` : ''}
      <path d="${line}" fill="none" stroke="var(--w-soft)" stroke-width="2" stroke-linecap="round"/><path d="M${end[0].toFixed(1)} ${end[1].toFixed(1)}V94" stroke="var(--line)"/><circle cx="${end[0].toFixed(1)}" cy="${end[1].toFixed(1)}" r="4" fill="var(--panel)" stroke="var(--w-soft)" stroke-width="2.500"/>
      <g fill="var(--muted)" font-size="8.500"><text x="8" y="106">${day(p[0].x)}</text><text x="312" y="106" text-anchor="end">${last.x === today() ? 'Today' : day(last.x)}</text></g></svg>`;
  }
  return tile('trend trends', 'Trends', `<div class="w-head"><div class="grow">${pick}<p class="w-figure">${last ? `${last.y.toLocaleString('en-GB')} <small>${unit}</small>` : '–'}${change}</p></div>${range}</div>${body}`);
}

function lampTile(m, date) {
  const v = dayVal(date, 'sleep'), max = 12, share = Math.min(1, v / (m.target || 8));
  return tile('lamp w-scene', 'Sleep', `${tileHead('Sleep', date === today() ? 'Last night' : `Night before ${nice(date)}`)}${LAMP}
    <label class="w-slide ${v / max < 0.4 ? 'low' : ''}"><i></i><span>${ic('sleep')}<b>${v ? v + ' h' : 'Drag to log'}</b></span><input type="range" min="0" max="${max}" step="0.1" value="${Math.min(max, v)}" data-set="day|${date}|sleep" aria-label="Hours slept, target ${m.target}"></label>`,
  ` data-metric="sleep" data-target-hours="${m.target || 8}" style="--lit:${share.toFixed(2)};--at:${Math.min(1, v / max).toFixed(3)}"`);
}

function dueTile() {
  const open = tasks().filter(t => !t.done).sort((a, b) => a.due.localeCompare(b.due)), t = open[0];
  if (!t) return tile('due due', 'Due next', `${tileHead('Nothing due', 'Deadlines show here')}<a class="w-pill quiet" href="#school">Add a deadline</a>`);
  const n = daysUntil(t.due);
  return tile('due due', 'Due next', `<div class="w-head"><span class="w-app">${ic('school')}</span><div class="grow">${titleBox(t.minerva ? '' : t.key, t.title, `<strong class="title">${esc(shortTitle(t.title))}</strong><span class="muted">${nice(t.due)}${t.time ? ' at ' + esc(t.time) : ''}</span>`)}</div><b class="${n < 0 ? 'late' : ''}">${n < 0 ? plural(-n, 'day') + ' late' : n ? plural(n, 'day') : 'Today'}</b></div>
    <button class="w-pill" data-done="${esc(t.key)}" aria-label="Mark ${esc(t.title)} done">${ic('check')}Mark done</button>`);
}

function gymTile(g) {
  const list = g.s ? g.s.list : [], done = list.filter(x => x.done).length, share = list.length ? done / list.length * 100 : 0;
  const all = list.length > 0 && done === list.length;
  const said = g.s ? (all ? 'Done' : list.length ? `${done} of ${list.length} done` : g.s.skipped.length ? 'Skipped' : 'No exercises') : g.w ? 'No session' : get('cfg|start') ? 'Open tracker' : 'Not set up';
  const t = g.s && g.s.time, told = !t ? said : t.running ? 'In progress' : `${said}, ${gymSpan(t.minutes)}`;
  return tile('gym', 'Gym', `<button class="w-dial ${all ? 'full' : ''}" ${g.s ? `data-opengym="${g.dow}"` : 'data-tab="gym"'} aria-label="Open gym"><svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="16" pathLength="100"/>${share ? `<circle class="fill" cx="18" cy="18" r="16" pathLength="100" stroke-dasharray="${share.toFixed(1)} 100"/>` : ''}</svg>${ic('gym')}</button><h2>Gym</h2><p>${told}</p>`);
}

function shakeTile(m, date) {
  const v = dayVal(date, m.id), key = `day|${date}|${m.id}`;
  return tile('shake', 'Protein', `${tileHead('Protein', `of ${m.target} ${m.unit}`, `<b class="${met(m, date) ? 'done' : ''}">${v} ${m.unit}</b>`)}${shake(m.target ? v / m.target : 0)}
    <div class="w-seg wide">${m.quick.map(q => `<button data-add="${key}" data-n="${q}">+${q} g</button>`).join('')}<input type="number" inputmode="decimal" min="0" step="any" data-set="${key}" value="${v || ''}" placeholder="Total" aria-label="Protein total"></div>`, ` data-metric="${m.id}"`);
}

function focusTile() {
  const f = focusState();
  if (f) {
    const gone = Math.max(0, (Date.now() - f.start) / 1000);
    return tile('focus running', 'Focus timer', `${RECORD}<div class="grow"><h2>${FOCUS_KINDS[f.kind]} focus</h2><p>${plural(f.mins, 'minute')}</p><div class="w-track"><i style="animation-duration:${f.mins * 60}s;animation-delay:-${gone.toFixed(0)}s"></i></div></div>
      <strong class="w-clock" role="timer" data-focusleft>${focusClock(f, Date.now())}</strong><button class="w-play" data-focusstop="1" aria-label="Stop and log"><svg class="ic solid" viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1.500"/></svg></button>`);
  }
  return tile('focus', 'Focus timer', `${RECORD}<form class="grow" data-form="focus" data-group="widgets"><div class="grow"><h2>Focus timer</h2><div class="w-picks"><select name="kind" aria-label="Focus on">${Object.entries(FOCUS_KINDS).map(([id, name]) => `<option value="${id}">${name}</option>`).join('')}</select><select name="length" aria-label="Length"><option value="25">25 min</option><option value="50">50 min</option></select></div></div>
    <button class="w-play" aria-label="Start focus timer"><svg class="ic solid" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6.500v11l8.500-5.500z"/></svg></button></form>`);
}

// This month. Days with at least half the targets met are joined up, as the streak counts them.
function monthTile(date) {
  const month = date.slice(0, 7), first = fromIso(month + '-01'), start = addDays(first, -((first.getDay() + 6) % 7)), size = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const cells = Math.ceil(((first.getDay() + 6) % 7 + size) / 7) * 7, now = today(), good = d => d <= now && dayShare(d) >= 0.5;
  const busy = new Set(dated(iso(start), iso(addDays(start, cells - 1))).map(x => x.date));
  let grid = ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map(d => `<span aria-hidden="true">${d}</span>`).join('');
  for (let i = 0; i < cells; i++) {
    const d = iso(addDays(start, i)), on = good(d), from = on && i % 7 && good(iso(addDays(start, i - 1))), to = on && i % 7 < 6 && good(iso(addDays(start, i + 1)));
    grid += `<a href="#calendar" data-wday="${d}" class="${[d.slice(0, 7) === month ? '' : 'other', on ? 'on' : '', from ? 'from' : '', to ? 'to' : '', d === now ? 'now' : '', busy.has(d) ? 'busy' : ''].filter(Boolean).join(' ')}" ${d === now ? 'aria-current="date"' : ''} aria-label="${nice(d)}${on ? ', half your targets met' : ''}${busy.has(d) ? ', has something on' : ''}"><b>${+d.slice(8)}</b></a>`;
  }
  return tile('month', 'Calendar', `${tileHead(first.toLocaleDateString('en-GB', { month: 'long' }), '', `<span class="w-chip">${streak()} day streak</span>`)}<div class="w-days">${grid}</div>`);
}

// Weigh-in: two wheels, whole kilos and tenths. What they are turned to is kept until saved, or another day is shown.
let wheel = null;
const WHEEL_ROW = 30, WHEEL_LOW = 20, WHEEL_HIGH = 399;
function wheelTile(date) {
  const saved = (get('weight|' + date) || {}).kg, before = list('weight').filter(w => w.id <= date).sort((a, b) => a.id.localeCompare(b.id)).pop();
  if (!wheel || wheel.day !== date) wheel = { day: date, tenths: Math.round((saved || (before && before.kg) || 70) * 10) };
  const kg = Math.floor(wheel.tenths / 10), same = saved && Math.round(saved * 10) === wheel.tenths;
  const column = (kind, from, to, now, name) => `<div class="w-wheel" data-wheel="${kind}" data-from="${from}" data-to="${to}" tabindex="0" role="spinbutton" aria-label="${name}" aria-valuemin="${from}" aria-valuemax="${to}" aria-valuenow="${now}">${Array.from({ length: to - from + 1 }, (_, i) => `<span>${from + i}</span>`).join('')}</div>`;
  return tile('weigh', 'Weigh-in', `<h2>Weigh-in</h2><form data-form="weight" data-group="wheel"><div class="w-wheels">${column('kg', WHEEL_LOW, WHEEL_HIGH, kg, 'Kilos')}<em>.</em>${column('tenth', 0, 9, wheel.tenths % 10, 'Tenths of a kilo')}</div><input type="hidden" name="kg" value="${wheel.tenths / 10}"><button class="w-pill" ${saved ? `data-saved="${Math.round(saved * 10)}"` : ''}>${same ? 'Saved' : 'Save kg'}</button></form>`);
}
function turnWheel(el) {
  const at = Math.max(+el.dataset.from, Math.min(+el.dataset.to, +el.dataset.from + Math.round(el.scrollTop / WHEEL_ROW)));
  if (+el.getAttribute('aria-valuenow') === at || !wheel) return;
  el.setAttribute('aria-valuenow', at);
  wheel.tenths = el.dataset.wheel === 'kg' ? at * 10 + wheel.tenths % 10 : Math.floor(wheel.tenths / 10) * 10 + at;
  const form = el.closest('form'), button = form.querySelector('button');
  form.elements.kg.value = wheel.tenths / 10;
  button.textContent = +button.dataset.saved === wheel.tenths ? 'Saved' : 'Save kg';
}

function todoTile(open) {
  const going = typeof clBubbles === 'function' ? clBubbles(viewDay()) : '';
  const rows = going + open.slice(0, 8).map(t => {
    const late = t.due && t.due < today();
    return `<div class="w-bubble ${t.due && t.due <= today() ? 'now' : ''}"><button class="tick" data-done="${t.key}" aria-label="Done ${esc(t.title)}">${ic('check')}</button>${titleBox(t.key, t.title, `${esc(t.title)}${t.due && t.due !== today() ? ` <small>${late ? 'overdue' : nice(t.due)}</small>` : ''}`)}</div>`;
  }).join('');
  return tile('todos todos', 'Things to do', rows ? `<div class="w-chat" tabindex="0" role="group" aria-label="Things to do">${rows}</div>` : `${tileHead('All done', 'New to-dos show here')}`);
}

// What is on now or next, looking up to two weeks ahead.
function nextEvent() {
  const d = today(), now = new Date(), clock = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const ev = events(d, d), timed = ev.filter(e => e.time).sort((a, b) => a.time.localeCompare(b.time)), states = eventClock(timed.map(e => ({ ...e, travel: travelTo(e) })), clock), i = states.findIndex(s => s.label);
  if (i >= 0) {
    const label = states[i].label, on = label.startsWith('Now'), more = states.filter(s => !s.over).length - 1;
    if (label === 'Leave now') return { e: timed[i], lead: 'Set off', big: label, more };
    if (label.startsWith('Leave by ')) return { e: timed[i], lead: 'Leave by', big: label.slice(9), more };
    const later = on && states.slice(i + 1).find(s => s.label);
    const [wait, own] = label.split(', '), leave = later ? `next: ${later.label.toLowerCase()}` : on ? '' : own; // "Now, until 15:00" also has a comma
    return { e: timed[i], lead: on ? 'Happening' : 'Starts in', big: on ? 'Now' : wait.replace(/^In /, ''), more, leave };
  }
  const allDay = ev.find(e => !e.time);
  if (allDay) return { e: allDay, lead: 'All day', big: 'Today', more: 0 };
  const next = events(iso(addDays(now, 1)), iso(addDays(now, 14))).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')))[0];
  if (!next) return null;
  const days = daysUntil(next.date);
  return { e: next, lead: 'Next up', big: days === 1 ? 'Tomorrow' : fromIso(next.date).toLocaleDateString('en-GB', { weekday: 'long' }), more: 0 };
}
function eventBody() {
  const n = nextEvent();
  if (!n) return `${tileHead('Nothing planned', 'In the next two weeks')}<p class="w-place">Your diary is<strong>Clear</strong></p>`;
  return `${tileHead(esc(shortTitle(n.e.title)), esc([eventTime(n.e), n.e.place].filter(Boolean).join(', ')))}<p class="w-place">${n.lead}<strong>${n.big}</strong>${n.more > 0 || n.leave ? `<small>${[n.leave, n.more > 0 ? `${n.more} more today` : ''].filter(Boolean).join(', ')}</small>` : ''}</p>`;
}
const eventTile = () => `<a class="w w-event w-scene" href="#calendar" data-wday="${today()}" style="--city:url('${cityPicture()}')">${eventBody()}</a>`;

function switchTile(date) {
  const checks = metrics().filter(m => m.check).map(m => { const on = !!dayVal(date, m.id); return `<button data-check="day|${date}|${m.id}" data-metric="${m.id}" aria-pressed="${on}" aria-label="${m.name}">${ic(m.id === 'workout' ? 'gym' : m.id)}<span>${m.id === 'workout' ? 'Workout' : 'Supps'}</span></button>`; });
  const buy = toBuy();
  return tile('switches', 'Quick ticks', `${checks.join('')}<button data-restday="${date}" aria-pressed="${resting(date)}" aria-label="Rest or sick day">${ic('sleep')}<span>Rest day</span></button><button data-tab="food" aria-label="Shopping, ${buy} to buy">${ic('food')}<span>${buy ? buy + ' to buy' : 'Shopping'}</span></button>`);
}

let alertAt = 0;
function alertTile(g) {
  const rows = alertRows(!!g.s);
  if (!rows.length) return tile('alerts', 'Needs attention', `<div class="w-pile"><div class="w-note">${ic('check')}<span class="grow"><strong>All clear</strong><br><span class="muted">Nothing needs attention</span></span></div></div>`);
  alertAt %= rows.length;
  return tile('alerts alerts', 'Needs attention', `<div class="w-pile n${Math.min(3, rows.length)}">${rows[alertAt]}</div><div class="w-foot"><span>${rows.length === 1 ? 'Needs attention' : `${alertAt + 1} of ${rows.length} need attention`}</span>${rows.length > 1 ? '<button data-walert="1">Next</button>' : ''}</div>`);
}

// The ruler under the moon is the day picker: three days either side of the day shown.
function moonTile(date) {
  const m = moonOn(date), ruler = [-3, -2, -1, 0, 1, 2, 3].map(n => { const d = iso(addDays(fromIso(date), n)); return `<button ${n ? `data-shift="${n}"` : 'aria-current="date"'} ${d > today() ? 'disabled' : ''} aria-label="${n ? 'Show ' : ''}${nice(d)}">${+d.slice(8)}</button>`; }).join('');
  return tile('moon', 'Day shown', `<div class="w-head"><div class="grow"><h2>${m.name}</h2><input type="date" data-viewday="1" max="${today()}" value="${date}" aria-label="Day shown"></div><b>${m.lit}%</b></div><canvas width="${MOON}" height="${MOON}" data-moon="${m.phase}" role="img" aria-label="${m.name}, ${m.lit}% lit"></canvas><div class="w-ruler" role="group" aria-label="Choose a day">${ruler}</div>`);
}

function waterTile(m, date) {
  const v = dayVal(date, m.id), key = `day|${date}|${m.id}`, share = m.target ? Math.min(1, v / m.target) : 0, [small, large] = m.quick;
  return tile('water', 'Water', `<div class="w-sea" data-rise="water" style="transform:translateY(${((1 - share * 0.72) * 100).toFixed(1)}%)"><i></i></div><h2>Water</h2><p class="w-figure">${litres(v)}</p><p>of ${litres(m.target)}</p>
    <div class="w-pour"><button data-add="${key}" data-n="${small}" aria-label="Add ${small} ml">${ic('plus')}</button><button data-add="${key}" data-n="${large}">+${large} ml</button></div>`, ` data-metric="${m.id}"`);
}

function askTile() {
  const typed = typeof typeButtons === 'function'; // type.js may be missing half-way through an update
  const box = typed ? typeInput() : '<input type="text" name="title" required placeholder="Add a to-do, like “Call home fri”" aria-label="New to-do" autocomplete="off"><input type="hidden" name="due" value="">';
  return tile('ask', 'Add anything', `<form data-form="${typed ? 'type' : 'todo'}" data-group="widgets">${box}${typed ? `<div class="typesaid">${typeText()}</div>` : ''}<div>${typed ? typeButtons() : ''}<button type="button" data-openquick="1" aria-label="Quick add">${ic('plus')}</button><a href="#calendar">${ic('calendar')}Calendar</a><button class="send" aria-label="Add"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></div></form>`);
}
const FIND_KEY = /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl';
const keysTile = () => `<button class="w w-keys" data-wfind="1" aria-label="Search, ${FIND_KEY} K"><span class="caps" aria-hidden="true"><kbd>${FIND_KEY}</kbd><kbd>K</kbd></span><span>Quick find</span></button>`;

// Everything the tiles above have no room for.
function restTiles(day, g) {
  const d = today(), own = ['sleep', 'protein', 'water'], more = metrics().filter(m => !m.check && !own.includes(m.id));
  const due = tasks().filter(t => !t.done).sort((a, b) => a.due.localeCompare(b.due)), later = due.slice(1, 4);
  const night = g.w && !g.s ? card('Nightly routine', g.w.gymNight(g.week, g.dow).map(nightRow).join('')) : gymCards(day);
  const on = events(d, d).length > 1 || (typeof todayBlocks === 'function' && todayBlocks().length) ? onToday(day === d) : '';
  return [typeof todayWrapup === 'function' ? todayWrapup(day) : '', weekCard(true), day === d ? bestsCard() : '', typeof todayAims === 'function' ? todayAims(day) : '', typeof todayRevision === 'function' ? todayRevision(day) : '', typeof todayHabits === 'function' ? todayHabits(day) : '', typeof todayMoney === 'function' ? todayMoney(day) : '',
    more.length ? card(more.map((m, i) => (i ? m.name.toLowerCase() : m.name)).join(' and '), `<div class="tiles">${more.map(m => metricRow(m, day)).join('')}</div>`) : '',
    later.length ? card('Also due', later.map(dueRow).join('') + (due.length > 4 ? linkRow('school', `${due.length - 4} more`, '') : ''), 'due') : '',
    on, todaysMeals(), day === d ? feedCard() : '', night,
    card('Also', linkRow('poker', 'Poker drills', dueDrills().length + ' due', 'Drills') + linkRow('health', 'Health', '') + linkRow('calendar', 'Add an event', '') + (typeof habitsEntry === 'function' ? habitsEntry() : '') + (typeof aimsEntry === 'function' ? aimsEntry(day) : '') + (typeof moneyEntry === 'function' ? moneyEntry() : '') + (on || typeof planEntry !== 'function' ? '' : planEntry()), 'also')].join('');
}

function widgetToday(d, day, open) {
  const g = gymDay(day), of = id => metrics().find(m => m.id === id), sleep = of('sleep'), protein = of('protein'), water = of('water');
  return `${day === d ? '' : `<p class="w-past"><span class="late">Editing ${nice(day)}. Changes save to that day.</span><button data-shift="0">Back to today</button></p>`}
    <div class="w-board"><div class="w-left">${trendTile()}${sleep ? lampTile(sleep, day) : ''}${dueTile()}${gymTile(g)}${protein ? shakeTile(protein, day) : ''}${focusTile()}${todoTile(open)}${monthTile(day)}${wheelTile(day)}</div>
    <div class="w-right">${eventTile()}${switchTile(day)}${alertTile(g)}${moonTile(day)}${water ? waterTile(water, day) : ''}${askTile()}${keysTile()}</div></div>
    <div class="w-rest">${restTiles(day, g)}</div>`;
}

// ---- After each redraw ----
const calm = matchMedia('(prefers-reduced-motion:reduce)');
let levels = {}, pressed = '';
function widgetsReady() {
  document.querySelectorAll('#view canvas[data-moon]').forEach(drawMoon);
  document.querySelectorAll('#view .w-wheel').forEach(el => { el.scrollTop = (el.getAttribute('aria-valuenow') - el.dataset.from) * WHEEL_ROW; });
  // water and protein rise from where they were
  const was = levels;
  levels = {};
  document.querySelectorAll('#view [data-rise]').forEach(el => {
    const id = el.dataset.rise, now = levels[id] = el.style.transform;
    if (was[id] && was[id] !== now && !calm.matches) el.animate([{ transform: was[id] }, { transform: now }], { duration: 700, easing: 'cubic-bezier(.22,1,.36,1)' });
  });
  // the button just pressed was redrawn: keep the keyboard on it
  const again = pressed && document.activeElement === document.body && document.querySelector(pressed);
  if (again) again.focus({ preventScroll: true });
}
// every 30 seconds, with the event rows
function widgetsTick() {
  const el = document.querySelector('#view .w-event');
  if (el) el.innerHTML = eventBody();
}

// Capture phase: before app.js acts on the click and redraws.
document.addEventListener('click', e => {
  if (!widgetsOn()) return;
  const t = e.target.closest('#view button, #view a');
  if (!t) return;
  pressed = sameControl(t);
  setTimeout(() => { pressed = ''; });
  if (t.dataset.done && t.closest('.w')) offerUndo('Ticked off');
  if (t.dataset.wday) { calDay = t.dataset.wday; calMonth = calDay.slice(0, 7); }
}, true);
document.addEventListener('click', e => {
  if (e.target.closest('[data-wfind]')) document.getElementById('findbtn').click();
  else if (e.target.closest('[data-walert]')) { alertAt++; render(); }
});
document.addEventListener('change', e => { if (e.target.matches('[data-wtrend]')) { trendId = e.target.value; redrawLater(); } });
document.addEventListener('input', e => { // the lamp follows the slider as it moves
  const box = e.target.type === 'range' && e.target.closest('.w-lamp');
  if (!box) return;
  const v = +e.target.value;
  box.style.setProperty('--lit', Math.min(1, v / box.dataset.targetHours));
  box.style.setProperty('--at', v / e.target.max);
  box.querySelector('.w-slide').classList.toggle('low', v / e.target.max < 0.4);
  box.querySelector('.w-slide b').textContent = v ? v + ' h' : 'Drag to log';
});
document.addEventListener('scroll', e => { if (e.target.matches && e.target.matches('.w-wheel')) turnWheel(e.target); }, true);
document.addEventListener('keydown', e => {
  const by = { ArrowUp: 1, ArrowDown: -1 }[e.key], el = by && e.target.closest('.w-wheel');
  if (el) { e.preventDefault(); el.scrollTop += by * WHEEL_ROW; }
});

// Self-check, run widgetsCheck() in the console. 13 December 2026 was a thin waxing moon, 23 December was full.
function widgetsCheck() {
  const thin = moonOn('2026-12-13'), full = moonOn('2026-12-23');
  return thin.name === 'Waxing crescent' && thin.lit > 10 && thin.lit < 30 && full.name === 'Full moon' && smoothPath([[0, 0], [3, 3]]) === 'M0.0 0.0C1.0 0.0 2.0 3.0 3.0 3.0';
}
