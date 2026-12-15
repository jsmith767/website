// Reads the recipe on the page that's open: the recipe data most recipe sites
// include for search engines (schema.org Recipe, in JSON-LD or microdata), or
// failing that, the text the person has selected. Used by the browser
// extension (run in the page with activeTab) and the bookmarklet on send.html.
// It has to stand alone: no outside names, as it's sent into the page as is.
// Returns { name, ingredients[], instructions, servings, about, url, site } or { error }.
function rcGrabRecipe() {
  var clean = function (s) {
    // An inert document: nothing in the text can run or load
    var d = new DOMParser().parseFromString(String(s == null ? '' : s).replace(/<br\s*\/?>/gi, '\n'), 'text/html'); // entities and stray tags in the data
    return (d.body.textContent || '').replace(/[ \t ]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
  };
  var text = function (v) {
    if (v == null) return '';
    if (typeof v === 'string' || typeof v === 'number') return clean(v);
    if (Array.isArray(v)) return v.map(text).filter(Boolean).join('\n');
    if (typeof v === 'object') return text(v.text || v.name || v['@value'] || '');
    return '';
  };
  var isRecipe = function (o) {
    var t = o && o['@type'];
    return Array.isArray(t) ? t.indexOf('Recipe') >= 0 : t === 'Recipe';
  };
  // Steps can be strings, HowToStep, or HowToSection with its own steps
  var steps = function (v) {
    if (!v) return [];
    if (typeof v === 'string') return clean(v).split(/\n+/);
    if (Array.isArray(v)) return v.reduce(function (all, s) { return all.concat(steps(s)); }, []);
    if (v.itemListElement) {
      var inner = steps(v.itemListElement);
      return v.name ? [v.name + ':'].concat(inner) : inner;
    }
    return [text(v.text || v.name)];
  };
  var found = null;
  var look = function (o, depth) {
    if (found || !o || typeof o !== 'object' || depth > 6) return;
    if (Array.isArray(o)) { o.forEach(function (x) { look(x, depth + 1); }); return; }
    if (isRecipe(o)) { found = o; return; }
    if (o['@graph']) look(o['@graph'], depth + 1);
    if (o.mainEntity) look(o.mainEntity, depth + 1);
  };
  var scripts = document.querySelectorAll('script[type="application/ld+json"]');
  for (var i = 0; i < scripts.length && !found; i++) {
    try { look(JSON.parse(scripts[i].textContent), 0); } catch (e) {}
  }
  var site = (document.querySelector('meta[property="og:site_name"]') || {}).content || location.hostname.replace(/^www\./, '');
  var canonical = (document.querySelector('link[rel="canonical"]') || {}).href || location.href;
  var out;
  if (found) {
    var y = found.recipeYield;
    out = {
      name: text(found.name),
      ingredients: [].concat(found.recipeIngredient || found.ingredients || []).map(text).filter(Boolean),
      instructions: steps(found.recipeInstructions).filter(Boolean).join('\n'),
      servings: text(Array.isArray(y) ? y[0] : y),
      about: text(found.description),
      url: text(found.url) || canonical,
    };
  } else {
    // Microdata: itemprop="recipeIngredient" (older sites: "ingredients")
    var ing = document.querySelectorAll('[itemprop="recipeIngredient"], [itemprop="ingredients"]');
    if (ing.length) {
      var scope = ing[0].closest('[itemscope]') || document;
      var prop = function (p) { var e = scope.querySelector('[itemprop="' + p + '"]'); return e ? clean(e.content || e.textContent) : ''; };
      out = {
        name: prop('name') || document.title,
        ingredients: Array.prototype.map.call(ing, function (e) { return clean(e.textContent); }).filter(Boolean),
        instructions: Array.prototype.map.call(scope.querySelectorAll('[itemprop="recipeInstructions"]'), function (e) { return clean(e.textContent); }).join('\n'),
        servings: prop('recipeYield'),
        about: prop('description'),
        url: canonical,
      };
    } else {
      var sel = String(window.getSelection ? window.getSelection() : '').trim();
      if (!sel) return { error: 'No recipe found on this page. Select the ingredient list, then try again.' };
      out = { name: document.title, ingredients: sel.split(/\n+/).map(clean).filter(Boolean), instructions: '', servings: '', about: '', url: location.href };
    }
  }
  if (!out.ingredients.length) return { error: 'This recipe has no ingredient list I can read. Select the ingredients, then try again.' };
  out.site = clean(site);
  // Keep the link small enough for any browser
  out.ingredients = out.ingredients.slice(0, 80).map(function (s) { return s.slice(0, 300); });
  out.instructions = out.instructions.slice(0, 6000);
  out.about = out.about.slice(0, 1000);
  out.name = out.name.slice(0, 200);
  return out;
}

// The Consolidator address with the recipe in the part after #, which never
// goes to any server. base64url of UTF-8 JSON.
function rcSendLink(recipe, base) {
  var json = JSON.stringify(recipe);
  var bytes = new TextEncoder().encode(json), bin = '';
  for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return (base || 'https://julian-smith.org/RecipeConsolidator/') + '#add=' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
