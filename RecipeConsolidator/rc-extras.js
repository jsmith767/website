// Recipe Consolidator extras (loaded last): the About guide and scaling a recipe's amounts.

// ----------------------------
// About: how to use it, and what's planned
// ----------------------------

function rcOpenAbout() {
    const trip = document.documentElement.classList.contains('rc-trip-mode');
    rcOpenPicker('About', `
        <div class="rc-about">
            <p class="rc-about-lead">Plan food for a group, a retreat, your family or a backpacking trip, and get one combined shopping list.</p>

            <h3>How to use it</h3>
            <ol class="rc-about-steps">
                <li><strong>Recipes.</strong> Browse or search the library, narrow it down with <strong>Meal</strong>, <strong>Diet</strong>, <strong>Source</strong> (a person or a book) and <strong>Ingredient</strong>, or tap <strong>Has steps</strong> for recipes with written steps. Then tap a recipe for its ingredients, steps and a link to the original. Tap <strong>+ Add</strong> to paste in your own: one ingredient per line, and amounts and units are picked up automatically.</li>
                <li><strong>Plan.</strong> Add your days, then tap <strong>+ Add recipe</strong> in each meal. Set how many people you're feeding and every recipe scales to the group.</li>
                <li><strong>Shop.</strong> One list for the whole plan, grouped by aisle. Tick things off as you shop; ticked items move to the bottom.</li>
                <li><strong>Change a recipe's amount.</strong> Open a recipe's <strong>Ingredients</strong> and use the servings buttons to see it halved, doubled or for any number of people.</li>
                ${trip
                    ? '<li><strong>Trip mode</strong> (you\'re in it): each recipe shows calories, weight and calories per gram; the plan shows calories, food weight and water per person per day; Shop has a pack-by-day list.</li>'
                    : '<li><strong>Trip mode</strong> for backpacking: switch in the ⋯ menu to see calories, weight and water per person per day, and a pack-by-day list.</li>'}
                <li><strong>Share a recipe:</strong> leave <strong>Share with the Recipe Consolidator</strong> ticked when you add one, or use the Share button in any recipe. Shared recipes, with their steps, are only for people who sign in. Add the link or name the book, so it's credited.</li>
                <li><strong>Install it</strong> like an app: in Safari tap Share → Add to Home Screen (on Android, the ⋯ menu). It then works offline too.</li>
            </ol>

            <h3>Your data</h3>
            <p>Your recipes, plans and lists are saved in this browser on this device. Nothing is uploaded unless you press Share, or you're part of Sahale and sign in (the <strong>Sahale</strong> button at the top): then your recipes are also saved on Sahale's own server, so they follow you to any device where you sign in. Use <strong>⋯ → Export</strong> to keep a copy or move it to another device.</p>

            <h3>Coming next</h3>
            <ul class="rc-about-list">
                <li><strong>Pantry.</strong> Keep track of what's in stock, low or out, so recipes skip what you already have and show what you can make right now.</li>
                <li><strong>Community grocery list.</strong> A shared list for a household or community: say "oats are low" in the group chat and it's added. Tap an NFC tag or scan a QR code on the shelf to mark something low.</li>
                <li><strong>Smarter shopping.</strong> Suggest recipes that reuse what you're already buying (less waste), easy substitutions, and amounts rounded to what you actually buy.</li>
                <li><strong>For trips.</strong> A home prep list (cook, dehydrate, bag) and stove fuel estimates.</li>
                <li><strong>Later.</strong> Syncing between devices, and an optional assistant for adding recipes by voice or chat.</li>
            </ul>

            <h3>Credits</h3>
            <p>Many recipes come from <strong>Ava and Charlie's Digital Cookbook</strong> (tap their chip to see them). The example recipes from websites and books have steps written in our own words, with a link to the original where there is one. Made by <a href="../index.html">Julian Smith</a>.</p>
        </div>
        <div class="rc-sheet-actions">
            <button class="btn" onclick="rcClosePicker()">Got it</button>
        </div>
    `);
}

// ----------------------------
// Adjust a recipe's amount (in the Ingredients view)
// ----------------------------

let rcScaleState = { id: null, factor: 1 };

showIngredientsModal = function (recipeId) {
    const recipe = rcRecipeById(recipeId);
    if (!recipe) return;
    rcScaleState = { id: recipe.id, factor: recipeMultipliers[recipe.id] || 1 };
    document.getElementById('ingredientsModalTitle').textContent = recipe.name;
    rcRenderScaledIngredients();
    document.getElementById('ingredientsModal').classList.add('active');
    document.body.style.overflow = 'hidden';
};

function rcSetScale(factor) {
    rcScaleState.factor = Math.min(Math.max(Math.round(factor * 100) / 100, 0.25), 50);
    rcRenderScaledIngredients();
}

function rcStepServings(delta) {
    const recipe = rcRecipeById(rcScaleState.id);
    const serves = rcServingsNumber(recipe);
    if (!serves) return rcSetScale(rcScaleState.factor + delta * 0.5);
    const current = Math.round(serves * rcScaleState.factor);
    rcSetScale(Math.max(1, current + delta) / serves);
}

function rcSetServingsTo(value) {
    const recipe = rcRecipeById(rcScaleState.id);
    const serves = rcServingsNumber(recipe);
    const n = parseFloat(value);
    if (serves && n > 0) rcSetScale(n / serves);
}

/** Amounts for cooking: keep normal kitchen fractions */
function rcCookQty(qty) {
    if (!isFinite(qty) || qty <= 0) return '';
    if (qty >= 10) return String(Math.round(qty));
    return formatQuantity(Math.round(qty * 8) / 8);
}

