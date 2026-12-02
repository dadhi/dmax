const test = require('node:test'), assert = require('node:assert')
const { page } = require('./page')

test('a morph replays no binding that targets window, document or history', async () => {
  const { window } = await page(`<script>window.pushes = 0; history.pushState = () => window.pushes++</script>
    <div data-m-si='{"h":"#a"}'></div><p id="p" data-m-ex:_history.push-state@h="[null, '', dm.h]">x</p>`)
  assert.strictEqual(window.pushes, 1)
  window.applyDmaxPatchElements({ html: `<p id="p" lang="en" data-m-ex:_history.push-state@h="[null, '', dm.h]">x</p>` })
  assert.strictEqual(window.pushes, 1)
})

test('markup inserted under data-m-no^scan stays unbound', async () => {
  const { window, document } = await page('<div id="r" data-m-no^scan><p>x</p></div>')
  window.applyDmaxPatchElements({ html: '<div id="r" data-m-no^scan><p>x</p><button id="b" data-m-ex:hits^inc@.click>+</button></div>' })
  document.getElementById('b').click()
  assert.strictEqual(window.dm.hits, undefined)
})

test('the compiled-expression cache stays bounded when markup keeps changing values', async () => {
  const { window, document } = await page('<p id="p" data-m-ex:.title="0">x</p>')
  for (let i = 1; i <= 1100; i++) window.applyDmaxPatchElements({ html: `<p id="p" data-m-ex:.title="${i}">x</p>` })
  assert.strictEqual(document.getElementById('p').title, '1100')
  assert.ok(window.eval('_compiledFnCache.size') <= 1024)
})
