// Recipe Consolidator: ingredients that were read wrong when recipes were first added
// (Julian's audit, Dec 25). Only these exact lines in these recipes change, in the starter
// recipes and in copies people already have; a line someone has edited stays as it is.
// Checked against the original page where it could be read. "2 tbsp" + "1/4 cup" is one total,
// with the amount as written in the note.
(function (root) {
    const TYPES = { cup: 'volume', cups: 'volume', tbsp: 'volume', tsp: 'volume', tablespoons: 'volume', teaspoons: 'volume', tablespoon: 'volume', teaspoon: 'volume', oz: 'weight', g: 'weight', lb: 'weight' };
    // One ingredient: amount, unit, name, note. No amount (null): shown without one
    const i = (quantity, unit, ingredient, notes) => {
        const out = { quantity: quantity ?? 1, unit: unit || null, unitType: TYPES[unit] || 'count', ingredient };
        if (notes) out.notes = notes;
        if (quantity == null) out.originalLine = ingredient;
        return out;
    };
    // recipe → { line as it is now (lower case): what it should be ([] = not an ingredient) }
    const FIXES = {
        'Lemon-Parsley Panko Crusted Salmon': {
            'panko 2 tablespoons minced fresh parsley 1 teaspoon grated lemon zest kosher salt and freshly ground black pepper 2 tablespoons good olive oil 4 salmon fillets': [
                i(2 / 3, 'cup', 'panko', 'Japanese dried bread flakes'), i(2, 'tablespoons', 'parsley', 'fresh, minced'), i(1, 'teaspoon', 'lemon zest', 'grated'),
                i(null, '', 'kosher salt and black pepper', 'freshly ground'), i(2, 'tablespoons', 'olive oil', 'good'), i(4, '', 'salmon fillets', '6 to 8 ounces each, skin on'),
                i(2, 'tablespoons', 'Dijon mustard'), i(2, 'tablespoons', 'vegetable oil'), i(null, '', 'lemon wedges', 'for serving')],
        },
        'Ina Garten’s Tiramisu': {
            'egg yolks': [i(6, '', 'egg yolks', 'extra-large, at room temperature'), i(0.25, 'cup', 'sugar'), i(0.5, 'cup', 'dark rum', 'good, divided'),
                i(1.5, 'cups', 'espresso', 'brewed, divided'), i(17, 'oz', 'mascarpone cheese', '16 to 17 ounces'), i(30, '', 'ladyfingers', 'Italian, or savoiardi'),
                i(null, '', 'bittersweet chocolate', 'shaved or grated'), i(null, '', 'confectioners’ sugar', 'optional')],
        },
        'Oat and Cranberry Breakfast Bars': { 'makes 12 servings': [] },
        'Roasted Vegetable White Bean Salad': { none: [] },
        'Cherry Chocolate Cheesecake': {
            'note can be swapped for 125g store bought cherry jam': [],
            'labneh made from 250g yoghurt or 3/4 cup store bought cream cheese': [{ ...i(null, '', 'labneh', 'made from 250g yoghurt'), orElse: ['3/4 cup cream cheese'] }],
        },
        'Vegan (or Not) Brown Butter Peach Cobbler': { 'but firm peaches': [i(1, 'pound', 'peaches', 'ripe but firm')] },
        'Red Kuri Fall Salad': { 'sized red kuri squash': [i(1, '', 'red kuri squash', 'medium, cut in half vertically, seeds removed')] },
        'Ginger Garlic Miso Tahini Sauce': { '/ ribboned carrot': [i(1, 'cup', 'carrot', 'grated or ribboned')], 'rice vinegar*': [i(1, 'tbsp', 'rice vinegar')] },
        'Green Goddess': { 'whole milk greek yogurt*': [i(1, 'cup', 'whole-milk Greek yogurt')] },
        'Jalapeño Cashew Cream Sauce': { 'ground back pepper': [i(null, '', 'black pepper', 'freshly ground')], 'raw cashews*': [i(0.75, 'cup', 'raw cashews')] },
        'Roast Chicken with Tomatoes': {
            'plus 4 tbsp. extra-virgin olive oil': [i(1 / 3 + 0.25, 'cup', 'extra-virgin olive oil', '⅓ cup plus 4 Tbsp., divided')],
            'skin-on': [i(2.5, 'lb', 'chicken thighs or drumsticks', 'skin-on, bone-in; one kind or both')],
        },
        'No-Bake Marbled Pumpkin Pie': {
            'plus 2 tablespoons maple syrup': [i(0.375, 'cup', 'maple syrup', '¼ cup plus 2 tablespoons')],
            'plus 2 tablespoons water': [i(0.375, 'cup', 'water', '¼ cup plus 2 tablespoons')],
            'plus 2 tablespoons melted and warm extra-virgin coconut oil': [i(0.625, 'cup', 'extra-virgin coconut oil', '½ cup plus 2 tablespoons, melted and warm')],
        },
        'Blueberry Lemon Yogurt Cake': {
            'plus 1 tablespoon granulated sugar': [i(1.0625, 'cup', 'granulated sugar', '1 cup plus 1 tablespoon')],
            'plus 1 tablespoon all-purpose flour': [i(1.5625, 'cups', 'all-purpose flour', '1½ cups plus 1 tablespoon')],
            'or 2 large lemons': [i(3, '', 'lemons', 'small, or 2 large')],
        },
        'Japchae (Stir-fried Noodles and Vegetables 잡채)': {
            'plus 1 teaspoon toasted sesame seeds': [i(4, 'teaspoons', 'toasted sesame seeds', '1 tablespoon plus 1 teaspoon')],
            'to 1 teaspoon ground black pepper': [i(1, 'teaspoon', 'ground black pepper', '½ to 1 teaspoon')],
            'or 8 dried wood ear mushrooms': [i(8, '', 'dried wood ear mushrooms', '7 or 8')],
            'a pinch of kosher salt': [i(1, 'pinch', 'kosher salt')],
        },
        Horchata: { 'to ½ cup sugar': [i(0.5, 'cup', 'sugar', '¼ to ½ cup')] },
        Kimchi: { 'to 8 green onions': [i(8, '', 'green onions', '7 to 8, chopped')] },
        'Saffron Asparagus Kitchari': { 'to 4 curry leaves': [i(4, '', 'curry leaves', '3 to 4')] },
        'Red Wine Velvet Cake with Mascarpone Frosting': {
            'sp bicarbonate of soda': [i(0.5, 'tsp', 'bicarbonate of soda')], 'sp ground cinnamon': [i(0.75, 'tsp', 'ground cinnamon')],
            'sp table salt': [i(0.75, 'tsp', 'table salt')], 'sp vanilla extract': [i(0.25, 'tsp', 'vanilla extract')],
        },
        'Cucumber, Watermelon, and Feta Salad': {
            'some chopped parsley and mint': [i(null, '', 'parsley', 'some, chopped'), i(null, '', 'mint', 'some, chopped')],
            'olive oil and red-wine vinegar': [i(null, '', 'olive oil'), i(null, '', 'red wine vinegar')],
        },
        'Thai Chicken Zoodle Salad': { 'unsalted roasted peanuts and lime wedges': [i(null, '', 'unsalted roasted peanuts', 'chopped'), i(null, '', 'lime wedges')] },
        'Chicken Paprikash': { 'parsley and green onions': [i(null, '', 'parsley', 'fresh, for serving'), i(null, '', 'green onions', 'for serving')] },
        Hummus: {
            'extra virgin olive oil, parsley, chopped kalamata olives, for garnish': [i(null, '', 'extra-virgin olive oil', 'for garnish'), i(null, '', 'parsley', 'fresh, for garnish'), i(null, '', 'kalamata olives', 'chopped, for garnish')],
        },
        'Savory Chickpea Pancake': {
            'for serving: salsa, avocado, hummus, cashew cream': ['salsa', 'avocado', 'hummus', 'cashew cream'].map((n) => i(null, '', n, 'for serving, optional')),
        },
        'Korean Drug “Mayak” Eggs': {
            'each salt and white vinegar': [i(1, 'tbsp', 'salt', 'for boiling the eggs'), i(1, 'tbsp', 'white vinegar', 'for boiling the eggs')],
            'green onions, seaweed flakes, and/or sesame oil': ['green onions', 'seaweed flakes', 'sesame oil'].map((n) => i(null, '', n, 'for garnish, optional')),
        },
        "Rise n' Shine Smoothie Bowl": {
            'chia seeds, goji berries, fresh berries, shredded coconut': ['chia seeds', 'goji berries', 'fresh berries', 'shredded coconut'].map((n) => i(null, '', n, 'topping')),
        },
        'Everyday Overnight Oats': { 'drizzle of nut butter or almond butter caramel': [i(null, '', 'nut butter or Almond Butter Caramel', 'a drizzle; page 45')] },
        'Lactation Cookies #2': { 'egg plus 1 large egg yolk': [i(1, '', 'egg', 'large'), i(1, '', 'egg yolk', 'large')] },
        'Lactation Cookies #3': {
            'sticks butter': [i(20, 'tablespoons', 'butter', '2½ sticks (270g), softened to room temperature')],
            'for garnish: flaky sea salt': [i(null, '', 'flaky sea salt', 'for garnish, optional')],
        },
        Shakshuka: { 'cayenne, or': [i(0.125, 'teaspoon', 'cayenne', 'ground, or to taste')] },
        'Tom Yum Soup': { 'chunk galangal': [i(20, 'g', 'galangal', 'thinly sliced')], "bird's eye chillies, pounded or blitzed": [i(4, '', "bird's eye chillies", 'pounded or blitzed, optional')] },
        'Texan-Style Vegan Chili': { 'splash vegetable broth': [i(null, '', 'vegetable broth', 'a splash, for sautéing')] },
        'Carrot Turmeric Ginger Soup': { 'thumbs fresh ginger': [i(3, 'piece', 'ginger', 'fresh, about 1 inch each')] },
        'Vegan Chickpea “Tuna” Salad': { 'ribs celery': [i(2, 'stalk', 'celery', 'finely diced')] },
        'Vegetarian Italian Wedding Soup': { 'ribs celery': [i(2, 'stalk', 'celery', 'chopped')] },
        'Roasted Strawberry Miso Ice Cream': { 'a few turns of black pepper': [i(null, '', 'black pepper', 'a few turns')] },
        'Strawberry and Matcha Tiramisu': { 'pack lady fingers': [i(1, 'package', 'ladyfingers', 'about 7 ounces, 24 cookies')] },
        'Pad Kee Mao Sauce': { 'a dash black or dark soy sauce': [i(1, 'dash', 'black soy sauce or dark soy sauce', 'optional')] },
        'Spicy Coconut Corn Chowder': { 'ears yellow or bicolor corn': [i(5, '', 'ears of corn', 'yellow or bicolor; or 5 cups frozen corn kernels')] },
        'Thai Tuna Laab': { 'limes, juice': [i(2, '', 'limes', 'juiced')] },
        'Ginger Lemon Switchel (Laborade)': { 'drops trace mineral drops': [i(3, '', 'trace mineral drops', '3 drops')], 'drops bach rescue remedy': [i(3, '', 'Bach Rescue Remedy', '3 drops, optional')] },
        // The dates were only a note, so they had no amount of their own (Julian, Dec 27)
        'Raw Green Buckwheat Bowl': { 'maple syrup': [{ ...i(2, 'tablespoons', 'maple syrup', 'optional'), originalLine: '1-2 tablespoons maple syrup or 2-3 soft Medjool dates', orElse: ['2-3 soft Medjool dates'] }] },
    };
    // Something to know about a recipe that couldn't be put right, or was taken out of the list above
    const NOTES = {
        'Frozen Lime Meringue Pie': 'Needs checking: the amounts are missing. The website it came from doesn\'t show them either, so they have to come from the book.',
        'Cherry Chocolate Cheesecake': 'The cherry layer can be swapped for 125g store-bought cherry jam.',
    };
    // These are real lines: only while the rest is still stuck in their note
    const ONLY_WITH = { 'Ina Garten’s Tiramisu': 'mascarpone', 'Raw Green Buckwheat Bowl': 'Medjool' };
    const key = (s) => String(s || '').trim().toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"');
    const byRecipe = new Map(Object.entries(FIXES).map(([name, lines]) => [key(name), new Map(Object.entries(lines).map(([l, to]) => [key(l), to]))]));
    const notes = new Map(Object.entries(NOTES).map(([n, t]) => [key(n), t]));

    // The same recipe back when there's nothing to fix
    function fixRecipe(r) {
        if (!r || !Array.isArray(r.ingredients)) return r;
        const lines = byRecipe.get(key(r.name));
        const note = notes.get(key(r.name));
        let out = r;
        const wrong = (x) => lines.has(key(x && x.ingredient))
            && (!ONLY_WITH[r.name] || String(x.notes || '').includes(ONLY_WITH[r.name]));
        if (lines && r.ingredients.some(wrong)) {
            out = { ...out, ingredients: r.ingredients.flatMap((x) => (wrong(x) ? lines.get(key(x.ingredient)).map((n) => ({ ...n })) : [x])) };
            if (key(r.name).startsWith('oat and cranberry') && !r.servings) out.servings = '12';
        }
        if (note && r.contributor && !String(r.about || '').includes(note)) out = { ...out, about: [note, r.about].filter(Boolean).join('\n\n') };
        return out;
    }
    const api = { fixRecipe, FIXES };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    else root.rcFixes = api;
})(typeof window !== 'undefined' ? window : globalThis);
