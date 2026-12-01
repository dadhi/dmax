const test = require('node:test'), assert = require('node:assert')
const { page } = require('./page')

const patch = (window, html) => window.applyDmaxPatchElements({ html })

test('a new server value reaches an edited input that is not focused', async () => {
  const { window, document } = await page('<div id="f"><input id="i" value="1"><textarea id="t">a</textarea><input id="c" type="checkbox"></div>')
  const i = document.getElementById('i'), t = document.getElementById('t'), c = document.getElementById('c')
  i.value = 'typed'; t.value = 'typed'; c.checked = true
  patch(window, '<div id="f"><input id="i" value="5"><textarea id="t">b</textarea><input id="c" type="checkbox"></div>')
  assert.deepStrictEqual([i.value, t.value, c.checked], ['5', 'b', true]) // checked attr unchanged: user state kept
  patch(window, '<div id="f"><input id="i" value="5"><textarea id="t">b</textarea><input id="c" type="checkbox" checked></div>')
  c.checked = false
  patch(window, '<div id="f"><input id="i" value="5"><textarea id="t">b</textarea><input id="c" type="checkbox"></div>')
  patch(window, '<div id="f"><input id="i" value="5"><textarea id="t">b</textarea><input id="c" type="checkbox" checked></div>')
  assert.strictEqual(c.checked, true)
})

test('the focused input keeps what the user is typing', async () => {
  const { window, document } = await page('<div id="f"><input id="i" value="1"></div>')
  const i = document.getElementById('i')
  i.focus(); i.value = 'typing'
  patch(window, '<div id="f"><input id="i" value="5"></div>')
  assert.strictEqual(i.value, 'typing')
})
