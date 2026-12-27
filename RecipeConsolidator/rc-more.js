// Recipe Consolidator (Julian, Dec 25), loaded last: choices in ingredients ("or"), links
// between recipes, a picture of the dish, and the photos a recipe was read from.
// How lines are read is in rc-lines.js.

// ---------------------------- Reading the ingredient list ----------------------------

const rcBaseParseRecipe = parseRecipe;
parseRecipe = function (text) {
    const out = [];
    for (const raw of String(text || '').split('\n')) {
        if (!raw.trim()) continue;
        let read;
        try { read = rcLines.readLine(raw); } catch (e) { console.error('ingredient line:', e); }
        if (!read) { out.push(...rcBaseParseRecipe(raw)); continue; }
        for (const { line, orElse } of read) {
            const [ing] = rcBaseParseRecipe(line);
            if (!ing) continue;
            ing.originalLine = raw.trim();
            if (orElse.length) ing.orElse = orElse;
            out.push(ing);
        }
    }
    return out;
};

// "Chia seeds" is stored as 1, for the shopping sums; nobody wrote that 1, so it isn't shown
function rcNoAmount(ing) {
    return ing.quantity === 1 && !ing.unit && !!ing.originalLine && !/[\d½¼¾⅓⅔⅛⅜⅝⅞]/.test(ing.originalLine.replace(/\(?(?:pages?|pp?\.|pg\.?)\s*\d+\)?/gi, '')) && !/^\(added/.test(ing.originalLine);
}

// Editing shows the choices written out again
const rcBaseEditableText = getEditableRecipeText;
getEditableRecipeText = function (recipe) {
    if (!recipe || !Array.isArray(recipe.ingredients)) return rcBaseEditableText(recipe);
    return rcBaseEditableText({ ...recipe, ingredients: recipe.ingredients.map(i => ({ ...i, quantity: rcNoAmount(i) ? null : i.quantity, ingredient: [i.ingredient, ...(i.orElse || [])].join(' or ') })) });
};

// Whole steps in the ingredient list go to the top of Preparation before it's read
let rcMovedSteps = [];
function rcMoveSteps() {
    const list = document.getElementById('recipeInput');
    const steps = document.getElementById('recipeInstructions');
    rcMovedSteps = [];
    if (!list || !steps || steps.disabled) return; // a locked recipe's steps can't be added to
    const keep = [];
    for (const line of list.value.split('\n')) (rcLines.isStep(line) ? rcMovedSteps : keep).push(line);
    if (!rcMovedSteps.length || !keep.some(l => l.trim())) { rcMovedSteps = []; return; }
    list.value = keep.join('\n');
    steps.value = [rcMovedSteps.map(s => s.trim()).join('\n'), steps.value.trim()].filter(Boolean).join('\n');
}
const rcMoreBaseAdd = addRecipe;
addRecipe = function () { rcMoveSteps(); return rcMoreBaseAdd.apply(this, arguments); };
const rcMoreBaseSaveEdit = saveRecipeEdit;
saveRecipeEdit = function () { rcMoveSteps(); return rcMoreBaseSaveEdit.apply(this, arguments); };

// ---------------------------- Choices, in the table before saving ----------------------------
// Shown as written, "blueberries or raspberries", with nothing to pick (Julian, Dec 25). A choice with
// its own amount goes on its own line, in both columns (Dec 27); clicking still edits the whole line.

const rcWithChoices = (ing) => [ing.ingredient, ...(ing.orElse || [])].join(' or ');

function rcShowChoices(index) {
    const ing = pendingIngredientsForReview[index];
    const shown = document.getElementById(`ir-ingredient-display-${index}`);
    const input = document.getElementById(`ir-ingredient-input-${index}`);
    const qty = document.getElementById(`ir-qty-display-${index}`);
    const first = [ing.quantity != null ? formatQuantity(ing.quantity) : '', ing.unit ? spellOutUnit(ing.unit) : ''].filter(Boolean).join(' ');
    if (qty && qty.querySelector('.rc-review-row') && first) qty.textContent = first; // the choices may have changed
    if (!ing.orElse || !ing.orElse.length || !shown || !input || !qty) return;
    shown.textContent = input.value = rcWithChoices(ing);
    const short = isFinite(Number(ing.quantity)) && ing.quantity ? [rcCookQty(ing.quantity), rcCookUnit(ing.unit, ing.quantity)].filter(Boolean).join(' ') : first; // "2 tbsp", like the rows under it
    const rows = [[short, ing.ingredient]];
    for (const o of ing.orElse) {
        const amount = rcOptionAmount(o, 1);
        if (amount) rows.push([amount, rcLines.amountOf(o).name]);
        else rows[rows.length - 1][1] += ` or ${o}`;
    }
    if (rows.length < 2) return;
    const lines = (k) => rows.map((r, i) => `${i ? `<span class="rc-or-line">${k ? '&nbsp;' : 'or'}</span>` : ''}<span class="rc-review-row">${escapeHtml(r[k])}</span>`).join('');
    qty.innerHTML = lines(0);
    shown.innerHTML = lines(1);
}

const rcMoreBaseReview = openIngredientReviewModal;
openIngredientReviewModal = function () {
    rcMoreBaseReview.apply(this, arguments);
    const body = document.getElementById('ingredientReviewModalBody');
    if (!body || !pendingIngredientsForReview) return;
    pendingIngredientsForReview.forEach((_, i) => rcShowChoices(i));
    if (rcMovedSteps.length) {
        const p = document.createElement('p');
        p.className = 'rc-moved';
        p.textContent = `Moved to Preparation: ${rcMovedSteps.map(s => s.trim()).join(' ')}`;
        body.prepend(p);
    }
};

// Editing the name edits the whole "a or b": add a choice, or take one out
const rcMoreBaseInline = finishIngredientInlineEdit;
finishIngredientInlineEdit = function (index, field) {
    const ing = field === 'ingredient' && pendingIngredientsForReview && pendingIngredientsForReview[index];
    if (!ing) {
        rcMoreBaseInline.apply(this, arguments);
        if (field === 'quantity' && pendingIngredientsForReview && pendingIngredientsForReview[index]) rcShowChoices(index);
        return;
    }
    const before = { ingredient: ing.ingredient, orElse: ing.orElse };
    const typed = document.getElementById(`ir-ingredient-input-${index}`)?.value.trim();
    rcMoreBaseInline.apply(this, arguments);
    if (!typed || typed === rcWithChoices(before)) ing.ingredient = before.ingredient; // nothing changed
    else {
        const opts = rcLines.options(typed);
        ing.ingredient = opts[0] || typed;
        if (opts.length > 1) ing.orElse = opts.slice(1);
        else delete ing.orElse;
    }
    rcShowChoices(index);
};

// ---------------------------- Choices, on the shopping list ----------------------------
// Used: what someone picked here for that recipe, or their usual pick, or the first one.
// Picks here are kept on this device, like the ticks; usual picks go with their sign-in
// (src/recipe-usual.js in Cairn). Neither changes the recipe.

const RC_PICKS_KEY = 'recipeConsolidator_shopPicks'; // { "<recipe id>|<options>": the picked option }
let rcShopPicks = {};
try { rcShopPicks = JSON.parse(localStorage.getItem(RC_PICKS_KEY)) || {}; } catch (e) {}
let rcShopUses = []; // every ingredient being shopped for, see rcLines.fewerThings
let rcShopFewer = [];

// An option as an ingredient: "1/2 cup cream" has its own amount, "raspberries" uses the first one's
function rcOptionIngredient(ing, k) {
    if (!k) return ing;
    const option = ing.orElse[k - 1];
    const own = rcLines.amountOf(option);
    if (!own) return { ...ing, ingredient: option };
    // "fresh" is about the first one, not the dried one after it
    const about = { notes: String(ing.notes || ing.preparation || '').split(', ').filter(n => !/\b(?:fresh|dried|ground|frozen|canned)\b/i.test(n)).join(', '), preparation: '', originalLine: option };
    if (own.loose) return { ...ing, ...about, quantity: 1, unit: '', unitType: 'count', ingredient: own.name, loose: rcOptionAmount(option, 1) };
    const [read] = rcBaseParseRecipe([own.to, own.size, own.unit, own.name].filter(Boolean).join(' '));
    if (!read) return { ...ing, ingredient: option };
    // "fresh tomatoes or a can of tomatoes" are two different things to buy
    const canned = /^cans?$/i.test(own.unit) && rcNames.keyOf(read.ingredient) === rcNames.keyOf(ing.ingredient) && !/^cans?$/i.test(ing.unit || '');
    return { ...ing, ...about, quantity: read.quantity, unit: read.unit, unitType: read.unitType, ingredient: (canned ? 'canned ' : '') + read.ingredient };
}
// How much of an option, when making f times the recipe: "2–3", "½ cup"
function rcOptionAmount(option, f) {
    const own = rcLines.amountOf(option);
    if (!own) return '';
    if (own.loose) return `${/^[aeiou]/.test(own.loose) ? 'an' : 'a'} ${own.loose} of`;
    const many = [...new Set([own.from, own.to].map(n => rcCookQty(n * f)))].join('–');
    return [many, own.size, rcCookUnit(own.unit, own.to * f)].filter(Boolean).join(' ');
}
const rcShopName = (raw) => { const n = rcCleanIngredientName(raw).name; return /^[A-Z][a-z]*(?:-[a-z]+)*(?: [a-z]|$)/.test(n) && !/^(?:Dijon|English|Greek|Medjool|Kalamata|Aleppo|Maras|Thai|Korean|Swiss|French|Italian|Brussels|Brazil|Worcestershire)\b/.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : n; };

// Recipes saved before Dec 25 have the "or" in the name itself
function rcWithOr(ing) {
    if (ing.orElse && ing.orElse.length) return ing;
    const opts = /\bor\b/i.test(ing.ingredient || '') ? rcLines.options(ing.ingredient) : [];
    return opts.length > 1 ? { ...ing, ingredient: opts[0], orElse: opts.slice(1) } : ing;
}
// An ingredient's choices: each option as an ingredient, its name for matching, and to show
function rcChoicesOf(raw) {
    const ing = rcWithOr(raw);
    // Two that are the same thing on the list ("parsley or flat-leaf parsley") are no choice there
    const nameOf = (o) => rcNames.keyOf(rcNames.shopItems(o)[0].ingredient);
    const all = [ing, ...(ing.orElse || []).map((_, k) => rcOptionIngredient(ing, k + 1))].filter((o, i, a) => a.findIndex(x => nameOf(x) === nameOf(o)) === i);
    const names = all.map(o => rcNames.keyOf(rcNames.shopItems(o)[0].ingredient));
    let labels = all.map(o => rcShopName(o.ingredient).replace(/^(?:an)?other (?=\S+ \S)/, ''));
    // Fresh or dried oregano: said as it's bought, or both buttons would read "oregano"
    if (new Set(labels).size < labels.length) labels = all.map(o => rcShopName(rcNames.shopItems(o)[0].ingredient));
    return { all, names, own: (ing.orElse || []).some(o => rcLines.amountOf(o)), labels, set: [...new Set(names)].sort().join('|') };
}

const RC_USUAL_KEY = 'recipeConsolidator_usualPicks'; // a copy, for when the server can't be reached
let rcUsual = new Map(); // options → the usual pick
let rcUsualReady = false; // only for someone signed in (not the kitchen iPad)
try { rcUsual = new Map(JSON.parse(localStorage.getItem(RC_USUAL_KEY)) || []); } catch (e) {}

function rcUseUsual(list) {
    rcUsual = new Map(list.map(u => [u.options, u.pick]));
    rcUsualReady = true;
    try { localStorage.setItem(RC_USUAL_KEY, JSON.stringify([...rcUsual])); } catch (e) {}
    rcRefreshShopping();
}
async function rcLoadUsual() {
    try {
        const res = await rcSahaleFetch('/api/rc/usual');
        if (res.ok) rcUseUsual((await res.json()).usual);
        else if (res.status === 403) { rcUseUsual([]); rcUsualReady = false; }
    } catch (e) { console.warn('usual picks:', e.message); }
}
const rcMoreBaseSync = rcSyncNow;
rcSyncNow = function () { if (rcSahale.state === 'in') rcLoadUsual(); return rcMoreBaseSync.apply(this, arguments); };
if (rcSahale.state === 'in') rcLoadUsual();

// → true once it's saved. Picks made for one recipe give way to the new usual one
async function rcSaveUsual(set, pick) {
    try {
        const res = await rcSahaleFetch('/api/rc/usual', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify({ options: set, pick }) });
        if (!res.ok) throw new Error('save failed: ' + res.status);
        const { usual } = await res.json();
        for (const key of Object.keys(rcShopPicks)) if ([...new Set(key.split('|').slice(1))].sort().join('|') === set) delete rcShopPicks[key];
        try { localStorage.setItem(RC_PICKS_KEY, JSON.stringify(rcShopPicks)); } catch (e) {}
        if (pick) rcForgetOneKind(set.split('|'), pick);
        rcUseUsual(usual);
        return true;
    } catch (e) { console.warn('usual picks:', e.message); return false; }
}

