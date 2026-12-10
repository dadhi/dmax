const test = require('node:test'), assert = require('node:assert')
const { page, tick } = require('./page')

test('equal long arrays are not reported as changed', async () => {
  const { window } = await page()
  let calls = 0
  window.dmSet('list', Array.from({ length: 40 }, (_, i) => i))
  window.dmSub('list', () => calls++)
  calls = 0
  window.dmSet('list', Array.from({ length: 40 }, (_, i) => i))
  assert.strictEqual(calls, 0)
})

test('a signal cycle that hits the depth guard does not block later writes', async () => {
  const { window } = await page()
  window.dmSub('a', (v) => v && window.dmSet('b', v + 1))
  window.dmSub('b', (v) => v && window.dmSet('a', v + 1))
  for (let i = 0; i < 40; i++) window.dmSet('a', i * 1000 + 1)
  window.dmSet('c', 5)
  assert.strictEqual(window.dm.c, 5)
})

test('a throwing expression is evaluated once', async () => {
  const { window, document, errors } = await page('<button id="b" data-m-ex@.click="(window.hits = (window.hits || 0) + 1, missing())"></button>')
  document.getElementById('b').click()
  await tick()
  assert.strictEqual(window.hits, 1)
  assert.ok(errors.some((e) => e.includes('missing')))
})

test('a nested _wc scope keeps its own value when the outer host changes', async () => {
  const { window, document } = await page(`<div id="o" data-m-si:_wc='{"x":0}' data-m-ex:.title@_wc.x>
    <p id="i" data-m-si:_wc='{"x":"inner"}' data-m-ex:.@_wc.x></p></div>`)
  const o = document.getElementById('o'), i = document.getElementById('i')
  for (let n = 1; n <= 3; n++) window.dmSetHost(o, 'x', n)
  assert.strictEqual(o.title, '3')
  assert.strictEqual(i.textContent, 'inner')
})

test('dmSub on two signals reports both current values at once', async () => {
  const { window } = await page('<div data-m-si=\'{"a":1,"b":2}\'></div>')
  const seen = []
  window.dmSub(window.document.body, '@a@b', (v) => seen.push(v))
  assert.deepStrictEqual(seen, [1, 2])
  window.dmSet('b', 3)
  assert.deepStrictEqual(seen, [1, 2, 3])
})

test('a global signal binding inside a _wc scope still receives wc when its expression uses wc', async () => {
  const { window, document } = await page('<div data-m-si=\'{"n":1}\'></div><section data-m-si:_wc=\'{"tag":"X"}\'><span id="s" data-m-ex:.@n="wc.tag + val"></span></section>')
  assert.strictEqual(document.getElementById('s').textContent, 'X1')
  window.dmSet('n', 2)
  assert.strictEqual(document.getElementById('s').textContent, 'X2')
})
