// Recipe Consolidator: which ingredients are the same thing on the shopping list
// (Julian's audit, Dec 25). Recipes keep their own wording; only the list uses this.
//
// shopItems(ing): the ingredient as it's bought, usually one, two for "salt and pepper".
// keyOf(name): the same for the same thing ("scallions", "green onion").
// kindOf(name): what's left without the kind ("gluten-free rolled oats" → "rolled oat"), so the
//   list can offer to buy one kind for everything. Kinds are never combined without asking.
(function (root) {
    const SAME = {
        'green onions': ['scallion'],
        'flax seeds': ['flaxseed', 'whole flax seed', 'whole flaxseed'],
        'rolled oats': ['old-fashioned rolled oat', 'old fashioned rolled oat', 'old-fashioned oat', 'old fashioned oat', 'whole rolled oat', 'oat', 'oatmeal'],
        'gluten-free rolled oats': ['gluten-free old-fashioned rolled oat', 'gluten-free oat'],
        'vanilla extract': ['pure vanilla extract'],
        'almond extract': ['pure almond extract'],
        'red pepper flakes': ['red-pepper flake', 'chili flake', 'chili pepper flake', 'chilli flake'],
        'hemp hearts': ['hemp seed'],
        'powdered sugar': ['icing sugar', 'confectioners\' sugar', 'confectioner\'s sugar'],
        feta: ['feta cheese'], mascarpone: ['mascarpone cheese'],
        celery: ['celery stalk', 'rib celery', 'ribs celery'],
        'cayenne pepper': ['cayenne'], jalapeños: ['jalapeno pepper'],
        'nutritional yeast': ['nutritional yeast flake'], 'brewer’s yeast': ['brewers yeast'], 'bay leaves': ['bay leaf'],
        chickpeas: ['chick pea', 'cooked chickpea', 'canned chickpea', 'cooked or canned chickpea', 'garbanzo bean'],
        basil: ['basil leaf'], cilantro: ['cilantro leaf', 'coriander leaf', 'cilantro leaves and tender stem'], mint: ['mint leaf'], thyme: ['thyme leaf'], tarragon: ['tarragon leaf'],
        parsley: ['parsley leaf', 'flat-leaf parsley', 'italian parsley', 'curly leaf parsley'], dill: ['dill frond'], sage: ['sage leaf'], rosemary: ['rosemary leaf', 'rosemary sprig'],
        onions: ['yellow onion', 'white onion'], garlic: ['garlic clove'],
        salt: ['table salt', 'kosher salt'], 'sea salt': ['fine sea salt', 'fine grain sea salt', 'flaky sea salt', 'mineral sea salt'],
        sugar: ['granulated sugar', 'white sugar'], 'all-purpose flour': ['flour', 'all purpose flour', 'plain flour', 'ap flour', 'white flour'],
        'vegetable oil': ['oil', 'cooking oil', 'canola oil'], 'neutral oil': ['another neutral oil', 'other neutral oil'],
        'black pepper': ['pepper', 'ground pepper', 'ground black pepper', 'cracked black pepper', 'freshly ground pepper'],
        turmeric: ['ground turmeric'], cumin: ['ground cumin'], cinnamon: ['ground cinnamon'], nutmeg: ['ground nutmeg'], allspice: ['ground allspice'], 'fennel seeds': ['fennel seed'],
        'full-fat coconut milk': ['unsweetened full-fat canned coconut milk'],
        'cocoa powder': ['unsweetened cocoa powder'], 'baking soda': ['bicarbonate of soda'], 'saffron': ['saffron thread'], ladyfingers: ['lady finger'],
        'bread crumbs': ['breadcrumb'], 'pumpkin seeds': ['pepita'], 'heavy cream': ['heavy whipping cream'], 'frozen peas': ['frozen green pea'],
        'red bell peppers': ['red pepper'], 'maple syrup': ['pure maple syrup'], coconut: ['shredded coconut'], 'vegetable broth': ['vegetable stock'], 'chicken broth': ['chicken stock'],
        'English cucumbers': ['seedless cucumber'], 'Dijon mustard': ['smooth dijon mustard'], 'black peppercorns': ['black peppercorn'],
    };
    const fold = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[‘’`]/g, "'").replace(/[‐‑–]/g, '-');
    const single = (w) => (/leaves$/.test(w) ? w.replace(/leaves$/, 'leaf') : w.length > 4 && /ies$/.test(w) ? w.slice(0, -3) + 'y'
        : w.length > 4 && /(oes|ches|shes|xes|sses)$/.test(w) ? w.slice(0, -2) : w.length > 3 && /s$/.test(w) && !/(ss|us|is)$/.test(w) ? w.slice(0, -1) : w);
    // How it's cut or how much of it, never what it is
    const PREP = /^(?:a|some|finely|roughly|coarsely|thinly|freshly|loosely|lightly|packed|chopped|diced|minced|sliced|grated|torn|crumbled|quartered|cubed|julienned|melted|warm|mashed|ripe|very|softened|fresh|pitted|shelled|de-stemmed)\s+/i;
    const TAIL = /\s+(?:for (?:serving|garnish|dusting|frying|searing|sprinkling|baking|sauteing|the .*)\b.*|to serve|to taste|slices|as needed)$/i;

    function clean(name) {
        let n = String(name || '').replace(/\([^)]*\)/g, ' ').replace(/[*()]/g, ' ').replace(/\s+/g, ' ').trim();
        // "honey, warmed"; but "unsweetened, full-fat canned coconut milk" starts with its kind
        const comma = n.indexOf(',');
        if (comma > 0) n = /^(?:un)?(?:sweetened|salted|ripe)$/i.test(n.slice(0, comma).trim()) ? n.replace(',', '') : n.slice(0, comma);
        n = n.replace(TAIL, '');
        for (let i = 0; i < 5 && PREP.test(n) && n.split(' ').length > 1; i++) n = n.replace(PREP, '');
        return n.trim() || String(name || '').trim();
    }
    const plainKey = (name) => { const ws = fold(clean(name)).replace(/^extra virgin/, 'extra-virgin').replace(/\blow sodium\b/, 'low-sodium').split(' ').filter(Boolean); if (ws.length) ws.push(single(ws.pop())); return ws.join(' '); };
    const canon = new Map();
    for (const [to, from] of Object.entries(SAME)) for (const f of [to, ...from]) canon.set(plainKey(f), to);
    const keyOf = (name) => plainKey(canon.get(plainKey(name)) || name);

    // Dried or ground isn't the fresh one
    const LEAFY = new Set(['basil', 'oregano', 'thyme', 'dill', 'parsley', 'rosemary', 'tarragon', 'mint', 'sage', 'chives']);
    const SPOON = /^(?:tsp|teaspoons?|tbsp|tablespoons?|pinch|dash)\.?$/i;
    function dried(ing, key) {
        const said = `${ing.notes || ''} ${ing.preparation || ''} ${ing.originalLine || ''}`.split(/\bor\b/)[0];
        const dry = /\b(?:dried|ground)\b/i.test(said) || /^(?:dried|ground)\b/i.test(ing.ingredient);
        const fresh = /\b(?:fresh|chopped|minced|grated|sliced|peeled|leaves|smashed|knob|inch)\b/i.test(`${ing.notes || ''} ${ing.preparation || ''} ${ing.ingredient}`);
        const small = SPOON.test(ing.unit || '') && /^(?:t|p|d)/i.test(ing.unit);
        if (LEAFY.has(key)) return dry || (small && /^(?:tsp|teaspoon)/i.test(ing.unit) && !fresh && /oregano|thyme/.test(key)) ? `dried ${key}` : null;
        if (key === 'ginger') return dry || (/^(?:tsp|teaspoon)/i.test(ing.unit || '') && !fresh && ing.quantity <= 0.5) ? 'ground ginger' : null;
        if (key === 'chickpea' || key === 'cranberry') return /\bdried\b/i.test(said) ? `dried ${key === 'chickpea' ? 'chickpeas' : 'cranberries'}` : null;
        if (key === 'coriander' || key === 'ground coriander') return SPOON.test(ing.unit || '') ? 'ground coriander' : null;
        if (key === 'clove' || key === 'whole clove') return dry || /^t/i.test(ing.unit || '') ? 'ground cloves' : 'whole cloves';
        return null;
    }

    function shopItems(ing) {
        const n = String(ing.ingredient || '');
        const both = n.match(/^(.*\bsalt)\s*(?:,|and|&)\s*(?:and\s+)?((?:freshly\s+)?(?:ground\s+|cracked\s+)?(?:black\s+)?pepper)$/i);
        if (both) return [both[1], 'black pepper'].flatMap((ingredient) => shopItems({ ...ing, ingredient }));
        const key = plainKey(n);
        const herb = plainKey(canon.get(key) || n).replace(/^(?:dried|ground) /, '');
        const name = dried(ing, herb) || canon.get(key) || clean(n);
        return [name === n ? ing : { ...ing, ingredient: name }];
    }

    // --- kinds of the same thing ---
    const KINDS = /^(?:gluten-free|vegan|dairy-free|plant-based|low-sodium|low fodmap|unsweetened|full-fat|lite|light|dark|toasted|roasted|raw|organic|creamy|crunchy|smooth|grainy|natural|refined|virgin|extra-virgin|plain|whole-milk|whole|unsalted|salted|sea|blanched|paleo|canned|low-fat|reduced-fat)\s+/;
    const DIET = /\b(?:gluten-free|vegan|dairy-free|plant-based|low-sodium|low fodmap|unsweetened|paleo)\b/g;
    function kindOf(name) {
        let k = keyOf(name);
        for (let i = 0; i < 5 && KINDS.test(k) && k.split(' ').length > 1; i++) k = k.replace(KINDS, '');
        if (k === 'neutral oil') return keyOf('vegetable oil'); // vegetable oil is one, so it can be offered
        return /^(?:chocolate|clove|wheat flour|chicken|sesame seed|red (?:bell )?pepper|red bell pepper)$/.test(k) ? keyOf(name) : keyOf(k);
    }
    // What a kind promises that another doesn't: missing("gluten-free rolled oats", "rolled oats") → ["gluten-free"]
    const missing = (asked, bought) => (fold(asked).match(DIET) || []).filter((d) => !fold(bought).includes(d));

    const api = { shopItems, keyOf, kindOf, missing };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.rcNames = api;
})(typeof window !== 'undefined' ? window : globalThis);