// Buying one kind for everything ("gluten-free rolled oats" and "rolled oats"): only for
// these recipes together. With another set of recipes, the kinds are apart again.
const RC_KINDS_KEY = 'recipeConsolidator_oneKind'; // { "<kind>|<recipe ids>": the name to buy }
let rcOneKind = {};
try { rcOneKind = JSON.parse(localStorage.getItem(RC_KINDS_KEY)) || {}; } catch (e) {}
let rcShopKinds = new Map(); // kind → { key, buy, asked: Map(name → { label, recipes }) }

const rcMoreBaseConsolidate = consolidateIngredients;
consolidateIngredients = function () {
    const real = recipes;
    const realName = normalizeIngredientName;
    const chosen = new Set(rcShoppingSelection().ids);
    rcShopUses = [];
    rcShopKinds = new Map();
    const lists = new Map();
    for (const r of real) {
        if (!chosen.has(r.id)) continue;
        lists.set(r.id, (r.ingredients || []).flatMap(ing => {
            const { all, names, labels, set, own } = rcChoicesOf(ing);
            const times = recipeMultipliers[r.id] || 1;
            const amounts = own ? all.map(o => (o.loose || rcNoAmount(o) ? o.loose || '' : [rcCookQty(o.quantity * times), rcCookUnit(o.unit, o.quantity * times)].filter(Boolean).join(' '))) : [];
            const pick = `${r.id}|${names.join('|')}`;
            const at = Math.max(0, names.indexOf(rcShopPicks[pick] ?? rcUsual.get(set)));
            const use = { names, at, keep: pick in rcShopPicks, pick, set, recipe: r.name, labels, amounts };
            rcShopUses.push(use);
            return rcNames.shopItems(all[at]).map((item, n) => ({ item, use: n ? null : use, recipe: r, name: rcNames.keyOf(item.ingredient) }));
        }));
    }
    for (const line of [...lists.values()].flat()) {
        if (RC_NOT_BOUGHT.test(line.name)) continue;
        const kind = rcNames.kindOf(line.item.ingredient);
        if (!rcShopKinds.has(kind)) rcShopKinds.set(kind, { asked: new Map(), ids: new Set() });
        const k = rcShopKinds.get(kind);
        line.kind = k;
        k.ids.add(line.recipe.id);
        if (!k.asked.has(line.name)) k.asked.set(line.name, { label: rcShopName(line.item.ingredient), ingredient: line.item.ingredient, recipes: new Set() });
        k.asked.get(line.name).recipes.add(line.recipe.name);
    }
    for (const [kind, k] of rcShopKinds) {
        if (k.asked.size < 2) { rcShopKinds.delete(kind); continue; }
        k.key = `${kind}|${[...k.ids].sort().join('|')}`;
        k.buy = k.asked.has(rcOneKind[k.key]) ? rcOneKind[k.key] : null;
    }
    recipes = real.map(r => (lists.has(r.id) ? { ...r, ingredients: lists.get(r.id).map(line => {
        const buy = line.kind && line.kind.buy;
        if (line.use) {
            line.use.now = buy || line.name;
            if (line.use.names.includes(line.use.now)) line.use.at = line.use.names.indexOf(line.use.now); // the button for what's really being bought
        }
        return buy ? { ...line.item, ingredient: line.kind.asked.get(buy).ingredient } : line.item;
    }) } : r));
    normalizeIngredientName = rcNames.keyOf;
    try {
        const result = rcMoreBaseConsolidate.apply(this, arguments);
        Object.values(consolidatedIngredients).forEach(rcAddUp);
        return result;
    } finally { recipes = real; normalizeIngredientName = realName; }
};

