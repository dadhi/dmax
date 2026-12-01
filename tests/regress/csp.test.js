const test = require('node:test'), assert = require('node:assert')
const fs = require('fs'), path = require('path'), { JSDOM, VirtualConsole } = require('jsdom')
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'dmax.js'), 'utf8')

// jsdom has no CSP: a Function that throws stands in for a policy without 'unsafe-eval'.
const cspPage = (nonce) => new Promise((resolve) => {
  const errors = [], vc = new VirtualConsole()
  vc.on('error', (...a) => errors.push(a.map(String).join(' ')))
  const dom = new JSDOM(`<!doctype html><html${nonce ? ` data-nonce="${nonce}"` : ''}><body>
    <button id="b" data-m-ex:n@.click="40 + 2"></button>
    <script>window.Function = function () { throw new EvalError('unsafe-eval blocked by CSP') }</script>
    <script>${src}</script></body></html>`, { runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc })
  dom.window.addEventListener('load', () => resolve({ window: dom.window, errors }))
})

test('with a page nonce, expressions compile without eval (CSP without unsafe-eval)', async () => {
  const { window, errors } = await cspPage('n0nce')
  window.document.getElementById('b').click()
  assert.strictEqual(window.dm.n, 42)
  assert.deepStrictEqual(errors, [])
  assert.strictEqual(window.document.querySelectorAll('script').length, 2) // compile scripts are removed again
})