/** Short kitchen units, plural where needed: 1 tbsp, 6 tbsp, 1 cup, 2 cups */
function rcCookUnit(unit, qty) {
    if (!unit) return '';
    const u = String(unit).toLowerCase().replace(/\.$/, '');
    const SHORT = { tablespoon: 'tbsp', tablespoons: 'tbsp', tbsp: 'tbsp', tbs: 'tbsp', t: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp', tsp: 'tsp',
        ounce: 'oz', ounces: 'oz', oz: 'oz', pound: 'lb', pounds: 'lb', lb: 'lb', lbs: 'lb', gram: 'g', grams: 'g', g: 'g', kilogram: 'kg', kilograms: 'kg', kg: 'kg',
        milliliter: 'ml', milliliters: 'ml', ml: 'ml', liter: 'L', liters: 'L', l: 'L', c: 'cup', cups: 'cup', cup: 'cup' };
    const base = SHORT[u] || u;
    if (qty > 1 && ['cup', 'pinch', 'clove', 'can', 'jar', 'bunch', 'head', 'package', 'slice', 'stalk', 'sprig'].includes(base.replace(/s$/, ''))) {
        const one = base.replace(/s$/, '');
        return /(ch|sh)$/.test(one) ? one + 'es' : one + 's';
    }
    return base;
}

function rcRenderScaledIngredients() {
    const recipe = rcRecipeById(rcScaleState.id);
    const body = document.getElementById('ingredientsModalBody');
    if (!recipe || !body) return;
    const f = rcScaleState.factor;
    const serves = rcServingsNumber(recipe);
    const chip = (v, label) => `<button class="rc-chip-btn${Math.abs(f - v) < 0.001 ? ' is-on' : ''}" onclick="rcSetScale(${v})">${label}</button>`;
    const rows = (recipe.ingredients || []).map(ing => {
        const q = Number(ing.quantity);
        const qty = isFinite(q) && q > 0 && !rcNoAmount(ing) ? rcCookQty(q * f) : '';
        const unit = rcCookUnit(ing.unit, isFinite(q) ? q * f : 0);
        const notes = ing.notes || ing.preparation || '';
        return `<li><span class="rc-ing-qty">${escapeHtml([qty, unit].filter(Boolean).join(' '))}</span><span class="rc-ing-name">${rcIngredientHtml(ing, recipe)}${notes ? `<small>${escapeHtml(notes)}</small>` : ''}</span></li>`;
    }).join('');
    const inPlan = recipeMultipliers[recipe.id] || 1;
    body.innerHTML = `
        ${rcRecipeTopHtml(recipe)}
        <div class="rc-scale">
            ${serves ? `
            <div class="rc-scale-servings">
                <span>Serves</span>
                <button class="rc-icon-btn" onclick="rcStepServings(-1)" aria-label="Fewer servings"><i class="fas fa-minus"></i></button>
                <input type="number" inputmode="numeric" min="1" value="${Math.round(serves * f * 10) / 10}" onchange="rcSetServingsTo(this.value)" aria-label="Servings">
                <button class="rc-icon-btn" onclick="rcStepServings(1)" aria-label="More servings"><i class="fas fa-plus"></i></button>
            </div>` : ''}
            <div class="rc-chip-row">${chip(0.5, '½×')}${chip(1, '1×')}${chip(2, '2×')}${chip(3, '3×')}</div>
        </div>
        ${f !== 1 ? `<p class="rc-hint">Showing ${rcCookQty(f)}× the original${serves ? ` (serves ${serves})` : ''}.</p>` : ''}
        <ul class="rc-ing-list">${rows || '<li>No ingredients listed.</li>'}</ul>
        ${rcPagePhotosHtml(recipe)}
        <div class="rc-scale-actions">
            ${Math.abs(f - inPlan) > 0.001
                ? `<button class="btn btn-secondary" onclick="rcApplyScale()"><i class="fas fa-shopping-basket"></i> Use ${rcCookQty(f)}× in my shopping list</button>`
                : (inPlan !== 1 ? `<p class="rc-hint">Your shopping list uses ${rcCookQty(inPlan)}× this recipe.</p>` : '')}
            <p class="rc-hint">Tip: setting the number of people in Plan scales every recipe for you; this is for extra or smaller batches on top.</p>
        </div>`;
}

function rcApplyScale() {
    const recipe = rcRecipeById(rcScaleState.id);
    if (!recipe) return;
    setRecipeMultiplier(recipe.id, rcScaleState.factor);
    rcRefreshShopping();
    rcRenderScaledIngredients();
    showMessage(`Shopping list now uses ${rcCookQty(rcScaleState.factor)}× ${recipe.name}`, 'success');
}

// Show an About button in the app bar
document.addEventListener('DOMContentLoaded', () => {
    const bar = document.querySelector('.rc-appbar-inner');
    const tabs = bar && bar.querySelector('.rc-workflow-tabs');
    if (!bar || bar.querySelector('.rc-about-btn')) return;
    const b = document.createElement('button');
    b.className = 'rc-icon-btn rc-about-btn';
    b.setAttribute('aria-label', 'About and how to use');
    b.title = 'About';
    b.innerHTML = '<i class="fas fa-info"></i>';
    b.addEventListener('click', rcOpenAbout);
    bar.insertBefore(b, tabs || null);
});

// ----------------------------
// "Share with the Recipe Consolidator" when saving a recipe (Julian, Dec 15).
// Ticked by default. Signed in (Sahale people): shared with everyone at once.
// Not signed in: the recipe is emailed to Julian, with a link that opens it
// ready to add, and shows for signed-in people once he's added it. Signing in is
// offered as a link under the box, never as a popup.
// ----------------------------

const rcBaseConfirmReview = confirmIngredientReview;
confirmIngredientReview = function () {
    const box = document.getElementById('rcSahaleShareOnSave');
    const shareWanted = !!(box && box.checked); // read now: saving resets the form
    const pending = pendingRecipeForReview;
    const editId = pending && pending.id;
    const countBefore = recipes.length;
    const result = rcBaseConfirmReview.apply(this, arguments);
    const saved = editId ? rcRecipeById(editId) : (recipes.length > countBefore ? recipes[recipes.length - 1] : null);
    if (saved && box) {
        if (!shareWanted) {
            if (saved.sahale === 'share' || !saved.sahale) { saved.sahale = 'private'; saveRecipes(); }
        } else if (saved.sahale !== 'share' && saved.sahale !== 'sent' && saved.sahale !== 'from-sahale') {
            rcShareRecipe(saved);
        }
    }
    if (box) box.checked = true; // the next new recipe starts shared again
    return result;
};