// Cups and grams can't be added together, and "1/2 cup + 5 cloves" is both, not one of them
const RC_TO_TASTE = /\b(?:salt|pepper|oil|sugar|syrup|cinnamon|butter|vinegar|spray)$|\b(?:ground|dried)\b/i;
function rcAddUp(item) {
    const totals = { volume: 0, weight: 0 };
    const counts = new Map();
    for (const q of item.quantities || []) {
        const unit = String(q.originalUnit || '').toLowerCase();
        const n = q.originalQuantity;
        const type = UNIT_CONVERSIONS.volume[unit] ? 'volume' : UNIT_CONVERSIONS.weight[unit] ? 'weight' : null;
        if (type) totals[type] += n * UNIT_CONVERSIONS[type][unit];
        else { const u = unit.replace(/^(can|clove|head|stalk|slice|piece|package|jar|sprig|bundle)s$/, '$1').replace(/^bunches$/, 'bunch'); counts.set(u, (counts.get(u) || 0) + n); }
    }
    const parts = [];
    for (const type of ['volume', 'weight']) if (totals[type] > 0) { const c = convertToPreferredUnitSystem(totals[type], type); parts.push({ displayQuantity: c.displayQuantity, displayUnit: c.displayUnit, unitType: type, flOz: c.flOz }); }
    // "Salt" with no amount beside "2 tsp salt" isn't one more salt
    if (parts.length && RC_TO_TASTE.test(item.name)) for (const u of ['', 'pinch']) counts.delete(u);
    for (const [u, n] of counts) parts.push({ displayQuantity: n, displayUnit: u, unitType: 'count', flOz: null });
    if (!parts.length) return;
    for (const f of ['displayQuantity', 'displayUnit', 'displayUnitType', 'flOz', 'groupedQuantities']) delete item[f];
    if (parts.length > 1) item.groupedQuantities = parts;
    else Object.assign(item, { displayQuantity: parts[0].displayQuantity, displayUnit: parts[0].displayUnit, displayUnitType: parts[0].unitType, flOz: parts[0].flOz });
}

