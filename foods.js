// Build a meal from the UK food tables. foods.json holds one row per food, figures per 100 g:
// [name, kcal, protein, carbs, fat, fibre, sugars, calcium mg, iron mg, vitamin C mg, vitamin D µg]
// null means the tables give no figure. Loaded before app.js; runs only when called.
const EXTRAS = [['fibre', 'g fibre'], ['sugars', 'g sugars'], ['calcium', 'mg calcium'], ['iron', 'mg iron'], ['vitc', 'mg vitamin C'], ['vitd', 'µg vitamin D']];
const FOOD_KEYS = ['calories', 'protein', 'carbs', 'fat', ...EXTRAS.map(e => e[0])];
let foods = null, foodState = '', builderOpen = false, foodQuery = '', foodName = '', basket = [];
let barcodeNum = '', barcodeSaid = '', barcodeAsk = 0; // barcodeAsk goes up to drop a reply nobody is waiting for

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
  if (!basket.some(p => p.grams > 0)) return empty('Enter the grams to see the total.');
  const { totals, gaps } = mealTotals(), extra = extrasText(totals);
  return `<p>${describe(totals)}</p>${extra ? `<p class="muted">${extra}</p>` : ''}${gaps ? '<p class="muted">A figure is missing for one of these, so the total is low.</p>' : ''}`;
}

// ---- A packet's barcode number, looked up in Open Food Facts ----
// 8, 12, 13 or 14 digits, the last a check on the others
const barcodeOk = code => /^(\d{8}|\d{12,14})$/.test(code)
  && [...code].reverse().reduce((sum, d, i) => sum + d * (i % 2 ? 3 : 1), 0) % 10 === 0;