// Shares one of your recipes: at once if signed in, otherwise by email to Julian
function rcShareRecipe(recipe) {
    if (typeof rcSahale !== 'undefined' && rcSahale.state === 'in') {
        recipe.sahale = 'share';
        saveRecipes();
        showMessage('Saved and shared.', 'success');
        return;
    }
    recipe.sahale = 'sent'; // emailed: not shared again if this device signs in later
    saveRecipes();
    rcEmailRecipe(recipe).then(
        () => showMessage("Saved. It'll show for people who sign in once it's checked.", 'success'),
        () => { recipe.sahale = undefined; saveRecipes(); showMessage("Saved, but sharing didn't go through. Try Share on it again later.", 'error'); }
    );
}

// A link that opens the Consolidator with this recipe filled in (the same #add= the send button uses)
function rcAddLink(recipe) {
    const payload = {
        name: recipe.name || '',
        ingredients: getEditableRecipeText(recipe).split('\n').filter(Boolean),
        instructions: recipe.instructions || '',
        about: recipe.about || '',
        servings: recipe.servings ? String(recipe.servings) : '',
        url: recipe.sourceUrl || '',
        site: recipe.sourceTitle || '',
    };
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return location.origin + location.pathname + '#add=' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function rcEmailRecipe(recipe) {
    const head = '[Recipe Consolidator] A recipe was shared by someone not signed in';
    const text = rcRecipeAsText(recipe);
    const link = rcAddLink(recipe);
    const LIMIT = 4900; // what the email form takes
    const linkPart = link.length + head.length + 200 < LIMIT
        ? `To add it for everyone: open this link (signed in), check it, and tap Add Recipe with the share box ticked:\n${link}\n`
        : 'The recipe is too long for a link here: add it by hand.\n';
    const message = `${head}\n\n${linkPart}\n${text}`.slice(0, LIMIT);
    const form = new FormData();
    form.append('Name', 'Recipe Consolidator share');
    form.append('Email', '');
    form.append('Message', message);
    return fetch(RC_SHARE_URL, { method: 'POST', body: form }).then((res) => { if (!res.ok) throw new Error('HTTP ' + res.status); });
}

function rcRecipeAsText(recipe) {
    return [
        `Recipe: ${recipe.name}`,
        recipe.servings ? `Serves: ${recipe.servings}` : '',
        (recipe.tags || []).length ? `Tags: ${recipe.tags.join(', ')}` : '',
        recipe.sourceTitle ? `Source: ${recipe.sourceTitle}${recipe.sourcePages ? ', pp. ' + recipe.sourcePages : ''}` : '',
        recipe.sourceUrl ? `Source URL: ${recipe.sourceUrl}` : '',
        '\nIngredients:',
        getEditableRecipeText(recipe),
        recipe.about ? `\nAbout:\n${recipe.about}` : '',
        recipe.instructions ? `\nPreparation:\n${recipe.instructions}` : '',
    ].filter(Boolean).join('\n');
}

// Editing a recipe: the Sahale box shows whether it's shared now
// (recipes from before sharing, the starter ones and Sahale's own start unticked)
if (typeof editRecipe === 'function') {
    const rcBaseEditRecipe = editRecipe;
    editRecipe = function (recipeId) {
        const result = rcBaseEditRecipe.apply(this, arguments);
        const r = recipes.find(x => x.id === recipeId);
        const sahaleBox = document.getElementById('rcSahaleShareOnSave');
        if (sahaleBox && r) sahaleBox.checked = r.sahale === 'share';
        return result;
    };
}
if (typeof cancelRecipeEdit === 'function') {
    const rcBaseCancelEdit = cancelRecipeEdit;
    cancelRecipeEdit = function () {
        const result = rcBaseCancelEdit.apply(this, arguments);
        const sahaleBox = document.getElementById('rcSahaleShareOnSave');
        if (sahaleBox) sahaleBox.checked = true;
        return result;
    };
}

// ----------------------------
// Ingredient lines: tidy two common patterns before parsing
//   "2 1/2 to 3 pounds cauliflower"       -> 3 pounds cauliflower — 2 1/2–3 pounds
//   "1 can (15 1/2 ounces) chickpeas"      -> 1 can chickpeas — 15 1/2 ounces
//   "1 (15-ounce) can chickpeas"           -> 1 can chickpeas — 15-ounce
// ----------------------------

const RC_NUM = '\\d+(?:\\.\\d+)?(?:\\s+\\d+\\/\\d+)?|\\d+\\/\\d+|[½¼¾⅓⅔⅛]|\\d+\\s*[½¼¾⅓⅔⅛]';
const RC_RANGE_RE = new RegExp('^\\s*(' + RC_NUM + ')\\s*(?:-|–|—|to)\\s*(' + RC_NUM + ')\\s+(.+)$', 'i');
const RC_CONTAINER = '(?:cans?|jars?|packages?|pkgs?|bags?|boxes?|cartons?|bottles?|blocks?|tins?)';
const RC_CAN_AFTER_RE = new RegExp('^\\s*(' + RC_NUM + ')\\s+(' + RC_CONTAINER + ')\\s*\\(([^)]+)\\)\\s*(.+)$', 'i');
const RC_CAN_BEFORE_RE = new RegExp('^\\s*(' + RC_NUM + ')\\s*\\(([^)]+)\\)\\s*(' + RC_CONTAINER + ')\\s+(.+)$', 'i');

function rcAddNote(line, note) {
    if (/\s[—–]\s/.test(line)) return `${line}; ${note}`;
    // "cauliflower, trimmed" -> keep "trimmed" as a note rather than part of the name
    const comma = line.indexOf(',');
    if (comma > 0) return `${line.slice(0, comma)} — ${line.slice(comma + 1).trim()}; ${note}`;
    return `${line} — ${note}`;
}

function rcTidyIngredientLine(line) {
    let s = String(line || '');
    let m = s.match(RC_CAN_AFTER_RE);
    if (m) s = rcAddNote(`${m[1]} ${m[2]} ${m[4]}`, m[3]);
    m = s.match(RC_CAN_BEFORE_RE);
    if (m) s = rcAddNote(`${m[1]} ${m[3]} ${m[4]}`, m[2]);
    m = s.match(RC_RANGE_RE);
    if (m) {
        // Use the larger amount for shopping, keep the range in the notes
        const unitWord = (m[3].match(/^[a-zA-Z.]+/) || [''])[0];
        s = rcAddNote(`${m[2]} ${m[3]}`, `${m[1]}–${m[2]}${unitWord ? ' ' + unitWord : ''}`);
    }
    return s;
}

const rcBaseParseIngredientLine = parseIngredientLine;
parseIngredientLine = function (line) {
    return rcBaseParseIngredientLine(rcTidyIngredientLine(line));
};

// ----------------------------
// "Has steps" filter: only recipes with written steps in the app
// ----------------------------

const RC_STEPS_ONLY_KEY = 'recipeConsolidator_stepsOnly';
let rcStepsOnly = false;
try { rcStepsOnly = localStorage.getItem(RC_STEPS_ONLY_KEY) === '1'; } catch (e) { /* storage unavailable */ }

function rcHasSteps(recipe) {
    return !!(recipe.instructions && recipe.instructions.trim()) && !rcStepsLocked(recipe);
}

const rcBaseGetSortedRecipes = getSortedRecipes;
getSortedRecipes = function () {
    const list = rcBaseGetSortedRecipes();
    return rcStepsOnly ? list.filter(rcHasSteps) : list;
};

function rcToggleStepsOnly() {
    rcStepsOnly = !rcStepsOnly;
    try { localStorage.setItem(RC_STEPS_ONLY_KEY, rcStepsOnly ? '1' : '0'); } catch (e) { /* storage unavailable */ }
    updateRecipeList();
}

const rcStepsBaseUpdateRecipeList = updateRecipeList;
updateRecipeList = function () {
    rcStepsBaseUpdateRecipeList();
    const chip = document.getElementById('rcStepsChip');
    if (chip) {
        chip.classList.toggle('is-on', rcStepsOnly);
        chip.setAttribute('aria-pressed', rcStepsOnly ? 'true' : 'false');
    }
};

// ----------------------------
// Sahale: send this shopping list to the shared Sahale shopping list
// (shopping.sahale.org or shopping.julian-smith.org, part of Cairn). The button only shows for Sahale
// people: anyone who has opened the Consolidator through Cairn's link, which
// ends in ?sahale=1 (?sahale=0 hides it again). The list page shows a checklist
// first, so nothing is added until they confirm there.
// ----------------------------

const RC_SAHALE_KEY = 'recipeConsolidator_sahale';
// The same files are served at recipes.sahale.org and julian-smith.org/RecipeConsolidator
// (Julian's demonstration copy, Dec 15). Each talks to the shopping server on its own
// domain, since the sign-in cookie only goes along within a site.
const RC_HOME_DOMAIN = /(^|\.)julian-smith\.org$/.test(location.hostname) ? 'julian-smith.org' : 'sahale.org';
const RC_SAHALE_LIST = `https://shopping.${RC_HOME_DOMAIN}/`;

(function rcSahaleButton() {
    try {
        const flag = new URLSearchParams(location.search).get('sahale');
        if (flag === '1') localStorage.setItem(RC_SAHALE_KEY, '1');
        if (flag === '0') localStorage.removeItem(RC_SAHALE_KEY);
        const button = document.getElementById('rcSahaleSend');
        if (button && localStorage.getItem(RC_SAHALE_KEY) === '1') button.style.display = '';
    } catch (e) { /* private mode: no button */ }
})();

// ----------------------------
// Sahale sign-in: Sahale people sign in with the same login as the shopping
// list (Cloudflare Access on the shopping address; same site, so its
// cookie comes along). Signed in, the "Sahale list" button shows and their
// recipes are saved on Sahale's server, so they follow them to any device.
//
// Sync: the server keeps the whole library with a revision number. A save
// names the revision it started from; if another device saved since, the
// server says so and the two are merged (by recipe, this device's copy
// winning) before saving again. Nothing is uploaded for people who never sign in.
// ----------------------------

// (A test copy of the server can be named in localStorage 'rc_sahale_api'.)
const RC_SAHALE_API = (() => { try { return localStorage.getItem('rc_sahale_api'); } catch (e) { return null; } })() || `https://shopping.${RC_HOME_DOMAIN}`;
const RC_SYNC_KEY = 'recipeConsolidator_sahaleSync'; // { who, rev, dirty, device, at }
const rcSahale = { state: 'unknown', name: null, saving: null, timer: null };

function rcSyncState() {
    try { return JSON.parse(localStorage.getItem(RC_SYNC_KEY)) || {}; } catch (e) { return {}; }
}
function rcSetSyncState(patch) {
    const next = { ...rcSyncState(), ...patch };
    try { localStorage.setItem(RC_SYNC_KEY, JSON.stringify(next)); } catch (e) {}
    return next;
}

// A fetch to the shopping server with the person's login. Signed out, Access
// answers with a redirect to its login page, which we stop and report.
async function rcSahaleFetch(path, opts = {}) {
    const res = await fetch(RC_SAHALE_API + path, { credentials: 'include', redirect: 'manual', cache: 'no-store', ...opts });
    if (res.type === 'opaqueredirect' || res.status === 0) {
        const err = new Error('signed out');
        err.signedOut = true;
        throw err;
    }
    return res;
}

// Both libraries in one: by recipe id, then by name; `mine` wins on a clash
function rcMergeLibraries(mine, theirs) {
    const out = [...mine];
    const ids = new Set(mine.map(r => String(r.id)));
    const names = new Set(mine.map(r => String(r.name || '').trim().toLowerCase()));
    for (const r of theirs) {
        if (ids.has(String(r.id)) || names.has(String(r.name || '').trim().toLowerCase())) continue;
        out.push(r);
    }
    return out;
}

// Where this device's copy of a recipe gives way to the saved copy (same name,
// another id), point the plan, notes, active set and servings at the saved id
function rcRemapIds(mine, saved) {
    const byName = new Map(saved.map(r => [String(r.name || '').trim().toLowerCase(), r.id]));
    const savedIds = new Set(saved.map(r => String(r.id)));
    const map = new Map();
    for (const r of mine) {
        const to = byName.get(String(r.name || '').trim().toLowerCase());
        if (to !== undefined && !savedIds.has(String(r.id)) && String(to) !== String(r.id)) map.set(String(r.id), to);
    }
    if (!map.size) return;
    const swap = (id) => (map.has(String(id)) ? map.get(String(id)) : id);
    for (const day of Object.values(mealPlan || {})) {
        for (const meal of Object.keys(day || {})) if (Array.isArray(day[meal])) day[meal] = day[meal].map(swap);
    }
    for (const day of Object.values(mealPlanNotes || {})) {
        for (const notes of Object.values(day || {})) {
            for (const key of Object.keys(notes || {})) {
                const parts = key.split('_'); // date_meal_id_index
                if (parts.length >= 4 && map.has(parts[2])) {
                    parts[2] = String(map.get(parts[2]));
                    notes[parts.join('_')] = notes[key];
                    delete notes[key];
                }
            }
        }
    }
    activeRecipeIds = new Set([...activeRecipeIds].map(swap));
    for (const [from, to] of map) {
        if (recipeMultipliers[from] !== undefined) {
            recipeMultipliers[to] = recipeMultipliers[from];
            delete recipeMultipliers[from];
        }
    }
    for (const f of ['saveMealPlan', 'saveActiveRecipes', 'saveRecipeMultipliers']) {
        try { if (typeof window[f] === 'function') window[f](); } catch (e) { console.error(f, e); }
    }
}

// Replace this browser's library with `list` and redraw, without saving it back
function rcUseLibrary(list) {
    recipes = typeof rcTidyRecipes === 'function' ? rcTidyRecipes(list) : list;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(recipes)); } catch (e) {}
    const ids = new Set(recipes.map(r => r.id));
    activeRecipeIds = new Set([...activeRecipeIds].filter(id => ids.has(id)));
    for (const f of ['saveActiveRecipes', 'consolidateIngredients', 'updateRecipeList', 'updateShoppingList', 'updateTagFilters', 'updateDayPlanner', 'updateTabBadges']) {
        try { if (typeof window[f] === 'function') window[f](); } catch (e) { console.error(f, e); }
    }
}