const rcCanBuy = (label) => !RC_NOT_BOUGHT.test(label);

// Under an item: each recipe with an "or", and its options side by side
function rcShopChoicesHtml(item) {
    return rcShopUses.map((u, i) => {
        if (u.names.length < 2 || u.now !== item.name) return '';
        const options = u.labels.map((name, k) => {
            const label = [u.amounts[k], /\bcans?$/.test(u.amounts[k] || '') ? name.replace(/^canned /, '') : name].filter(Boolean).join(' '); // each has its own amount: say it
            const on = k === u.at;
            if (!on && !rcCanBuy(name)) return `<span>or ${escapeHtml(label)}</span>`; // water: nothing to buy
            return `<button type="button" class="rc-shop-swap${on ? ' is-on' : ''}" aria-pressed="${on}" onclick="event.preventDefault(); ${on ? '' : `rcPickOption([[${i}, ${k}]])`}">${on ? '<i class="fas fa-check" aria-hidden="true"></i> ' : ''}${escapeHtml(label)}</button>`;
        });
        return `<span class="rc-shop-choice"><span>${escapeHtml(u.recipe)} can use ${u.names.length > 2 ? 'any of' : 'either'}:</span>${options.join('')}${rcMakeUsualHtml(u, i)}</span>${rcCombinesHtml(u)}`;
    }).join('') + rcShopKindHtml(item);
}

// Kinds of the same thing on one list: buy just one of them, if that suits
function rcShopKindHtml(item) {
    const found = [...rcShopKinds].find(([, k]) => k.asked.has(item.name) && (!k.buy || k.buy === item.name));
    if (!found) return '';
    const [kind, k] = found;
    const kinds = [...k.asked];
    // These change every recipe at once, so they say so and don't look like one recipe's "or" buttons
    const n = k.ids.size;
    const all = n > 2 ? `for all ${n} recipes` : n === 2 ? 'for both recipes' : 'for all of it';
    const button = (name, text) => `<button type="button" class="rc-kind-all" data-kind="${escapeHtml(kind)}" data-buy="${escapeHtml(name)}" onclick="event.preventDefault(); rcBuyOneKind(this)">${escapeHtml(text)}</button>`;
    // Say so when the one bought isn't what a recipe asks for
    const warn = k.buy ? kinds.flatMap(([, a]) => { const m = rcNames.missing(a.ingredient, k.asked.get(k.buy).ingredient); return m.length ? [`${[...a.recipes].join(', ')} ${a.recipes.size > 1 ? 'ask' : 'asks'} for ${m.join(' and ')}.`] : []; }) : [];
    const others = kinds.filter(([name]) => name !== k.buy).map(([name, a]) => button(name, `Use ${a.label} ${all}`)).join('');
    return `<span class="rc-kind"><span>${k.buy ? `Using ${escapeHtml(k.asked.get(k.buy).label)} ${all}.` : 'More than one kind on your list. Buy just one?'}</span>${others}${k.buy ? button('', kinds.length > 2 ? 'Keep the kinds separate' : 'Buy both kinds') : ''}</span>`
        + (warn.length ? `<span class="rc-kind-warn"><i class="fas fa-exclamation-triangle" aria-hidden="true"></i> ${escapeHtml(warn.join(' '))}</span>` : '');
}
function rcBuyOneKind(button) {
    const k = rcShopKinds.get(button.dataset.kind);
    if (!k) return;
    const buy = button.dataset.buy;
    if (buy) {
        rcOneKind[k.key] = buy;
        // Recipes with an "or" that includes it now use it as their own pick, so switching one later leaves the rest alone
        for (const u of rcShopUses) if (u.names.length > 1 && u.names.includes(buy) && k.asked.has(u.now)) rcShopPicks[u.pick] = buy;
    } else delete rcOneKind[k.key];
    for (const name of k.asked.keys()) delete rcShoppingChecked[name]; // the amounts changed
    try {
        localStorage.setItem(RC_KINDS_KEY, JSON.stringify(rcOneKind));
        localStorage.setItem(RC_PICKS_KEY, JSON.stringify(rcShopPicks));
        localStorage.setItem(SHOPPING_CHECKED_KEY, JSON.stringify(rcShoppingChecked));
    } catch (e) {}
    rcRefreshShopping();
}

