const test = require('node:test'), assert = require('node:assert')
const { page, tick } = require('./page')

test('isSp matches exact special names only, not signals starting with _init/_form/_document', async () => {
  const { window, document, errors } = await page(`
    <div data-m-si='{"_initial":"ok","_format":"csv","_documentid":7}'></div>
    <span id="a" data-m-ex:.="dm._initial + ':' + dm._format + ':' + dm._documentid"></span>`)
  await tick(10)
  assert.strictEqual(document.getElementById('a').textContent, 'ok:csv:7')
  window.dmSet('_initial', 'next')
  await tick(10)
  assert.strictEqual(document.getElementById('a').textContent, 'next:csv:7')
  assert.deepStrictEqual(errors, [])
})

test('^rw replays live signal state onto morphed checkbox and select elements', async () => {
  const { window, document, errors } = await page(`
    <div data-m-si='{"on":true,"choice":"b"}'></div>
    <div id="panel">
      <input id="cb" type="checkbox" data-m-ex@.^rw@on>
      <select id="sel" data-m-ex@.^rw@choice><option value="a">A</option><option value="b">B</option></select>
    </div>`)
  await tick(10)
  assert.strictEqual(document.getElementById('cb').checked, true)
  assert.strictEqual(document.getElementById('sel').value, 'b')

  // Morph server HTML that carries different attributes (e.g. disabled toggled) without checked/selected
  window.applyDmaxPatchElements({
    dmElement: `<div id="panel">
      <input id="cb" type="checkbox" data-m-ex@.^rw@on title="updated">
      <select id="sel" data-m-ex@.^rw@choice title="updated"><option value="a">A</option><option value="b">B</option></select>
    </div>`
  })
  await tick(10)
  assert.strictEqual(document.getElementById('cb').checked, true)
  assert.strictEqual(document.getElementById('sel').value, 'b')
  assert.deepStrictEqual(errors, [])
})

test('fnBody handles multi-statement handlers, trailing semicolons, comments, CSS expressions, and dmSi JSON containing "return "', async () => {
  const { window, document, errors } = await page(`
    <div data-m-si='{"note":"will return soon","lo":"#112233","hi":"#445566","n":4,"out":""}'></div>
    <style id="st" data-m-ex:.="':root{--lo:' + dm.lo + ';--hi:' + dm.hi + '}'"></style>
    <p id="p" data-m-ex:.="dm.note"></p>
    <span id="semi" data-m-ex:.="dm.n + 1;"></span>
    <span id="semi2" data-m-ex:.="dm.n + 3;;"></span>
    <span id="scmt" data-m-ex:.="dm.n + 4; // trailing comment"></span>
    <span id="cmt" data-m-ex:.="dm.n + 2 // don't break;"></span>
    <button id="btn" data-m-ex@.click="const x = dm.lo + '|' + dm.hi; if (x) dmSet('out', x)">go</button>`)
  await tick(10)
  assert.strictEqual(document.getElementById('p').textContent, 'will return soon')
  assert.strictEqual(document.getElementById('st').textContent, ':root{--lo:#112233;--hi:#445566}')
  assert.strictEqual(document.getElementById('semi').textContent, '5')
  assert.strictEqual(document.getElementById('semi2').textContent, '7')
  assert.strictEqual(document.getElementById('scmt').textContent, '8')
  assert.strictEqual(document.getElementById('cmt').textContent, '6')
  document.getElementById('btn').click()
  await tick(10)
  assert.strictEqual(window.dm.out, '#112233|#445566')
  assert.deepStrictEqual(errors, [])
})

test('conditional detail.preventDefault() works on keydown without ^prevent', async () => {
  const { window, document, errors } = await page(`
    <div data-m-si='{"handled":false}'></div>
    <input id="inp" data-m-ex@.keydown="if (detail.key === 'Enter') { detail.preventDefault(); dmSet('handled', true) }">`)
  await tick(10)
  const evEnter = new window.KeyboardEvent('keydown', { key: 'Enter', cancelable: true, bubbles: true })
  document.getElementById('inp').dispatchEvent(evEnter)
  assert.strictEqual(evEnter.defaultPrevented, true)
  assert.strictEqual(window.dm.handled, true)

  const evA = new window.KeyboardEvent('keydown', { key: 'a', cancelable: true, bubbles: true })
  document.getElementById('inp').dispatchEvent(evA)
  assert.strictEqual(evA.defaultPrevented, false)
  assert.deepStrictEqual(errors, [])
})

test('light-DOM WC wires template children before host props so initial @.<prop> CustomEvents are delivered', async () => {
  const { window, document, errors } = await page(`
    <div data-m-si='{"cfg":{"label":"ready"}}'></div>
    <template data-m-wc="mx-light-ev" data-m-wc-props="cfg">
      <span class="out" data-m-ex@.cfg="el.textContent = detail.detail.label"></span>
    </template>
    <mx-light-ev id="w" data-m-ex:.cfg@cfg></mx-light-ev>`)
  await tick(20)
  assert.strictEqual(document.querySelector('#w .out').textContent, 'ready')
  window.dmSet('cfg', { label: 'updated' })
  await tick(10)
  assert.strictEqual(document.querySelector('#w .out').textContent, 'updated')
  assert.deepStrictEqual(errors, [])
})
