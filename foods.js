// Build a meal from the UK food tables. foods.json holds one row per food, figures per 100 g:
// [name, kcal, protein, carbs, fat, fibre, sugars, calcium mg, iron mg, vitamin C mg, vitamin D µg]
// null means the tables give no figure. Loaded before app.js; runs only when called.
const EXTRAS = [['fibre', 'g fibre'], ['sugars', 'g sugars'], ['calcium', 'mg calcium'], ['iron', 'mg iron'], ['vitc', 'mg vitamin C'], ['vitd', 'µg vitamin D']];
const FOOD_KEYS = ['calories', 'protein', 'carbs', 'fat', ...EXTRAS.map(e => e[0])];
let foods = null, foodState = '', builderOpen = false, foodQuery = '', foodName = '', basket = [];

function loadFoods() {
  if (foods || foodState === 'loading') return;
  foodState = 'loading';
  fetch('foods.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(rows => { foods = rows; foodState = ''; render(); })
    .catch(() => { foodState = 'missing'; render(); });
}

function findFoods(query) {
  const words = query.toLowerCase().split(/[\s,]+/).filter(Boolean);
  if (!words.length) return [];
  const starts = row => (row[0].toLowerCase().startsWith(words[0]) ? 0 : 1);
  return foods.filter(row => words.every(w => row[0].toLowerCase().includes(w)))
    .sort((a, b) => starts(a) - starts(b) || a[0].length - b[0].length).slice(0, 8);
}

// Totals for the chosen foods; "gaps" is true when a main figure is not in the tables.
function mealTotals() {
  let gaps = false;
  const totals = Object.fromEntries(FOOD_KEYS.map((key, i) => [key, Math.round(basket.reduce((sum, p) => {
    if (p.row[i + 1] === null && i < 4 && p.grams > 0) gaps = true;
    return sum + (p.row[i + 1] || 0) * p.grams / 100;
  }, 0) * 10) / 10]));
  return { totals, gaps };
}
const extrasText = meal => EXTRAS.filter(([id]) => meal[id]).map(([id, unit]) => `${Math.round(meal[id] * 10) / 10} ${unit}`).join(', ');

const foodResults = () => {
  const found = findFoods(foodQuery);
  if (!foodQuery.trim()) return '';
  return found.length ? found.map(row => `<button type="button" class="food" data-pick="${foods.indexOf(row)}">${esc(row[0])}<span class="muted">${row[1] === null ? 'no calorie figure' : Math.round(row[1]) + ' kcal per 100 g'}</span></button>`).join('') : empty('No match. Try fewer words, such as "rice boiled".');
};
function totalText() {
  const { totals, gaps } = mealTotals(), extra = extrasText(totals);
  return `<p>${describe(totals)}</p>${extra ? `<p class="muted">${extra}</p>` : ''}${gaps ? '<p class="muted">The tables are missing a figure for one of these, so the total is low.</p>' : ''}`;
}

function foodBuilder() {
  let inner;
  if (!foods) {
    if (builderOpen) loadFoods();
    inner = empty(foodState === 'missing' ? 'The food tables are not in the app yet.' : 'Loading the food tables…');
  } else {
    const chosen = basket.map((p, i) => `<div class="row"><span class="grow">${esc(p.row[0])}</span>
      <input class="grams" type="number" min="0" max="5000" step="any" inputmode="decimal" value="${p.grams || ''}" placeholder="g" data-grams="${i}" aria-label="Grams of ${esc(p.row[0])}">
      <button type="button" class="step" data-gram="${i}" data-by="-10" aria-label="10 g less ${esc(p.row[0])}">&minus;</button><button type="button" class="step" data-gram="${i}" data-by="10" aria-label="10 g more ${esc(p.row[0])}">+</button>
      ${removeButton('data-unpick', i, p.row[0])}</div>`).join('');
    inner = `<input type="search" data-foodq="1" value="${esc(foodQuery)}" placeholder="Search a food, such as egg boiled" aria-label="Search foods">
      <div id="food-results">${foodResults()}</div>
      ${chosen ? `${chosen}<div id="food-total">${totalText()}</div>
        <input type="text" data-foodname="1" value="${esc(foodName)}" maxlength="60" placeholder="Meal name (optional)" aria-label="Meal name">
        <div class="btns"><button type="button" class="primary" data-build="eat">Add to ${viewDay() === today() ? 'today' : nice(viewDay())}</button><button type="button" data-build="save">Save for later</button></div>` : ''}
      <p class="muted small">Figures from McCance and Widdowson's Composition of Foods Integrated Dataset, Crown copyright, Open Government Licence v3.0.</p>`;
  }
  return `<details class="fold builder"${builderOpen ? ' open' : ''}><summary>Build a meal from foods</summary>${inner}</details>`;
}

function buildMeal(eatNow) {
  const used = basket.filter(p => p.grams > 0);
  if (!used.length) return 'Enter the grams for each food first';
  const short = [...new Set(used.map(p => p.row[0].split(',')[0]))];
  const shown = viewDay() === today() ? 'today' : nice(viewDay());
  const meal = { name: foodName.trim() || short.join(', ').slice(0, 60), items: short.join(', '), ...mealTotals().totals };
  const same = savedMeals().find(m => m.name.toLowerCase() === meal.name.toLowerCase());
  set('cfg|grams', { ...get('cfg|grams', {}), ...Object.fromEntries(used.map(p => [p.row[0], p.grams])) });
  set(same ? same.key : 'meal|' + newId(), meal);
  if (eatNow) eat(meal, viewDay());
  basket = []; foodQuery = ''; foodName = ''; builderOpen = false;
  return eatNow ? `${meal.name} added to ${shown}` : `${meal.name} saved`;
}

document.addEventListener('toggle', e => {
  if (!e.target.classList || !e.target.classList.contains('builder') || e.target.open === builderOpen) return;
  builderOpen = e.target.open;
  if (builderOpen && !foods) { foodState = ''; render(); }
}, true);

// Typing only redraws the results or the total, so the keyboard stays up.
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (d.foodq) { foodQuery = t.value; document.getElementById('food-results').innerHTML = foodResults(); }
  else if (d.grams) { basket[+d.grams].grams = Math.max(0, +t.value || 0); document.getElementById('food-total').innerHTML = totalText(); }
  else if (d.foodname) foodName = t.value;
});

document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  let message = '';
  if (d.pick) { basket.push({ row: foods[+d.pick], grams: get('cfg|grams', {})[foods[+d.pick][0]] || 0 }); foodQuery = ''; }
  else if (d.gram) basket[+d.gram].grams = Math.min(5000, Math.max(0, basket[+d.gram].grams + +d.by));
  else if (d.unpick) basket.splice(+d.unpick, 1);
  else if (d.build) message = buildMeal(d.build === 'eat');
  else return;
  render();
  if (message) status(message);
});