// Which options go together with something else on the list, and for which recipes
function rcCombinesHtml(u) {
    const said = [];
    const list = (a) => (a.length > 3 ? `${a.slice(0, 2).join(', ')} and ${a.length - 2} more` : a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0]);
    const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    u.names.forEach((name, k) => {
        if (!rcCanBuy(u.labels[k])) return;
        const others = rcShopUses.filter(o => o !== u && !RC_NOT_BOUGHT.test(o.now));
        const on = k === u.at;
        const same = [...new Set(others.filter(o => o.now === name).map(o => o.recipe))];
        if (same.length) { said.push({ on, text: on ? `${cap(u.labels[k])}: combined with ${list(same)}.` : `${cap(u.labels[k])}: already on your list for ${list(same)}, so this would combine.` }); return; }
        if (on) return; // another kind of the one in use has its own "Buy just one?"
        const kin = others.filter(o => rcNames.kindOf(o.now) === rcNames.kindOf(name));
        if (kin.length) said.push({ on, text: `${cap(u.labels[k])}: close to the ${kin[0].labels[kin[0].at]} on your list for ${list([...new Set(kin.map(o => o.recipe))])}.` });
    });
    return said.map(({ on, text }) => `<span class="rc-combines${on ? ' is-on' : ''}"><i class="fas ${on ? 'fa-check' : 'fa-link'}" aria-hidden="true"></i> ${escapeHtml(text)}</span>`).join('');
}

// After picking one here: a tap makes it the usual one for every recipe with this choice
function rcMakeUsualHtml(u, i) {
    return rcUsualReady && u.keep && u.names[u.at] !== (rcUsual.get(u.set) ?? null)
        ? `<button type="button" class="rc-make-usual" onclick="event.preventDefault(); rcMakeUsual(this, ${i})">Make ${escapeHtml(u.labels[u.at])} my usual</button>` : '';
}
async function rcMakeUsual(button, i) {
    const u = rcShopUses[i];
    if (u && !await rcSaveUsual(u.set, u.names[u.at])) button.textContent = "Couldn't save. Try again";
}

// Under your name: each choice in your recipes, and which one you usually buy
function rcOpenUsual(problem) {
    const sets = new Map();
    for (const r of recipes) for (const ing of r.ingredients || []) {
        const c = rcChoicesOf(ing);
        if (c.names.length < 2 || !c.set.includes('|')) continue;
        const s = sets.get(c.set) || { ...c, from: new Set() };
        s.from.add(r.name);
        sets.set(c.set, s);
    }
    rcUsualShown = [...sets.values()].sort((a, b) => b.from.size - a.from.size || a.labels[0].localeCompare(b.labels[0]));
    const row = (s, i) => {
        const usual = rcUsual.get(s.set);
        const from = [...s.from];
        const pills = [...new Set(s.names)].map(n => {
            const on = n === usual;
            return `<button type="button" class="rc-shop-swap${on ? ' is-on' : ''}" aria-pressed="${on}" onclick="rcTapUsual(${i}, ${s.names.indexOf(n)})">${on ? '<i class="fas fa-check" aria-hidden="true"></i> ' : ''}${escapeHtml(s.labels[s.names.indexOf(n)])}</button>`;
        }).join('');
        return `<div class="rc-usual-row"><div class="rc-shop-choice">${pills}</div><small>${escapeHtml(from.slice(0, 3).join(', ') + (from.length > 3 ? ` and ${from.length - 3} more` : ''))}</small></div>`;
    };
    const top = document.querySelector('#rcPicker .rc-usual')?.closest('#rcPickerBody')?.scrollTop || 0;
    rcOpenPicker('Your usual picks', `<div class="rc-usual"><p>When a recipe says "or", which do you usually buy? Your shopping list starts with that one. Tap it again to clear it. You can still switch any recipe on Shop.</p>
        ${problem ? `<p class="rc-moved">${escapeHtml(problem)}</p>` : ''}${rcUsualShown.map(row).join('') || '<p class="rc-muted">None of your recipes have an "or" yet.</p>'}</div>
        <div class="rc-sheet-actions"><button class="btn" onclick="rcClosePicker()">Done</button></div>`);
    document.getElementById('rcPickerBody').scrollTop = top;
}
let rcUsualShown = [];
async function rcTapUsual(i, k) {
    const s = rcUsualShown[i];
    const ok = await rcSaveUsual(s.set, rcUsual.get(s.set) === s.names[k] ? null : s.names[k]);
    rcOpenUsual(ok ? '' : "That didn't save. Check your connection and try again.");
}

