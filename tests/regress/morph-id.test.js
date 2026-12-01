const test = require('node:test'), assert = require('node:assert')
const { page } = require('./page')

test('an incoming element with an id never takes over an element without it', async () => {
  const { window, document } = await page('<div id="r"><b>keep</b><i class="idle">idle</i></div>')
  const idle = document.querySelector('.idle')
  window.applyDmaxPatchElements({ html: '<div id="r"><b>keep</b><i id="item" class="item" data-m-no^morph>item</i></div>' })
  const item = document.getElementById('item')
  assert.ok(item, 'the keyed node is inserted')
  assert.strictEqual(item.className, 'item')
  assert.strictEqual(idle.isConnected, false)
  assert.strictEqual(document.getElementById('r').children.length, 2)
})
