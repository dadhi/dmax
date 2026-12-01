const test = require('node:test'), assert = require('node:assert')
const { page, tick } = require('./page')

// fetch is installed before dmax loads; the window is closed after each test so retry timers stop
const withFetch = async (t, respond, body, pre = '') => {
  const p = await page(`<script>${pre}; window.calls = 0; window.fetch = (url, init) => (${respond})(url, init, ++window.calls)</script>${body}`)
  t.after(() => p.window.close())
  return p
}
const sse = (read) => `Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/event-stream' }, body: { getReader: () => ({ read: ${read} }) } })`

test('a stream that is open is no longer busy', async (t) => {
  const chunk = 'new TextEncoder().encode(`event: dm-signals\\ndata: dmSignals {"x":1}\\n\\n`)'
  const { window } = await withFetch(t, `() => ${sse(`(() => { let n = 0; return () => n++ ? new Promise(() => {}) : Promise.resolve({ done: false, value: ${chunk} }) })()`)}`,
    '<div data-m-get^sse^stat.feed@_init="\'/s\'"></div>')
  await tick(20)
  assert.deepStrictEqual([window.dm.x, window.dm.feed.open, window.dm.feed.busy], [1, true, false])
})

test('401 is final: no reconnect', async (t) => {
  const { window } = await withFetch(t, `() => Promise.resolve({ ok: false, status: 401, headers: { get: () => 'text/plain' } })`,
    '<div data-m-get^sse^retry.10^stat.feed@_init="\'/s\'"></div>')
  await tick(60)
  assert.strictEqual(window.calls, 1)
  assert.strictEqual(window.dm.feed.code, 401)
})

test('the reconnect delay is jittered between half and one and a half times ^retry', async (t) => {
  const { window } = await withFetch(t, `() => ${sse('() => Promise.resolve({ done: true })')}`,
    '<div data-m-get^sse^retry.60@_init="\'/s\'"></div>', 'Math.random = () => 0')
  await tick(45) // a fixed 60 ms delay has not reconnected yet; 0.5 x 60 = 30 ms has
  assert.ok(window.calls >= 2, 'calls ' + window.calls)
})

test('a stream that fails mid-way keeps its error in ^stat', async (t) => {
  const { window } = await withFetch(t, `() => ${sse(`(() => { let n = 0; return () => n++ ? Promise.reject(new TypeError('network lost')) : Promise.resolve({ done: false, value: new TextEncoder().encode(': hi' + String.fromCharCode(10)) }) })()`)}`,
    '<div data-m-get^sse^stat.feed@_init="\'/s\'"></div>')
  await tick(20)
  assert.strictEqual(window.dm.feed.err, 'network lost')
  assert.strictEqual(window.dm.feed.open, false)
})
