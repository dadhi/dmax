const test = require('node:test'), assert = require('node:assert')
const { page, tick } = require('./page')

test('dmFetch GET sends filtered signals in query string and adds dm-request on same-origin', async () => {
  const { window, errors } = await page(`<script>
    window.calls = []
    window.fetch = (url, init) => {
      window.calls.push([url, init])
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({ ok: 1 }) })
    }
  </script><div data-m-si='{"page":3,"q":"hi","_priv":"x","obj":{"a":1}}'></div>`)

  const r1 = await window.dmFetch('/api/items', { send: 'all' })
  assert.strictEqual(r1.ok, true)
  assert.strictEqual(r1.payload.ok, 1)
  assert.ok(window.calls[0][0].includes('page=3'))
  assert.ok(window.calls[0][0].includes('q=hi'))
  assert.ok(window.calls[0][0].includes('obj=' + encodeURIComponent('{"a":1}')))
  assert.ok(!window.calls[0][0].includes('_priv'))
  assert.strictEqual(window.calls[0][1].headers['dm-request'], '1')

  await window.dmFetch('/api/items', { send: ['page'] })
  assert.ok(window.calls[1][0].includes('page=3'))
  assert.ok(!window.calls[1][0].includes('q=hi'))

  await window.dmFetch('/api/items', { send: /^q$/ })
  assert.ok(window.calls[2][0].includes('q=hi'))
  assert.ok(!window.calls[2][0].includes('page=3'))

  await window.dmFetch('https://other.example/x', { send: { k: 'v' } })
  assert.strictEqual(window.calls[3][1].headers['dm-request'], undefined)
  assert.deepStrictEqual(errors, [])
})

test('dmFetch POST sends JSON body and applies SSE response patches + stat signals', async () => {
  const { window, document, errors } = await page(`<script>
    window.calls = []
    window.fetch = (url, init) => {
      window.calls.push([url, init])
      const sse = 'event: dm-element\\ndata: <p id="msg">saved</p>\\n\\nevent: dm-signals\\ndata: {"saved":true}\\n\\n'
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/event-stream' }, text: async () => sse })
    }
  </script><div data-m-si='{"saved":false}'></div><p id="msg">old</p>`)

  const r = await window.dmFetch('/api/save', { method: 'POST', send: { name: 'ada' }, stat: '_req' })
  assert.strictEqual(r.ok, true)
  assert.strictEqual(window.calls[0][1].headers['content-type'], 'application/json')
  assert.strictEqual(window.calls[0][1].body, '{"name":"ada"}')
  assert.strictEqual(document.getElementById('msg').textContent, 'saved')
  assert.strictEqual(window.dm.saved, true)
  assert.strictEqual(window.dm._req.busy, false)
  assert.strictEqual(window.dm._req.complete, true)
  assert.strictEqual(window.dm._req.code, 200)
  assert.deepStrictEqual(errors, [])
})

test('dmFetch key aborts superseded in-flight request and dmFetch.abort cancels by key', async () => {
  const { window, errors } = await page(`<script>
    window.aborts = []
    window.fetch = (url, init) => new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => { window.aborts.push(url); reject(Object.assign(new Error('aborted'), { name: 'AbortError' })) })
    })
  </script>`)

  const p1 = window.dmFetch('/api/a', { key: 'search' })
  const p2 = window.dmFetch('/api/b', { key: 'search' })
  const r1 = await p1
  assert.strictEqual(r1.aborted, true)
  assert.deepStrictEqual([...window.aborts], ['/api/a'])

  window.dmFetch.abort('search')
  const r2 = await p2
  assert.strictEqual(r2.aborted, true)
  assert.deepStrictEqual([...window.aborts], ['/api/a', '/api/b'])
  assert.deepStrictEqual(errors, [])
})

test('dmFetch timeout resolves with { ok: false, aborted: true, timedOut: true }', async () => {
  const { window, errors } = await page(`<script>
    window.fetch = (url, init) => new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))
    })
  </script>`)

  const r = await window.dmFetch('/api/slow', { timeout: 25 })
  assert.strictEqual(r.ok, false)
  assert.strictEqual(r.aborted, true)
  assert.strictEqual(r.timedOut, true)
  assert.deepStrictEqual(errors, [])
})

test('dmFetch sse with openHidden:false pauses on hidden and resumes on visibilitychange', async () => {
  const { window, document, errors } = await page(`<script>
    window.fetchCount = 0
    window.abortedCount = 0
    window.fetch = (url, init) => {
      window.fetchCount++
      return new Promise((resolve, reject) => {
        init.signal.addEventListener('abort', () => { window.abortedCount++; reject(Object.assign(new Error('aborted'), { name: 'AbortError' })) })
      })
    }
  </script>`)

  let hidden = false
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  const p = window.dmFetch('/api/stream', { sse: true, openHidden: false, key: 's' })
  await tick(10)
  assert.strictEqual(window.fetchCount, 1)

  hidden = true
  document.dispatchEvent(new window.Event('visibilitychange'))
  await tick(10)
  assert.strictEqual(window.abortedCount, 1)

  hidden = false
  document.dispatchEvent(new window.Event('visibilitychange'))
  await tick(10)
  assert.strictEqual(window.fetchCount, 2)

  p.abort()
  await tick(10)
  assert.deepStrictEqual(errors, [])
})