const rcSameLibrary = (a, b) => JSON.stringify(a) === JSON.stringify(b);

async function rcPush(baseRev, list, tries = 2) {
    const st = rcSyncState();
    const res = await rcSahaleFetch('/api/rc/library', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, // no preflight (Access would block it)
        body: JSON.stringify({ baseRev, recipes: list, device: st.device }),
    });
    if (res.status === 409 && tries > 0) {
        // Saved from another device meanwhile: fold theirs in and try again
        const { current } = await res.json();
        const merged = rcMergeLibraries(list, current.recipes);
        if (!rcSameLibrary(merged, recipes)) rcUseLibrary(merged);
        return rcPush(current.rev, merged, tries - 1);
    }
    if (!res.ok) throw new Error('save failed: ' + res.status);
    const { rev } = await res.json();
    rcSetSyncState({ rev, dirty: false, at: new Date().toISOString() });
    return rev;
}

async function rcSyncNow() {
    if (rcSahale.state !== 'in') return;
    if (rcSahale.saving) return rcSahale.saving;
    rcSahale.saving = (async () => {
        try {
            const st = rcSyncState();
            const server = await (await rcSahaleFetch('/api/rc/library')).json();
            if (st.who && st.who !== rcSahale.name) {
                // Someone else signed in on this browser: show their library, don't mix
                rcUseLibrary(server.recipes);
                rcSetSyncState({ who: rcSahale.name, rev: server.rev, dirty: false });
            } else if (!st.who || !st.rev) {
                // First time on this device: what's saved plus what's only here. The
                // saved copy wins where both have a recipe (the starter recipes get
                // different ids on each device), and this device's plan follows it.
                const merged = server.rev ? rcMergeLibraries(server.recipes, recipes) : recipes;
                if (server.rev) rcRemapIds(recipes, server.recipes);
                if (!rcSameLibrary(merged, recipes)) rcUseLibrary(merged);
                rcSetSyncState({ who: rcSahale.name });
                if (!server.rev || !rcSameLibrary(merged, server.recipes)) await rcPush(server.rev, merged);
                else rcSetSyncState({ rev: server.rev, dirty: false });
            } else if (server.rev === st.rev) {
                if (st.dirty) await rcPush(server.rev, recipes);
            } else if (!st.dirty) {
                rcUseLibrary(server.recipes); // changed on another device
                rcSetSyncState({ rev: server.rev });
            } else {
                await rcPush(server.rev, rcMergeLibraries(recipes, server.recipes));
            }
            rcSahale.error = null;
        } catch (e) {
            if (e.signedOut) rcSahale.state = 'out';
            rcSahale.error = e.message;
            console.warn('Sahale sync:', e.message);
        } finally {
            rcSahale.saving = null;
            rcRenderSahaleChip();
        }
    })();
    return rcSahale.saving;
}

