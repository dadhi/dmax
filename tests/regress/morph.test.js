const test = require('node:test'), assert = require('node:assert')
const { page, tick } = require('./page')

const patch = (window, html) => window.applyDmaxPatchElements({ html })

test('a keyed node moved by morph keeps its listeners', async () => {
  const { window, document } = await page('<ul id="l"><li id="a">A</li><li id="b" data-m-ex:hits^inc@.click>B</li></ul>')
  patch(window, '<ul id="l"><li id="b" data-m-ex:hits^inc@.click>B</li><li id="a">A</li></ul>')
  await tick()
  document.getElementById('b').click()
  assert.strictEqual(window.dm.hits, 1)
})

test('nodes inserted by morph get their data-m bindings', async () => {
  const { window, document } = await page('<div id="r"><p>x</p></div>')
  patch(window, '<div id="r"><p>x</p><button id="n" data-m-ex:hits^inc@.click>+</button></div>')
  patch(window, '<section id="r"><button id="t" data-m-ex:hits^inc@.click>+</button></section>')
  document.getElementById('t').click()
  assert.strictEqual(window.dm.hits, 1)
})

test('a data-m attribute changed by morph is rebound, a removed one is unbound', async () => {
  const { window, document, errors } = await page('<button id="c" data-m-ex:x@.click="1" data-m-ex:y@.click="1"></button>')
  patch(window, '<button id="c" data-m-ex:x@.click="2"></button>')
  window.dmSet('y', 0)
  document.getElementById('c').click()
  assert.deepStrictEqual([window.dm.x, window.dm.y], [2, 0])
  assert.deepStrictEqual(errors, [])
})

test('scanning the same markup twice binds once', async () => {
  const { window, document } = await page('<button id="s" data-m-ex:hits^inc@.click></button>')
  window.dmScan()
  document.getElementById('s').click()
  assert.strictEqual(window.dm.hits, 1)
})

test('prepending a keyed node does not move existing keyed siblings', async () => {
  const { window, document } = await page('<ul id="l"><li id="b">B</li><li id="a">A</li></ul>')
  const ul = document.getElementById('l')
  let inserts = 0
  const orig = ul.insertBefore.bind(ul)
  ul.insertBefore = (n, ref) => (inserts++, orig(n, ref))
  patch(window, '<ul id="l"><li id="c">C</li><li id="b">B</li><li id="a">A</li></ul>')
  assert.strictEqual(inserts, 1)
  assert.deepStrictEqual(Array.from(ul.children, (e) => e.id), ['c', 'b', 'a'])
})
