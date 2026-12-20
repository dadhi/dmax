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

test('deleting the first keyed node or filtering keyed siblings does not move surviving nodes', async () => {
  const { window, document } = await page('<ul id="l"><li id="a">A</li><li id="b">B</li><li id="c">C</li><li id="d">D</li></ul>')
  const ul = document.getElementById('l')
  let inserts = 0
  const orig = ul.insertBefore.bind(ul)
  ul.insertBefore = (n, ref) => (inserts++, orig(n, ref))
  // Drop head + append tail: only 1 append, 0 moves of surviving b/c/d
  patch(window, '<ul id="l"><li id="b">B</li><li id="c">C</li><li id="d">D</li><li id="e">E</li></ul>')
  assert.strictEqual(inserts, 1)
  assert.deepStrictEqual(Array.from(ul.children, (e) => e.id), ['b', 'c', 'd', 'e'])
  // Filter middle/odd items out: 0 insertBefore moves of surviving b/d
  inserts = 0
  patch(window, '<ul id="l"><li id="b">B</li><li id="d">D</li></ul>')
  assert.strictEqual(inserts, 0)
  assert.deepStrictEqual(Array.from(ul.children, (e) => e.id), ['b', 'd'])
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

const form = (v) => `<form id="f"><input id="i" value="${v}"><input id="c" type="checkbox"${v === 'b' ? ' checked' : ''}>`
  + `<textarea id="t">${v}</textarea><select id="s"><option>a</option><option${v === 'b' ? ' selected' : ''}>b</option><option>c</option></select></form>`
const edit = (document) => {
  document.getElementById('i').value = 'typed'
  document.getElementById('c').checked = true
  document.getElementById('t').value = 'typed'
  document.getElementById('s').value = 'c'
}
const live = (document) => ['i', 'c', 't', 's'].map((id) => { const el = document.getElementById(id); return el.type === 'checkbox' ? el.checked : el.value })

test('the server owns form state: a morph resets edited unfocused controls to the markup, changed or not', async () => {
  const { window, document } = await page(form('a'))
  edit(document)
  patch(window, form('a'))
  assert.deepStrictEqual(live(document), ['a', false, 'a', 'a'])
  edit(document)
  patch(window, form('b'))
  assert.deepStrictEqual(live(document), ['b', true, 'b', 'b'])
})

test('a morph leaves the focused control, a morph island and a signal-bound control to their owners', async () => {
  const { window, document } = await page('<form id="f"><input id="i" value="a"><input id="q" value="a" data-m-ex@.input^rw@q>'
    + '<div data-m-no^morph><input id="k" value="a"></div><select id="d"><option disabled>-</option><option>x</option><option>y</option></select></form>')
  const $ = (id) => document.getElementById(id)
  $('i').value = 'typing'; $('i').focus()
  $('q').value = 'mine'; $('q').dispatchEvent(new window.Event('input', { bubbles: true }))
  $('k').value = 'island'
  $('d').value = 'y'
  patch(window, '<form id="f"><input id="i" value="a"><input id="q" value="server" data-m-ex@.input^rw@q>'
    + '<div data-m-no^morph><input id="k" value="a"></div><select id="d"><option disabled>-</option><option>x</option><option>y</option></select></form>')
  assert.deepStrictEqual([$('i').value, $('q').value, window.dm.q, $('k').value, $('d').value], ['typing', 'mine', 'mine', 'island', 'x'])
})

test('a morph of a component host leaves the controls its template made', async () => {
  const { window, document } = await page('<template data-m-wc^no-children="x-ed"><input class="n" value="a"></template><div id="r"><x-ed v="1"></x-ed></div>')
  document.querySelector('.n').value = 'typed'
  patch(window, '<div id="r"><x-ed v="2"></x-ed></div>')
  assert.strictEqual(document.querySelector('x-ed').getAttribute('v'), '2')
  assert.strictEqual(document.querySelector('.n').value, 'typed')
})

test('a subtree skipped by data-m-v still drops an edit, against the markup the server sent before', async () => {
  const { window, document } = await page('<ul id="l"><li id="r1" data-m-v="1"><input type="checkbox" id="x"></li></ul>')
  document.getElementById('x').checked = true
  patch(window, '<li id="r1" data-m-v="1"></li>') // the skipped element is the patch root
  assert.strictEqual(document.getElementById('x').checked, false)
})

test('an untouched select with no selected attribute is not re-synced on later morphs', async () => {
  const { window, document } = await page('<form id="f" data-m-si=\'{"n":0}\'><select id="d" data-m-ex:.title@n="(window.hits=(window.hits||0)+1, String(val))"><option disabled>-</option><option>x</option><option>y</option></select></form>')
  assert.strictEqual(window.hits, 1)
  document.getElementById('d').value = 'y'
  patch(window, '<form id="f" data-m-si=\'{"n":0}\'><select id="d" data-m-ex:.title@n="(window.hits=(window.hits||0)+1, String(val))"><option disabled>-</option><option>x</option><option>y</option></select></form>')
  assert.strictEqual(document.getElementById('d').value, 'x')
  const afterReset = window.hits
  patch(window, '<form id="f" data-m-si=\'{"n":0}\'><select id="d" data-m-ex:.title@n="(window.hits=(window.hits||0)+1, String(val))"><option disabled>-</option><option>x</option><option>y</option></select></form>')
  assert.strictEqual(window.hits, afterReset)
})

test('mode inner resets unfocused edited controls and preserves the focused one', async () => {
  const { window, document } = await page('<form id="f"><input id="a" value="1"><input id="b" value="2"></form>')
  document.getElementById('a').value = 'typed-a'
  document.getElementById('b').value = 'typed-b'
  document.getElementById('b').focus()
  window.applyDmaxPatchElements({ selector: '#f', mode: 'inner', html: '<div><input id="a" value="1"><input id="b" value="2"></div>' })
  assert.strictEqual(document.getElementById('a').value, '1')
  assert.strictEqual(document.getElementById('b').value, 'typed-b')
})

test('changing data-m-v does not rewire unrelated bindings on the same element', async () => {
  const { window, document } = await page('<div id="r" data-m-v="1" data-m-ex@_init="window.inits=(window.inits||0)+1">a</div>')
  assert.strictEqual(window.inits, 1)
  patch(window, '<div id="r" data-m-v="2" data-m-ex@_init="window.inits=(window.inits||0)+1">b</div>')
  assert.strictEqual(document.getElementById('r').textContent, 'b')
  assert.strictEqual(window.inits, 1)
})

test('replacing a #target element does not leave a stale cached target in dmEx', async () => {
  const { window, document } = await page('<div data-m-si=\'{"v":"a"}\'></div><span id="out">0</span><button id="b" data-m-ex:#out@v></button>')
  assert.strictEqual(document.getElementById('out').textContent, 'a')
  window.applyDmaxPatchElements({ selector: '#out', mode: 'replace', html: '<span id="out">fresh</span>' })
  window.dmSet('v', 'b')
  assert.strictEqual(document.getElementById('out').textContent, 'b')
})

test('morphing a tree containing an open dialog preserves its open state', async () => {
  const { window, document } = await page('<div id="wrap"><dialog id="dlg"><p>old</p></dialog></div>')
  const dlg = document.getElementById('dlg')
  dlg.setAttribute('open', '')
  patch(window, '<div id="wrap"><dialog id="dlg"><p>new</p></dialog></div>')
  assert.strictEqual(dlg.open, true)
  assert.strictEqual(dlg.querySelector('p').textContent, 'new')
})
