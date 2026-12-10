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

test('data-m-v skips unchanged subtrees (including empty stubs) and morphs when version changes', async () => {
  const { window, document } = await page('<div id="r"><section id="s" data-m-v="1"><p>kept</p></section><b id="n">0</b></div>')
  const kept = document.querySelector('#s p')
  patch(window, '<div id="r"><section id="s" data-m-v="1"></section><b id="n">1</b></div>')
  assert.strictEqual(document.querySelector('#s p'), kept)
  assert.strictEqual(document.getElementById('n').textContent, '1')
  patch(window, '<div id="r"><section id="s" data-m-v="2"><p>next</p></section><b id="n">2</b></div>')
  assert.strictEqual(document.querySelector('#s p').textContent, 'next')
  patch(window, '<div id="r"><section id="s"><p>plain</p></section><b id="n">3</b></div>')
  assert.strictEqual(document.querySelector('#s p').textContent, 'plain')
  assert.strictEqual(document.getElementById('s').hasAttribute('data-m-v'), false)
})

test('a morph keeps the option the user picked in an unfocused select; an untouched one follows the server', async () => {
  const sel = (id, on) => `<select id="${id}"><option value="a"${on === 'a' ? ' selected' : ''}>A</option><option value="b">B</option><option value="c"${on === 'c' ? ' selected' : ''}>C</option></select>`
  const { window, document } = await page(`<form id="f">${sel('u', 'a')}${sel('t', 'a')}</form>`)
  document.getElementById('u').value = 'b'
  patch(window, `<form id="f">${sel('u', 'c')}${sel('t', 'c')}</form>`)
  assert.strictEqual(document.getElementById('u').value, 'b')
  assert.strictEqual(document.getElementById('t').value, 'c')
})

test('a picked option the server removed falls back to the markup pick; a disabled first option is not a pick', async () => {
  const { window, document } = await page('<form id="f"><select id="u"><option value="a">A</option><option value="b">B</option></select>'
    + '<select id="d"><option disabled>-</option><option value="x">X</option><option value="y">Y</option></select></form>')
  document.getElementById('u').value = 'b'
  assert.strictEqual(document.getElementById('d').value, 'x')
  patch(window, '<form id="f"><select id="u"><option value="a">A</option><option value="c" selected>C</option></select>'
    + '<select id="d"><option disabled>-</option><option value="x">X</option><option value="y" selected>Y</option></select></form>')
  assert.strictEqual(document.getElementById('u').value, 'c')
  assert.strictEqual(document.getElementById('d').value, 'y')
})
