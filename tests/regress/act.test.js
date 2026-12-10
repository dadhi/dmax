const test = require('node:test'), assert = require('node:assert')
const { page, tick } = require('./page')

// Installs window.fetch before dmax loads; `respond(url, init, n)` builds each response.
const withFetch = (respond, body) => page(`<script>window.calls = []; window.fetch = (url, init) => {
  window.calls.push(init); return (${respond})(url, init, window.calls.length) }</script>${body}`)

test('removing the element stops its SSE stream and reconnects', async () => {
  const { window, document } = await withFetch(`(url, init, n) => Promise.resolve({ ok: true, status: 200,
    headers: { get: () => 'text/event-stream' },
    body: { getReader: () => ({ read: () => n % 2 ? new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))))
      : Promise.resolve({ done: true }) }) } })`, '<div id="s" data-m-get^sse^retry.10@_init="\'/s\'"></div>')
  await tick(20)
  assert.strictEqual(window.calls.length, 1)
  document.getElementById('s').remove()
  await tick(60)
  assert.strictEqual(window.calls[0].signal.aborted, true)
  assert.strictEqual(window.calls.length, 1)
})

test('a slower earlier response does not overwrite a newer one', async () => {
  const { window, document } = await withFetch(`(url, init, n) => new Promise((res, rej) => {
    init.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })))
    setTimeout(() => res({ ok: true, status: 200, headers: { get: () => 'text/plain' }, text: async () => n === 1 ? 'first' : 'second' }), n === 1 ? 40 : 5) })`,
    '<button id="b" data-m-get^stat.req:out@.click="\'/x\'"></button>')
  document.getElementById('b').click()
  document.getElementById('b').click()
  await tick(80)
  assert.strictEqual(window.dm.out, 'second')
  assert.strictEqual(window.dm.req.busy, false)
  assert.strictEqual(window.dm.req.err, null)
})

test('a non-2xx response is an error, not a result', async () => {
  const { window } = await withFetch(`() => Promise.resolve({ ok: false, status: 503, headers: { get: () => 'application/json' }, json: async () => ({ down: true }) })`,
    '<div data-m-get^stat.req:out@_init="\'/x\'"></div>')
  await tick(20)
  assert.strictEqual(window.dm.out, undefined)
  assert.strictEqual(window.dm.req.code, 503)
  assert.ok(window.dm.req.err)
})

test('a command whose answer re-renders its own button still completes', async () => {
  const { window, document } = await withFetch(`() => new Promise((res) => setTimeout(() => res({ ok: true, status: 200, headers: { get: () => 'text/plain' }, text: async () => 'done' }), 20))`,
    '<div id="w"><button id="b" data-m-post^stat.req:out@.click="\'/x\'"></button></div>')
  document.getElementById('b').click()
  document.getElementById('w').innerHTML = '<button id="b" data-m-post^stat.req:out@.click="\'/x\'"></button>'
  await tick(60)
  assert.strictEqual(window.dm.out, 'done')
  assert.strictEqual(window.dm.req.busy, false)
})

test('a failed request of a removed element does not retry', async () => {
  const { window, document } = await withFetch(`() => new Promise((_, rej) => setTimeout(() => rej(new TypeError('offline')), 20))`,
    '<button id="b" data-m-post^retry.10:out@.click="\'/x\'"></button>')
  document.getElementById('b').click()
  document.getElementById('b').remove()
  await tick(80)
  assert.strictEqual(window.calls.length, 1)
})

test('two actions sharing ^stat cancel each other without clobbering the winner', async () => {
  const { window, document } = await withFetch(`(url, init, n) => new Promise((res, rej) => {
    init.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })))
    setTimeout(() => res({ ok: true, status: 200, headers: { get: () => 'text/plain' }, text: async () => url }), n === 1 ? 50 : 15) })`,
    '<button id="a" data-m-get^stat.panel:out@.click="/panel/a"></button><button id="b" data-m-get^stat.panel:out@.click="/panel/b"></button>')
  document.getElementById('a').click()
  document.getElementById('b').click()
  assert.strictEqual(window.calls[0].signal.aborted, true)
  assert.strictEqual(window.dm.panel.busy, true)
  await tick(80)
  assert.strictEqual(window.dm.out, '/panel/b')
  assert.strictEqual(window.dm.panel.busy, false)
  assert.strictEqual(window.dm.panel.abort, null)
})

test('literal action URLs compile no script under a CSP nonce', async () => {
  const { window, document, errors } = await page(`<script>
    window.scripts = 0; const app = Element.prototype.appendChild
    Element.prototype.appendChild = function (n) { if (n && n.tagName === 'SCRIPT') window.scripts++; return app.call(this, n) }
    window.fetch = (url) => Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/plain' }, text: async () => url })
  </script><button id="b" data-m-get:out@.click="/api/items?a=1"></button>`, { nonce: 'n1' })
  document.getElementById('b').click()
  await tick(20)
  assert.strictEqual(window.dm.out, '/api/items?a=1')
  assert.strictEqual(window.scripts, 0)
  assert.deepStrictEqual(errors, [])
})

test('a hidden tab pauses an ^sse action and clears its open and busy stat', async () => {
  const { window, document } = await withFetch(`(url, init) => Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/event-stream' },
    body: { getReader: (k = 0) => ({ read: () => k++ ? new Promise((_, rej) => init.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))))
      : Promise.resolve({ done: false, value: new TextEncoder().encode(': hi\\n') }) }) } })`,
    '<div data-m-get^sse^stat.feed@_init="\'/s\'"></div>')
  let hidden = false
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  await tick(20)
  assert.strictEqual(window.dm.feed.open, true)
  hidden = true, document.dispatchEvent(new window.Event('visibilitychange'))
  assert.strictEqual(window.calls[0].signal.aborted, true)
  assert.strictEqual(window.dm.feed.open, false)
  assert.strictEqual(window.dm.feed.busy, false)
  hidden = false, document.dispatchEvent(new window.Event('visibilitychange'))
  await tick(20)
  assert.strictEqual(window.calls.length, 2)
  assert.strictEqual(window.dm.feed.open, true)
})

test('an action polls on an _interval trigger', async () => {
  const { window, document } = await withFetch(`(url, init, n) => Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/plain' }, text: async () => 'r' + n })`,
    '<div id="p" data-m-get:out@_interval.15="\'/poll\'"></div>')
  await tick(70)
  document.getElementById('p').remove()
  await tick(10)
  const n = window.calls.length
  assert.ok(n >= 2, 'polled ' + n)
  assert.strictEqual(window.dm.out, 'r' + n)
  await tick(40)
  assert.strictEqual(window.calls.length, n, 'stops with the element')
})

test('a retryable action failure logs dmAct fail on initial failure and terminal retry failure', async () => {
  const { window, errors } = await withFetch(`(url, init, n) => Promise.resolve({ ok: false, status: n === 1 ? 503 : 400, headers: { get: () => 'text/plain' } })`,
    '<div data-m-get^retry.10^stat.req@_init="/fail"></div>')
  await tick(60)
  assert.strictEqual(window.calls.length, 2)
  assert.strictEqual(window.dm.req.code, 400)
  assert.ok(errors.filter((e) => e.includes('dmAct fail')).length >= 2, 'expected both failures logged: ' + JSON.stringify(errors))
})
