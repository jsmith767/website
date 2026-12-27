// Recipe Consolidator: reading ingredient lines better (Julian, Dec 25), loaded after rc-extras.js.
//
// 1. "or": "1 cup blueberries or raspberries" is one ingredient with a choice. The first
//    is ing.ingredient (what the shopping list uses); the others are in ing.orElse.
//    The check-before-saving table lets the person tap the one they'd usually buy.
// 2. How it's prepared goes to the notes, wherever it's written: "toasted, chopped
//    walnuts", "kale stems removed", "squash peeled and cut into cubes". A line of
//    several foods with no amount ("chia seeds, goji berries, coconut") is several
//    ingredients, and a whole step in the list ("Soak the cashews overnight") goes
//    to Preparation.
// 3. A recipe that calls for another one ("Almond Butter Caramel (page 45)") links to
//    it if it's in the library, worked out when it's shown, so it also works for one
//    added later. If not, it names the book and page.
//
// The first half is plain functions, also loaded by node for tests.
(function (root) {
    // How a thing is, before or after its name. Only moved when it's clearly not part of the name.
    const DONE = 'peeled|chopped|diced|sliced|minced|drained|rinsed|trimmed|stemmed|cubed|halved|quartered|removed|discarded|torn|melted|softened|crumbled|beaten|grated|shredded|mashed|crushed|juiced|zested|scraped|cut|cored|seeded|deseeded|pitted|toasted|roasted|soaked|thawed|divided|sifted|packed|squeezed|separated|washed|patted|julienned|cooked|steamed|blanched|husked|shelled|smashed|bruised|warmed|chilled|whisked|pressed|strained|scrubbed|broken|snipped|shaved|spiralized';
    const STATE = `${DONE}|fresh|frozen|canned|tinned|dried|raw|ripe|large|small|medium|optional|warm|cold|hot`;
    const ADVERB = 'finely|roughly|coarsely|thinly|thickly|lightly|well|very|freshly|loosely|firmly|gently|then|not';
    const done = new RegExp(`^(?:${DONE})$`, 'i');
    const state = new RegExp(`^(?:${STATE})$`, 'i');
    const adverb = new RegExp(`^(?:${ADVERB})$`, 'i');
    const HOW = /^(?:into|in|on|to|with|for|at|from|off|lengthwise|crosswise|thinly|thickly|finely|roughly|coarsely|overnight|if|until|through|plus|well|about|very|as|by|over|under|but|then)$/i;
    // "stems removed", "seeds scraped", "ends trimmed"
    const PART = /^(?:stems?|seeds?|skins?|cores?|pits?|ends?|leaves|peels?|rinds?|ribs?|tops?|bones?|fat|shells?|membranes?|tough|white|green|parts?|thick|only)$/i;
    // After a comma, these are always about the food before it
    const NOTE = /^(?:or (?:to|more|less|as|so)\b|plus\b|to taste|at room|room temp|for\b|if\b|such as\b|about\b|preferably\b|ideally\b|as needed|optional|with\b|without\b|see\b|skin|peel|bones?\b|more\b|depending\b|like\b|homemade|store-bought|any\b|your\b|in\b|on\b|at\b|until\b|not\b|well\b|very\b|fresh or|each\b|per\b|total\b|page\b|p\.)/i;
    const NOUN = /\b(?:oils?|milks?|vinegars?|flours?|sugars?|onions?|stocks?|broths?|seeds?|nuts?|butters?|beans?|lentils?|rice|salts?|peppers?|lettuces?|cabbages?|potatoe?s?|wines?|cheeses?|syrups?|juices?|zests?|noodles?|breads?|yogh?urts?|apples?|chil(?:i|e|ies|es)|mustards?|olives?|squash|grapes?|quinoa|miso|tea|wedges|extracts?|powders?)$/i;
    // One word that needs the noun after the "or": "red or yellow onion", "olive or avocado oil"
    const KIND = /^(?:red|yellow|white|green|black|brown|purple|orange|sweet|dark|light|golden|olive|avocado|canola|sunflower|safflower|grapeseed|sesame|peanut|almond|cashew|oat|soy|rice|coconut|hazelnut|walnut|flax|chia|hemp|pumpkin|poppy|lemon|lime|apple|cider|balsamic|sherry|chicken|vegetable|veggie|beef|mushroom|maple|agave|kidney|pinto|navy|cannellini|wheat|spelt|kosher|sea|table|napa|savoy|russet|smoked|hot|cherry|yukon|basmati|jasmine|dijon|yellow|vanilla|dairy|vegan|plain|wild)$/i;
    const NUM = '(?:\\d+\\/\\d+|\\d+(?:\\.\\d+)?(?:\\s+\\d+\\/\\d+)?(?!\\s*[½¼¾⅓⅔⅛⅜⅝⅞\\/])|\\d*\\s*[½¼¾⅓⅔⅛⅜⅝⅞])';
    const LEAD = new RegExp(`^(${NUM}(?:\\s*(?:-|–|to)\\s*${NUM})?)\\s*(.*)$`, 'i');
    const UNIT = /^(?:cups?|c\.?|tbsps?\.?|tbs\.?|tablespoons?|tsps?\.?|teaspoons?|oz\.?|ounces?|lbs?\.?|pounds?|g|grams?|kg|ml|l|liters?|cans?|jars?|cloves?|bunch(?:es)?|heads?|sprigs?|stalks?|slices?|pinch(?:es)?|dash(?:es)?|handfuls?|packages?|pkgs?|blocks?|pieces?|sticks?|bags?|box(?:es)?)$/i;
    // "a drizzle of nut butter": an amount no one measures
    const LOOSE = /^(?:an?\s+)?(drizzle|splash|sprinkle|sprinkling|dollop|swirl|squeeze|dusting|knob|scoop)\s+of\s+/i;
    const FOR = /\s+(for\s+(?:the\b|serving|garnish|greasing|frying|dusting|sprinkling|rolling|topping|drizzling|brushing|cooking|coating).*)$/i;
    const PAGE = /(?:\bsee\s+|\brecipe\s+(?:on\s+|is\s+on\s+)?|\bon\s+)?(?:pages?|pg\.?|pp?\.)\s*(\d{1,4})\b/i;

    const words = (s) => String(s || '').trim().split(/\s+/).filter(Boolean);
    const bare = (w) => w.replace(/[^a-z-]/gi, '');
    const clean = (s) => String(s || '').replace(/^[\s,;]+|[\s,;]+$/g, '').replace(/\s+/g, ' ');

    // Is this all about how it's prepared? "peeled and cut into cubes" yes, "crushed tomatoes" no
    function allPrep(ws) {
        let i = 0;
        let any = false;
        while (i < ws.length) {
            const w = bare(ws[i]);
            if (/^(?:and|or|&)$/i.test(w) || w === '' || adverb.test(w)) { i++; continue; }
            if (PART.test(w)) { let j = i + 1; while (j < ws.length && PART.test(bare(ws[j]))) j++; if (j < ws.length && done.test(bare(ws[j]))) { i = j; continue; } return false; }
            if (!done.test(w)) return false;
            any = true;
            i++;
            if (i < ws.length && HOW.test(bare(ws[i]))) return true; // "cut into 1-inch cubes"
        }
        return any;
    }

    // "Drained", "Peeled", "stems removed" at the end of a name with no comma
    function splitTail(name) {
        const ws = words(name);
        for (let i = 1; i < ws.length; i++) {
            if (!allPrep(ws.slice(i))) continue;
            if (/^(?:and|or|&)$/i.test(ws[i])) continue;
            if (ws.slice(0, i).every((w) => state.test(bare(w)) || adverb.test(bare(w)) || /^(?:and|or|&)$/i.test(w))) return null;
            return [ws.slice(0, i).join(' '), ws.slice(i).join(' ')];
        }
        return null;
    }

    // "cooked or canned chickpeas", "fresh or frozen berries": states joined by or/and, in front
    function splitHead(name) {
        const m = name.match(new RegExp(`^((?:(?:${ADVERB})\\s+)*(?:${STATE})(?:\\s+(?:or|and|&)\\s+(?:(?:${ADVERB})\\s+)*(?:${STATE}))+)\\s+(.+)$`, 'i'));
        return m && !/^(?:or|and|&)\b/i.test(m[2]) ? [m[2], m[1]] : null;
    }

    // Commas and " or " outside brackets
    function splitTop(s, re) {
        const out = [];
        let depth = 0;
        let from = 0;
        for (let i = 0; i < s.length; i++) {
            if (s[i] === '(') depth++;
            else if (s[i] === ')') depth = Math.max(0, depth - 1);
            else if (!depth) {
                const m = s.slice(i).match(re);
                if (m) { out.push(s.slice(from, i)); i += m[0].length - 1; from = i + 1; }
            }
        }
        out.push(s.slice(from));
        return out.map(clean);
    }

    // The choices in a name: ["red onion", "yellow onion"], or just the name
    function options(name) {
        const parts = splitTop(String(name || ''), /^\s+(?:and\/or|or)\s+(?!to\b|more\b|less\b|so\b|as\b)/i)
            .flatMap((p, i, all) => (all.length > 1 && i < all.length - 1 ? splitTop(p, /^,\s*/) : [p])).filter(Boolean);
        if (parts.length < 2) return [clean(name)];
        if (parts.some((p) => words(p).every((w) => state.test(bare(w)) || adverb.test(bare(w))))) return [clean(name)];
        if (parts.slice(1).some((p) => /^[a-z]+ed$/i.test(p))) return [clean(name)]; // "chillies, pounded or blitzed"
        const last = parts[parts.length - 1];
        const lw = words(last);
        // "yellow or white miso paste", "cherry or grape tomatoes": the first is short for the whole name
        const KINDS = /(?:^|\s)(?:red|yellow|white|black|brown|green|dark|light|sweet|hot|mild|heirloom|cherry|beluga)$/i;
        if (lw.length > 1) for (let i = 0; i < parts.length - 1; i++) if (KINDS.test(parts[i])) parts[i] += ' ' + (/beluga$/i.test(parts[i]) ? lw[lw.length - 1] : lw.slice(1).join(' '));
        if (lw.length > 1 && NOUN.test(last)) {
            for (let i = 0; i < parts.length - 1; i++) if (KIND.test(parts[i].replace(/^(?:ground|fresh|dried|frozen|raw|toasted|unsweetened|organic)\s+/i, ''))) parts[i] += ' ' + lw[lw.length - 1];
        }
        return parts;
    }

    // --- a choice's own amount: "1-2 tbsp maple syrup or 2-3 dates" (Julian, Dec 26) ---
    const COUNTED = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
    const isUnit = (w) => UNIT.test(w || '');
    // "half a cup butter" → "1/2 cup butter", "one 28-ounce can tomatoes" → "1 (28-ounce) can tomatoes"
    function numbered(raw) {
        let s = clean(raw);
        const half = s.match(/^(?:an?\s+)?half\s+(?:an?\s+|of\s+an?\s+)?(\S+)/i);
        if (half && isUnit(half[1])) s = '1/2 ' + s.slice(half[0].length - half[1].length);
        const w = s.match(/^([a-z]+)\s+(\S+)/i);
        if (w) {
            const n = COUNTED.indexOf(w[1].toLowerCase());
            if (n > 0) s = n + s.slice(w[1].length).replace(/^\s+and\s+a\s+half\b/i, ' 1/2');
            else if (/^an?$/i.test(w[1]) && isUnit(w[2])) s = '1' + s.slice(w[1].length);
        }
        return s.replace(/^(\d+)\s+(\d+(?:\.\d+)?[- ](?:ounces?|oz|grams?|g|ml|lbs?|pounds?))\.?\s+(?=(?:cans?|jars?|packages?|pkgs?|blocks?|bags?|box(?:es)?)\b)/i, '$1 ($2) ');
    }
    const FRACTION = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875 };
    const number = (t) => { let n = 0; for (const p of String(t).replace(/([½¼¾⅓⅔⅛⅜⅝⅞])/g, ' $1').trim().split(/\s+/)) { const [a, b] = p.split('/').map(Number); n += FRACTION[p] ?? (b ? a / b : a); } return n; };
    // → { from, to, unit, size, name }, or null when it has no amount and goes by the first one's.
    //   "a splash of vinegar" has one no one measures: { loose: 'splash', name }
    function amountOf(option) {
        const loose = clean(option).match(LOOSE);
        if (loose) return { loose: loose[1].toLowerCase(), name: clean(option).slice(loose[0].length) };
        const lead = numbered(option).match(LEAD);
        if (!lead || !lead[2]) return null;
        const [from, to = from] = lead[1].split(/\s*(?:-|–|to)\s*/i).map(number);
        let rest = lead[2];
        const size = rest.match(/^\([^()]*\)\s*/);
        if (size) rest = rest.slice(size[0].length);
        const ws = words(rest);
        const unit = ws.length > 1 && isUnit(ws[0]) ? ws.shift() : '';
        return { from, to, unit, size: size ? size[0].trim() : '', name: ws.join(' ').replace(/^of\s+/i, '') };
    }
    const isState = (w) => state.test(bare(w)) || adverb.test(bare(w));
    // "1 tsp dried" after "fresh thyme" is dried thyme
    function wholeOption(option, first) {
        const own = amountOf(option);
        if (!own || !own.name || !words(own.name).every(isState)) return option;
        const noun = words(first);
        while (noun.length > 1 && isState(noun[0])) noun.shift();
        return `${option} ${noun.join(' ')}`;
    }

    // One line → [{ line, orElse }], where line is "amount name — notes" for the page's own parser
    function readLine(raw) {
        let s = clean(raw);
        if (!s) return [];
        const notes = [];
        const note = (t) => { const c = clean(t); if (c && !notes.some((n) => n.toLowerCase() === c.toLowerCase())) notes.push(c); };
        const dash = s.match(/^(.*?\S)\s+—\s+(.*)$/); // already "name — notes", from Edit
        let after = '';
        if (dash) { s = dash[1]; after = dash[2]; }
        s = s.replace(new RegExp(`^(${NUM})\\s+or\\s+(${NUM})\\s+`, 'i'), '$1-$2 '); // "2 or 3 carrots"
        if (/^\d.*\+/.test(s)) return [{ line: raw, orElse: [] }]; // "1 cup + 2 tbsp flour": the page's parser adds those up

        // "(or tamari)" is a choice; "(page 45)" and the rest are notes, sizes stay for the parser
        const extra = [];
        s = s.replace(/\(([^()]*)\)/g, (all, inner, at) => {
            const or = inner.match(/^or\s+(?!to\b|more\b|less\b|as\b|so\b)(.+)$/i);
            if (or) { extra.push(clean(or[1])); return ' '; }
            if (PAGE.test(inner) || at > 0 && !/^\s*\d/.test(inner)) { note(inner); return ' '; }
            return all;
        }).replace(/\s+,/g, ',');

        let amount = '';
        const lead = s.match(LEAD);
        if (lead && lead[2]) { amount = lead[1]; s = lead[2]; }
        const ws = words(s);
        const sized = s.match(/^\([^()]*\)\s*\S+\s+/); // "(15-ounce) can "
        if (sized && amount) { amount += ' ' + sized[0].trim(); s = s.slice(sized[0].length); }
        else {
            if (amount && ws.length > 2 && /^(?:heaping|heaped|scant|level|generous|rounded)$/i.test(ws[0]) && UNIT.test(ws[1])) { note(ws.shift()); }
            if (amount && ws.length > 1 && UNIT.test(ws[0])) amount += ' ' + ws.shift();
            s = ws.join(' ');
            const size = s.match(/^\([^()]*\)\s*/); // "1 can (15 ounces) chickpeas"
            if (size && amount) { amount += ' ' + size[0].trim(); s = s.slice(size[0].length); }
        }
        if (amount) s = s.replace(/^of\s+/i, '');
        // "1 batch Pie Crust": another recipe, not a unit
        const batch = s.match(/^(batch(?:es)?|recipes?|portions?|servings?)\s+(?:of\s+)?(?=\S)/i);
        if (amount && batch) { note(batch[1].toLowerCase()); s = s.slice(batch[0].length); }
        const loose = s.match(LOOSE);
        if (loose && !amount) { note(loose[1].toLowerCase()); s = s.slice(loose[0].length); }

        // "1 cup fresh or 1/2 cup dried cranberries": both are cranberries
        const each = s.match(new RegExp(`^((?:(?:${ADVERB}|${STATE})\\s+)+)or\\s+(?=${NUM})(.+)$`, 'i'));
        const second = each && amountOf(each[2].split(',')[0]);
        if (second && second.name) {
            const noun = words(second.name);
            while (noun.length > 1 && isState(noun[0])) noun.shift();
            if (!isState(noun[0])) s = `${each[1].trim()} ${noun.join(' ')} or ${each[2]}`;
        }

        // Commas: the food is the first part that isn't only how it's prepared
        const segs = splitTop(s, /^,\s*/).filter(Boolean);
        let name = '';
        const rest = [];
        const alternatives = [];
        while (segs.length) {
            const seg = segs.shift();
            const or = seg.match(/^or\s+(?!to\b|more\b|less\b|as\b|so\b)(.+)$/i);
            if (!name) {
                const all = words(seg).every((w) => state.test(bare(w)) || adverb.test(bare(w)) || /^(?:and|or|&)$/i.test(w));
                if (all && segs.length) { note(seg); continue; }
                name = seg;
                // "cooked, drained chickpeas": the rest of the list of how it's prepared
                if (notes.length && segs.length === 0) { const w = words(name); while (w.length > 1 && (done.test(bare(w[0])) || adverb.test(bare(w[0])) || /^and$/i.test(w[0]))) { const x = w.shift(); if (!/^and$/i.test(x)) note(x); } name = w.join(' '); }
            } else if (or && !allPrep(words(or[1]))) {
                alternatives.push(clean(or[1]));
            } else rest.push(seg);
        }
        const isNote = (t) => NOTE.test(t) || allPrep(words(t)) || words(t).some((w) => done.test(bare(w))) && !words(t).every((w, i, a) => i === a.length - 1 ? !done.test(bare(w)) : true) || PAGE.test(t) || words(t).every((w) => state.test(bare(w)) || adverb.test(bare(w)) || /^(?:and|or)$/i.test(w));

        // Several foods in one line with no amount: one ingredient each ("a, b, c or d" is a choice, kept whole)
        if (!amount && !dash && !alternatives.length && rest.length > 1 && !rest.some(isNote) && [name, ...rest].every((t) => words(t).length <= 4)) {
            const list = [name, ...rest].map((t) => t.replace(/^and\s+/i, ''));
            if (!/\bor\b/i.test(list.join(' '))) return list.map((t) => ({ line: [t, notes.join(', ')].filter(Boolean).join(' — '), orElse: [] }));
        }
        // A list that ends in "or": "cashews, almonds, or walnuts"
        if (alternatives.length && rest.length && !rest.some(isNote)) alternatives.unshift(...rest.splice(0));

        const m = name.match(FOR);
        if (m) { name = name.slice(0, m.index); rest.unshift(m[1]); }
        const page = name.match(PAGE);
        if (page) { note(page[0]); name = clean(name.replace(PAGE, ' ')); }
        const head = splitHead(name);
        if (head) { name = head[0]; note(head[1]); }
        const tail = splitTail(name);
        if (tail) { name = tail[0]; note(tail[1]); }
        rest.forEach(note);
        after.split(/\s*;\s*/).forEach(note);

        const opts = [...options(name), ...alternatives, ...extra].map((o, i, a) => (i ? wholeOption(o, a[0]) : o)).filter((o, i, a) => a.findIndex((x) => x.toLowerCase() === o.toLowerCase()) === i);
        // A choice may still carry its own prep: "walnuts or pecans chopped"
        const last = splitTail(opts[opts.length - 1]);
        if (opts.length > 1 && last) { opts[opts.length - 1] = last[0]; note(last[1]); }
        return [{ line: [[amount, opts[0]].filter(Boolean).join(' '), notes.join(', ')].filter(Boolean).join(' — '), orElse: opts.slice(1) }];
    }

    // A whole step in the ingredient list, not a food
    const STEP = /^(?:soak|preheat|combine|mix|stir|blend|whisk|bake|cook|heat|toast|drain|rinse|chop|add|place|pour|let|cover|refrigerate|simmer|boil|bring|remove|transfer|set|make|prepare|in a|using)\b/i;
    const STEP_TOO = /\b(?:the|until|minutes?|mins?|hours?|overnight|together|oven|bowl|pan|pot|aside|°|degrees)\b|°/i;
    const isStep = (line) => { const s = clean(line).replace(/^\d+[.)]\s+/, ''); return words(s).length > 2 && STEP.test(s) && STEP_TOO.test(s) && !/ — /.test(s); };

    const pageIn = (t) => { const m = String(t || '').match(PAGE); return m ? m[1] : null; };

    // Which choices would make the shopping list shorter. uses: one per ingredient of the
    // recipes being shopped for: { names: [each option], at: the one used now, keep: leave it }.
    // → [{ name, moves: [[use, option]], saves }], best first; no use is in two of them.
    function fewerThings(uses) {
        const now = new Map(); // name → how many use it
        for (const u of uses) now.set(u.names[u.at], (now.get(u.names[u.at]) || 0) + 1);
        const found = [];
        for (const name of new Set(uses.flatMap((u) => (u.names.length > 1 ? u.names : [])))) {
            const could = uses.map((u, i) => [i, u.names.indexOf(name)]).filter(([i, k]) => k >= 0 && k !== uses[i].at && !uses[i].keep);
            // Moving only helps when everything that uses the old one moves
            const from = new Map();
            for (const m of could) { const old = uses[m[0]].names[uses[m[0]].at]; from.set(old, [...(from.get(old) || []), m]); }
            const gone = [...from].filter(([old, ms]) => ms.length === now.get(old));
            const saves = gone.length - (now.has(name) ? 0 : 1);
            if (saves > 0) found.push({ name, moves: gone.flatMap(([, ms]) => ms), saves, had: now.has(name) });
        }
        found.sort((a, b) => b.saves - a.saves || b.had - a.had);
        const taken = new Set();
        const names = new Set();
        return found.filter((f) => {
            const old = f.moves.map(([i]) => uses[i].names[uses[i].at]);
            if (f.moves.some(([i]) => taken.has(i)) || names.has(f.name) || old.some((n) => names.has(n))) return false;
            f.moves.forEach(([i]) => taken.add(i));
            [f.name, ...old].forEach((n) => names.add(n));
            return true;
        });
    }

    const api = { readLine, options, amountOf, isStep, pageIn, fewerThings };
    root.rcLines = api;
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
