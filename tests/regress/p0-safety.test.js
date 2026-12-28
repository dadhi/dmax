const test = require('node:test'), assert = require('node:assert')
const { page, tick } = require('./page')

const stream = (window, chunks) => ({
  getReader() {
    const enc = new window.TextEncoder()
    let i = 0
    return {
      read: async () => i < chunks.length ? { done: false, value: enc.encode(chunks[i++]) } : { done: true }
    }
  }
})

test('dmSet / dmSetHost / dm-signals reject prototype-pollution path segments', async () => {
  const { window, document } = await page('<div id="h" data-m-si:_wc=\'{"a":{}}\'></div>')
  const h = document.getElementById('h')
  window.dm.user = JSON.parse('{"name":"Ada"}')
  window.dmSet('user.__proto__.polluted', 1)
  window.dmSet('user.constructor.prototype.polluted', 2)
  window.dmSetHost(h, 'a.__proto__.polluted', 3)
  window.dmSetHost(h, 'a.constructor.prototype.polluted', 4)
  window.applyDmaxSse('event: dm-signals\ndata: {"user":{"__proto__":{"polluted":5},"constructor":{"prototype":{"polluted":6}},"ok":true}}\n\n')
  assert.strictEqual(({}).polluted, undefined)
  assert.strictEqual(window.Object.prototype.polluted, undefined)
  assert.strictEqual(window.dm.user.ok, true)
  assert.strictEqual(Object.prototype.hasOwnProperty.call(window.dm.user, '__proto__'), false)
})

test('consumeDmaxSseStream discards incomplete truncated frames on abrupt network EOF', async () => {
  const { window, document } = await page('<div id="box">clean</div>')
  const n = await window.consumeDmaxSseStream(stream(window, [
    'event: dm-signals\ndata: {"good":1}\n\n',
    'event: dm-element\ndata: <div id="box">TRUNCATED'
  ]), 't')
  assert.strictEqual(n, 1)
  assert.strictEqual(window.dm.good, 1)
  assert.strictEqual(document.getElementById('box').textContent, 'clean')
})

test('consumeDmaxSseStream drops oversized runaway SSE frame and recovers cleanly on next frame', async () => {
  const { window, errors } = await page()
  const bigChunk = 'x'.repeat(2 * 1024 * 1024)
  const n = await window.consumeDmaxSseStream(stream(window, [
    'event: dm-signals\n',
    'data: {"big":"' + bigChunk + '\n',
    'data: ' + bigChunk + '\n',
    'data: ' + bigChunk + '"}\n\n',
    'event: dm-signals\ndata: {"after":42}\n\n'
  ]), 't')
  assert.strictEqual(n, 1)
  assert.strictEqual(window.dm.after, 42)
  assert.strictEqual(window.dm.big, undefined)
  assert.ok(errors.some((e) => e.includes('SSE event too large')))
})

test('detached ^sse element does not reopen on visibilitychange', async (t) => {
  let calls = 0
  const p = await page(`<script>
    window.calls = 0
    window.fetch = () => {
      window.calls++
      return Promise.resolve({
        ok: true, status: 200,
        headers: { get: () => 'text/event-stream' },
        body: { getReader: () => ({ read: () => new Promise(() => {}) }) }
      })
    }
  </script><div id="s" data-m-get^sse@_init="/s"></div>`)
  t.after(() => p.window.close())
  const { window, document } = p
  await tick(15)
  calls = window.calls
  assert.strictEqual(calls, 1)
  let hidden = true
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  document.dispatchEvent(new window.Event('visibilitychange'))
  await tick(10)
  document.getElementById('s').remove()
  await tick(10)
  hidden = false
  document.dispatchEvent(new window.Event('visibilitychange'))
  await tick(15)
  assert.strictEqual(window.calls, 1)
})
