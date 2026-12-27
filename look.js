// Appearance: accent, background, text size and which cards show on Today. Kept on this device only.
// Loaded in <head> so the look is in place before anything is drawn.
const LOOK_KEY = 'life:look';
const LOOK_ACCENTS = { // name, accent, second colour
  purple: ['Purple and lime', '#7c3aed', '#c6f432'], blue: ['Blue and amber', '#2563eb', '#ffc247'],
  teal: ['Teal and coral', '#0d9488', '#ff8a65'], rose: ['Rose and mint', '#e11d68', '#5ee6b0'],
  orange: ['Orange and sky', '#ea580c', '#67d4ff'], green: ['Green and gold', '#15a34a', '#ffd84d']
};
const LOOK_BGS = {
  black: ['Black', '#000000'], navy: ['Navy', '#0b1222'], forest: ['Forest', '#08150f'],
  plum: ['Plum', '#170b1e'], slate: ['Slate', '#15171b'], light: ['Light', '#f2f2f6']
};
const LOOK_CARDS = [['trends', 'Trends'], ['activity', 'Activity'], ['due', 'Due next'], ['aims', 'This week’s aims'], ['revise', 'Revision'], ['habits', 'Habits'], ['spend', 'Spending'], ['wrapup', 'Wrap up the day'], ['meals', 'Meals today'], ['todos', 'Things to do'], ['feed', 'From your apps'], ['also', 'Also']];
let look = { accent: 'purple', bg: 'black', custom: '#1d2a3a', size: 'normal', cards: 'glass', design: 'classic', hide: [], photo: '' };
try { look = { ...look, ...JSON.parse(localStorage.getItem(LOOK_KEY)) }; } catch (e) { /* keep the default */ }

