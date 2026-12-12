// node --test RecipeConsolidator/rc-search.test.js
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { tidyIngredient, tidyRecipes, searchRecipes, suggestIngredients } = require('./rc-search.js')

const tidy = (ingredient, unit = '', notes = '') => {
  const o = tidyIngredient({ ingredient, unit, notes, quantity: 1 })
  return [o.ingredient, o.unit || '', o.notes || '']
}

test('leftovers move out of the name, into the unit or the notes', () => {
  assert.deepEqual(tidy('sweet potatoes )', '', 'small'), ['sweet potatoes', '', 'small'])
  assert.deepEqual(tidy('1-lb sweet potato )'), ['sweet potato', '', '1-lb'])
  assert.deepEqual(tidy('Tbsp tomato paste'), ['tomato paste', 'tbsp', ''])
  assert.deepEqual(tidy('14 oz can coconut milk', '', 'full-fat'), ['coconut milk', 'can', 'full-fat; 14 oz'])
  assert.deepEqual(tidy('(14.5-ounce) can diced tomatoes (regular or fire-roasted)'), ['diced tomatoes', 'can', '14.5-ounce; regular or fire-roasted'])
  assert.deepEqual(tidy('cloves finely minced garlic )'), ['garlic', 'clove', 'finely minced'])
  assert.deepEqual(tidy('heaping Tbsp freshly peeled grated ginger )'), ['ginger', 'tbsp', 'heaping; freshly peeled; grated'])
  assert.deepEqual(tidy('2-inch piece ginger'), ['ginger', '', '2-inch'])
  assert.deepEqual(tidy('Pinch red pepper flakes or to your preference'), ['red pepper flakes', 'pinch', 'or to your preference'])
  assert.deepEqual(tidy('apples, peel left on, chopped'), ['apples', '', 'peel left on, chopped'])
})

test("what something is stays as it is", () => {
  for (const name of ['diced tomatoes', 'rolled oats', 'ground cumin', 'mint, cilantro, aleppo pepper', 'unsweetened, full-fat canned coconut milk', 'sweet potato']) {
    assert.equal(tidy(name)[0], name, name)
  }
  const ok = { ingredient: 'sweet potato', unit: 'cup', notes: 'cubed' }
  assert.equal(tidyIngredient(ok), ok)
  const list = [{ name: 'x', ingredients: [ok] }]
  assert.equal(tidyRecipes(list), list)
})

const canon = (n) => String(n).toLowerCase().replace(/[()]/g, '').trim().replace(/es$|s$/, '')
const R = (name, ings, tags = []) => ({ name, tags, ingredients: ings.map((ingredient) => ({ ingredient })) })
const recipes = [
  R('Corn Chowder', ['sweet corn', 'Yukon gold potatoes'], ['soup']),
  R('Peanut Stew', ['sweet potatoes', 'peanut butter'], ['soup']),
  R('Sweet Potato Waffles', ['sweet potato', 'flour'], ['breakfast']),
  R('Lentil Bowl', ['lentils'], ['soup', 'Sweet Potato Soul']),
]

test('every word in one place, any order, plurals ignored, the name first', () => {
  assert.deepEqual(searchRecipes(recipes, 'Sweet potato', canon).map((r) => r.name), ['Sweet Potato Waffles', 'Peanut Stew', 'Lentil Bowl'])
  assert.deepEqual(searchRecipes(recipes, 'potatoes sweet', canon).map((r) => r.name), ['Sweet Potato Waffles', 'Peanut Stew', 'Lentil Bowl'])
  assert.deepEqual(searchRecipes(recipes, 'lentil soup', canon).map((r) => r.name), ['Lentil Bowl'])
  assert.deepEqual(searchRecipes(recipes, 'sweet pot', canon).map((r) => r.name).length, 3) // while typing
  assert.equal(searchRecipes(recipes, '', canon), recipes)
})

test('one suggestion per ingredient, the exact one first', () => {
  assert.deepEqual(suggestIngredients(recipes, 'sweet potato', canon), ['sweet potato'])
  assert.deepEqual(suggestIngredients(recipes, 'sweet', canon), ['sweet potato', 'sweet corn'])
  assert.deepEqual(suggestIngredients(recipes, 'sweet', canon, { skip: new Set(['sweet potato']) }), ['sweet corn'])
})
