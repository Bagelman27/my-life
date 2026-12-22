// Meals and meal planning. Loaded before app.js; everything here runs only when called.
// meal|id  a saved meal      eaten|id  something eaten on a day      plan|id  a meal planned for a day
const SLOTS = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];
const MACROS = [['calories', 'kcal'], ['protein', 'g protein'], ['carbs', 'g carbs'], ['fat', 'g fat']];
let planDay = null;

const savedMeals = () => list('meal').sort((a, b) => a.name.localeCompare(b.name));
const eatenOn = date => list('eaten').filter(e => e.date === date);
const plannedOn = date => list('plan').filter(p => p.date === date).sort((a, b) => SLOTS.indexOf(a.slot) - SLOTS.indexOf(b.slot));
const sumUp = rows => Object.fromEntries(MACROS.map(([id]) => [id, rows.reduce((s, r) => s + (r[id] || 0), 0)]));
const describe = meal => MACROS.filter(([id]) => meal[id]).map(([id, unit]) => `${Math.round(meal[id])} ${unit}`).join(', ') || 'no figures';
const figures = meal => Object.fromEntries(['name', 'items', ...FOOD_KEYS].map(k => [k, meal[k]]));

// The day's tiles are plain totals, so eating adds to them and removing takes the same amount off.
function addToDay(date, meal, sign) {
  MACROS.forEach(([id]) => {
    if (meal[id]) set(`day|${date}|${id}`, Math.max(0, Math.round((dayVal(date, id) + sign * meal[id]) * 10) / 10));
  });
}
function eat(meal, date) {
  const key = 'eaten|' + newId();
  set(key, { ...figures(meal), date });
  addToDay(date, meal, 1);
  return key;
}
function uneat(key) {
  const meal = get(key);
  if (!meal) return;
  addToDay(meal.date, meal, -1);
  set(key, null);
  list('plan').filter(p => p.eaten === key).forEach(p => set(p.key, { ...get(p.key), eaten: null }));
}

const removeButton = (attribute, key, name) => `<button class="icon" ${attribute}="${key}" aria-label="Remove ${esc(name)}">${ic('close')}</button>`;
const mealLine = (meal, extra) => `<div class="row"><span class="grow">${esc(meal.name)}<br><span class="muted">${extra}${describe(meal)}</span></span>`;

function mealsCard() {
  const day = viewDay(), eaten = eatenOn(day), total = sumUp(eaten), saved = recentMeals(), before = eatenOn(iso(addDays(fromIso(day), -1)));
  const micro = extrasText(Object.fromEntries(EXTRAS.map(([id]) => [id, eaten.reduce((s, m) => s + (m[id] || 0), 0)])));
  const rows = eaten.map(e => mealLine(e, '') + editButton(e.key, e.name) + removeButton('data-uneat', e.key, e.name) + '</div>').join('');
  const library = saved.map(m => mealLine(m, '') + `<button data-eat="${m.key}">Ate this</button>${editButton(m.key, m.name)}${removeButton('data-del', m.key, m.name)}</div>`).join('');
  return card('Meals', `${rows ? `<p class="muted">Eaten ${day === today() ? 'today' : nice(day)}: ${describe(total)}${micro ? '. Also ' + micro : ''}</p>${rows}` : empty('Nothing logged for this day. Meals you add fill in your calories and protein.') + (saved.length ? '' : startButton('meal', 'Add your first meal'))}
    ${before.length ? `<div class="btns"><button data-yesterday="1">Same as the day before (${before.length})</button></div>` : ''}
    ${library ? `<p class="muted">Your meals, latest first</p><div class="scroll">${library}</div>` : ''}
    ${foodBuilder()}<form data-form="meal"><input type="text" name="name" required maxlength="60" placeholder="Meal, such as 2 eggs and toast" list="saved-names" autocomplete="off">
      <datalist id="saved-names">${saved.map(m => `<option value="${esc(m.name)}"></option>`).join('')}</datalist>
      <input class="macro" type="number" name="calories" min="0" max="10000" step="any" inputmode="decimal" placeholder="kcal" aria-label="Calories">
      <input class="macro" type="number" name="protein" min="0" max="1000" step="any" inputmode="decimal" placeholder="protein g" aria-label="Protein in grams">
      <input class="macro" type="number" name="carbs" min="0" max="2000" step="any" inputmode="decimal" placeholder="carbs g" aria-label="Carbs in grams">
      <input class="macro" type="number" name="fat" min="0" max="1000" step="any" inputmode="decimal" placeholder="fat g" aria-label="Fat in grams">
      <input type="text" name="items" maxlength="300" placeholder="Amounts, such as 100g rice, 150g chicken (optional)">
      <button class="primary" value="eat">Add to ${day === today() ? 'today' : nice(day)}</button><button value="save">Save for later</button></form>`, 'meals');
}

