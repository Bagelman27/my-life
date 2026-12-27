// Fill a meal's figures from what is typed, and edit meals afterwards. Loaded before app.js.

// Everyday words -> the food table row they usually mean, and one typical portion in grams.
// The tables only give figures per 100 g, so these are the weights of one item or portion. From UK guides:
// bread 36 (British Dietetic Association); sausage 45, bacon rasher 25 (British Nutrition Foundation);
// wrap 65, bagel 85, crumpet 50, digestive 15 (portion guides). The rest are estimates.
const COMMON = [
  ['egg|boiled egg', 'Eggs, chicken, whole, boiled', 50], ['fried egg', 'Eggs, chicken, whole, fried in sunflower oil', 50],
  ['poached egg', 'Eggs, chicken, whole, poached', 50],
  ['chicken|chicken breast|grilled chicken', 'Chicken, breast, grilled with skin, meat only', 150],
  ['rice|white rice', 'Rice, white, long grain, boiled in unsalted water', 180],
  ['basmati rice', 'Rice, white, basmati, boiled in unsalted water', 180],
  ['pasta|white pasta', 'Pasta, white, dried, boiled in unsalted water', 200],
  ['spaghetti', 'Pasta, white, spaghetti, dried, boiled in unsalted water', 200],
  ['bread|white bread|toast|slice of bread', 'Bread, white, sliced', 36],
  ['brown bread|wholemeal bread|wholemeal toast', 'Bread, wholemeal, average', 36],
  ['banana', 'Bananas, flesh only', 100], ['apple', 'Apples, eating, raw, flesh and skin', 130], ['orange', 'Oranges, flesh only', 140],
  ['milk|semi skimmed milk', 'Milk, semi-skimmed, pasteurised, average', 200], ['whole milk', 'Milk, whole, UHT', 200],
  ['porridge', 'Porridge, made with milk and water', 250], ['oats|porridge oats', 'Porridge oats, unfortified', 40],
  ['greek yogurt|greek yoghurt|yogurt|yoghurt', 'Yogurt, Greek style, plain', 125],
  ['cheese|cheddar', 'Cheese, Cheddar, English', 30], ['butter', 'Butter, salted', 10], ['olive oil|oil', 'Oil, olive', 10],
  ['potato|boiled potato', 'Potatoes, old, boiled in unsalted water, flesh only', 180],
  ['beef mince|mince|minced beef', 'Beef, mince, stewed', 125], ['salmon', 'Salmon, farmed, flesh only, grilled', 120],
  ['tuna', 'Tuna, canned in brine, drained', 110], ['baked beans|beans', 'Baked beans, canned in tomato sauce', 200],
  ['broccoli', 'Broccoli, green, boiled in unsalted water', 80], ['carrot', 'Carrots, old, boiled in unsalted water', 80],
  ['pea', 'Peas, frozen, boiled in unsalted water', 80], ['tomato', 'Tomatoes, standard, raw', 80],
  ['lettuce', 'Lettuce, average, raw', 30], ['onion', 'Onions, raw', 80],
  ['bacon', 'Bacon rashers, back, grilled', 25], ['sausage', 'Sausages, pork, chilled, grilled', 45], ['ham', 'Ham', 25],
  ['avocado', 'Avocado, Hass, flesh only', 75], ['honey', 'Honey', 15], ['sugar', 'Sugar, white', 5],
  ['cornflakes', 'Breakfast cereal, cornflakes, fortified', 30], ['weetabix', 'Breakfast cereal, wheat biscuits, Weetabix type, fortified', 19],
  ['tortilla|wrap', 'Tortilla, wheat, soft', 65],
  ['bagel', 'Bagels, plain', 85], ['crumpet', 'Crumpets, toasted', 50], ['croissant', 'Croissants', 60],
  ['digestive|digestive biscuit', 'Biscuits, digestive, plain', 15], ['fish finger', 'Fish fingers, cod, grilled/baked', 28],
  ['pitta|pitta bread', 'Bread, pitta, white', 60],
  ['peanut butter', 'Peanut butter, smooth', 20], ['chicken curry|curry', 'Curry, chicken, average, takeaway', 300],
  ['spaghetti bolognese|bolognese', 'Spaghetti bolognese, homemade', 350], ['pizza|cheese pizza', 'Pizza, cheese and tomato, retail', 250],
  // household foods: typical single items or servings (mostly estimates)
  ['pear', 'Pears, raw, flesh and skin', 150], ['grape', 'Grapes, average', 80], ['kiwi', 'Kiwi fruit, flesh only, raw', 60],
  ['plum', 'Plums, Victoria, flesh and skin, raw', 55], ['peach', 'Peaches, raw, flesh and skin', 140],
  ['mushroom', 'Mushrooms, white, raw', 80], ['cucumber', 'Cucumber, raw, flesh and skin', 60], ['sweetcorn', 'Sweetcorn kernels, canned in water, drained', 80],
  ['courgette', 'Courgette, boiled in unsalted water', 80], ['cauliflower', 'Cauliflower, boiled in unsalted water', 80], ['spinach', 'Spinach, baby, raw', 30],
  ['jacket potato|baked potato', 'Potatoes, old, baked, flesh and skin', 180],
  ['margarine|spread', 'Fat spread, reduced fat (62-75%), polyunsaturated', 10], ['jam', 'Jam, stone fruit', 15], ['marmalade', 'Marmalade', 15],
  ['chocolate spread|nutella', 'Chocolate spread', 15], ['marmite', 'Yeast extract', 4], ['mayonnaise|mayo', 'Mayonnaise, standard, retail', 15],
  ['ketchup|tomato ketchup', 'Tomato ketchup', 15], ['gravy', 'Gravy instant granules, made up with water', 70],
  ['doughnut|donut', 'Doughnuts, with jam', 75], ['scone', 'Scones, plain, retail', 70], ['english muffin', 'Muffins, English style, white', 60],
  ['roll|bread roll|white roll', 'Bread rolls, white, soft', 60], ['yorkshire pudding|yorkshire', 'Yorkshire pudding, made with whole milk', 30],
  ['burger|hamburger', 'Burger, hamburger, takeaway', 110], ['ice cream', 'Ice cream, dairy, vanilla, soft scoop', 60],
  ['chocolate|chocolate bar', 'Chocolate, milk', 45], ['orange juice', 'Orange juice, chilled', 150], ['apple juice', 'Apple juice, clear, ambient and chilled', 150],
  ['cola|coke', 'Cola', 330], ['diet coke|diet cola', 'Cola, diet', 330], ['lemonade', 'Lemonade', 330],
  ['lager|beer|pint lager|pint beer', 'Lager, standard', 568], ['wine|red wine', 'Wine, red', 175], ['white wine', 'Wine, white, dry', 175],
  ['tea|cup tea', 'Tea, infusion, average, with semi-skimmed milk', 250], ['coffee', 'Coffee, infusion, average, with semi-skimmed milk', 250],
  ['cream', 'Cream, fresh, single', 30], ['feta', 'Cheese, Feta', 30], ['mozzarella', 'Cheese, Mozzarella, fresh', 60],
  ['tomato soup|soup', 'Soup, tomato, carton, chilled', 300], ['lasagne', 'Lasagne, retail, reheated', 350],
  ['pork chop', 'Pork, loin chops, grilled, lean and fat', 100], ['lamb chop', 'Lamb, loin chops, grilled, lean', 70],
  ['steak', 'Beef, rump steak, grilled, lean only', 170], ['cod', 'Cod, flesh only, baked', 120], ['prawn', 'Prawns, king, purchased cooked', 80],
  ['lentil', 'Lentils, red, split, dried, boiled in unsalted water', 120], ['noodle', 'Noodles, egg, fine, dried, boiled in unsalted water', 180],
  ['couscous', 'Couscous, plain, cooked', 150], ['almond', 'Almonds, whole kernels', 30], ['peanut', 'Peanuts, roasted and salted', 30], ['raisin', 'Raisins, dried', 30],
  ['pepper|red pepper', 'Pepper, capsicum, red, raw', 80], ['crisp', 'Potato crisps, fried in sunflower oil', 25]
];
const UNITS = { tbsp: 15, tablespoon: 15, tsp: 5, teaspoon: 5, cup: 240 };
const singular = text => text.split(' ').map(w => w.replace(/(oes)$/, 'o').replace(/([^s])s$/, '$1')).join(' ');

