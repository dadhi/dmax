const test = require('node:test'), assert = require('node:assert')
const { page, tick } = require('./page')

test('^toggle flips global and _wc boolean signals without an expression', async () => {
  const { window, document, errors } = await page(`
    <div data-m-si='{"open":false}'>
      <button id="b1" data-m-ex:open^toggle@.click></button>
      <span id="o1" data-m-ex:.@open></span>
    </div>
    <div id="w" data-m-si:_wc='{"on":true}'>
      <button id="b2" data-m-ex:_wc.on^toggle@.click></button>
      <span id="o2" data-m-ex:.@_wc.on></span>
    </div>`)
  await tick()
  assert.strictEqual(document.getElementById('o1').textContent, 'false')
  assert.strictEqual(document.getElementById('o2').textContent, 'true')
  document.getElementById('b1').click()
  document.getElementById('b2').click()
  await tick()
  assert.strictEqual(window.dm.open, true)
  assert.strictEqual(document.getElementById('o1').textContent, 'true')
  assert.strictEqual(document.getElementById('o2').textContent, 'false')
  document.getElementById('b1').click()
  assert.strictEqual(window.dm.open, false)
  assert.deepStrictEqual(errors, [])
})

test('stepped ^inc.N / ^dec.N support integers, floats, global signals, and _wc props', async () => {
  const { window, document, errors } = await page(`
    <div data-m-si='{"n":10,"step":3}'>
      <button id="i5" data-m-ex:n^inc.5@.click></button>
      <button id="d25" data-m-ex:n^dec.2.5@.click></button>
      <button id="isig" data-m-ex:n^inc.step@.click></button>
      <button id="dsig" data-m-ex:n^dec.step@.click></button>
    </div>
    <div id="host" data-m-si:_wc='{"count":0,"step":4}'>
      <button id="wi" data-m-ex:_wc.count^inc._wc.step@.click></button>
      <button id="wd" data-m-ex:_wc.count^dec._wc.step@.click></button>
      <span id="wo" data-m-ex:.@_wc.count></span>
    </div>`)
  await tick()
  document.getElementById('i5').click()
  assert.strictEqual(window.dm.n, 15)
  document.getElementById('d25').click()
  assert.strictEqual(window.dm.n, 12.5)
  document.getElementById('isig').click()
  assert.strictEqual(window.dm.n, 15.5)
  window.dmSet('step', 10)
  document.getElementById('dsig').click()
  assert.strictEqual(window.dm.n, 5.5)

  document.getElementById('wi').click()
  assert.strictEqual(document.getElementById('wo').textContent, '4')
  window.dmSetHost(document.getElementById('host'), 'step', 7)
  document.getElementById('wi').click()
  assert.strictEqual(document.getElementById('wo').textContent, '11')
  document.getElementById('wd').click()
  assert.strictEqual(document.getElementById('wo').textContent, '4')
  assert.deepStrictEqual(errors, [])
})

test('fast-path expressions handle unit suffix, prefix concat, fallbacks, negation, comparisons, and ternary with colon in string', async () => {
  const { window, document, errors } = await page(`
    <div data-m-si='{"size":1.5,"err":2.4,"active":true,"name":"","nested":null}'>
      <span id="u1" data-m-ex:.@size="val + 'rem'"></span>
      <span id="u2" data-m-ex:.="'val=' + dm.err"></span>
      <span id="u3" data-m-ex:.="dm.err + '%'"></span>
      <span id="f1" data-m-ex:.="dm.name || 'anon'"></span>
      <span id="f2" data-m-ex:.="dm.nested?.k ?? 'none'"></span>
      <span id="t1" data-m-ex:.="dm.active ? 'Status: ON' : 'Status: OFF'"></span>
      <span id="c1" data-m-ex:.="dm.size >= 1.5 ? 'big' : 'small'"></span>
      <span id="n1" data-m-ex:.="!dm.active"></span>
      <span id="m1" data-m-ex:.="dm.size * 2"></span>
      <input id="in1" value="hi" data-m-ex:name@.input="el.value">
    </div>`)
  await tick()
  assert.strictEqual(document.getElementById('u1').textContent, '1.5rem')
  assert.strictEqual(document.getElementById('u2').textContent, 'val=2.4')
  assert.strictEqual(document.getElementById('u3').textContent, '2.4%')
  assert.strictEqual(document.getElementById('f1').textContent, 'anon')
  assert.strictEqual(document.getElementById('f2').textContent, 'none')
  assert.strictEqual(document.getElementById('t1').textContent, 'Status: ON')
  assert.strictEqual(document.getElementById('c1').textContent, 'big')
  assert.strictEqual(document.getElementById('n1').textContent, 'false')
  assert.strictEqual(document.getElementById('m1').textContent, '3')
  const inp = document.getElementById('in1')
  inp.value = 'Ada'
  inp.dispatchEvent(new window.Event('input', { bubbles: true }))
  assert.strictEqual(document.getElementById('f1').textContent, 'Ada')
  window.dmSet('active', false)
  assert.strictEqual(document.getElementById('t1').textContent, 'Status: OFF')
  assert.strictEqual(document.getElementById('n1').textContent, 'true')
  assert.deepStrictEqual(errors, [])
})
