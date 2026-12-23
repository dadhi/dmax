'use strict'

const { test } = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const { JSDOM } = require('jsdom')

const DMAX_SRC = fs.readFileSync(path.join(__dirname, '..', '..', 'dmax.js'), 'utf8')

function boot(html) {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    runScripts: 'dangerously', url: 'http://localhost/'
  })
  dom.window.eval(DMAX_SRC)
  dom.window.dmScan(dom.window.document.body)
  return { dom, win: dom.window, doc: dom.window.document }
}

test('^is, ^!is, ^if, ^!if, and ^else compose left-to-right as valueless zero-eval bindings', () => {
  const { dom, win, doc } = boot(`
    <div data-m-si='{"filter":"all","open":false,"status":null,"count":0}'>
      <a id="a-all" data-m-ex:.aria-current@filter^is.all^if.page>All</a>
      <a id="a-done" data-m-ex:.aria-current@filter^is.done^if.page>Done</a>
      <button id="b-not" data-m-ex:.aria-pressed@open^!is.true^str></button>
      <span id="s-yn" data-m-ex:.@open^if.yes^else.no></span>
      <span id="s-inv" data-m-ex:.@open^!if.closed^else.open></span>
      <span id="s-fb" data-m-ex:.@status^else.pending></span>
      <span id="s-zero" data-m-ex:.@count^else.99></span>
      <div id="cl" data-m-cl+active@filter^is.done></div>
    </div>
  `)
  try {
    assert.strictEqual(doc.getElementById('a-all').getAttribute('aria-current'), 'page')
    assert.strictEqual(doc.getElementById('a-done').hasAttribute('aria-current'), false)
    assert.strictEqual(doc.getElementById('b-not').getAttribute('aria-pressed'), 'true')
    assert.strictEqual(doc.getElementById('s-yn').textContent, 'no')
    assert.strictEqual(doc.getElementById('s-inv').textContent, 'closed')
    assert.strictEqual(doc.getElementById('s-fb').textContent, 'pending')
    assert.strictEqual(doc.getElementById('s-zero').textContent, '0')
    assert.strictEqual(doc.getElementById('cl').classList.contains('active'), false)

    win.dmSet({ filter: 'done', open: true, status: 'ok' })
    assert.strictEqual(doc.getElementById('a-all').hasAttribute('aria-current'), false)
    assert.strictEqual(doc.getElementById('a-done').getAttribute('aria-current'), 'page')
    assert.strictEqual(doc.getElementById('b-not').getAttribute('aria-pressed'), 'false')
    assert.strictEqual(doc.getElementById('s-yn').textContent, 'yes')
    assert.strictEqual(doc.getElementById('s-inv').textContent, 'open')
    assert.strictEqual(doc.getElementById('s-fb').textContent, 'ok')
    assert.strictEqual(doc.getElementById('cl').classList.contains('active'), true)
  } finally {
    dom.window.close()
  }
})

test('^toggle.a.b[.c...] cycles typed values cleanly while bare ^toggle stays boolean', () => {
  const { dom, win, doc } = boot(`
    <div data-m-si='{"flag":false,"rate":10,"density":"comfortable","mode":"light"}'>
      <button id="b-bool" data-m-ex:flag^toggle@.click></button>
      <button id="b-rate" data-m-ex:rate^toggle.10.30@.click></button>
      <button id="b-dens" data-m-ex:density^toggle.compact.comfortable@.click></button>
      <button id="b-tri" data-m-ex:mode^toggle.light.dark.auto@.click></button>
    </div>
  `)
  try {
    doc.getElementById('b-bool').click()
    assert.strictEqual(win.dm.flag, true)

    doc.getElementById('b-rate').click()
    assert.strictEqual(win.dm.rate, 30)
    doc.getElementById('b-rate').click()
    assert.strictEqual(win.dm.rate, 10)

    doc.getElementById('b-dens').click()
    assert.strictEqual(win.dm.density, 'compact')
    doc.getElementById('b-dens').click()
    assert.strictEqual(win.dm.density, 'comfortable')

    doc.getElementById('b-tri').click()
    assert.strictEqual(win.dm.mode, 'dark')
    doc.getElementById('b-tri').click()
    assert.strictEqual(win.dm.mode, 'auto')
    doc.getElementById('b-tri').click()
    assert.strictEqual(win.dm.mode, 'light')
  } finally {
    dom.window.close()
  }
})
