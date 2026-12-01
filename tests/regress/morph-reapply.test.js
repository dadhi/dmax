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