function plannedRow(p) {
  const action = p.eaten ? '<span class="done">Eaten</span>' : p.date <= today() ? `<button data-planeat="${p.key}">Ate this</button>` : '';
  return mealLine(p, esc(p.slot) + ': ') + action + removeButton('data-del', p.key, p.name) + '</div>';
}
function planCard() {
  const days = Array.from({ length: 7 }, (_, i) => iso(addDays(new Date(), i)));
  if (!days.includes(planDay)) planDay = days[0];
  const chosen = plannedOn(planDay), total = sumUp(chosen), saved = savedMeals();
  const chips = days.map((d, i) => {
    const count = plannedOn(d).length;
    return `<button data-pday="${d}" aria-pressed="${d === planDay}">${i === 0 ? 'Today' : DOW[fromIso(d).getDay()]}${count ? ` <b>${count}</b>` : ''}</button>`;
  }).join('');
  const targets = ['calories', 'protein'].map(id => metric(METRICS.find(m => m.id === id))).filter(m => m.on);
  const summary = chosen.length ? `<p class="muted">Planned: ${targets.map(m => `${Math.round(total[m.id])} of ${m.target} ${m.id === 'calories' ? 'kcal' : 'g ' + m.name.toLowerCase()}`).join(', ')}</p>` : '';
  const form = saved.length ? `<form data-form="plan"><select name="slot" aria-label="Which meal of the day">${SLOTS.map(s => `<option>${s}</option>`).join('')}</select>
      <select name="meal" aria-label="Meal">${saved.map(m => `<option value="${m.key}">${esc(m.name)}</option>`).join('')}</select><button class="primary">Add to plan</button></form>` : empty('Save a meal above, then plan it here.') + startButton('meal', 'Add a meal');
  const ingredients = days.some(d => plannedOn(d).some(p => p.items));
  return card('Meal plan', `<div class="chips">${chips}</div>${summary}${chosen.map(plannedRow).join('') || empty('Nothing planned for ' + nice(planDay) + '.')}${form}
    ${ingredients ? '<div class="btns"><button data-weekshop="1">Add this week\'s ingredients to shopping</button></div>' : ''}${pasteBox()}`, 'plan');
}
// Shown on Today when something is planned.
function todaysMeals() {
  const planned = plannedOn(today());
  return planned.length ? card('Meals today', planned.map(plannedRow).join(''), 'onday meals') : '';
}

// ---- Paste a meal plan written by an AI ----
const planPrompt = () => `Write me a 7 day meal plan${['calories', 'protein'].map(id => metric(METRICS.find(m => m.id === id))).filter(m => m.on && m.target).map(m => `, about ${m.target} ${m.id === 'calories' ? 'kcal' : 'g protein'} a day`).join('')}. Plain text only, no tables. Start each day with its name (Monday, Tuesday...) on its own line. Then one line per meal, exactly like this:
Breakfast: Porridge with banana [60g oats, 250ml milk, 1 banana] (450 kcal, 20g protein, 70g carbs, 10g fat)`;
const pasteBox = () => `<details><summary>Paste a meal plan from AI</summary>
  <p class="muted">Copy the request below into your AI, then paste its answer here.</p><div class="btns"><button data-planprompt="1">Copy the request</button></div>
  <textarea id="plan-text" aria-label="Meal plan from AI" placeholder="Monday&#10;Breakfast: Porridge (450 kcal, 20g protein)"></textarea><div class="btns"><button class="primary" data-planpaste="1">Add to plan</button></div></details>`;