// A pick for one recipe beats an earlier "buy just one kind": the kinds are apart again
function rcForgetOneKind(names, pick) {
    const kinds = new Set(names.map(n => rcNames.kindOf(n)));
    for (const key of Object.keys(rcOneKind)) if (kinds.has(key.split('|')[0]) && rcOneKind[key] !== pick) delete rcOneKind[key];
    try { localStorage.setItem(RC_KINDS_KEY, JSON.stringify(rcOneKind)); } catch (e) {}
}

function rcPickOption(moves) {
    for (const [i, k] of moves) {
        const u = rcShopUses[i];
        if (!u) return;
        rcShopPicks[u.pick] = u.names[k];
        rcForgetOneKind(u.names, u.names[k]);
        delete rcShoppingChecked[u.names[k]]; // more of it is needed now, so it isn't "Got it" any more
    }
    try {
        localStorage.setItem(RC_PICKS_KEY, JSON.stringify(rcShopPicks));
        localStorage.setItem(SHOPPING_CHECKED_KEY, JSON.stringify(rcShoppingChecked));
    } catch (e) {}
    rcRefreshShopping();
}

// Above the list: switches that mean buying fewer things
const rcMoreBaseShopList = updateShoppingList;
updateShoppingList = function () {
    rcMoreBaseShopList.apply(this, arguments);
    const summary = document.getElementById('rcShopSummary');
    if (!summary || !summary.innerHTML) return;
    // What's already in the basket stays as it is
    const uses = rcShopUses.map(u => ({ ...u, keep: u.keep || !!rcShoppingChecked[u.names[u.at]] }));
    rcShopFewer = rcLines.fewerThings(uses).filter(f => rcCanBuy(uses[f.moves[0][0]].labels[f.moves[0][1]]));
    if (!rcShopFewer.length) return;
    const list = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : a[0]);
    const rows = rcShopFewer.map((f, i) => {
        const moved = f.moves.map(([u]) => uses[u]);
        const label = moved[0].labels[f.moves[0][1]];
        const old = list([...new Set(moved.map(u => u.labels[u.at]))]);
        const where = list([...new Set(moved.map(u => u.recipe))]);
        const why = f.had ? `You're already buying ${label}. ${where} can use ${label} too, instead of ${old}.` : `${where} can ${moved.length === 2 ? 'both' : 'all'} use ${label}, instead of ${old}.`;
        return `<div class="rc-fewer-row"><span>${escapeHtml(why)}</span><button type="button" class="btn" onclick="rcPickOption(rcShopFewer[${i}].moves)">Use ${escapeHtml(label)}</button></div>`;
    }).join('');
    summary.insertAdjacentHTML('beforeend', `<div class="rc-fewer"><strong>Buy fewer things</strong>${rows}</div>`);
};

// ---------------------------- Recipes that call for another recipe ----------------------------

const rcLinkKey = (s) => String(s || '').toLowerCase().replace(/&/g, 'and').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map(w => (w.length > 3 ? w.replace(/s$/, '') : w)).join(' ');

function rcRecipeNamed(name, not) {
    const key = rcLinkKey(name);
    return key ? recipes.find(r => r !== not && r.id !== not.id && rcLinkKey(r.name) === key) : undefined;
}

// The book a recipe is from: its source, or "From …" under About (recipes read before Dec 25)
function rcBookOf(recipe) {
    if (recipe.sourceTitle && recipe.sourceType !== 'website') return recipe.sourceTitle;
    const m = String(recipe.about || '').match(/(?:^|\n)From ([^\n]{2,120})\s*$/);
    return m ? m[1].trim() : '';
}

// One choice as HTML: a link if we have that recipe, the book and page if it's one we don't have
function rcNameHtml(name, recipe, ref) {
    const found = String(name).trim().split(/\s+/).length > 1 || ref ? rcRecipeNamed(name, recipe) : undefined;
    if (found) return `<button type="button" class="rc-recipe-link" onclick="rcOpenLinked(${found.id}, ${recipe.id})">${escapeHtml(name)}</button>`;
    if (!ref) return escapeHtml(name);
    const book = rcBookOf(recipe);
    const where = [book, ref.page ? `page ${ref.page}` : ''].filter(Boolean).join(', ');
    return escapeHtml(name) + (where ? ` <span class="rc-in-book"><i class="fas fa-book" aria-hidden="true"></i> Recipe in ${escapeHtml(book ? where : 'the same book, ' + where)}</span>` : '');
}