// Every save of the library also goes to Sahale (a moment later, batched)
if (typeof saveRecipes === 'function') {
    const rcSaveLocally = saveRecipes;
    saveRecipes = function () {
        rcSaveLocally.apply(this, arguments);
        if (!rcSyncState().who) return; // never signed in here: nothing to sync
        rcSetSyncState({ dirty: true });
        clearTimeout(rcSahale.timer);
        rcSahale.timer = setTimeout(rcSyncNow, 1500);
    };
}

function rcRenderSahaleChip() {
    rcShareHint();
    const chip = document.getElementById('rcSahaleChip');
    if (!chip) return;
    // Signed out: a clear button at the top and a line above the recipes, for everyone (Julian, Dec 24)
    const signedOut = rcSahale.state === 'out';
    chip.classList.toggle('is-sign-in', signedOut);
    const line = document.getElementById('rcSignInLine');
    if (line) {
        line.hidden = !signedOut;
        document.getElementById('rcSignInText').textContent = rcSyncState().who
            ? 'You\'re signed out, so your recipes aren\'t syncing.'
            : 'These are example recipes. Part of Sahale? Sign in for everyone\'s shared recipes.';
    }
    if (rcSahale.state === 'in') {
        chip.hidden = false;
        chip.innerHTML = `<i class="fas ${rcSahale.error ? 'fa-exclamation-circle' : 'fa-cloud'}"></i><span class="rc-hide-narrow"> ${rcEscape(rcSahale.name || 'Sahale')}</span>`;
        chip.title = rcSahale.error ? 'Not synced yet: ' + rcSahale.error : 'Signed in: your recipes sync to your other devices';
        if (rcSahale.toOk) {
            chip.innerHTML += ` <span class="rc-sahale-badge" title="Recipes waiting for your OK">${rcSahale.toOk}</span>`;
            chip.title += ` · ${rcSahale.toOk} recipe${rcSahale.toOk === 1 ? '' : 's'} waiting for your OK`;
        }
        const button = document.getElementById('rcSahaleSend');
        if (button) button.style.display = '';
    } else if (signedOut) {
        chip.hidden = false;
        chip.innerHTML = '<i class="fas fa-sign-in-alt"></i><span>Sign in</span>';
        chip.title = 'Sign in to share recipes right away and sync them to your other devices';
    } else if (rcSahale.state === 'not-listed') {
        chip.hidden = false;
        chip.innerHTML = '<i class="fas fa-user-slash"></i>';
        chip.title = "Signed in, but this email isn't on the list yet. Ask Julian to add it.";
    } else {
        chip.hidden = true;
    }
}

