// node --test recipes/rc-names.test.js
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { shopItems, keyOf, kindOf, missing } = require('./rc-names.js')
const { fixRecipe, FIXES } = require('./rc-fixes.js')
const { tidyRecipes } = require('./rc-search.js')
const starters = require('./WholeFoods.json')
const buy = (ingredient, more = {}) => shopItems({ quantity: 1, unit: 'cup', ingredient, ...more }).map((i) => keyOf(i.ingredient)).join(' + ')

test('the same thing written differently is one line', () => {
  const same = (...names) => assert.equal(new Set(names.map((n) => buy(n))).size, 1, names.map((n) => buy(n)).join(' / '))
  same('green onions', 'scallions', 'scallion')
  same('flax seeds', 'flaxseed', 'flaxseeds', 'whole flax seeds')
  same('extra virgin olive oil', 'extra-virgin olive oil', 'Extra virgin olive oil for baking and finishing')
  same('rolled oats', 'old-fashioned rolled oats', 'whole rolled oats', 'old fashioned oats', 'oats')
  same('red pepper flakes', 'red-pepper flakes', 'red pepper flake', 'chili flakes')
  same('feta', 'crumbled feta', 'crumbled feta cheese', 'feta cheese')
  same('jalapeno', 'jalapeño', 'jalapeños')
  same('brewer’s yeast', 'brewers yeast')
  same('icing sugar', 'confectioners’ sugar', 'Powdered sugar for dusting')
  same('bay leaf', 'bay leaves')
  same('cilantro', 'torn cilantro leaves', 'coriander leaves', 'loosely packed cilantro leaves and tender stems')
})

test('different things stay apart', () => {
  const apart = (a, b, ma, mb) => assert.notEqual(buy(a, ma), buy(b, mb), `${a} / ${b}`)
  apart('gluten-free rolled oats', 'rolled oats')
  apart('vegan mayonnaise', 'mayonnaise')
  apart('sesame oil', 'toasted sesame oil')
  apart('full-fat coconut milk', 'lite coconut milk')
  apart('whole milk Greek yogurt*', 'whole milk')
  apart('cloves', 'garlic')
  apart('ginger', 'ginger', { notes: 'ground' }, { notes: 'minced' })
  apart('basil', 'basil', { notes: 'dried' }, { notes: 'fresh' })
  apart('chickpeas', 'chickpeas', { notes: 'dried' }, {})
  apart('smoked paprika', 'sweet paprika')
  apart('peanut butter', 'butter')
  apart('sweet potatoes', 'potatoes')
  apart('red onion', 'onion')
  apart('vegetable oil', 'another neutral oil')
})

test('salt and pepper is both', () => {
  for (const n of ['Kosher salt and freshly ground black pepper', 'salt and pepper', 'Kosher salt, freshly ground pepper']) assert.equal(buy(n), 'salt + black pepper', n)
  assert.equal(buy('sea salt and black pepper'), 'sea salt + black pepper')
})

test('kinds of the same thing, and what a kind promises', () => {
  const kin = (a, b) => assert.equal(kindOf(a), kindOf(b), `${a} / ${b}`)
  kin('gluten-free old-fashioned rolled oats', 'oats')
  kin('vegan mayonnaise', 'mayonnaise')
  kin('toasted sesame oil', 'sesame oil')
  kin('lite coconut milk', 'unsweetened, full-fat canned coconut milk')
  kin('unsalted butter', 'vegan butter')
  kin('raw almonds', 'almonds')
  kin('neutral oil', 'vegetable oil')
  assert.notEqual(kindOf('peanut butter'), kindOf('butter'))
  assert.notEqual(kindOf('almond milk'), kindOf('whole milk'))
  assert.notEqual(kindOf('toasted sesame seeds'), kindOf('toasted sesame oil'))
  assert.deepEqual(missing('gluten-free rolled oats', 'rolled oats'), ['gluten-free'])
  assert.deepEqual(missing('rolled oats', 'gluten-free rolled oats'), [])
})

test('every fix finds its line in the starter recipes, once, and stays put', () => {
  const tidy = tidyRecipes(starters)
  const later = new Set(["Rise n' Shine Smoothie Bowl", 'Everyday Overnight Oats']) // in the copies added from photos
  for (const [name, lines] of Object.entries(FIXES)) {
    if (later.has(name)) continue
    const r = tidy.find((x) => x.name === name)
    assert.ok(r, name)
    for (const line of Object.keys(lines)) assert.ok(!r.ingredients.some((x) => x.ingredient.toLowerCase() === line && !/^(egg yolks|maple syrup)$/.test(line)), `${name}: ${line} is still there`)
  }
  assert.deepEqual(tidyRecipes(tidy), tidy)
  assert.equal(fixRecipe(starters[0]), starters[0])
  assert.equal(tidy.find((r) => /Panko Crusted/.test(r.name)).ingredients.length, 9)
  assert.equal(tidy.find((r) => /Garten/.test(r.name)).ingredients.length, 8)
  const bowl = tidy.find((r) => r.name === 'Raw Green Buckwheat Bowl').ingredients.filter((x) => x.ingredient === 'maple syrup')
  assert.deepEqual(bowl.map((x) => [x.quantity, x.unit, x.notes, x.orElse]), [[2, 'tablespoons', 'optional', ['2-3 soft Medjool dates']]])
  // Someone's own version of that line stays as it is
  const own = { name: 'Raw Green Buckwheat Bowl', ingredients: [{ quantity: 1, unit: 'tablespoon', ingredient: 'maple syrup', notes: 'optional' }] }
  assert.equal(fixRecipe(own), own)
  const mine = { name: 'Horchata', ingredients: [{ quantity: 1, unit: 'cup', ingredient: 'sugar' }] }
  assert.equal(fixRecipe(mine), mine)
})

test('two recipes never keep the same id', () => {
  const r = (id, name) => ({ id, name, ingredients: [] })
  const out = tidyRecipes([r(5.25, 'a'), r(5.25, 'b'), r(6, 'c'), r(5.25, 'd')])
  assert.deepEqual(out.map((x) => x.id), [5.25, 7, 6, 8])
  assert.equal(tidyRecipes(out), out)
})
