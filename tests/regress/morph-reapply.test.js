const test = require('node:test'), assert = require('node:assert')
const { page } = require('./page')

test('attributes a binding owns survive a morph that rewrites them', async () => {
  const { window, document } = await page(`<div id="r" data-m-si='{"on":true,"tip":"live"}'>
    <p id="p" class="base" data-m-cl+hot@on data-m-ex:.title@tip>x</p></div>`)
  const p = document.getElementById('p')
  assert.deepStrictEqual([p.className, p.title], ['base hot', 'live'])
  // server markup carries neither the bound class nor the bound title, and changes another attribute
  window.applyDmaxPatchElements({ html: '<p id="p" class="base" lang="en" data-m-cl+hot@on data-m-ex:.title@tip>x</p>' })
  assert.deepStrictEqual([p.className, p.title, p.lang], ['base hot', 'live', 'en'])
})

test('triggerless element-target data-m-ex replays when morph updates its attributes', async () => {
  const { window, document } = await page(`<div id="b" data-slot="2" data-m-ex:.style.--slot="el.dataset.slot"></div>`)
  const b = document.getElementById('b')
  assert.strictEqual(b.style.getPropertyValue('--slot'), '2')
  window.applyDmaxPatchElements({ html: '<div id="b" data-slot="7" data-m-ex:.style.--slot="el.dataset.slot"></div>' })
  assert.strictEqual(b.style.getPropertyValue('--slot'), '7')
})

test('morph does not thrash binding-owned attributes when server markup is unchanged', async () => {
  const { window, document } = await page(`<div data-m-si='{"on":false,"busy":true}'>
    <p id="h" data-m-sh@on="dm.on">x</p><button id="btn" data-m-ex:.disabled@busy="dm.busy">go</button></div>`)
  const h = document.getElementById('h'), btn = document.getElementById('btn')
  let removes = 0
  for (const el of [h, btn]) { const orig = el.removeAttribute.bind(el); el.removeAttribute = (n) => (removes++, orig(n)) }
  window.applyDmaxPatchElements({ html: '<p id="h" data-m-sh@on="dm.on">x</p>' })
  window.applyDmaxPatchElements({ html: '<button id="btn" data-m-ex:.disabled@busy="dm.busy">go</button>' })
  assert.strictEqual(removes, 0)
  assert.strictEqual(h.style.display, 'none')
  assert.strictEqual(btn.disabled, true)
  // removing the binding removes the attribute it owned
  window.applyDmaxPatchElements({ html: '<button id="btn">go</button>' })
  assert.strictEqual(btn.disabled, false)
})