// The reply as a basket row in the foods.json order, or null when there is no product. Anything odd is null.
function offRow(json) {
  const p = json && json.status !== 0 && json.product;
  if (!p || typeof p !== 'object') return null;
  const n = p.nutriments && typeof p.nutriments === 'object' ? p.nutriments : {};
  const figure = (key, times = 1, most = Infinity) => {
    const raw = n[key + '_100g'], v = typeof raw === 'number' || (typeof raw === 'string' && raw.trim()) ? Number(raw) : NaN;
    return Number.isFinite(v) && v >= 0 && v * times <= most ? Math.round(v * times * 1000) / 1000 : null;
  };
  const clean = s => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f\s]+/g, ' ').trim() : '');
  const title = clean(p.product_name_en) || clean(p.product_name) || `Barcode ${clean(String(json.code || ''))}`;
  const brand = clean(String(p.brands || '').split(',')[0]);
  const name = [...(brand && !title.toLowerCase().includes(brand.toLowerCase()) ? `${title}, ${brand}` : title)].slice(0, 80).join('').trim();
  const kcal = figure('energy-kcal', 1, 900) ?? (n['energy-kcal_100g'] === undefined ? figure('energy', 1 / 4.184, 900) : null);
  return [name, kcal, ...['proteins', 'carbohydrates', 'fat', 'fiber', 'sugars'].map(k => figure(k, 1, 100)),
    figure('calcium', 1000), figure('iron', 1000), figure('vitamin-c', 1000), figure('vitamin-d', 1000000)];
}
function barcodeSay(text) {
  barcodeSaid = text;
  const line = document.getElementById('barcode-said');
  if (line) line.textContent = text;
}
async function barcodeLookUp() {
  const code = barcodeNum.replace(/\s/g, ''), ask = ++barcodeAsk;
  if (!barcodeOk(code)) return barcodeSay('Check the digits');
  barcodeSay('Looking up…');
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 8000);
  let row = null, failed = false;
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}?fields=code,product_name,product_name_en,brands,nutriments`, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: stop.signal });
    if (!r.ok && r.status !== 404) throw new Error(r.status);
    if (r.ok) row = offRow(await r.json());
  } catch (e) { failed = true; }
  clearTimeout(timer);
  if (ask !== barcodeAsk || !builderOpen) return;
  if (failed) return barcodeSay('Could not reach the database. Check your connection and try again.');
  if (!row) return barcodeSay('Not in the database. Type the figures from the packet below.');
  if (row.slice(1).every(v => v === null)) return barcodeSay(`${row[0]} is in the database but has no figures. Type them from the packet below.`);
  const grams = get('cfg|grams', {});
  basket.push({ row, grams: Object.prototype.hasOwnProperty.call(grams, row[0]) ? +grams[row[0]] || 0 : 0 });
  barcodeNum = ''; barcodeSaid = '';
  // someone typing elsewhere keeps the keyboard; otherwise go to the grams box
  if (typing() && !document.activeElement.dataset.barcode) return redrawLater();
  render();
  const box = document.querySelector(`#view [data-grams="${basket.length - 1}"]`);
  if (box) box.focus();
}
// Self-check, run barcodeCheck() in the console: true when codes and replies are still read properly.
function barcodeCheck() {
  const full = offRow({ status: 1, code: '1', product: { product_name: ' Oat\n bar ', brands: 'Acme,Other', nutriments: { energy_100g: 1674, proteins_100g: '8.5', carbohydrates_100g: 101, fat_100g: -1, fiber_100g: 'x', calcium_100g: 0.12, 'vitamin-d_100g': 0.0000025 } } });
  return barcodeOk('5000112637922') && barcodeOk('96385074') && barcodeOk('036000291452') && !barcodeOk('5000112637923') && !barcodeOk('1234567')
    && JSON.stringify(full) === JSON.stringify(['Oat bar, Acme', 400.096, 8.5, null, null, null, null, 120, null, null, 2.5])
    && offRow({ status: 0 }) === null && offRow(null) === null;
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
      <form data-barcodeform="1"><input type="text" inputmode="numeric" enterkeyhint="search" autocomplete="off" maxlength="20" data-barcode="1" value="${esc(barcodeNum)}" placeholder="Barcode number" aria-label="Barcode number"><button>Look up</button></form>
      <p class="muted small" id="barcode-said" role="status">${esc(barcodeSaid)}</p>
      <p class="muted small">Looks up Open Food Facts, an open database. Only the number is sent.</p>
      ${chosen ? `${chosen}<div id="food-total">${totalText()}</div>
        <input type="text" data-foodname="1" value="${esc(foodName)}" maxlength="60" placeholder="Meal name (optional)" aria-label="Meal name">
        <div class="btns"><button type="button" class="primary" data-build="eat">Add to ${viewDay() === today() ? 'today' : nice(viewDay())}</button><button type="button" data-build="save">Save for later</button></div>` : ''}
      <p class="muted small">Figures from McCance and Widdowson's Composition of Foods Integrated Dataset, Crown copyright, Open Government Licence v3.0. Barcode figures: Open Food Facts, ODbL.</p>`;
  }
  return `<details class="fold builder"${builderOpen ? ' open' : ''}><summary>Build a meal from foods or a barcode</summary>${inner}</details>`;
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
  if (!builderOpen) { barcodeAsk++; barcodeSaid = ''; }
  if (builderOpen && !foods) { foodState = ''; render(); }
}, true);

// Typing only redraws the results or the total, so the keyboard stays up.
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (d.foodq) { foodQuery = t.value; document.getElementById('food-results').innerHTML = foodResults(); }
  else if (d.grams) { basket[+d.grams].grams = Math.max(0, +t.value || 0); document.getElementById('food-total').innerHTML = totalText(); }
  else if (d.foodname) foodName = t.value;
  else if (d.barcode) { barcodeNum = t.value; barcodeAsk++; barcodeSay(''); }
});
// Enter or Go on the keyboard sends the form too
document.addEventListener('submit', e => {
  if (!e.target.dataset.barcodeform) return;
  e.preventDefault();
  barcodeLookUp();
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
  if (message) status(message, true);
});
