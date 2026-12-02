const test = require('node:test'), assert = require('node:assert')
const { page } = require('./page')

test('data-m-sh binds and toggles without reading computed style', async () => {
  const { window, document } = await page(`<script>window.cs = 0; const g = window.getComputedStyle; window.getComputedStyle = (...a) => (window.cs++, g(...a))</script>
    <div data-m-si='{"on":false}'></div><p id="a" data-m-sh@on="dm.on">a</p><p id="b" style="display:flex" data-m-sh@on="dm.on">b</p><p id="c" style="display:none" data-m-sh@on="dm.on">c</p>`)
  const d = (id) => document.getElementById(id).style.display
  assert.deepStrictEqual([d('a'), d('b'), d('c')], ['none', 'none', 'none'])
  window.dmSet('on', true)
  assert.deepStrictEqual([d('a'), d('b'), d('c')], ['', 'flex', ''])
  assert.strictEqual(window.cs, 0)
})

test('data-m-sh clears the hidden attribute when showing', async () => {
  const { window, document } = await page(`<div data-m-si='{"on":false}'></div><p id="h" hidden data-m-sh@on="dm.on">hi</p>`)
  const h = document.getElementById('h')
  assert.strictEqual(h.style.display, 'none')
  window.dmSet('on', true)
  assert.strictEqual(h.hidden, false)
  assert.strictEqual(h.style.display, '')
})
