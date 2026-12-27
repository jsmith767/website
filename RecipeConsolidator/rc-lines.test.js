// node --test recipes/rc-lines.test.js
const { test } = require('node:test')
const assert = require('node:assert/strict')
const { readLine, options, amountOf, isStep, pageIn, fewerThings } = require('./rc-lines.js')

const read = (l) => readLine(l).map((r) => [r.line, ...r.orElse])
const same = (l, ...want) => assert.deepEqual(read(l), want, l)

test('"or" gives a choice, each with its whole name', () => {
  same('1 cup blueberries or raspberries, fresh or frozen', ['1 cup blueberries — fresh or frozen', 'raspberries'])
  same('1 red or yellow onion, thinly sliced', ['1 red onion — thinly sliced', 'yellow onion'])
  same('2 tbsp olive or avocado oil', ['2 tbsp olive oil', 'avocado oil'])
  same('2 tbsp butter or olive oil', ['2 tbsp butter', 'olive oil'])
  same('1 cup soy sauce (or tamari)', ['1 cup soy sauce', 'tamari'])
  same('1 cup cashews, almonds, or walnuts', ['1 cup cashews', 'almonds', 'walnuts'])
  same('1 cup milk or 1/2 cup cream', ['1 cup milk', '1/2 cup cream'])
})

test('"or" that isn\'t a choice of food stays out of it', () => {
  same('1 cup cooked or canned chickpeas, drained and rinsed', ['1 cup chickpeas — cooked or canned, drained and rinsed'])
  same('1/4 tsp fine sea salt, or to taste', ['1/4 tsp fine sea salt — or to taste'])
  same('Pinch red pepper flakes or to your preference', ['Pinch red pepper flakes or to your preference'])
  same('2 or 3 carrots, sliced', ['2-3 carrots — sliced'])
  assert.deepEqual(options('fresh or frozen'), ['fresh or frozen'])
})

test('how it\'s prepared goes to the notes, wherever it is', () => {
  same('1/2 cup toasted, chopped walnuts', ['1/2 cup walnuts — toasted, chopped'])
  same('2 cups cooked, drained chickpeas', ['2 cups chickpeas — cooked, drained'])
  same('1 lb butternut squash peeled and cut into 1-inch cubes', ['1 lb butternut squash — peeled and cut into 1-inch cubes'])
  same('1 bunch kale stems removed, leaves torn', ['1 bunch kale — stems removed, leaves torn'])
  same('1 cup cashews, soaked overnight and drained', ['1 cup cashews — soaked overnight and drained'])
  same('1 can crushed tomatoes', ['1 can crushed tomatoes']) // part of what it is
  same('1 (15-ounce) can black beans, drained', ['1 (15-ounce) can black beans — drained'])
})

test('several foods on a line with no amount are several ingredients', () => {
  same('Chia seeds, goji berries, fresh berries, shredded coconut', ['Chia seeds'], ['goji berries'], ['fresh berries'], ['shredded coconut'])
  same('Salt, to taste', ['Salt — to taste'])
})

test('steps in the list are told apart from foods', () => {
  for (const s of ['Soak the cashews overnight', 'Preheat the oven to 350°F', '1. Mix the flour and salt together']) assert.ok(isStep(s), s)
  for (const s of ['1 cup cashews, soaked overnight', 'Toast, for serving', 'Baked potatoes', 'Mixed berries', 'Set honey']) assert.ok(!isStep(s), s)
})

test('another recipe and its page', () => {
  same('Drizzle of nut butter or Almond Butter Caramel (page 45)', ['nut butter — page 45, drizzle', 'Almond Butter Caramel'])
  same('1 batch Pie Crust, see page 112', ['1 Pie Crust — batch, see page 112'])
  assert.equal(pageIn('see p. 112'), '112')
  assert.equal(pageIn('1 cup'), null)
})

test('a line written out by Edit reads the same again', () => {
  same('1 cup blueberries or raspberries — fresh or frozen', ['1 cup blueberries — fresh or frozen', 'raspberries'])
  same('1 cup chickpeas — cooked or canned, drained and rinsed', ['1 cup chickpeas — cooked or canned, drained and rinsed'])
})