// The row for a few words: a common food first, else the shortest table name holding every word.
function matchFood(words) {
  const wanted = singular(words);
  const common = COMMON.find(c => c[0].split('|').some(alias => singular(alias) === wanted));
  if (common) {
    const row = foods.find(r => r[0] === common[1]);
    if (row) return { row, portion: common[2] };
  }
  const tests = wanted.split(' ').map(w => new RegExp(`\\b${w.replace(/[^a-z0-9%]/g, '')}(s|es)?\\b`, 'i'));
  const starts = row => (tests[0].test(row[0].split(',')[0]) ? 0 : 1);
  const found = foods.filter(r => r[1] !== null && tests.every(t => t.test(r[0])))
    .sort((a, b) => starts(a) - starts(b) || a[0].length - b[0].length)[0];
  return found ? { row: found, portion: 100 } : null;
}

// "1/2", "1 1/2" and ½ become decimals first, so the slash in them does not split the line ("ham/cheese" still does)
const fractions = text => text
  .replace(/(?:(\d+)\s*)?([½¼¾])/g, (all, whole, part) => ` ${(+whole || 0) + { '½': 0.5, '¼': 0.25, '¾': 0.75 }[part]}`)
  .replace(/(?:\b(\d+)[\s-]+)?\b(\d+)\/(\d+)(?!\d)/g, (all, whole, a, b) => (+a < +b ? String((+whole || 0) + a / b) : all));

