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

test('final 4xx stops ^retry while 429 keeps retrying', async (t) => {
  const p403 = await withFetch(t, `() => Promise.resolve({ ok: false, status: 403, headers: { get: () => 'text/plain' } })`,
    '<div data-m-get^sse^retry.10^stat.feed@_init="/s"></div>')
  const p429 = await withFetch(t, `() => Promise.resolve({ ok: false, status: 429, headers: { get: () => 'text/plain' } })`,
    '<div data-m-get^sse^retry.10^stat.feed@_init="/s"></div>', 'Math.random = () => 0')
  await tick(50)
  assert.strictEqual(p403.window.calls, 1)
  assert.strictEqual(p403.window.dm.feed.code, 403)
  assert.ok(p429.window.calls >= 2, '429 calls ' + p429.window.calls)
})

test('SSE retry directive overrides reconnect delay', async (t) => {
  const chunk = 'new TextEncoder().encode(`retry: 15\\nevent: dm-signals\\ndata: {"n":1}\\n\\n`)'
  const { window } = await withFetch(t, `() => ${sse(`(() => { let n = 0; return () => n++ ? Promise.resolve({ done: true }) : Promise.resolve({ done: false, value: ${chunk} }) })()`)}`,
    '<div data-m-get^sse^retry.5000@_init="/s"></div>', 'Math.random = () => 0')
  await tick(45)
  assert.strictEqual(window.dm.n, 1)
  assert.ok(window.calls >= 2, 'calls ' + window.calls)
})

test('^sse receiving 200 text/html patches elements and does not retry', async (t) => {
  const { window, document } = await withFetch(t, `() => Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/html' }, text: async () => '<p id="box">updated</p>' })`,
    '<p id="box">before</p><div data-m-get^sse^retry.10@_init="/s"></div>')
  await tick(40)
  assert.strictEqual(document.getElementById('box').textContent, 'updated')
  assert.strictEqual(window.calls, 1)
})

test('^vis pauses an SSE stream while hidden and reopens when visible', async (t) => {
  const { window, document } = await withFetch(t, `(url, init) => Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/event-stream' },
    body: { getReader: () => ({ read: () => new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })))) }) } })`,
    '<div data-m-get^sse^vis@_init="/s"></div>')
  await tick(15)
  assert.strictEqual(window.calls, 1)
  let hidden = true
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  document.dispatchEvent(new window.Event('visibilitychange'))
  await tick(15)
  assert.strictEqual(window.calls, 1)
  hidden = false
  document.dispatchEvent(new window.Event('visibilitychange'))
  await tick(15)
  assert.strictEqual(window.calls, 2)
})

test('^sse sends Last-Event-ID on reconnect and clears it on empty id:', async (t) => {
  const { window } = await withFetch(t, `(url, init, n) => {
    window.seenIds.push(init.headers['Last-Event-ID'] || '')
    const text = n === 1 ? 'id: 42\\nevent: dm-signals\\ndata: {"v":1}\\n\\n' : n === 2 ? 'id:\\nevent: dm-signals\\ndata: {"v":2}\\n\\n' : ''
    let sent = false
    return Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/event-stream' },
      body: { getReader: () => ({ read: () => sent || !text ? Promise.resolve({ done: true }) : (sent = true, Promise.resolve({ done: false, value: new TextEncoder().encode(text) })) }) } })
  }`, '<div data-m-get^sse^retry.10@_init="/s"></div>', 'window.seenIds = []; Math.random = () => 0')
  await tick(55)
  assert.ok(window.seenIds.length >= 3, 'seen ' + JSON.stringify(window.seenIds))
  assert.deepStrictEqual(Array.from(window.seenIds.slice(0, 3)), ['', '42', ''])
})

test('dm-close ends an SSE stream without retrying or reopening on visibilitychange', async (t) => {
  const chunk = 'new TextEncoder().encode(`event: dm-signals\\ndata: {"ok":1}\\n\\nevent: dm-close\\ndata: session ended\\n\\n`)'
  const { window, document } = await withFetch(t, `() => ${sse(`(() => { let n = 0; return () => n++ ? new Promise(() => {}) : Promise.resolve({ done: false, value: ${chunk} }) })()`)}`,
    '<div data-m-get^sse^vis^retry.10^stat.feed@_init="/s"></div>', 'Math.random = () => 0')
  await tick(45)
  assert.strictEqual(window.calls, 1)
  assert.deepStrictEqual([window.dm.ok, window.dm.feed.open, window.dm.feed.close, window.dm.feed.err], [1, false, true, 'session ended'])
  let hidden = true
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  document.dispatchEvent(new window.Event('visibilitychange'))
  hidden = false
  document.dispatchEvent(new window.Event('visibilitychange'))
  await tick(25)
  assert.strictEqual(window.calls, 1)
})
