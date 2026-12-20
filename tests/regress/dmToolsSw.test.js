const test = require('node:test')
const assert = require('node:assert')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { JSDOM } = require('jsdom')

const SW_SRC = fs.readFileSync(path.join(process.cwd(), 'dm-tools-sw.js'), 'utf8')
const DMAX_SRC = fs.readFileSync(path.join(process.cwd(), 'dmax.js'), 'utf8')

function loadSw({ manual = false, query = '', fetchImpl } = {}) {
  const listeners = new Map()
  const sandbox = {
    TextEncoder,
    TextDecoder,
    ReadableStream,
    Response,
    URL,
    setTimeout,
    clearTimeout,
    DM_TOOLS_SW_MANUAL: manual,
    location: { href: `http://localhost/dm-tools-sw.js${query}`, origin: 'http://localhost' },
    skipWaiting: () => {},
    clients: { claim: () => Promise.resolve() },
    addEventListener(type, fn) { listeners.set(type, fn) },
    fetch: fetchImpl || (async () => new Response('ok'))
  }
  sandbox.self = sandbox
  vm.runInNewContext(SW_SRC, sandbox)
  return { sandbox, listeners }
}

function makeFetchEvent(url, method = 'GET', mode = 'cors', clientId = '') {
  let responded = null
  return {
    clientId,
    request: { url, method, mode },
    respondWith(p) { responded = Promise.resolve(p) },
    getResponse: () => responded
  }
}

test('dm-tools-sw serves dmax-powered /__dmt__/ui, taps SSE off-thread, streams data-m-v patches, and clears', async () => {
  const enc = new TextEncoder()
  const { listeners } = loadSw({
    fetchImpl: async () => {
      const body = new ReadableStream({
        start(ctrl) {
          ctrl.enqueue(enc.encode('event: dm-element\ndata: <div id="row-1">hi</div>\n\n'))
          ctrl.enqueue(enc.encode('event: dm-signals\ndata: {"count":7}\n\n'))
          ctrl.close()
        }
      })
      return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } })
    }
  })

  const onFetch = listeners.get('fetch')
  assert.strictEqual(typeof onFetch, 'function', 'registers fetch listener in standalone mode')

  // Static assets are bypassed (zero SW interception overhead)
  const staticEv = makeFetchEvent('http://localhost/app.js')
  assert.strictEqual(onFetch(staticEv), false, 'ignores static .js assets')
  assert.strictEqual(staticEv.getResponse(), null, 'does not call respondWith for static assets')

  // /__dmt__/ui returns declarative dmax HTML
  const uiEv = makeFetchEvent('http://localhost/__dmt__/ui')
  assert.strictEqual(onFetch(uiEv), true)
  const uiHtml = await (await uiEv.getResponse()).text()
  assert(uiHtml.includes('data-m-get^sse@_init="/__dmt__/stream"'), 'UI dogfoods dmax SSE stream')
  assert(uiHtml.includes('<script src="/dmax.js"></script>'), 'UI loads dmax.js')

  // Intercept /api/live SSE stream and consume app branch while SW taps the tee'd branch
  const apiEv = makeFetchEvent('http://localhost/api/live/42')
  assert.strictEqual(onFetch(apiEv), true)
  const appRes = await apiEv.getResponse()
  const appText = await appRes.text()
  assert(appText.includes('row-1'), 'app receives intact SSE stream')
  await new Promise((r) => setTimeout(r, 30))

  // /__dmt__/stream emits dm-signals and data-m-v keyed dm-element rows
  const streamEv = makeFetchEvent('http://localhost/__dmt__/stream')
  assert.strictEqual(onFetch(streamEv), true)
  const streamRes = await streamEv.getResponse()
  const reader = streamRes.body.getReader()
  const firstChunk = new TextDecoder().decode((await reader.read()).value)
  assert(firstChunk.includes('event: dm-signals'), 'stream emits dm-signals')
  assert(firstChunk.includes('event: dm-element'), 'stream emits dm-element')
  assert(firstChunk.includes('data-m-v="v'), 'rows carry data-m-v keys for O(1) dmax morphing')
  assert(firstChunk.includes('/api/live/:id'), 'dynamic numeric route normalized to /api/live/:id')
  assert(firstChunk.includes('#row-1'), 'extracts morphed target id')

  // POST /__dmt__/clear resets captured events and notifies connected streams
  const clearEv = makeFetchEvent('http://localhost/__dmt__/clear', 'POST')
  assert.strictEqual(onFetch(clearEv), true)
  const clearTxt = await (await clearEv.getResponse()).text()
  assert(clearTxt.includes('"count":0'), 'clear resets count to 0')
  await reader.cancel()
})

