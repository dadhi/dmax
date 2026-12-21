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

test('a patch compiles its new complex expressions in one script', async () => {
  const { window, document, errors } = await noncePage('<div id="r"></div>')
  await tick()
  window.scripts = 0
  window.applyDmaxPatchElements({ html: `<div id="r"><b id="a" data-m-ex:.title="['a', 1].join('')"></b><i id="b" data-m-ex:.title="['b', 2].join('')"></i>
    <u id="c" data-m-ex:.title="['c', 3].join('')"></u><s id="d" data-m-ex:.title="['d', 4].join('')"></s></div>` })
  await tick()
  assert.deepStrictEqual(['a', 'b', 'c', 'd'].map((id) => document.getElementById(id).title), ['a1', 'b2', 'c3', 'd4'])
  assert.strictEqual(window.scripts, 1)
  assert.deepStrictEqual(errors, [])
})

test('fast-path expressions run with 0 scripts and 0 eval under strict CSP', async () => {
  const { window, document, errors } = await noncePage('<div id="r" data-m-si=\'{"n":4,"open":false,"mode":"dark","h":null}\'></div>')
  await tick()
  window.scripts = 0
  window.applyDmaxPatchElements({ html: `<div id="r">
    <span id="a" data-m-ex:.@n="val + 'rem'"></span>
    <span id="b" data-m-ex:.="dm.n * 2"></span>
    <span id="c" data-m-ex:.="dm.open ? 'Close' : 'Open'"></span>
    <span id="d" data-m-ex:.="dm.h?.status ?? 'ok'"></span>
    <span id="e" data-m-ex:.aria-pressed="dm.mode === 'dark' ? 'true' : 'false'"></span>
    <span id="f" data-m-ex:.="!dm.open"></span>
  </div>` })
  await tick()
  assert.strictEqual(document.getElementById('a').textContent, '4rem')
  assert.strictEqual(document.getElementById('b').textContent, '8')
  assert.strictEqual(document.getElementById('c').textContent, 'Open')
  assert.strictEqual(document.getElementById('d').textContent, 'ok')
  assert.strictEqual(document.getElementById('e').ariaPressed, 'true')
  assert.strictEqual(document.getElementById('f').textContent, 'true')
  assert.strictEqual(window.scripts, 0)
  assert.deepStrictEqual(errors, [])
})

test('a syntax error in one expression still compiles the others and names the bad one', async () => {
  const { window, document, errors } = await noncePage('<div id="r"></div>')
  window.applyDmaxPatchElements({ html: `<div id="r"><b id="a" data-m-ex:.title="'ok'"></b><i id="b" data-m-ex:.title="'x' +"></i></div>` })
  assert.strictEqual(document.getElementById('a').title, 'ok')
  assert.ok(errors.some((e) => e.includes('compile data-m-ex:.title')), errors.join('\n'))
})