test('dmFetch HTML response patches DOM elements by id', async () => {
  const { window, document, errors } = await page(`<script>
    window.fetch = () => Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/html; charset=utf-8' }, text: async () => '<div id="box">updated</div>' })
  </script><div id="box">before</div>`)

  const r = await window.dmFetch('/api/frag')
  assert.strictEqual(r.ok, true)
  assert.strictEqual(document.getElementById('box').textContent, 'updated')
  assert.deepStrictEqual(errors, [])
})

test('dmFetch sse without retry cleans up visibilitychange listener when stream ends', async () => {
  const { window, document, errors } = await page(`<script>
    window.fetchCount = 0
    window.fetch = () => {
      window.fetchCount++
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/event-stream' }, text: async () => 'event: dm-signals\\ndata: {"done":true}\\n\\n' })
    }
  </script><div data-m-si='{"done":false}'></div>`)

  let hidden = false
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  await window.dmFetch('/api/once', { sse: true, openHidden: false })
  assert.strictEqual(window.dm.done, true)
  assert.strictEqual(window.fetchCount, 1)

  hidden = true
  document.dispatchEvent(new window.Event('visibilitychange'))
  hidden = false
  document.dispatchEvent(new window.Event('visibilitychange'))
  await tick(15)
  assert.strictEqual(window.fetchCount, 1)
  assert.deepStrictEqual(errors, [])
})

test('dmFetch abort clears stat.busy and stat.abort while key superseding keeps new request busy', async () => {
  const { window, errors } = await page(`<script>
    window.fetch = (url, init) => new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))
    })
  </script>`)

  const p1 = window.dmFetch('/api/one', { key: 'k', stat: '_st' })
  assert.strictEqual(window.dm._st.busy, true)
  const p2 = window.dmFetch('/api/two', { key: 'k', stat: '_st' })
  await p1
  assert.strictEqual(window.dm._st.busy, true)
  assert.strictEqual(typeof window.dm._st.abort, 'function')

  window.dmFetch.abort('k')
  await p2
  assert.strictEqual(window.dm._st.busy, false)
  assert.strictEqual(window.dm._st.abort, null)
  assert.deepStrictEqual(errors, [])
})

test('dmFetch non-SSE POST with vt:true does not re-POST on server retry: frame', async () => {
  const { window, errors } = await page(`<script>
    window.fetchCount = 0
    window.fetch = () => {
      window.fetchCount++
      return Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/event-stream' }, text: async () => 'retry: 10\\nevent: dm-signals\\ndata: {"n":1}\\n\\n' })
    }
  </script><div data-m-si='{"n":0}'></div>`)

  await window.dmFetch('/api/act', { method: 'POST', vt: true })
  await tick(40)
  assert.strictEqual(window.fetchCount, 1)
  assert.strictEqual(window.dm.n, 1)
  assert.deepStrictEqual(errors, [])
})

test('dmFetch timeout covers slow response body after headers arrive', async () => {
  const { window, errors } = await page(`<script>
    window.fetch = (url, init) => Promise.resolve({
      ok: true, status: 200,
      headers: { get: () => 'text/plain' },
      text: () => new Promise((resolve, reject) => {
        init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))
      })
    })
  </script>`)

  const r = await window.dmFetch('/api/slow-body', { timeout: 25 })
  assert.strictEqual(r.ok, false)
  assert.strictEqual(r.aborted, true)
  assert.strictEqual(r.timedOut, true)
  assert.deepStrictEqual(errors, [])
})

test('dmFetch rapid hide/show on SSE keeps replacement stream abortable and stat.busy accurate', async () => {
  const { window, document, errors } = await page(`<script>
    window.aborts = 0
    window.fetch = (url, init) => new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => { window.aborts++; reject(Object.assign(new Error('aborted'), { name: 'AbortError' })) })
    })
  </script>`)

  let hidden = false
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  const p = window.dmFetch('/api/stream', { sse: true, openHidden: false, stat: '_s' })
  assert.strictEqual(window.dm._s.busy, true)

  hidden = true
  document.dispatchEvent(new window.Event('visibilitychange'))
  assert.strictEqual(window.dm._s.busy, false)

  hidden = false
  document.dispatchEvent(new window.Event('visibilitychange'))
  await tick(10)
  assert.strictEqual(window.dm._s.busy, true)

  p.abort()
  assert.strictEqual(window.aborts, 2)
  assert.strictEqual(window.dm._s.busy, false)
  assert.deepStrictEqual(errors, [])
})

test('dmFetch sse respects user Accept header casing without adding duplicate accept key', async () => {
  const { window, errors } = await page(`<script>
    window.hdrs = null
    window.fetch = (url, init) => { window.hdrs = init.headers; return Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/plain' }, text: async () => 'ok' }) }
  </script>`)

  await window.dmFetch('/api/custom', { sse: true, headers: { Accept: 'text/plain' } })
  assert.strictEqual(window.hdrs.Accept, 'text/plain')
  assert.strictEqual(window.hdrs.accept, undefined)
  assert.deepStrictEqual(errors, [])
})

test('two dmFetch calls sharing a stat: the newer one cancels the older one', async () => {
  const { window } = await page()
  const inits = []
  window.fetch = (url, init) => (inits.push(init), new Promise((res, rej) => {
    init.signal.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })))
    setTimeout(() => res({ ok: true, status: 200, headers: { get: () => 'text/plain' }, text: async () => url }), 20)
  }))
  const a = window.dmFetch('/a', { stat: '_st' }), b = window.dmFetch('/b', { stat: '_st' })
  assert.strictEqual(inits[0].signal.aborted, true)
  assert.strictEqual((await a).aborted, true)
  assert.strictEqual((await b).payload, '/b')
  assert.strictEqual(window.dm._st.busy, false)
})