// ---- Colour sums (WCAG contrast) ----
const lookRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const lookMix = (a, b, t) => { const y = lookRgb(b); return '#' + lookRgb(a).map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const lookLum = h => lookRgb(h).map(v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const lookContrast = (a, b) => { const x = lookLum(a), y = lookLum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
// The colour itself, or the nearest step towards `toward` that reads on every surface.
function lookReadable(colour, surfaces, min, toward) {
  for (let i = 0; i <= 20; i++) {
    const c = lookMix(colour, toward, i / 20);
    if (surfaces.every(s => lookContrast(c, s) >= min)) return c;
  }
  return toward;
}

// The Widgets design (widgets.js) is only for a laptop-sized window.
const lookWide = matchMedia('(min-width:800px)');
const lookWidgets = l => l.design === 'widgets' && lookWide.matches;

// Every colour the app and the gym tracker use, worked out from the background.
function lookPalette(l) {
  // with nothing else chosen, Widgets has colours of its own: lavender and mint on a violet black
  const own = lookWidgets(l) && lookIsDefault(l);
  const [, hue, second] = own ? ['', '#8b73f0', '#86e5ac'] : LOOK_ACCENTS[l.accent] || LOOK_ACCENTS.purple;
  const photo = l.bg === 'photo' && !!l.photo;
  const base = own ? '#0c0b11' : photo ? '#0d0d11' : l.bg === 'custom' ? l.custom : (LOOK_BGS[l.bg] || LOOK_BGS.black)[1];
  const light = lookContrast(base, '#000000') > lookContrast(base, '#ffffff');
  const toward = light ? '#000000' : '#ffffff';
  // cards step away from the background, but never so far that text stops reading on them
  const step = (to, amount, otherwise) => { const s = lookMix(base, to, amount); return lookContrast(toward, s) >= 4.6 ? s : lookMix(base, otherwise, amount); };
  let panel = light ? lookMix(base, '#ffffff', 0.8) : step('#ffffff', 0.095, '#000000');
  if (lookContrast(panel, base) < 1.05 && light) panel = lookMix(base, '#000000', 0.04);
  const fill = light ? step('#000000', 0.07, '#ffffff') : step('#ffffff', 0.15, '#000000');
  // over a photo, text must also read on the brightest the dimmed picture can be
  const surfaces = [base, panel, fill, ...(photo ? ['#4d4d4d'] : [])];
  let ink = light ? '#14141a' : '#fafafa';
  if (!surfaces.every(s => lookContrast(ink, s) >= 4.5)) ink = toward;
  const read = (c, min = 4.5, on = surfaces) => lookReadable(c, on, min, toward);
  const onTop = c => (lookContrast(c, '#000000') > lookContrast(c, '#ffffff') ? '#000000' : '#ffffff');
  const accent = read(hue, 3, [base, panel]), good = read(second), bad = read(light ? '#c62a20' : '#ff7a70');
  const solid = light ? ink : '#ffffff', solidInk = light ? '#ffffff' : '#000000';
  const see = (c, a) => `rgba(${lookRgb(c)},${a})`;
  return {
    light, photo, base,
    vars: {
      '--bg': base, '--panel': panel, '--fill': fill, '--ink': ink,
      '--muted': read(lookMix(ink, base, 0.38)), '--line': lookMix(base, ink, 0.17), '--ring': lookMix(base, ink, 0.34),
      '--accent': accent, '--accent-ink': onTop(accent), '--accent-soft': read(lookMix(hue, '#ffffff', 0.35)), '--on-soft': onTop(read(lookMix(hue, '#ffffff', 0.35))),
      '--soft': lookReadable(lookMix(base, accent, 0.32), [ink], 4.5, base),
      '--lime': good, '--good': good, '--on-good': onTop(good), '--bad': bad, '--on-bad': onTop(bad),
      '--solid': solid, '--solid-ink': solidInk, '--solid-accent': lookReadable(accent, [solid], 4.5, solidInk),
      '--on-mark': light ? '#ffffff' : '#14101c', '--bar': see(panel, 0.86), '--topbar': see(base, 0.88),
      '--h1': lookMix(fill, accent, 0.35), '--h2': lookMix(fill, accent, 0.65), '--h3': accent, '--h4': lookMix(accent, toward, 0.4),
      '--t-water': read('#4cc9f0'), '--t-protein': read('#c6f432'), '--t-calories': read('#ff8a65'), '--t-sleep': read('#a78bfa'),
      '--t-steps': read('#ffd166'), '--t-supplements': read('#f28cb1'), '--t-workout': read('#7ee0b8'),
      '--area-poker': read('#7c5cd6', 3), '--area-calendar': read('#2f74d0', 3)
    }
  };
}
const lookIsDefault = l => l.accent === 'purple' && (l.bg === 'black' || (l.bg === 'photo' && !l.photo));

function lookApply(l = look) {
  const root = document.documentElement, p = lookPalette(l), plain = lookIsDefault(l) && !lookWidgets(l);
  // the default look is style.css as written, so nothing is overridden
  for (const [k, v] of Object.entries(p.vars)) plain ? root.style.removeProperty(k) : root.style.setProperty(k, v);
  root.style.colorScheme = p.light ? 'light' : 'dark';
  root.style.setProperty('--photo', p.photo ? `url("${l.photo}")` : 'none');
  root.toggleAttribute('data-photo', p.photo);
  root.dataset.size = l.size;
  root.toggleAttribute('data-glass', l.cards !== 'solid');
  root.toggleAttribute('data-widgets', lookWidgets(l));
  root.dataset.hide = l.hide.join(' ');
  document.querySelector('meta[name=theme-color]').content = p.base;
  lookGym(l);
}

// The gym tracker is a page of its own inside a frame, with its own colour names.
function lookGym(l = look) {
  const frame = document.getElementById('gym'), root = frame && frame.contentDocument && frame.contentDocument.documentElement;
  if (!root) return;
  const p = lookPalette(l), v = p.vars, plain = lookIsDefault(l) && !lookWidgets(l);
  const theirs = { '--bg': v['--bg'], '--surface': v['--panel'], '--fill': v['--fill'], '--ink': v['--ink'], '--muted': v['--muted'], '--line': v['--line'],
    '--accent': v['--accent'], '--accent-soft': v['--soft'], '--good': v['--good'], '--lime': v['--lime'], '--on-good': v['--on-good'], '--solid-accent': lookReadable(v['--accent'], [v['--ink']], 4.5, v['--bg']) };
  for (const [k, value] of Object.entries(theirs)) plain ? root.style.removeProperty(k) : root.style.setProperty(k, value);
  root.style.colorScheme = p.light ? 'light' : 'dark';
  root.style.fontSize = l.size === 'large' ? '112.5%' : '';
  root.toggleAttribute('data-glass', l.cards !== 'solid');
}
document.addEventListener('load', e => { if (e.target.id === 'gym') lookGym(); }, true); // again after every reload
lookApply();
lookWide.addEventListener('change', () => lookApply());

// ---- Settings card ----
function lookSet(change) {
  const next = { ...look, ...change };
  try { localStorage.setItem(LOOK_KEY, JSON.stringify(next)); }
  catch (e) { toast('Not saved: this browser is out of space. Try a smaller photo.'); return false; }
  look = next;
  lookApply();
  return true;
}

function lookCard() {
  const chip = (key, id, name, extra = '') => `<button data-look="${key}:${id}" aria-pressed="${look[key] === id}">${extra}${name}</button>`;
  const swatch = (a, b = a) => `<i class="swatch" style="background:linear-gradient(90deg,${a} 50%,${b} 50%)"></i>`;
  const bgs = Object.entries(LOOK_BGS).map(([id, [name, c]]) => chip('bg', id, name, swatch(c))).join('')
    + chip('bg', 'custom', 'Custom', swatch(look.custom)) + (look.photo ? chip('bg', 'photo', 'My photo') : '');
  return card('Appearance', `<p class="muted">Saved on this device only.</p>
    ${phone.matches ? '' : `<p>Laptop design</p><div class="chips look" role="group" aria-label="Laptop design">${chip('design', 'classic', 'Classic')}${chip('design', 'widgets', 'Widgets')}</div>`}
    <p>Theme</p><div class="chips look" role="group" aria-label="Theme">${Object.entries(LOOK_ACCENTS).map(([id, [name, a, b]]) => chip('accent', id, name, swatch(a, b))).join('')}</div>
    <p>Background</p><div class="chips look" role="group" aria-label="Background">${bgs}</div>
    <label class="row"><span class="grow">Custom colour</span><input type="color" data-lookcolour value="${esc(look.custom)}"></label>
    <div class="btns"><label class="btn">${look.photo ? 'Change photo' : 'Use my own photo'}<input type="file" accept="image/*" data-lookphoto hidden></label>${look.photo ? '<button data-look="nophoto:">Remove photo</button>' : ''}</div>
    <p>Text size</p><div class="chips look" role="group" aria-label="Text size">${chip('size', 'normal', 'Normal')}${chip('size', 'large', 'Large')}</div>
    <p>Card style</p><div class="chips look" role="group" aria-label="Card style">${chip('cards', 'glass', 'Glass')}${chip('cards', 'solid', 'Solid')}</div>
    <p>Cards on Today</p>${LOOK_CARDS.filter(([id]) => !(phone.matches && (id === 'trends' || id === 'activity'))).map(([id, name]) => { const on = !look.hide.includes(id); return `<div class="row"><span class="grow">${name}</span><button class="tick ${on ? 'on' : ''}" data-look="card:${id}" aria-pressed="${on}" aria-label="Show ${name}">${ic('check')}</button></div>`; }).join('')}`);
}

document.addEventListener('click', e => {
  const t = e.target.closest('button[data-look]');
  if (!t) return;
  const [key, id] = t.dataset.look.split(':');
  if (key === 'card') lookSet({ hide: look.hide.includes(id) ? look.hide.filter(x => x !== id) : [...look.hide, id] });
  else if (key === 'nophoto') lookSet({ photo: '', bg: look.bg === 'photo' ? 'black' : look.bg });
  else lookSet({ [key]: id });
  render();
  const again = document.querySelector(`[data-look="${t.dataset.look}"]`);
  if (again) again.focus({ preventScroll: true });
});
// preview while the colour picker is open, save when it closes
document.addEventListener('input', e => { if (e.target.matches('[data-lookcolour]')) lookApply({ ...look, bg: 'custom', custom: e.target.value }); });
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.matches('[data-lookcolour]')) lookSet({ bg: 'custom', custom: t.value });
  else if (t.matches('[data-lookphoto]') && t.files[0]) {
    const url = URL.createObjectURL(t.files[0]);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const scale = Math.min(1, 1280 / Math.max(img.width, img.height)), canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      lookSet({ bg: 'photo', photo: canvas.toDataURL('image/jpeg', 0.75) });
    } catch (err) { toast('Could not read that picture.'); }
    URL.revokeObjectURL(url);
  } else return;
  render();
});
