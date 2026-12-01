const test = require('node:test'), assert = require('node:assert')
const { page } = require('./page')

test('morph reads no layout properties (no forced style/layout per node)', async () => {
  const { window, document } = await page('<ul id="l"><li class="a">1</li><li class="a">2</li><li class="a">3</li></ul>')
  let reads = 0
  for (const el of [document.getElementById('l'), ...document.querySelectorAll('li')])
    for (const p of ['scrollTop', 'scrollLeft']) Object.defineProperty(el, p, { configurable: true, get() { reads++; return 0 }, set() {} })
  window.applyDmaxPatchElements({ html: '<ul id="l" class="x"><li class="b">1</li><li class="a">two</li><li class="b">3</li></ul>' })
  assert.deepStrictEqual([...document.querySelectorAll('li')].map((li) => li.className + li.textContent), ['b1', 'atwo', 'b3'])
  assert.strictEqual(reads, 0)
})