// Days are weekday names or "Day 1"; meals are "Lunch: ..." or a "Lunch" heading with lines under it.
function readPlan(text, firstDay) {
  const meals = [];
  let date = firstDay, open = null, late = 0;
  const macro = (line, words) => {
    const m = line.match(new RegExp(`(\\d+(?:\\.\\d+)?)\\s*g\\s*(?:of\\s+)?(?:${words})\\b|\\b(?:${words})\\b\\s*[:=]?\\s*(\\d+(?:\\.\\d+)?)\\s*g`, 'i'));
    return m ? Math.min(2000, +(m[1] || m[2])) : 0;
  };
  const add = (slot, line) => {
    if (!line) return;
    if (!date) return void late++;
    const items = (line.match(/\[([^\]]+)\]/) || line.match(/ingredients\s*:\s*([^()|]+)/i) || [])[1] || '';
    const kcal = line.match(/(\d[\d,]*)\s*(?:kcal|calories|cals?)\b|\bcalories\s*[:=]\s*(\d[\d,]*)/i);
    const name = line.replace(/\[[^\]]*\]|ingredients\s*:[^()|]*/gi, '').replace(/\([^)]*(kcal|calories|protein)[^)]*\)/gi, '')
      .replace(/[\s,;|\-\u2013\u2014]*(macros\s*:\s*)?(~|about |approx\.? )?(\d[\d,]*\s*(kcal|calories)|(calories|protein)\s*:).*$/i, '').replace(/^[\s,:;]+|[\s,:;.]+$/g, '').replace(/\s+/g, ' ');
    if (!name) return;
    meals.push({ date, slot, name: name.slice(0, 120), items: items.trim().slice(0, 300), calories: kcal ? Math.min(10000, +(kcal[1] || kcal[2]).replace(/,/g, '')) : 0,
      protein: macro(line, 'protein'), carbs: macro(line, 'carbs?|carbohydrates?'), fat: macro(line, 'fats?') });
  };
  const close = () => { if (open) add(open.slot, open.lines.join(', ')); open = null; };
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.replace(/\*\*|__|`/g, '').replace(/^[\s#>*\u2022\-\u2013]+/, '').trim();
    if (!line) continue;
    const day = line.match(/^(?:day\s*(\d+)|(mon|tue|wed|thu|fri|sat|sun)(?:day|sday|nesday|rsday|urday)?)(?=\s*($|[:,(|\-\u2013\u2014]))/i);
    if (day) {
      close();
      const offset = day[1] ? +day[1] - 1 : (['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(day[2].toLowerCase()) - new Date().getDay() + 7) % 7;
      date = offset >= 0 && offset < 7 ? iso(addDays(new Date(), offset)) : null; // the planner shows one week
      line = line.slice(day[0].length).replace(/^[\s:,|\-\u2013\u2014]+/, '');
      if (!line) continue;
    }
    const meal = line.match(/^(breakfast|lunch|dinner|supper|evening meal|snacks?|pre-?workout|post-?workout)(?:\s*\d)?(?:\s*\([^)]*\))?\s*(?:[:|\-\u2013\u2014]\s*(.*)|$)/i);
    if (meal) {
      close();
      const word = meal[1].toLowerCase(), slot = /^break/.test(word) ? 'Breakfast' : word === 'lunch' ? 'Lunch' : /dinner|supper|evening/.test(word) ? 'Dinner' : 'Snack';
      if (meal[2]) add(slot, meal[2]); else open = { slot, lines: [] };
    } else if (/^(daily\s+)?total/i.test(line)) close();
    else if (open) open.lines.push(line);
  }
  close();
  return { meals, late };
}

async function addPlan(text) {
  const { meals, late } = readPlan(text, planDay || today());
  if (!meals.length) return status('No meals found. Each one needs to start with Breakfast, Lunch, Dinner or Snack.');
  // where the AI gave no figures, estimate them from the food tables
  if (meals.some(m => !m.calories)) await fetchFoods().catch(() => {});
  let added = 0, guessed = 0;
  meals.forEach(({ date, slot, ...meal }) => {
    if (plannedOn(date).some(p => p.slot === slot && p.name.toLowerCase() === meal.name.toLowerCase())) return;
    if (!meal.calories && !meal.protein && foods) {
      const { used, totals } = estimate(meal.items || meal.name);
      if (used.length) { Object.assign(meal, totals); guessed++; }
    }
    set('plan|' + newId(), { ...figures(meal), date, slot, eaten: null });
    added++;
  });
  render();
  status(`${plural(added, 'meal')} added${guessed ? `, ${guessed} with estimated figures` : ''}${late ? `, ${late} beyond this week left out` : ''}`, true);
}

// Returns how many items were put on the shopping list.
function shopForWeek() {
  const last = iso(addDays(new Date(), 6));
  const wanted = new Map();
  list('plan').filter(p => p.date >= today() && p.date <= last && !p.eaten).forEach(p => (p.items || '').split(',').map(s => s.trim()).filter(Boolean).forEach(s => wanted.set(s.toLowerCase(), s)));
  let added = 0;
  wanted.forEach((name, lower) => {
    const same = list('shop').find(i => i.name.toLowerCase() === lower);
    if (same && same.need && !same.got) return;
    set(same ? same.key : 'shop|' + newId(), same ? { ...get(same.key), need: true, got: false } : { name, need: true, got: false, usual: false });
    added++;
  });
  return added;
}

document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  let message = '';
  if (d.planpaste) return void addPlan($('#plan-text').value);
  if (d.planprompt) return void navigator.clipboard.writeText(planPrompt()).then(() => status('Request copied. Paste it into your AI.', true), () => status('Could not copy. Allow the clipboard and try again.'));
  if (d.eat) { const meal = get(d.eat); eat(meal, viewDay()); message = `${meal.name} added to ${nice(viewDay())}`; }
  else if (d.uneat) uneat(d.uneat);
  else if (d.planeat) { const p = get(d.planeat); if (!p.eaten) set(d.planeat, { ...p, eaten: eat(p, p.date) }); }
  else if (d.pday) planDay = d.pday;
  else if (d.weekshop) { const n = shopForWeek(); message = n ? `${plural(n, 'item')} added to the shopping list` : 'Already on the shopping list'; }
  else return;
  render();
  if (message) status(message, true);
});

// app.js redraws the screen after this; these listeners were added first, so the data is saved by then.
document.addEventListener('submit', e => {
  const f = e.target, v = Object.fromEntries(new FormData(f));
  if (f.dataset.form === 'meal') {
    const name = v.name.trim();
    if (!name) return;
    const same = savedMeals().find(m => m.name.toLowerCase() === name.toLowerCase());
    // typing a saved meal's name must not wipe the ingredients it was saved with
    const meal = { ...(f.extras || {}), name, items: v.items.trim() || (same && same.items) || '' };
    MACROS.forEach(([id]) => { meal[id] = Math.max(0, +v[id] || 0); });
    set(same ? same.key : 'meal|' + newId(), meal);
    if (!e.submitter || e.submitter.value !== 'save') eat(meal, viewDay());
  } else if (f.dataset.form === 'plan') {
    const meal = get(v.meal);
    if (meal) set('plan|' + newId(), { ...figures(meal), date: planDay, slot: v.slot, eaten: null });
  }
});
