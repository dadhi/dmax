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