test('the shopping list finds choices that mean buying fewer things', () => {
  const use = (at, ...names) => ({ names, at })
  const find = (...uses) => fewerThings(uses).map((f) => [f.name, f.moves.map((m) => m.join(':')).join(' ')])
  // already the same: nothing to say
  assert.deepEqual(find(use(0, 'blueberries', 'raspberries'), use(0, 'blueberries')), [])
  assert.deepEqual(find(use(0, 'raspberries', 'blueberries'), use(0, 'blueberries')), [['blueberries', '0:1']])
  // two choices with one in common, that neither uses yet
  assert.deepEqual(find(use(0, 'almond milk', 'soy milk'), use(0, 'oat milk', 'soy milk')), [['soy milk', '0:1 1:1']])
  // someone else needs the raspberries anyway: switching saves nothing
  assert.deepEqual(find(use(0, 'raspberries', 'blueberries'), use(0, 'raspberries'), use(0, 'blueberries')), [])
  // a choice the person made is left alone
  assert.deepEqual(find({ ...use(0, 'raspberries', 'blueberries'), keep: true }, use(0, 'blueberries')), [])
  assert.deepEqual(find(use(0, 'raspberries', 'blueberries')), [])
})

test('a kind on its own gets the rest of the name', () => {
  assert.deepEqual(options('yellow or white miso paste'), ['yellow miso paste', 'white miso paste'])
  assert.deepEqual(options('heirloom or beefsteak tomatoes'), ['heirloom tomatoes', 'beefsteak tomatoes'])
  assert.deepEqual(options('black beluga or French green lentils'), ['black beluga lentils', 'French green lentils'])
  assert.deepEqual(options('sweet or hot paprika'), ['sweet paprika', 'hot paprika'])
  assert.deepEqual(options('chillies, pounded or blitzed'), ['chillies, pounded or blitzed'])
  assert.deepEqual(options('red or yellow onion'), ['red onion', 'yellow onion'])
})

// Julian, Dec 26: "The OR option should let each alternative carry its own quantity"
test('each side of an "or" keeps its own amount', () => {
  same('1-2 tablespoons maple syrup or 2-3 pitted soft Medjool dates, optional', ['1-2 tablespoons maple syrup — optional', '2-3 pitted soft Medjool dates'])
  same('1 tbsp honey (or 2 tsp sugar)', ['1 tbsp honey', '2 tsp sugar'])
  same('1 cup fresh or 1/2 cup dried cranberries', ['1 cup fresh cranberries', '1/2 cup dried cranberries'])
  same('1 tbsp fresh thyme or 1 tsp dried', ['1 tbsp fresh thyme', '1 tsp dried thyme'])
  same('3 tbsp olive oil or half a cup butter', ['3 tbsp olive oil', 'half a cup butter'])
})
test('amounts of a choice, in numbers or words', () => {
  const is = (o, from, to, unit, name, size = '') => assert.deepEqual(amountOf(o), { from, to, unit, size, name }, o)
  is('2-3 pitted soft Medjool dates', 2, 3, '', 'pitted soft Medjool dates')
  is('1 1/2 cups cream', 1.5, 1.5, 'cups', 'cream')
  is('1½ cups cream', 1.5, 1.5, 'cups', 'cream')
  is('½ cup cream', 0.5, 0.5, 'cup', 'cream')
  is('half a cup butter', 0.5, 0.5, 'cup', 'butter')
  is('a pinch of salt', 1, 1, 'pinch', 'salt')
  is('one 28-ounce can tomatoes', 1, 1, 'can', 'tomatoes', '(28-ounce)')
  is('two dates', 2, 2, '', 'dates')
  assert.deepEqual(amountOf('a splash of vinegar'), { loose: 'splash', name: 'vinegar' })
  for (const none of ['raspberries', 'another neutral oil', 'half-and-half', 'one-pot stock', 'a good olive oil']) assert.equal(amountOf(none), null, none)
})