// One line of a recipe. When a choice has its own amount, each gets a row, so every amount
// sits beside what it's for: "1 tbsp | honey", a small "or", then "2–3 | soft figs" (Julian, Dec 27).
// qty: the first one's amount, already scaled; f: how many times the recipe is being made
function rcIngredientRow(ing, recipe, f, qty) {
    const rows = rcIngredientRows(ing, recipe, f);
    const notes = ing.notes || ing.preparation || '';
    return `<li${rows.length > 1 ? ' class="rc-ing-either"' : ''}>${rows.map((r, i) => `${i ? '<span class="rc-or-line">or</span>' : ''}<span class="rc-ing-row"><span class="rc-ing-qty">${escapeHtml(i ? r.amount : qty)}</span><span class="rc-ing-name">${r.html}${notes && !i ? `<small>${escapeHtml(notes)}</small>` : ''}</span></span>`).join('')}</li>`;
}
// → [{ amount, html }]: a choice without an amount of its own stays beside the one before it, "honey or agave"
function rcIngredientRows(ing, recipe, f = 1) {
    ing = rcWithOr(ing);
    const amounts = ['', ...(ing.orElse || []).map(o => rcOptionAmount(o, f))];
    const names = [ing.ingredient || '', ...(ing.orElse || []).map((o, i) => (amounts[i + 1] ? rcLines.amountOf(o).name : o))];
    const notes = `${ing.notes || ing.preparation || ''}`;
    const page = rcLines.pageIn(notes) || rcLines.pageIn(names.join(' '));
    const isRef = page || /(?:^|,\s*)(?:batch(?:es)?|recipes?)(?:,|$)|\brecipe (?:below|above|follows)\b/i.test(notes);
    // With a choice, the page goes with the one that's written like a recipe's name
    let at = -1;
    if (isRef) {
        at = names.findIndex(n => rcRecipeNamed(n, recipe));
        if (at < 0) at = names.findIndex(n => /^[A-Z]\S*(?:\s+(?:[A-Z&]\S*|and|of|with|the))+$/.test(n));
        if (at < 0) at = names.length - 1;
    }
    const rows = [];
    names.forEach((n, i) => {
        const html = rcNameHtml(n, recipe, i === at ? { page } : null);
        if (!i || amounts[i]) rows.push({ amount: amounts[i], html });
        else rows[rows.length - 1].html += `<span class="rc-or"> or </span>${html}`;
    });
    return rows.map(r => ({ ...r, html: `<span>${r.html}</span>` }));
}

let rcCameFrom = null; // { to, from }: a back link while looking at a linked recipe
function rcOpenLinked(id, from) {
    closePreparationModal();
    rcCameFrom = { to: id, from };
    showIngredientsModal(id);
    document.getElementById('ingredientsModalBody')?.scrollTo?.(0, 0);
}

// Names of other recipes in the steps, written as their title ("Pie Crust"), become links
function rcLinkSteps(recipe) {
    const pre = document.querySelector('#preparationModalBody pre');
    if (!pre) return;
    const others = recipes.filter(r => r.id !== recipe.id && r.name && r.name.trim().split(/\s+/).length > 1 && recipe.instructions.includes(r.name.trim()))
        .sort((a, b) => b.name.length - a.name.length);
    if (!others.length) return;
    const byName = new Map(others.map(r => [r.name.trim(), r]));
    const re = new RegExp(`(?<![\\w])(${[...byName.keys()].map(n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\w])`, 'g');
    pre.innerHTML = recipe.instructions.split(re).map((t, i) => (i % 2
        ? `<button type="button" class="rc-recipe-link" onclick="rcOpenLinked(${byName.get(t).id}, ${recipe.id})">${escapeHtml(t)}</button>` : escapeHtml(t))).join('');
}

// ---------------------------- Pictures, kept on the Sahale server ----------------------------
// recipe.photo: the dish. recipe.pagePhotos: the photos it was read from. Both are ids
// (cairn, src/recipes.js), so libraries stay small; only signed-in people can open them.

const RC_PHOTO_ID = /^[\w-]{20,60}$/;
const rcPhotoUrl = (id) => `${RC_SAHALE_API}/api/rc/photo/${id}`;
const rcPhotoOk = (id) => typeof id === 'string' && RC_PHOTO_ID.test(id);

function rcThumbHtml(recipe) {
    const src = rcPhotoOk(recipe.photo) ? rcPhotoUrl(recipe.photo) : /^data:image\/[\w.+-]+;base64,[\w+/=]+$/.test(recipe.imageData || '') ? recipe.imageData : '';
    return src ? `<img class="rc-thumb" src="${src}" alt="" loading="lazy" onerror="this.remove()">` : '';
}

// Above the ingredients: the way back, and the picture
function rcRecipeTopHtml(recipe) {
    const from = rcCameFrom && rcCameFrom.to === recipe.id ? rcRecipeById(rcCameFrom.from) : null;
    return (from ? `<p><button type="button" class="rc-recipe-link" onclick="rcCameFrom = null; showIngredientsModal(${from.id})"><i class="fas fa-arrow-left" aria-hidden="true"></i> Back to ${escapeHtml(from.name)}</button></p>` : '')
        + (rcPhotoOk(recipe.photo) ? `<img class="rc-dish-big" src="${rcPhotoUrl(recipe.photo)}" alt="${escapeHtml(recipe.name)}" onerror="this.remove()">` : '');
}

function rcPagesHtml(ids) {
    return `<div class="rc-pages">${ids.map((id, i) => `<a href="${rcPhotoUrl(id)}" target="_blank" rel="noopener"><img src="${rcPhotoUrl(id)}" alt="Page photo ${i + 1}" loading="lazy" onerror="this.parentElement.remove()"></a>`).join('')}</div>`;
}
function rcPagePhotosHtml(recipe) {
    const ids = (recipe.pagePhotos || []).filter(rcPhotoOk);
    return ids.length ? `<p class="rc-hint">Read from ${ids.length > 1 ? 'these photos' : 'this photo'}:</p>${rcPagesHtml(ids)}` : '';
}

// The form's own copy until it's saved
let rcFormPhotos = { photo: null, pages: [] };

