const test = require('node:test'), assert = require('node:assert')
const { page } = require('./page')

// jsdom has no ReadableStream: a reader that yields one encoded chunk per read
const stream = (window, chunks) => ({
  getReader() { const enc = new window.TextEncoder(); let i = 0; return { read: async () => i < chunks.length ? { done: false, value: enc.encode(chunks[i++]) } : { done: true } } }
})

test('dm-signals accepts the raw JSON body documented in protocol.md', async () => {
  const { window } = await page()
  window.applyDmaxSse('event: dm-signals\ndata: {"count":1,"user":{"name":"Ada"}}\n\n')
  assert.strictEqual(window.dm.count, 1)
  assert.strictEqual(window.dm.user.name, 'Ada')
})

test('dm-signals raw JSON may span data lines and chunk boundaries', async () => {
  const { window } = await page()
  await window.consumeDmaxSseStream(stream(window, ['event: dm-signals\ndata: {"a":', '1,\ndata: "b":2}\n', '\n']), 't')
  assert.deepStrictEqual([window.dm.a, window.dm.b], [1, 2])
})

test('a long stream keeps a count, not a history of applied payloads', async () => {
  const { window } = await page()
  const n = await window.consumeDmaxSseStream(stream(window, ['event: dm-signals\ndata: {"x":1}\n\n', 'event: dm-signals\ndata: {"x":2}\n\n']), 't')
  assert.strictEqual(n, 2)
  assert.strictEqual(window.dm.x, 2)
})

test('multi-root dm-element supports per-element data-m-mode and data-m-target', async () => {
  const { window, document } = await page('<div id="hdr">old</div><ul id="list"><li id="a">A</li><li id="drop">Drop</li></ul>')
  window.applyDmaxSse(
    'event: dm-element\n' +
    'data: <div id="hdr">new</div><li id="b" data-m-mode="prepend" data-m-target="#list">B</li><li id="drop" data-m-mode="remove"></li>\n\n'
  )
  assert.strictEqual(document.getElementById('hdr').textContent, 'new')
  assert.deepStrictEqual(Array.from(document.querySelectorAll('#list li')).map((li) => li.id), ['b', 'a'])
  assert.strictEqual(document.getElementById('b').hasAttribute('data-m-mode'), false)
  assert.strictEqual(document.getElementById('b').hasAttribute('data-m-target'), false)
})

test('dm-elements useViewTransition wraps DOM patch in startViewTransition', async () => {
  const { window, document } = await page('<div id="box">a</div>')
  let calls = 0
  document.startViewTransition = (cb) => { calls++; cb(); return { finished: Promise.resolve() } }
  window.applyDmaxSse('event: dm-elements\ndata: useViewTransition true\ndata: elements <div id="box">b</div>\n\n')
  assert.strictEqual(calls, 1)
  assert.strictEqual(document.getElementById('box').textContent, 'b')
})
