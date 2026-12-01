const test = require('node:test'), assert = require('node:assert')
const fs = require('fs'), path = require('path'), { JSDOM, VirtualConsole } = require('jsdom')
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'dmax.js'), 'utf8')

// A nonce'd page whose CSP blocks eval (jsdom has no CSP: Function throws instead); `scripts` counts every <script> put into <head>.
const noncePage = (body) => new Promise((resolve) => {
  const errors = [], vc = new VirtualConsole()
  vc.on('error', (...a) => errors.push(a.map(String).join(' ')))
  const dom = new JSDOM(`<!doctype html><html data-nonce="n0nce"><head></head><body>${body}
    <script>window.Function = function () { throw new EvalError('unsafe-eval blocked by CSP') }
      window.scripts = 0; new MutationObserver((rs) => { for (const r of rs) for (const n of r.addedNodes) if (n.tagName === 'SCRIPT') window.scripts++ }).observe(document.head, { childList: true })</script>
    <script>${src}</script></body></html>`, { runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc })
  dom.window.addEventListener('load', () => resolve({ window: dom.window, document: dom.window.document, errors }))
})
const tick = () => new Promise((r) => setTimeout(r, 0))

test('a patch compiles its new expressions in one script', async () => {
  const { window, document, errors } = await noncePage('<div id="r"></div>')
  await tick()
  window.scripts = 0
  window.applyDmaxPatchElements({ html: `<div id="r"><b id="a" data-m-ex:.title="'a' + 1"></b><i id="b" data-m-ex:.title="'b' + 2"></i>
    <u id="c" data-m-ex:.title="'c' + 3"></u><s id="d" data-m-ex:.title="'d' + 4"></s></div>` })
  await tick()
  assert.deepStrictEqual(['a', 'b', 'c', 'd'].map((id) => document.getElementById(id).title), ['a1', 'b2', 'c3', 'd4'])
  assert.strictEqual(window.scripts, 1)
  assert.deepStrictEqual(errors, [])
})

test('a syntax error in one expression still compiles the others and names the bad one', async () => {
  const { window, document, errors } = await noncePage('<div id="r"></div>')
  window.applyDmaxPatchElements({ html: `<div id="r"><b id="a" data-m-ex:.title="'ok'"></b><i id="b" data-m-ex:.title="'x' +"></i></div>` })
  assert.strictEqual(document.getElementById('a').title, 'ok')
  assert.ok(errors.some((e) => e.includes('compile data-m-ex:.title')), errors.join('\n'))
})