test('dm-tools-sw /__dmt__/ui boots cleanly with real dmax.js and drives CSS filter via data-f', async () => {
  const { listeners } = loadSw()
  const uiEv = makeFetchEvent('http://localhost/__dmt__/ui')
  listeners.get('fetch')(uiEv)
  const rawHtml = await (await uiEv.getResponse()).text()
  const html = rawHtml.replace('<script src="/dmax.js"></script>', '')
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'http://localhost/__dmt__/ui' })
  const { window } = dom, { document } = window
  window.fetch = async () => ({ ok: true, status: 200, headers: { get: () => 'text/event-stream' }, text: async () => '' })
  window.eval(DMAX_SRC)
  await new Promise((r) => setTimeout(r, 40))
  const main = document.querySelector('main')
  assert.strictEqual(main.dataset.f, 'all', 'initial data-f is all')
  document.querySelector('button[data-k="morph"]').click()
  await new Promise((r) => setTimeout(r, 20))
  assert.strictEqual(main.dataset.f, 'morph', 'clicking Morph button updates main[data-f] for pure-CSS filtering')
  window.dmSet('count', 42)
  assert.strictEqual(document.querySelector('.stat b').textContent, '42', 'dm-signals updates count reactively')
})

test('dm-tools-sw supports DM_TOOLS_SW_MANUAL composition and rejects cross-origin ?dmax= injection', async () => {
  const { sandbox, listeners } = loadSw({ manual: true, query: '?prefix=/api/&dmax=https://evil.example/x.js' })
  assert.strictEqual(listeners.has('fetch'), false, 'manual mode does not attach its own fetch listener')
  assert.strictEqual(typeof sandbox.dmToolsSwHandle, 'function', 'exposes self.dmToolsSwHandle')
  const nonApi = makeFetchEvent('http://localhost/other/endpoint')
  assert.strictEqual(sandbox.dmToolsSwHandle(nonApi), false, 'respects ?prefix=/api/ filter')
  const uiEv = makeFetchEvent('http://localhost/__dmt__/ui')
  assert.strictEqual(sandbox.dmToolsSwHandle(uiEv), true)
  const uiHtml = await (await uiEv.getResponse()).text()
  assert(uiHtml.includes('<script src="/dmax.js"></script>'), 'rejects cross-origin ?dmax= param and falls back to /dmax.js')
})

test('dm-tools-sw isolates traffic per clientId via ?client= so embedded widgets do not mix with parent dashboards', async () => {
  const { listeners } = loadSw()
  const onFetch = listeners.get('fetch')

  const parentEv = makeFetchEvent('http://localhost/api/parent-metrics', 'GET', 'cors', 'parent-dash')
  const widgetEv = makeFetchEvent('http://localhost/api/widget-items', 'POST', 'cors', 'widget-1')
  onFetch(parentEv); await parentEv.getResponse()
  onFetch(widgetEv); await widgetEv.getResponse()

  const uiEv = makeFetchEvent('http://localhost/__dmt__/ui?client=widget-1')
  onFetch(uiEv)
  const uiHtml = await (await uiEv.getResponse()).text()
  assert(uiHtml.includes('data-m-get^sse@_init="/__dmt__/stream?client=widget-1"'), 'UI threads ?client= through to SSE stream URL')

  const streamEv = makeFetchEvent('http://localhost/__dmt__/stream?client=widget-1')
  onFetch(streamEv)
  const reader = (await streamEv.getResponse()).body.getReader()
  const chunk = new TextDecoder().decode((await reader.read()).value)
  assert(chunk.includes('/api/widget-items'), 'filtered stream includes target widget traffic')
  assert(!chunk.includes('/api/parent-metrics'), 'filtered stream excludes parent dashboard traffic')
  assert(chunk.includes('"count":1'), 'filtered stream reports isolated event count')
  await reader.cancel()
})
