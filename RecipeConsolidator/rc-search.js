// Recipe Consolidator: tidier ingredient names and a smarter search (Dec 12).
//
// Ingredient names kept leftovers of the line they came from: "sweet potatoes )",
// "1-lb sweet potato )", "Tbsp tomato paste", "oz can coconut milk", "cloves
// finely minced garlic". rcTidyIngredient moves those bits to the unit or the
// notes and leaves the name ("sweet potatoes", unit tbsp, note "1-lb").
//
// Search: every word typed has to be somewhere in the recipe (name, tags,
// ingredients, source), in any order, ignoring plurals and accents, with name
// matches first. Ingredient suggestions use one clean name per ingredient (the
// same names the Ingredient filter uses), so "sweet potato" is offered once.
//
// Plain functions: also loaded by node for tests (module.exports at the end).
(function (root) {
    const fixes = typeof module !== 'undefined' && module.exports ? require('./rc-fixes.js') : root.rcFixes;
    const UNITS = {
        tbsp: 'tbsp', tbs: 'tbsp', tbl: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp',
        tsp: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
        cup: 'cup', cups: 'cup', c: 'cup',
        oz: 'oz', ounce: 'oz', ounces: 'oz', lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb',
        g: 'g', gram: 'g', grams: 'g', kg: 'kg', ml: 'ml', l: 'l',
        pinch: 'pinch', pinches: 'pinch', dash: 'dash', dashes: 'dash', handful: 'handful', handfuls: 'handful',
        clove: 'clove', cloves: 'clove', can: 'can', cans: 'can', jar: 'jar', bunch: 'bunch', bunches: 'bunch',
        sprig: 'sprig', sprigs: 'sprig', stalk: 'stalk', stalks: 'stalk', slice: 'slice', slices: 'slice',
        head: 'head', heads: 'head', package: 'package', packages: 'package', pkg: 'package', block: 'block',
        piece: 'piece', pieces: 'piece', knob: 'piece', knobs: 'piece',
    };
    const AMOUNT = /^(heaping|heaped|level|scant|generous|rounded|good|big|large|small|medium|medium-large|extra-large)$/;
    // "1-lb", "14.5-ounce", "14 oz", "2-inch"
    const SIZE = /^\(?\d+(?:[.,/]\d+)?(?:-|\s)?(?:oz|ounces?|lbs?|pounds?|g|grams?|kg|ml|inch(?:es)?|in)\)?$/;
    // Only how something is cut or prepped, never what it is ("diced tomatoes" and "rolled oats" stay)
    const PREP = /^(finely|roughly|thinly|coarsely|freshly|lightly|very|minced|chopped|grated|peeled|sliced|deseeded|seeded|trimmed|rinsed|drained)$/;
    const PREP_AFTER = /^(minced|chopped|grated|peeled|sliced|cubed|diced|crushed|squeezed)$/; // after an adverb only
    // After a comma, only these move to the notes; anything else may be part of what it is ("mint, cilantro, ...")
    const AFTER_COMMA = /^(peel|chopped|diced|minced|sliced|halved|quartered|cubed|cut|peeled|seeded|deseeded|drained|rinsed|crumbled|melted|juiced|zested|divided|toasted|room|to |for |plus |more|such as|well|uncooked|cooked|skin|stems?|fronds|washed|smashed|pressed|crushed|finely|thinly|roughly|coarsely|lightly|sifted|fresh or|optional|at room|softened|beaten|grated|torn|shredded|thawed|trimmed|packed|separated|about|patted|scrubbed|stemmed|pitted|bones?|if |or more|as needed)/i;

    const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean);
    const unitOf = (w) => UNITS[w.toLowerCase().replace(/\.$/, '')];

    function tidyIngredient(ing) {
        if (!ing || typeof ing.ingredient !== 'string') return ing;
        const notes = []
        // A note already said (in any words that contain it) isn't added again
        const note = (x) => {
            const t = String(x || '').replace(/^[\s,;:]+|[\s,;:]+$/g, '').trim()
            if (!t) return
            const low = t.toLowerCase()
            if (notes.some((n) => n.toLowerCase().includes(low))) return
            for (let i = notes.length - 1; i >= 0; i--) if (low.includes(notes[i].toLowerCase())) notes.splice(i, 1)
            notes.push(t)
        }
        if (ing.notes) note(ing.notes)
        let unit = ing.unit || '';
        let n = ing.ingredient;
        // Brackets, closed or not, go to the notes; stray ones go
        for (let i = 0; i < 4; i++) n = n.replace(/\(([^()]*)\)/g, (_, inner) => { note(inner); return ' '; });
        n = n.replace(/\(+([^()]*)$/, (_, inner) => { note(inner); return ' '; }).replace(/[()]/g, ' ');
        // Leftovers in front: units, sizes, amounts and how it's prepped
        let ws = words(n);
        let prev = '';
        for (let guard = 0; guard < 8 && ws.length > 1; guard++) {
            const w = ws[0];
            const lw = w.toLowerCase().replace(/,$/, '');
            const u = unitOf(lw);
            if (SIZE.test(lw) || (/^\d+(?:[.,/]\d+)?$/.test(lw) && ws[1] && (SIZE.test(`${lw}${ws[1].toLowerCase()}`) || unitOf(ws[1])))) {
                // "14 oz can coconut milk", "1-lb sweet potato"
                if (/^\d/.test(lw) && ws[1] && !SIZE.test(lw)) { note(`${w} ${ws[1]}`); ws = ws.slice(2); } else { note(w); ws = ws.slice(1); }
                if (ws[0] && /^(knob|piece)s?$/i.test(ws[0]) && ws.length > 1) ws = ws.slice(1)
            } else if (u && /^(oz|lb|g|kg|ml|l)$/.test(u) && /^(can|jar|package|block)$/.test(unitOf(ws[1] || '') || '')) {
                note(w) // "oz can coconut milk": counted in cans; the size is a note
                ws = ws.slice(1)
            } else if (u) {
                if (!unit || unit === u) unit = u; else note(w);
                ws = ws.slice(1);
                if (ws.length > 1 && /^of$/i.test(ws[0])) ws = ws.slice(1); // "can of sardines"
            } else if (AMOUNT.test(lw) || PREP.test(lw) || (PREP_AFTER.test(lw) && /ly$/.test(prev))) {
                note(prev && /ly$/.test(prev) ? `${prev} ${lw}` : lw);
                const alone = notes.indexOf(prev)
                if (prev && /ly$/.test(prev) && alone >= 0) notes.splice(alone, 1);
                ws = ws.slice(1);
            } else if (/^inch(es)?$/.test(lw)) {
                ws = ws.slice(ws[1] && /^(knob|piece)s?$/i.test(ws[1]) ? 2 : 1);
                note('inch piece');
            } else break;
            prev = lw;
        }
        n = ws.join(' ');
        // "apples, peel left on, chopped": what it is comes before the first comma
        const comma = n.indexOf(',');
        if (comma > 0 && AFTER_COMMA.test(n.slice(comma + 1).trim())) { note(n.slice(comma + 1)); n = n.slice(0, comma); }
        // "garlic cloves" → garlic, in cloves; "red pepper flakes or to your preference"
        n = n.replace(/\s+or\s+(?:to (?:taste|your (?:liking|preference))|more|less)\b.*$/i, (m) => { note(m); return ''; });
        const cloves = n.match(/^(garlic)\s+cloves?$/i);
        if (cloves) { n = cloves[1]; if (!unit) unit = 'clove'; }
        n = n.replace(/\s+/g, ' ').replace(/^[\s,;:.\-–—]+|[\s,;:.\-–—]+$/g, '').trim();
        if (!n) return ing; // nothing sensible left: leave it as it was
        const joined = notes.join('; ');
        if (n === ing.ingredient && unit === (ing.unit || '') && joined === (ing.notes || '')) return ing;
        const out = { ...ing, ingredient: n };
        if (unit) out.unit = unit;
        if (unit && !out.unitType) out.unitType = ({ tbsp: 'volume', tsp: 'volume', cup: 'volume', ml: 'volume', l: 'volume', oz: 'weight', lb: 'weight', g: 'weight', kg: 'weight' })[unit] || 'count';
        if (joined) out.notes = joined; else delete out.notes;
        return out;
    }

    // Every recipe's ingredients tidied; the same list back when nothing changed
    function tidyRecipes(list) {
        let changed = false;
        // Two recipes with the same id: the second gets the next free one, the same on every device
        const taken = new Set((list || []).map((r) => r && r.id));
        const seen = new Set();
        const out = (list || []).map((r) => {
            if (r && typeof r.id === 'number' && seen.has(r.id)) {
                let id = Math.floor(r.id) + 1;
                while (taken.has(id)) id++;
                taken.add(id);
                changed = true;
                r = { ...r, id };
            }
            if (r && r.id !== undefined) seen.add(r.id);
            if (!r || !Array.isArray(r.ingredients)) return r;
            const ings = r.ingredients.map(tidyIngredient);
            const same = ings.every((x, i) => x === r.ingredients[i]);
            const tidied = same ? r : { ...r, ingredients: ings };
            const fixed = fixes ? fixes.fixRecipe(tidied) : tidied; // lines that were read wrong (rc-fixes.js)
            if (fixed !== r) changed = true;
            return fixed;
        });
        return changed ? out : list;
    }

    // --- search ---

    // "Sweet Potatoes" → ["sweet", "potato"]: lower case, no accents, no simple plurals
    const fold = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    const single = (w) => (w.length > 4 && /ies$/.test(w) ? w.slice(0, -3) + 'y'
        : w.length > 4 && /(oes|ches|shes|xes)$/.test(w) ? w.slice(0, -2)
        : w.length > 3 && /s$/.test(w) && !/(ss|us|is)$/.test(w) ? w.slice(0, -1) : w);
    const terms = (s) => (fold(s).match(/[a-z0-9]+/g) || []).map(single);

    // One recipe's searchable places: its name and tags together (so "lentil soup" finds a
    // lentil recipe tagged soup), then each ingredient and the source on their own. Every
    // typed word has to be in one place: "sweet potato" isn't sweet corn plus Yukon gold potatoes.
    function recipePlaces(r, canon) {
        const name = new Set(terms(r.name))
        return {
            name,
            places: [
                new Set([...name, ...(r.tags || []).flatMap(terms)]),
                ...(r.ingredients || []).flatMap((i) => [i.ingredient, ...(i.orElse || [])]).map((n) => new Set([...terms(n), ...terms(canon ? canon(n) : '')])),
                new Set([...terms(r.sourceTitle), ...terms(r.contributor)]),
            ],
        }
    }
    // A typed word matches a word that is it, or starts with it while typing the last word ("sweet pot")
    const has = (set, t, last) => set.has(t) || (last && t.length >= 2 && [...set].some((w) => w.startsWith(t)))
    const all = (set, want) => want.every((t, i) => has(set, t, i === want.length - 1))

    // The recipes every typed word is found in, best first: the name, then an ingredient or the source, then the tags
    function searchRecipes(list, query, canon) {
        const want = terms(query)
        if (!want.length) return list
        const scored = []
        for (const r of list) {
            const { name, places } = recipePlaces(r, canon)
            // An ingredient beats a tag: a sweet potato recipe before one from the book Sweet Potato Soul
            const score = all(name, want) ? 3 : places.slice(1).some((p) => all(p, want)) ? 2 : all(places[0], want) ? 1 : 0
            if (score) scored.push([score, r])
        }
        return scored.sort((a, b) => b[0] - a[0]).map(([, r]) => r) // sort is stable: ties keep their order
    }

    // Ingredient suggestions for what's typed: one clean name each, most used first
    function suggestIngredients(list, query, canon, { limit = 4, skip = new Set() } = {}) {
        const want = terms(query);
        if (!want.length || !canon) return [];
        const counts = new Map();
        for (const r of list) {
            for (const name of new Set((r.ingredients || []).flatMap((i) => [i.ingredient, ...(i.orElse || [])]).map((n) => canon(n)).filter(Boolean))) counts.set(name, (counts.get(name) || 0) + 1);
        }
        const fits = [];
        for (const [name, count] of counts) {
            if (skip.has(name)) continue;
            const w = terms(name);
            if (!want.every((t, i) => w.some((x) => x === t || (i === want.length - 1 && x.startsWith(t))))) continue;
            const exact = w.join(' ') === want.join(' ') ? 2 : fold(name).startsWith(fold(query).trim()) ? 1 : 0;
            fits.push([exact, count, name]);
        }
        return fits.sort((a, b) => b[0] - a[0] || b[1] - a[1] || a[2].localeCompare(b[2])).slice(0, limit).map((f) => f[2]);
    }

    const api = { tidyIngredient, tidyRecipes, searchRecipes, suggestIngredients, terms };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else Object.assign(root, { rcTidyIngredient: tidyIngredient, rcTidyRecipes: tidyRecipes, rcSearchRecipes: searchRecipes, rcSuggestIngredients: suggestIngredients });
})(typeof window !== 'undefined' ? window : globalThis);