function rcRenderFormPhotos() {
    const { photo, pages } = rcFormPhotos;
    const box = document.getElementById('rcDishPreview');
    const button = document.getElementById('rcDishButton');
    if (!box || !button) return;
    box.innerHTML = photo ? `<img src="${rcPhotoUrl(photo)}" alt="The dish">` : '';
    button.innerHTML = `<i class="fas fa-camera"></i> ${photo ? 'Change the picture' : 'Add a picture of the dish'}`;
    document.getElementById('rcDishStatus').innerHTML = photo
        ? '<button type="button" class="rc-recipe-link" onclick="rcFormPhotos.photo = null; rcRenderFormPhotos()">Take it off</button>' : 'Optional: how it looks when it\'s made.';
    document.getElementById('rcPagesKept').innerHTML = pages.length
        ? `<p class="rc-hint">Kept with this recipe: ${pages.length > 1 ? 'the photos' : 'the photo'} it was read from. <button type="button" class="rc-recipe-link" onclick="rcFormPhotos.pages = []; rcRenderFormPhotos()">Leave ${pages.length > 1 ? 'them' : 'it'} out</button></p>${rcPagesHtml(pages)}` : '';
}

async function rcPickDish(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    const status = document.getElementById('rcDishStatus');
    const button = document.getElementById('rcDishButton');
    const editing = document.getElementById('editingRecipeId').value;
    button.disabled = true;
    status.textContent = 'Saving the picture…';
    try {
        const blob = await resizeImage(file, 1400, 'image/jpeg').catch(() => null);
        if (!blob) throw new Error("This browser can't open that picture. Try a JPEG or a screenshot of it.");
        const image = await new Promise((resolve, reject) => {
            const r = new FileReader();
            r.onload = () => resolve(r.result);
            r.onerror = () => reject(new Error("Couldn't open that picture."));
            r.readAsDataURL(blob);
        });
        const res = await rcSahaleFetch('/api/rc/photo', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify({ image }) });
        const out = await res.json().catch(() => ({}));
        if (!res.ok || !rcPhotoOk(out.id)) throw new Error(out.error || "The server couldn't save that picture.");
        if (document.getElementById('editingRecipeId').value !== editing) return; // a different recipe is open by now
        rcFormPhotos.photo = out.id;
        rcRenderFormPhotos();
    } catch (e) {
        status.innerHTML = e.signedOut ? 'Pictures are kept on the Sahale server. <a href="#" onclick="rcSignIn(); return false;">Sign in</a> to add one.'
            : escapeHtml(e instanceof TypeError ? "The Sahale server isn't answering. Try again in a moment." : e.message);
    } finally {
        button.disabled = false;
    }
}

// The book and page boxes write to the source fields the rest of the page already uses
function rcBookTyped() {
    const title = document.getElementById('rcBookTitle').value.trim();
    const page = document.getElementById('rcBookPage').value.trim();
    const type = document.getElementById('recipeSourceType');
    document.getElementById('recipeSourceTitle').value = title;
    document.getElementById('recipeSourcePages').value = page;
    if (title || page) type.value = 'book';
    else if (type.value === 'book') type.value = '';
}
function rcShowBook() {
    const book = document.getElementById('recipeSourceType').value !== 'website';
    document.getElementById('rcBookTitle').value = book ? document.getElementById('recipeSourceTitle').value : '';
    document.getElementById('rcBookPage').value = book ? document.getElementById('recipeSourcePages').value : '';
}

// What the server read from photos, beyond the fields recipe-consolidator.js fills
function rcFillFromPhotos(data) {
    rcFormPhotos.pages = (data.photos || []).filter(rcPhotoOk);
    rcRenderFormPhotos();
    if (data.source || data.page) {
        document.getElementById('rcBookTitle').value = data.source || '';
        document.getElementById('rcBookPage').value = data.page || '';
        rcBookTyped();
    }
}

const rcMoreBaseEdit = editRecipe;
editRecipe = function (id) {
    const result = rcMoreBaseEdit.apply(this, arguments);
    const r = recipes.find(x => x.id === id);
    if (r) {
        rcFormPhotos = { photo: rcPhotoOk(r.photo) ? r.photo : null, pages: (r.pagePhotos || []).filter(rcPhotoOk) };
        // These boxes need no key, so they always show what's saved (an empty box would wipe it)
        for (const [el, v] of [['recipeSourceType', r.sourceType], ['recipeSourceTitle', r.sourceTitle], ['recipeSourcePages', r.sourcePages]]) document.getElementById(el).value = v || '';
        rcRenderFormPhotos();
        rcShowBook();
    }
    return result;
};
function rcClearFormExtras() {
    rcFormPhotos = { photo: null, pages: [] };
    rcMovedSteps = [];
    rcRenderFormPhotos();
    rcShowBook();
}
const rcMoreBaseCancel = cancelRecipeEdit;
cancelRecipeEdit = function () {
    const result = rcMoreBaseCancel.apply(this, arguments);
    rcClearFormExtras();
    return result;
};

const rcMoreBaseConfirm = confirmIngredientReview;
confirmIngredientReview = function () {
    const editId = pendingRecipeForReview && pendingRecipeForReview.id;
    const before = recipes.length;
    const { photo, pages } = rcFormPhotos; // read now: saving resets the form
    const result = rcMoreBaseConfirm.apply(this, arguments);
    const saved = editId ? rcRecipeById(editId) : recipes.length > before ? recipes[recipes.length - 1] : null;
    if (!saved) return result;
    const had = JSON.stringify([saved.photo, saved.pagePhotos]);
    if (photo) saved.photo = photo; else delete saved.photo;
    if (pages.length) saved.pagePhotos = pages; else delete saved.pagePhotos;
    if (JSON.stringify([saved.photo, saved.pagePhotos]) !== had) { saveRecipes(); updateRecipeList(); }
    rcClearFormExtras();
    return result;
};