// "2 eggs, 100g rice and chicken" -> the foods, with grams for each.
function parseMeal(text) {
  return fractions(text.toLowerCase()).split(/,|;|\+|&|\/|\band\b|\bwith\b|\bon\b/).map(part => {
    let words = part.trim(), grams = 0, count = 0, size = 0;
    const weight = words.match(/(\d+(?:\.\d+)?)\s*(kg|g|grams?|ml|l)\b/);
    if (weight) {
      grams = +weight[1] * (weight[2] === 'kg' || weight[2] === 'l' ? 1000 : 1);
      words = words.replace(weight[0], ' ');
    }
    const number = words.match(/(?:^|\s)(\d+(?:\.\d+)?|a|an|one|two|three|four|half)\s*(x\b|×)?(?=\s|$)/);
    if (number) {
      count = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, half: 0.5 }[number[1]] || +number[1];
      words = words.replace(number[0], ' ');
    }
    words = words.replace(/\b(tbsp|tablespoons?|tsp|teaspoons?|cups?)\b/, unit => { size = UNITS[unit.replace(/s$/, '')]; return ' '; });
    words = words.replace(/\b(slices?|rashers?|pieces?|portions?|bowls?|glass(es)?|mugs?|cans?|packets?|plates?|of)\b/g, m => (words.trim() === m ? m : ' ')).replace(/\s+/g, ' ').trim();
    if (!words) return null;
    let match = matchFood(words);
    // "tuna pasta" is two foods: use them only if every word is one we know
    if (!match && !grams && words.includes(' ')) {
      const each = words.split(' ').map(matchFood);
      if (each.every(Boolean)) return words.split(' ').map((word, i) => ({ words: word, row: each[i].row, grams: each[i].portion }));
    }
    if (!match) return { words, row: null };
    // a bare number above 20 is a weight, such as "rice 150"
    if (!grams) grams = count > 20 ? count : (count || 1) * (size || match.portion);
    return { words, row: match.row, grams };
  }).flat().filter(Boolean);
}