function rcEscape(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Under the share box: what will happen on this device, and an easy sign-in
function rcShareHint() {
    const hint = document.getElementById('rcSahaleShareHint');
    if (!hint) return;
    const state = typeof rcSahale !== 'undefined' ? rcSahale.state : 'unknown';
    if (state === 'in') { hint.textContent = 'Everyone who signs in will see this recipe, steps and all. Untick to keep it just for you.'; return; }
    hint.innerHTML = 'The people who sign in will see this recipe once it\'s checked. Untick to keep it just for you.'
        + (state === 'out' ? ' <a href="#" onclick="rcSignIn(); return false;">Sign in</a> to add it right away.' : '');
}
function rcSignIn() { location.href = RC_SAHALE_API + '/signin?to=' + encodeURIComponent(location.href); }

function rcSahaleChipClick() {
    if (rcSahale.state === 'out') {
        location.href = RC_SAHALE_API + '/signin?to=' + encodeURIComponent(location.href);
        return;
    }
    const st = rcSyncState();
    const when = st.at ? new Date(st.at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : null;
    const body = rcSahale.state === 'not-listed'
        ? `<p>You're signed in, but your email isn't on the list yet. Ask Julian to add it.</p>`
        : `<p>Signed in as <strong>${rcEscape(rcSahale.name || '')}</strong>. Your recipes sync, so they're on any device where you sign in.</p>
           <p class="rc-muted">${rcSahale.error ? 'Not saved yet (' + rcEscape(rcSahale.error) + '); it will try again.' : when ? 'Last saved ' + rcEscape(when) + '.' : 'Saving…'}</p>
           <p class="rc-muted">The <strong>Sahale list</strong> button on Shop sends your shopping list to the shared Sahale list.</p>
           <p><button class="btn" onclick="rcOpenSahaleRecipes()"><i class="fas fa-book-open"></i> Shared recipes${rcSahale.toOk ? ` (${rcSahale.toOk} to OK)` : ''}</button></p>
           ${rcUsualReady ? '<p><button class="btn" onclick="rcOpenUsual()"><i class="fas fa-check"></i> Your usual picks</button></p>' : ''}`;
    rcOpenPicker('Your recipes', body + `
        <div class="rc-sheet-actions">
            ${rcSahale.state === 'in' ? '<button class="btn btn-quiet" onclick="rcSyncNow(); rcClosePicker()">Save now</button>' : ''}
            <a class="btn btn-quiet" href="${RC_SAHALE_LIST}" target="_blank" rel="noopener">Shopping list</a>
            <button class="btn" onclick="rcClosePicker()">Done</button>
        </div>`);
}

(async function rcSahaleStart() {
    if (!rcSyncState().device) rcSetSyncState({ device: Math.random().toString(36).slice(2, 10) });
    try {
        const res = await rcSahaleFetch('/api/rc/me');
        if (res.status === 403) rcSahale.state = 'not-listed';
        else if (res.ok) {
            rcSahale.state = 'in';
            rcSahale.name = (await res.json()).name;
            try { localStorage.setItem(RC_SAHALE_KEY, '1'); } catch (e) {}
        } else rcSahale.state = 'out';
    } catch (e) {
        rcSahale.state = e.signedOut ? 'out' : 'unknown'; // offline: say nothing
    }
    rcRenderSahaleChip();
    if (rcSahale.state === 'in') {
        rcSyncNow();
        rcLoadSahaleRecipes().catch(() => {});
    } else if (rcSahale.state === 'out') rcDropPublicRecipes();
})();

// Shared recipes keep their steps as written, so they're for signed-in people only
// (Julian, Dec 24); signed out, there are the starter recipes, in our own words.
// From Dec 15 to 24 they also came to devices that never signed in: take those
// copies off again (signing in brings them back). A device that has been signed
// in keeps its library, so a login that ran out never loses anything.
const RC_PUBLIC_SEEN_KEY = 'recipeConsolidator_sharedSeen';
function rcDropPublicRecipes() {
    if (rcSyncState().who) return;
    let seen;
    try { seen = new Set(JSON.parse(localStorage.getItem(RC_PUBLIC_SEEN_KEY)) || []); } catch (e) { return; }
    if (!seen.size) return;
    const drop = new Set(recipes.filter(r => r.sahale === 'from-sahale' && seen.has(r.sahaleId)).map(r => r.id));
    if (drop.size) {
        for (const day of Object.values(mealPlan || {})) {
            for (const meal of Object.keys(day || {})) if (Array.isArray(day[meal])) day[meal] = day[meal].filter(id => !drop.has(id));
        }
        drop.forEach(id => { delete recipeMultipliers[id]; });
        for (const f of ['saveMealPlan', 'saveRecipeMultipliers']) {
            try { if (typeof window[f] === 'function') window[f](); } catch (e) { console.error(f, e); }
        }
        rcUseLibrary(recipes.filter(r => !drop.has(r.id)));
    }
    try { localStorage.removeItem(RC_PUBLIC_SEEN_KEY); } catch (e) {}
}

// ----------------------------
// Sahale recipes: what people shared. A new recipe is shared unless they
// untick "Share with Sahale", and the server puts it in everyone's library at
// once (Dec 12). This sheet shows them all, and adds back any someone removed.
// ----------------------------

let rcSahaleRecipes = { ok: [], waiting: [] };

async function rcLoadSahaleRecipes() {
    const res = await rcSahaleFetch('/api/rc/shared');
    if (!res.ok) throw new Error('could not load the shared recipes: ' + res.status);
    rcSahaleRecipes = await res.json();
    rcSahale.toOk = rcSahaleRecipes.waiting.filter(w => !w.mine).length;
    rcRenderSahaleChip();
    return rcSahaleRecipes;
}

const rcNameKey = (n) => String(n || '').trim().toLowerCase();

function rcSahaleRecipeLine(r) {
    const ing = (r.recipe.ingredients || []).map(i => i.ingredient || i.name || '').filter(Boolean);
    return `<small class="rc-muted">${rcEscape(ing.slice(0, 8).join(', '))}${ing.length > 8 ? '…' : ''}</small>`;
}

async function rcOpenSahaleRecipes() {
    rcOpenPicker('Shared recipes', '<p class="rc-muted">Loading…</p>');
    try { await rcLoadSahaleRecipes(); } catch (e) {
        rcOpenPicker('Shared recipes', `<p>Couldn't load them (${rcEscape(e.message)}). Try again in a moment.</p><div class="rc-sheet-actions"><button class="btn" onclick="rcClosePicker()">Close</button></div>`);
        return;
    }
    const have = new Set(recipes.map(r => rcNameKey(r.name)));
    const toOk = rcSahaleRecipes.waiting.filter(w => !w.mine);
    const mineWaiting = rcSahaleRecipes.waiting.filter(w => w.mine);
    const fresh = rcSahaleRecipes.ok.filter(r => !have.has(rcNameKey(r.recipe.name)));
    const row = (inner) => `<li class="rc-sahale-row">${inner}</li>`;
    let html = '';
    if (toOk.length) {
        html += `<h4>Waiting for an OK</h4><p class="rc-muted">Shared by others. If it looks right, OK it and it joins the shared recipes.</p><ul class="rc-sahale-list">` +
            toOk.map(w => row(`<div><strong>${rcEscape(w.recipe.name)}</strong> <span class="rc-muted">from ${rcEscape(w.by)}</span><br>${rcSahaleRecipeLine(w)}</div>
                <button class="btn" onclick="rcOkSahaleRecipe(${Number(w.id)})">OK</button>`)).join('') + '</ul>';
    }
    if (mineWaiting.length) {
        html += `<h4>Yours, waiting for someone else's OK</h4><ul class="rc-sahale-list">` +
            mineWaiting.map(w => row(`<div><strong>${rcEscape(w.recipe.name)}</strong></div>`)).join('') + '</ul>';
    }
    html += `<h4>Shared recipes (${rcSahaleRecipes.ok.length})</h4>`;
    if (!rcSahaleRecipes.ok.length) html += `<p class="rc-muted">None yet. Recipes you add are shared unless you untick "Share with the Recipe Consolidator".</p>`;
    else if (!fresh.length) html += `<p class="rc-muted">You have all of them already.</p>`;
    else html += `<ul class="rc-sahale-list">` + fresh.map(r => row(`<div><strong>${rcEscape(r.recipe.name)}</strong> <span class="rc-muted">from ${rcEscape(r.by)}</span><br>${rcSahaleRecipeLine(r)}</div>
            <button class="btn btn-quiet" onclick="rcAddSahaleRecipes([${Number(r.id)}])">Add</button>`)).join('') + '</ul>' +
        (fresh.length > 1 ? `<p><button class="btn" onclick="rcAddSahaleRecipes(${JSON.stringify(fresh.map(r => Number(r.id)))})">Add all ${fresh.length}</button></p>` : '');
    rcOpenPicker('Shared recipes', html + `<div class="rc-sheet-actions"><button class="btn" onclick="rcClosePicker()">Done</button></div>`);
}

async function rcOkSahaleRecipe(id) {
    try {
        const res = await rcSahaleFetch(`/api/rc/shared/${id}/ok`, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: '{}' });
        const out = await res.json();
        if (!res.ok) throw new Error(out.error || res.status);
        showMessage('OK\'d: it\'s in the shared recipes now', 'success');
    } catch (e) {
        showMessage("Couldn't OK it: " + e.message, 'error');
    }
    rcOpenSahaleRecipes();
}

// Copies Sahale recipes into this library (marked as from Sahale, so they aren't shared back)
function rcAddSahaleRecipes(ids) {
    const have = new Set(recipes.map(r => rcNameKey(r.name)));
    let added = 0;
    for (const s of rcSahaleRecipes.ok.filter(r => ids.includes(Number(r.id)))) {
        if (have.has(rcNameKey(s.recipe.name))) continue;
        recipes.push({ ...s.recipe, id: newRecipeId(), sahale: 'from-sahale' });
        have.add(rcNameKey(s.recipe.name));
        added++;
    }
    if (added) {
        saveRecipes();
        for (const f of ['consolidateIngredients', 'updateRecipeList', 'updateTagFilters', 'updateTabBadges']) {
            try { if (typeof window[f] === 'function') window[f](); } catch (e) { console.error(f, e); }
        }
        showMessage(`Added ${added} shared recipe${added === 1 ? '' : 's'}`, 'success');
    }
    rcOpenSahaleRecipes();
}

// Coming back to the tab: pick up changes made on another device
document.addEventListener('visibilitychange', () => {
    if (!document.hidden && rcSahale.state === 'in') rcSyncNow();
});

function rcSendToSahale() {
    // What's on screen, minus anything already ticked off here
    const items = [...document.querySelectorAll('#shoppingList .rc-shop-item:not(.is-checked)')]
        .map(row => [
            (row.querySelector('.shopping-item-name')?.textContent || '').trim(),
            (row.querySelector('.shopping-item-quantity')?.textContent || '').trim(),
        ])
        .filter(([name]) => name)
        .slice(0, 100);
    if (!items.length) {
        showMessage('Nothing to send: the list is empty or everything is ticked off', 'error');
        return;
    }
    const url = RC_SAHALE_LIST + '?add=' + encodeURIComponent(JSON.stringify({ from: 'Recipe Consolidator', items }));
    window.open(url, '_blank', 'noopener');
}

// --- A recipe sent from another page (the browser extension or bookmarklet, send.html) ---
// It comes after "#add=" in the address (base64url JSON), which no server sees.
// Only fills in the Add Recipe form: nothing is saved until the person taps Add Recipe.
// The part of the address after #key= (Shortcuts on an iPhone may send the = as %3D)
function rcHashValue(hash, key) {
    const m = new RegExp('^#?' + key + '(=|%3D)', 'i').exec(hash);
    if (!m) return null;
    try { return decodeURIComponent(hash.slice(m[0].length)); } catch (e) { return hash.slice(m[0].length); }
}

function rcSentRecipe(hash) {
    const sent = rcHashValue(hash, 'add');
    if (sent === null) return null;
    try {
        const b64 = sent.replace(/[\s=]/g, '').replace(/-/g, '+').replace(/_/g, '/');
        const bin = atob(b64 + '==='.slice((b64.length + 3) % 4));
        const r = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
        const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
        const url = str(r.url, 2000);
        return {
            name: str(r.name, 200),
            ingredients: (Array.isArray(r.ingredients) ? r.ingredients : []).filter((s) => typeof s === 'string').slice(0, 80).map((s) => s.slice(0, 300)),
            instructions: str(r.instructions, 6000),
            about: str(r.about, 1000),
            servings: str(r.servings, 40),
            site: str(r.site, 120),
            url: /^https?:\/\//i.test(url) ? url : '',
        };
    } catch (e) {
        return { error: true };
    }
}

function rcTakeSentRecipe() {
    // The iPhone shortcut sends why it couldn't read a page as #sendError=<message>
    const failed = rcHashValue(location.hash, 'sendError');
    if (failed !== null) {
        const why = failed.slice(0, 200);
        history.replaceState(null, '', location.pathname + location.search + '#recipes');
        setActiveTab('recipes', { fromHash: true });
        showMessage(why || 'That page couldn’t be read.', 'error'); // showMessage sets text, not HTML
        return;
    }
    const r = rcSentRecipe(location.hash);
    if (!r) return;
    history.replaceState(null, '', location.pathname + location.search + '#recipes');
    setActiveTab('recipes', { fromHash: true });
    if (r.error || !r.ingredients.length) { showMessage('That recipe link couldn’t be read. Try sending it again.', 'error'); return; }
    if (document.getElementById('editingRecipeId').value) cancelRecipeEdit();
    const set = (id, v) => { const e = document.getElementById(id); if (e) e.value = v; };
    set('recipeName', r.name);
    set('recipeServings', (/\d+(\s*[-–]\s*\d+)?/.exec(r.servings) || [''])[0]);
    set('recipeInput', r.ingredients.join('\n'));
    set('recipeAbout', r.about);
    set('recipeInstructions', r.instructions);
    set('recipeSourceUrl', r.url);
    if (r.url) { set('recipeSourceType', 'website'); set('recipeSourceTitle', r.site); }
    openAddRecipe();
    showMessage(`From ${r.site || 'the web'}: check the recipe, then tap Add Recipe.`, 'success');
}

document.addEventListener('DOMContentLoaded', () => setTimeout(rcTakeSentRecipe, 0));
window.addEventListener('hashchange', rcTakeSentRecipe);

// The back arrow goes to the site this copy is on
(function rcBackLink() {
    if (RC_HOME_DOMAIN !== 'julian-smith.org') return;
    const set = () => {
        const a = document.querySelector('.rc-appbar-back');
        if (!a) return;
        a.href = '../index.html';
        a.title = 'julian-smith.org';
        a.setAttribute('aria-label', 'Back to julian-smith.org');
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', set); else set();
})();