// Your own saved meals, found by name anywhere in the text. The longest name goes first.
function takeSaved(text) {
  let rest = fractions(text.toLowerCase());
  const parts = [];
  savedMeals().filter(m => MACROS.some(([id]) => m[id])).sort((a, b) => b.name.length - a.name.length).forEach(meal => {
    const name = fractions(meal.name.toLowerCase()).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    rest = rest.replace(new RegExp(`(^|[^a-z0-9])(?:(\\d+(?:\\.\\d+)?)\\s*(?:x\\s*)?)?${name}(?![a-z0-9])`, 'g'), (all, before, count) => {
      parts.push({ meal, count: +count || 1 });
      return before + ',';
    });
  });
  return { parts, rest };
}

function estimate(text) {
  const saved = takeSaved(text), parts = [...saved.parts, ...parseMeal(saved.rest)], used = parts.filter(p => p.meal || p.row);
  const amount = (p, key, i) => (p.meal ? (p.meal[key] || 0) * p.count : (p.row[i + 1] || 0) * p.grams / 100);
  const totals = Object.fromEntries(FOOD_KEYS.map((key, i) => [key, Math.round(used.reduce((s, p) => s + amount(p, key, i), 0) * 10) / 10]));
  return { parts, used, totals };
}

// ---- Fill the boxes as the meal is typed ----
const isMealForm = f => f && (f.dataset.form === 'meal' || f.dataset.form === 'editmeal');
function fetchFoods() { // loads the tables without redrawing, so nothing typed is lost
  return foods ? Promise.resolve() : fetch('foods.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).then(rows => { foods = rows; });
}
function note(form) {
  let el = form.querySelector('.worked');
  if (!el) {
    el = document.createElement('div');
    el.className = 'worked muted';
    el.setAttribute('aria-live', 'polite');
    form.querySelector('[name=items]').after(el);
  }
  return el;
}
function autofill(form) {
  const text = form.elements.items.value.trim() || (form.dataset.form === 'meal' ? form.elements.name.value.trim() : '');
  fetchFoods().then(() => {
    const { parts, used, totals } = estimate(text);
    MACROS.forEach(([id]) => {
      const box = form.elements[id];
      if (box.value !== '' && !box.dataset.auto) return; // a figure you typed stays
      box.value = used.length ? totals[id] : '';
      if (used.length) box.dataset.auto = '1'; else delete box.dataset.auto;
    });
    form.extras = used.length ? Object.fromEntries(EXTRAS.map(([id]) => [id, totals[id]])) : null;
    note(form).innerHTML = parts.map(p => (p.meal ? `<p>${p.count} &times; your saved meal: ${esc(p.meal.name)}</p>` : p.row ? `<p>${Math.round(p.grams)} g ${esc(p.row[0])}</p>` : `<p>Not found, so not counted: ${esc(p.words)}</p>`)).join('')
      + (used.length ? '<p>An estimate. Change the words, add grams, or type over any figure.</p>' : '');
  }).catch(() => { note(form).textContent = 'The food tables could not be loaded, so type the figures in.'; });
}
document.addEventListener('input', e => {
  const form = e.target.form;
  if (!isMealForm(form)) return;
  if (e.target.classList.contains('macro')) delete e.target.dataset.auto;
  else if (e.target.name === 'items' || (e.target.name === 'name' && form.dataset.form === 'meal')) autofill(form);
});

// ---- Edit a saved meal, or something already eaten ----
const editButton = (key, name) => `<button class="icon" data-editmeal="${key}" aria-label="Edit ${esc(name)}"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/></svg></button>`;
function editSheet() {
  let box = document.getElementById('edit');
  if (!box) {
    box = document.createElement('dialog');
    box.id = 'edit';
    document.body.append(box);
  }
  return box;
}
function openEdit(key) {
  const meal = get(key);
  if (!meal) return;
  const labels = { calories: 'Calories', protein: 'Protein, g', carbs: 'Carbs, g', fat: 'Fat, g' };
  editSheet().innerHTML = `<div class="sheet-head"><h2>Edit meal</h2><button type="button" class="icon" data-closeedit="1" aria-label="Close">${ic('close')}</button></div>
    <form data-form="editmeal" data-key="${key}">
      <label>Name<input type="text" name="name" required maxlength="60" value="${esc(meal.name)}"></label>
      <label>Ingredients<input type="text" name="items" maxlength="300" value="${esc(meal.items || '')}" placeholder="2 eggs, 100g rice"></label>
      ${MACROS.map(([id]) => `<label class="half">${labels[id]}<input class="macro" type="number" name="${id}" min="0" max="10000" step="any" inputmode="decimal" data-auto="1" value="${+meal[id] || ''}"></label>`).join('')}
      <button class="primary">Save changes</button></form>`;
  editSheet().setAttribute('aria-label', 'Edit meal');
  editSheet().showModal();
}
// ---- Edit a deadline, to-do or event ----
const ITEM_KINDS = { school: 'deadline', todo: 'to-do', event: 'event' };
function openItem(key) {
  const item = get(key), kind = key.split('|')[0];
  if (!item) return;
  const box = (label, type, name, extra = '') => `<label>${label}<input type="${type}" name="${name}" ${extra} value="${esc(item[name] || '')}"></label>`;
  const fields = box('Title', 'text', 'title', 'required')
    + (kind === 'school' ? box('Module', 'text', 'course') + box('Due date', 'date', 'due', 'required')
      : kind === 'todo' ? box('Due date, optional', 'date', 'due') + `<label>Repeat${repeatSelect(item.repeat)}</label>`
      : box('Date', 'date', 'date', 'required') + box('Time, optional', 'time', 'time') + (typeof leaveField === 'function' ? leaveField(item) : ''));
  editSheet().innerHTML = `<div class="sheet-head"><h2>Edit ${ITEM_KINDS[kind]}</h2><button type="button" class="icon" data-closeedit="1" aria-label="Close">${ic('close')}</button></div>
    <form data-form="edititem" data-key="${esc(key)}">${fields}<button class="primary">Save changes</button></form>`;
  editSheet().setAttribute('aria-label', 'Edit ' + ITEM_KINDS[kind]);
  editSheet().showModal();
}
document.addEventListener('click', e => {
  if (e.target.id === 'edit') return e.target.close();
  const t = e.target.closest('button'); if (!t) return;
  if (t.dataset.editmeal) openEdit(t.dataset.editmeal);
  else if (t.dataset.edititem) openItem(t.dataset.edititem);
  else if (t.dataset.closeedit) editSheet().close();
});
// app.js redraws the screen after this; this listener was added first.
document.addEventListener('submit', e => {
  const f = e.target;
  if (f.dataset.form !== 'editmeal') return;
  const key = f.dataset.key, old = get(key), v = Object.fromEntries(new FormData(f));
  if (old && v.name.trim()) {
    const meal = { ...old, ...(f.extras || {}), name: v.name.trim(), items: v.items.trim() };
    MACROS.forEach(([id]) => { meal[id] = Math.max(0, +v[id] || 0); });
    // something already eaten also has to move the day's totals
    if (key.startsWith('eaten|')) { addToDay(old.date, old, -1); addToDay(meal.date, meal, 1); }
    set(key, meal);
  }
  editSheet().close();
});
// merged onto the old record, so "done" and anything else stays
document.addEventListener('submit', e => {
  const f = e.target;
  if (f.dataset.form !== 'edititem') return;
  const key = f.dataset.key, old = get(key), v = Object.fromEntries(new FormData(f));
  if (v.repeat && !v.due) v.due = today(); // a repeat needs a day to count from
  const { travel, ...fields } = v, box = f.elements && f.elements.travel;
  if (fields.place !== undefined) { fields.place = fields.place.trim().slice(0, 120); offerUndo('Saved'); }
  if (old && v.title.trim()) {
    set(key, { ...old, ...fields, title: v.title.trim() });
    // only a changed figure is saved, so moving an event does not carry the old place's minutes along
    if (box && travel !== box.defaultValue) leaveSave(fields.place, travel);
  }
  editSheet().close();
});
