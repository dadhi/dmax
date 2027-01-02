const assert = require('assert')
const fs = require('fs')
const path = require('path')
const { JSDOM, VirtualConsole } = require('jsdom')

const wait = (ms = 25) => new Promise((r) => setTimeout(r, ms))

;(async () => {
  const dmax = fs.readFileSync(path.join(process.cwd(), 'dmax.js'), 'utf8')
  const dmTools = fs.readFileSync(path.join(process.cwd(), 'dm-tools.js'), 'utf8')
  const errors = []
  const vc = new VirtualConsole()
  vc.on('error', (...a) => errors.push(a.join(' ')))
  vc.on('jsdomError', (e) => errors.push(String(e.stack || e)))

  const html = `<!doctype html><body>
    <template data-m-wc="x-meter" data-m-wc-props="label count:num ok:bool"><span class="m" data-m-ex:.="wc.label + ':' + wc.count + ':' + wc.ok"></span></template>
    <main data-m-si='{"q":"","count":1}'>
      <button id="go" data-m-get@.click="/api/items?q=a">Load</button>
      <button id="save" data-m-post@.click="/api/items/42">Save</button>
      <div id="out">initial</div>
      <x-meter id="m1" label="SLA" count="5" ok="true"></x-meter>
    </main>
    <script>${dmax}</script>
    <script>${dmTools}</script>
    <script>
      window.fetch = async (url, init = {}) => {
        const m = (init.method || 'GET').toUpperCase()
        if (m === 'GET') {
          return { ok: true, status: 200, headers: { get: (k) => /content-type/i.test(k) ? 'text/event-stream' : null }, text: async () => 'event: dm-element\\ndata: <div id="out">loaded</div>\\n\\n' }
        }
        return { ok: true, status: 200, headers: { get: (k) => /content-type/i.test(k) ? 'text/event-stream' : null }, text: async () => 'event: dm-signals\\ndata: {"count":2}\\n\\n' }
      }
    </script>
  </body>`

  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/', virtualConsole: vc })
  const { window } = dom, { document } = window
  window.TextEncoder = TextEncoder
  window.TextDecoder = TextDecoder
  window.dispatchEvent(new window.Event('load'))
  await wait(40)

  assert(window.dmTools, 'dmTools global API registered')
  const host = document.documentElement.querySelector('dm-tools-host')
  assert(host && host.shadowRoot, 'dm-tools-host mounts on <html> outside <body> with open shadowRoot')
  assert.strictEqual(document.body.querySelector('dm-tools-host'), null, 'dm-tools-host stays outside <body> so 3D body transform never tilts HUD')

  // Trigger GET and POST through page-overridden window.fetch (verifies property setter hook)
  document.getElementById('go').click()
  await wait(40)
  assert.strictEqual(document.getElementById('out').textContent, 'loaded', 'GET response morphed page normally')
  document.getElementById('save').click()
  await wait(40)
  assert.strictEqual(window.dm.count, 2, 'POST SSE dm-signals updated signal normally')

  const st = window.dmTools.getState()
  assert(st.events.length >= 4, `expected >= 4 traffic events (out+in for GET & POST), got ${st.events.length}`)
  const eps = st.routes.map((r) => r.endpoint)
  assert(eps.includes('/api/items'), 'GET endpoint registered as route')
  assert(eps.includes('/api/items/:id'), 'dynamic numeric POST endpoint normalized to /api/items/:id route')

  // Open drawer, switch tabs, filter by writes & endpoint, toggle 3D X-Ray + camera controls
  const opener = document.getElementById('go')
  opener.getBoundingClientRect = () => ({ left: 100, top: 40, width: 20, height: 20 })
  window.dmTools.open(opener)
  await wait(20)
  const sr = host.shadowRoot
  assert(sr.getElementById('dmt-drawer').classList.contains('open'), 'drawer opens')
  assert.strictEqual(sr.getElementById('dmt-drawer').style.transformOrigin, '110px 50px', 'drawer grows out of the centre of the button that opened it')
  assert(sr.querySelectorAll('.dmt-ev').length >= 4, 'traffic tab renders captured events')
  const firstEvNode = sr.querySelector('.dmt-ev')
  document.getElementById('go').click()
  await wait(170)
  assert(sr.getElementById('dmt-body').contains(firstEvNode), 'traffic tab reuses existing .dmt-ev DOM nodes incrementally')

  window.dmTools.setFilter({ kind: 'write' })
  await wait(20)
  const writeCount = sr.querySelectorAll('.dmt-ev').length
  assert(writeCount >= 1 && writeCount < st.events.length, 'write filter narrows traffic list')
  window.dmTools.setFilter({ kind: 'all', endpoint: '/api/items/:id' })
  await wait(20)
  assert(sr.querySelectorAll('.dmt-ev').length >= 1, 'endpoint port filter works')
  window.dmTools.setFilter({ endpoint: '' })

  // Signals, WC live prop control & DM Attrs tabs
  sr.querySelector('[data-tab="signals"]').click()
  await wait(20)
  assert(sr.getElementById('dmt-body').textContent.includes('dm.count'), 'signals tab lists dm.count')
  sr.querySelector('[data-tab="wc"]').click()
  await wait(20)
  assert(sr.getElementById('dmt-body').textContent.includes('x-meter#m1'), 'WC tab lists custom element instance')
  const numInp = sr.querySelector('input[data-wc-prop="count"]')
  assert(numInp, 'WC tab renders numeric prop editor')
  numInp.value = '99'
  numInp.dispatchEvent(new window.Event('change', { bubbles: true }))
  assert.strictEqual(document.querySelector('#m1 .m').textContent, 'SLA:99:true', 'editing WC prop in DevTools live-updates custom element')
  sr.querySelector('[data-tab="attrs"]').click()
  await wait(20)
  assert(sr.querySelectorAll('.dmt-attr').length >= 3, 'DM attrs tab lists [data-m-*] elements')

  // 3D X-Ray mode auto-minimizes drawer + hides 2D dock + actionable top bar + 45° card-catalog timeline + mid-air freeze & release
  window.dmTools.set3d(true)
  window.dmTools.setView({ ry: -40, opacity: 0.8, hudOpacity: 0.72, slowMo: 0.05 })
  await wait(20)
  assert(document.documentElement.classList.contains('dm-tools-3d'), '3D X-Ray sets dm-tools-3d class on <html>')
  assert.strictEqual(sr.getElementById('dmt-drawer').classList.contains('open'), false, 'entering 3D X-Ray auto-minimizes drawer')
  assert(sr.getElementById('dmt-dock').classList.contains('hid'), '3D mode hides 2D dock to avoid duplicate controls')
  assert(sr.getElementById('dmt-cnt') && sr.getElementById('dmt-pill-wire'), '2D ambient pill shows event count and wire bytes')
  assert(sr.getElementById('dmt-fab').title.includes('Bundle:'), 'telemetry pill tooltip carries full bundle breakdown')
  assert(document.body.style.transform.includes('rotateY(-40deg)'), 'setView turns the page plane (inline body transform)')
  assert.strictEqual(document.body.style.opacity, '0.8', 'setView sets the page plane opacity')
  assert.strictEqual(document.documentElement.style.getPropertyValue('--dmt-ry'), '', 'the camera writes no variable on <html>: that would restyle the whole page per move')
  assert.strictEqual(document.body.style.width, `${window.innerWidth}px`, 'the page plane is laid out at the window width, as in 2D')
  assert.strictEqual(sr.getElementById('dmt-fab-3d').textContent.trim(), '3D', 'dock 3D button is plain 3D without icon')
  assert.strictEqual(sr.getElementById('dmt-tb-3d').textContent.trim(), '3D', 'top bar 3D button is plain 3D without icon')
  assert.strictEqual(sr.getElementById('dmt-3d-btn').textContent.trim(), '3D', 'drawer 3D button is plain 3D without icon')
  assert.strictEqual(sr.getElementById('dmt-tb-tools'), null, 'no redundant 2D drawer button in 3D top bar')
  assert.strictEqual(sr.getElementById('dmt-tb-hint'), null, 'jittery drag hint banner removed')
  assert.strictEqual(sr.getElementById('dmt-pill-lag'), null, 'confusing startup fps badge removed from dock')
  assert.strictEqual(sr.getElementById('dmt-tb-srv').textContent.trim(), 'Routes', 'top bar Routes toggle does not duplicate route count')
  assert.strictEqual(sr.getElementById('dmt-status').textContent.includes(String(st.events.length)), false, '2D drawer status header does not repeat Traffic tab count')
  assert.strictEqual(sr.getElementById('dmt-compass'), null, 'circular compass removed in favor of narrow top strip')
  assert.strictEqual(sr.getElementById('dmt-grip'), null, 'floating bottom-right resize triangle removed')
  const sb = sr.getElementById('dmt-stage-bar')
  assert(sb && sr.getElementById('dmt-top').contains(sb), 'narrow 3D stage control strip sits inside top stack under navbar')
  sb.querySelector('[data-cs="rl"]').click()
  await wait(40)
  assert(document.body.style.transform.includes('rotateY(-46deg)'), 'stage strip turn-left nudges plane ry by -6 degrees')
  const devSel = sr.getElementById('dmt-sb-dev')
  devSel.value = '1440x900'; devSel.dispatchEvent(new window.Event('change', { bubbles: true }))
  await wait(40)
  assert.strictEqual(document.body.style.width, '1440px', 'device combo preset resizes 3D page plane width')
  assert.strictEqual(document.body.style.height, '900px', 'device combo preset resizes 3D page plane height')
  sb.querySelector('[data-sz="w-"]').click()
  await wait(40)
  assert.strictEqual(document.body.style.width, '1360px', 'W− button narrows page plane width by 80px')
  assert.strictEqual(devSel.value, 'custom', 'custom W/H switches device combo to custom readout')
  sb.querySelector('[data-sz="h+"]').click()
  await wait(40)
  assert.strictEqual(document.body.style.height, '980px', 'H+ button increases page plane height by 80px')
  sb.querySelector('[data-cam-reset]').click()
  await wait(40)
  assert(!document.body.style.transform.includes('rotateY(-46deg)') && devSel.value === 'auto', 'stage strip reset returns camera and viewport size to default Auto')
  // jsdom has no DOMMatrix: an identity projection is enough for the fit to run
  window.DOMMatrix = class { transformPoint(p) { return { x: p.x, y: p.y, w: 1 } } }
  window.dmTools.set3d(false); await wait(20)
  window.dmTools.set3d(true); window.dmTools.setView({ tx: 100, ty: 7, scale: 0.5 })
  await wait(40)
  assert(document.body.style.transform.includes('translate3d(100px,7px') && document.body.style.transform.includes('scale(0.5)'), 'a position set right after entering 3D is not overwritten by the fit')
  delete window.DOMMatrix
  assert.strictEqual(host.style.getPropertyValue('--hud-op'), '0.72', 'setView updates --hud-op tool window transparency')
  assert(sr.getElementById('dmt-server').classList.contains('show'), '3D Routes plane shows in 3D mode')
  assert(sr.getElementById('dmt-server').textContent.includes('Routes'), 'Routes label used instead of Ports')
  assert(sr.querySelectorAll('#dmt-server .dmt-port').length >= 2, '3D Routes plane renders discovered route buttons')
  const hz = sr.getElementById('dmt-horizon')
  assert(hz.classList.contains('show') && hz.textContent.includes('Routes') && hz.querySelector('.dmt-hz-flow'), '3D wrapping top bar shows Routes & controls')
  assert(sr.getElementById('dmt-popover').getAttribute('popover') === 'auto', 'settings popover uses native popover="auto"')
  assert(!sr.querySelector('#dmt-popover [data-preset]'), 'multiple camera presets removed from Settings popover')
  assert(!sr.querySelector('#dmt-popover [data-cs]'), '3D nudge controls moved out of Settings to top strip')
  assert(sr.getElementById('dmt-tl-wrap').classList.contains('show') && sr.getElementById('dmt-tl-track').querySelectorAll('.dmt-tl-slot').length >= 1, '3D bottom card-catalog timeline renders angled cards')

  window.dmTools.replay()
  await wait(30)
  const car = sr.querySelector('.dmt-car')
  assert(car, 'replay spawns flying 3D packet cards')
  car.click()
  assert(car.classList.contains('frozen'), 'clicking flying packet mid-air freezes it in place')
  assert.strictEqual(window.dmTools.getState().frozenPackets, 1, 'frozen packet count tracked')
  assert(sr.getElementById('dmt-tray').classList.contains('show'), 'freezing packet opens unified inline copyable tray')
  sr.querySelector('[data-tray-act="resume"]').click()
  assert.strictEqual(car.classList.contains('frozen'), false, 'clicking Go in tray releases frozen packet')
  assert.strictEqual(window.dmTools.getState().frozenPackets, 0, 'released packet unfreezes')

  // Heat map + WCs work in BOTH 3D and 2D modes; exiting 3D clears in-flight packets cleanly
  window.dmTools.setView({ showHeat: true, showWcs: true })
  await wait(20)
  assert(sr.getElementById('dmt-heat').querySelectorAll('.dmt-heat-box').length >= 1, 'showHeat renders morph churn badges in 3D mode')
  assert(sr.getElementById('dmt-wcs').querySelectorAll('.dmt-wc-box').length >= 1, 'showWcs renders WC badges in 3D mode')
  window.dmTools.set3d(false)
  await wait(20)
  assert.strictEqual(sr.querySelectorAll('.dmt-car').length, 0, 'exiting 3D mode clears in-flight packets cleanly')
  assert.strictEqual(sr.getElementById('dmt-dock').classList.contains('hid'), false, 'exiting 3D restores 2D ambient dock')
  assert(sr.getElementById('dmt-heat').querySelectorAll('.dmt-heat-box').length >= 1, 'showHeat continues working in 2D mode')
  assert(sr.getElementById('dmt-wcs').querySelectorAll('.dmt-wc-box').length >= 1, 'showWcs continues working in 2D mode')
  window.dmTools.setView({ showHeat: false, showWcs: false })
  await wait(20)
  assert.strictEqual(sr.getElementById('dmt-heat').querySelectorAll('.dmt-heat-box').length, 0, 'disabling Heat clears heat overlays')
  assert.strictEqual(sr.getElementById('dmt-wcs').querySelectorAll('.dmt-wc-box').length, 0, 'disabling WCs clears WC overlays')

  // Pause & Clear interactions
  window.dmTools.pause(true)
  const beforePause = window.dmTools.getState().events.length
  document.getElementById('go').click()
  await wait(30)
  assert.strictEqual(window.dmTools.getState().events.length, beforePause, 'paused devtools ignores new traffic')
  window.dmTools.pause(false)
  window.dmTools.setFilter({ kind: 'write', endpoint: '/api/save' })
  window.dmTools.clear()
  assert.strictEqual(window.dmTools.getState().events.length, 0, 'clear resets events')
  assert.strictEqual(window.dmTools.getState().routes.length, 0, 'clear resets routes')
  assert.strictEqual(window.dmTools.getState().filterEndpoint, '', 'clear resets route filter')
  assert.strictEqual(window.dmTools.getState().filterKind, 'all', 'clear resets kind filter')

  // Pop-out button present in drawer header + Wave 2B modern platform CSS & Custom Highlight API
  assert(sr.getElementById('dmt-popout-btn'), 'drawer header includes pop-out button')
  assert.strictEqual(window.dmTools.getState().drawerMode, 'shadow', 'jsdom auto mode defaults cleanly to shadow drawer')
  assert.strictEqual(window.dmTools.getState().supports3d, true, 'supports3d enabled by default')
  const shadowCss = sr.querySelector('style').textContent
  assert(shadowCss.includes('::highlight(dmt-search)'), 'shadow CSS defines ::highlight(dmt-search) rule')
  assert(shadowCss.includes('@supports (position-area: top)'), 'shadow CSS includes implicit Anchor Positioning for popover')
  assert(shadowCss.includes('field-sizing:content'), 'shadow CSS uses field-sizing:content on horizon search')
  assert(shadowCss.includes('@media (prefers-reduced-transparency:reduce)') && shadowCss.includes('@media (prefers-contrast:more)'), 'shadow CSS includes reduced-transparency and high-contrast fallbacks')
  assert(shadowCss.includes('.dmt-sig,.dmt-attr{') && shadowCss.includes('content-visibility:auto'), 'drawer lists use content-visibility:auto')

  // Verify CSS.highlights integration registers and clears ranges on search + destroy
  const hlMap = new Map()
  window.CSS = { ...(window.CSS || {}), highlights: hlMap }
  window.Highlight = function (...ranges) { this.ranges = ranges }
  window.StaticRange = function (init) { Object.assign(this, init) }
  window.dmTools.open()
  sr.querySelector('[data-tab="traffic"]').click()
  window.applyDmaxPatchElements({ html: '<div id="box">highlight-needle</div>' })
  await wait(30)
  sr.querySelector('.dmt-ev-btn').click()
  await wait(20)
  const srch = sr.getElementById('dmt-search')
  srch.value = 'highlight-needle'
  srch.dispatchEvent(new window.Event('input', { bubbles: true }))
  await wait(30)
  assert(hlMap.has('dmt-search') && hlMap.get('dmt-search').ranges.length >= 1, 'CSS.highlights registers search match ranges without DOM mutation')
  assert.strictEqual(sr.querySelector('.dmt-pre').children.length, 0, 'Custom Highlight API does not inject <mark> child elements into <pre>')
  srch.value = ''
  srch.dispatchEvent(new window.Event('input', { bubbles: true }))
  await wait(20)
  assert.strictEqual(hlMap.has('dmt-search'), false, 'clearing search removes CSS.highlights entry')

  // Clean destroy restores DOM & fetch
  window.dmTools.destroy()
  assert.strictEqual(document.documentElement.classList.contains('dm-tools-3d'), false, 'destroy clears 3D class')
  assert.strictEqual(document.body.style.transform, '', 'destroy gives the body its own inline style back')
  assert.strictEqual(document.querySelector('dm-tools-stage'), null, 'destroy removes the stage')
  assert.strictEqual(document.documentElement.querySelector('dm-tools-host'), null, 'destroy removes host')
  assert.strictEqual(window.dmTools, undefined, 'destroy removes global API')

  // 2% escape hatches: data-3d="false", data-max-events, data-drawer="iframe" + graceful stripping
  const domCfg = new JSDOM(`<!doctype html><body><div id="x">ok</div><script>window.dmToolsConfig={enable3d:false,maxEvents:50,drawer:'iframe'}</script><script>${dmTools}</script></body>`, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/', virtualConsole: vc })
  const w2 = domCfg.window, d2 = w2.document
  w2.TextEncoder = TextEncoder; w2.TextDecoder = TextDecoder
  await wait(30)
  const sr2 = d2.documentElement.querySelector('dm-tools-host').shadowRoot
  assert.strictEqual(w2.dmTools.getState().supports3d, false, 'enable3d:false disables 3D support')
  assert(sr2.getElementById('dmt-fab-3d').classList.contains('hid'), '3D dock button hidden when 3D disabled')
  assert(sr2.getElementById('dmt-3d-btn').classList.contains('hid'), '3D drawer button hidden when 3D disabled')
  w2.dmTools.set3d(true)
  await wait(20)
  assert.strictEqual(w2.dmTools.getState().mode3d, false, 'set3d(true) is a no-op when 3D disabled')
  assert.strictEqual(w2.dmTools.getState().config.maxEvents, 50, 'maxEvents config respected')
  w2.dmTools.open()
  await wait(200)
  // jsdom returns null for <iframe contentDocument> inside ShadowRoot — verify automatic graceful fallback to Shadow DOM without errors
  assert.strictEqual(w2.dmTools.getState().drawerMode, 'shadow', 'unavailable iframe contentDocument falls back cleanly to shadow drawer')
  assert.strictEqual(sr2.querySelector('iframe.dmt-body-frame'), null, 'failed iframe is removed cleanly after fallback')
  assert.strictEqual(sr2.getElementById('dmt-body').classList.contains('hid'), false, 'shadow #dmt-body remains visible after fallback')
  w2.dmTools.destroy()

  // PerformanceObserver RUM telemetry: LoAF (blockingDuration), Container Timing, and ICP + clean disconnect
  const obsLog = { types: [], disconnected: 0, emit: {} }
  const domPerf = new JSDOM(`<!doctype html><body><main id="app" containertiming="app">ok</main><script>${dmTools}</script></body>`, {
    runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/', virtualConsole: vc,
    beforeParse(w) {
      w.PerformanceObserver = class {
        static supportedEntryTypes = ['long-animation-frame', 'container', 'interaction-contentful-paint']
        constructor(cb) { this.cb = cb }
        observe(opts) { obsLog.types.push(opts.type); obsLog.emit[opts.type] = (entries) => this.cb({ getEntries: () => entries }) }
        disconnect() { obsLog.disconnected++ }
      }
    }
  })
  const w3 = domPerf.window, d3 = w3.document
  w3.TextEncoder = TextEncoder; w3.TextDecoder = TextDecoder
  await wait(30)
  assert.deepStrictEqual(obsLog.types.sort(), ['container', 'interaction-contentful-paint', 'long-animation-frame'], 'registers supported RUM observers')
  obsLog.emit['long-animation-frame']([{ duration: 84, blockingDuration: 34, scripts: [{ sourceURL: 'http://localhost/dmax.js?v=1', duration: 61 }] }])
  obsLog.emit.container([{ identifier: 'app', startTime: 42.4 }])
  obsLog.emit['interaction-contentful-paint']([{ renderTime: 118.2 }])
  const st3 = w3.dmTools.getState()
  assert.deepStrictEqual({ ...st3.lastLoaf }, { ms: 84, blockingMs: 34, src: 'dmax.js 61ms' }, 'captures LoAF duration, blockingDuration & top script')
  assert.deepStrictEqual({ ...st3.lastContainerPaint }, { id: 'app', ms: 42 }, 'captures Container Timing paint')
  assert.deepStrictEqual({ ...st3.lastIcp }, { ms: 118 }, 'captures InteractionContentfulPaint')
  const tip3 = d3.documentElement.querySelector('dm-tools-host').shadowRoot.getElementById('dmt-fab').title
  assert(tip3.includes('LoAF 84ms (blk 34ms)') && tip3.includes('Container(app) 42ms') && tip3.includes('ICP 118ms'), 'surfaces LoAF, Container Timing, and ICP in tooltip')
  w3.dmTools.destroy()
  assert.strictEqual(obsLog.disconnected, 3, 'destroy disconnects all RUM observers')

  // Dogfood fixes: re-entrant window.fetch wrapper (no recursion), JSON-only response capture, SSE classification without Accept header, and destroy preserving downstream applyDmaxPatchElements wrappers
  const domChain = new JSDOM(`<!doctype html><body>
    <main><div id="x">init</div></main>
    <script>${dmax}</script>
    <script>
      window.fetch = async (u) => ({ ok: true, status: 200, headers: { get: (k) => /content-type/i.test(k) ? 'application/json' : null }, json: async () => ({ fallback: String(u) }) })
    </script>
    <script>${dmTools}</script>
    <script>
      const prevFetch = window.fetch.bind(window)
      window.fetch = async (u, init) => {
        if (String(u) === '/api/json-only') return { ok: true, status: 200, headers: { get: (k) => /content-type/i.test(k) ? 'application/json' : null }, json: async () => ({ hits: 3 }) }
        if (String(u) === '/api/sse-no-accept') {
          const enc = new TextEncoder()
          return { ok: true, status: 200, headers: { get: (k) => /content-type/i.test(k) ? 'text/event-stream' : null }, body: new ReadableStream({ start(c) { c.enqueue(enc.encode('event: dm-signals\\ndata: {"ok":1}\\n\\n')); c.close() } }) }
        }
        return prevFetch(u, init)
      }
      const prevApply = window.applyDmaxPatchElements
      window._downstreamCalls = 0
      window.applyDmaxPatchElements = (a) => { window._downstreamCalls++; return prevApply(a) }
    </script>
  </body>`, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/', virtualConsole: vc })
  const w4 = domChain.window
  w4.ReadableStream = ReadableStream; w4.TextEncoder = TextEncoder; w4.TextDecoder = TextDecoder
  await wait(30)
  const rFall = await w4.fetch('/api/pass-through')
  assert.strictEqual((await rFall.json()).fallback, '/api/pass-through', 'delegating window.fetch mock to prior wrapper does not recurse infinitely')
  const rJson = await w4.fetch('/api/json-only')
  assert.strictEqual((await rJson.json()).hits, 3, 'JSON-only mock response without .text() works cleanly')
  const rSse = await w4.fetch('/api/sse-no-accept')
  await rSse.body.getReader().read()
  await wait(30)
  const ev4 = w4.dmTools.getState().events
  assert(ev4.some((e) => e.endpoint === '/api/json-only' && e.dir === 'in' && /"hits":3/.test(e.excerpt)), 'JSON-only response body captured in traffic log')
  assert(ev4.some((e) => e.endpoint === '/api/sse-no-accept' && e.fromSse === true && e.kind === 'signal'), 'SSE stream frames tagged fromSse even without Accept header')
  assert(w4.dmTools.getState().routes.some((r) => r.endpoint === '/api/sse-no-accept'), 'SSE route registered without Accept header')
  w4.dmTools.destroy()
  w4.applyDmaxPatchElements({ elements: '<div id="x">after-destroy</div>' })
  assert.strictEqual(w4._downstreamCalls, 1, 'destroy preserves downstream applyDmaxPatchElements wrapper')
  assert.strictEqual(w4.document.getElementById('x').textContent, 'after-destroy')

  // High-frequency burst usability: zero-move reconciliation past 60-row cap, 2D & 3D hover-hold, selected event survives maxEvents eviction
  const domBurst = new JSDOM(`<!doctype html><body><div id="tick">0</div><script>${dmax}</script><script>${dmTools}</script></body>`, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/', virtualConsole: vc })
  const wb = domBurst.window, db = wb.document
  wb.TextEncoder = TextEncoder; wb.TextDecoder = TextDecoder
  await wait(25)
  wb.dmTools.open()
  await wait(20)
  const srb = db.documentElement.querySelector('dm-tools-host').shadowRoot
  const bBody = srb.getElementById('dmt-body')
  for (let i = 0; i < 65; i++) wb.applyDmaxPatchElements({ html: `<div id="t${i}">${i}</div>` })
  await wait(320)
  assert.strictEqual(bBody.querySelectorAll('.dmt-ev').length, 60, '2D traffic caps rendered DOM at 60 rows')
  const stableRow = bBody.querySelectorAll('.dmt-ev')[20]
  let movedExisting = false
  const mo = new wb.MutationObserver((recs) => {
    for (const r of recs) for (const n of r.addedNodes) if (n === stableRow) movedExisting = true
  })
  mo.observe(bBody, { childList: true })
  for (let i = 65; i < 70; i++) wb.applyDmaxPatchElements({ html: `<div id="t${i}">${i}</div>` })
  await wait(320)
  mo.disconnect()
  assert(bBody.contains(stableRow), 'unchanged row stays mounted when older rows evict')
  assert.strictEqual(movedExisting, false, 'evicting top rows must not detach/re-insert unchanged rows (zero @starting-style flicker)')

  // Hover-hold freezes 2D DOM rows while capture continues; clicking an event opens it in place and survives >maxEvents eviction
  bBody.dispatchEvent(new wb.Event('pointerenter'))
  const snapIds = [...bBody.querySelectorAll('.dmt-ev-btn')].map((b) => +b.dataset.evId)
  for (let i = 70; i < 200; i++) wb.applyDmaxPatchElements({ html: `<div id="t${i}">${i}</div>` })
  await wait(320)
  const heldIds = [...bBody.querySelectorAll('.dmt-ev-btn')].map((b) => +b.dataset.evId)
  assert.deepStrictEqual(heldIds, snapIds, 'hovering 2D traffic freezes DOM rows in place during high-rate bursts')
  const livePill = srb.getElementById('dmt-live-pill')
  assert(!livePill.classList.contains('hid') && /\+\d+/.test(livePill.textContent), `2D hold pill reports pending burst count, got "${livePill.textContent}"`)
  const pickId = snapIds[5]
  bBody.querySelector(`.dmt-ev-btn[data-ev-id="${pickId}"]`).click()
  await wait(20)
  assert(bBody.querySelector(`.dmt-ev-btn[data-ev-id="${pickId}"][aria-expanded="true"]`), 'clicking held event opens it in place even after eviction from ring buffer')
  assert(bBody.querySelector('.dmt-ev.sel .dmt-ev-detail'), 'expanded detail renders from cached event payload')
  livePill.click()
  await wait(20)
  assert(bBody.querySelector('.dmt-ev-btn[data-ev-id="' + wb.dmTools.getState().events[0].id + '"]'), 'clicking 2D live pill resumes and jumps to latest events')

  // 3D timeline hover-hold freezes cards & keeps clicked card active without shifting
  wb.dmTools.set3d(true)
  await wait(30)
  const tlDeck = srb.getElementById('dmt-tl-deck'), tlTrack = srb.getElementById('dmt-tl-track')
  tlDeck.dispatchEvent(new wb.Event('pointerenter'))
  const tlSnap = [...tlTrack.querySelectorAll('.dmt-tl-slot')].map((b) => +b.dataset.tlId)
  for (let i = 200; i < 230; i++) wb.applyDmaxPatchElements({ html: `<div id="t${i}">${i}</div>` })
  await wait(320)
  assert.deepStrictEqual([...tlTrack.querySelectorAll('.dmt-tl-slot')].map((b) => +b.dataset.tlId), tlSnap, 'hovering 3D timeline freezes cards during high-rate bursts')
  const tlLive = srb.getElementById('dmt-tl-last')
  assert(!tlLive.classList.contains('hid') && /\+\d+/.test(tlLive.textContent), `3D Live pill reports pending count, got "${tlLive.textContent}"`)
  const tlPick = tlSnap[tlSnap.length - 5]
  tlTrack.querySelector(`.dmt-tl-slot[data-tl-id="${tlPick}"]`).click()
  await wait(20)
  assert.strictEqual(tlTrack.querySelectorAll('.dmt-tl-slot.active').length, 1, 'clicking one 3D timeline slot activates strictly one card')
  assert(srb.getElementById('dmt-tray').classList.contains('show') && srb.getElementById('dmt-tray').textContent.includes('#' + tlPick), '3D inspector tray opens for the exact clicked card')
  tlLive.click()
  await wait(20)
  assert(tlTrack.querySelector(`.dmt-tl-slot[data-tl-id="${wb.dmTools.getState().events[0].id}"]`), 'clicking 3D Live pill catches up to latest events')

  // No-op morph detection, WebMCP-ready snapshot(), and slowTransitions()
  const noopTarget = wb.document.createElement('div')
  noopTarget.id = 'noop-box'
  noopTarget.textContent = 'same'
  wb.document.body.appendChild(noopTarget)
  const noopBefore = wb.dmTools.snapshot().noopMorphs
  wb.applyDmaxPatchElements({ html: '<div id="noop-box">same</div>' })
  const snap = wb.dmTools.snapshot({ limit: 5 })
  assert.strictEqual(snap.noopMorphs, noopBefore + 1, 'identical outer morph increments noopMorphs counter')
  assert(snap.topChurn.some((c) => c.selector === '#noop-box' && c.noop >= 1), 'snapshot().topChurn reports no-op morph count per target')
  assert(snap.vitals && typeof snap.vitals.cls === 'number' && Array.isArray(snap.recentEvents) && snap.recentEvents.length <= 5, 'snapshot() returns structured JSON-safe vitals and bounded recentEvents')
  assert.strictEqual(typeof wb.dmTools.slowTransitions(0.5), 'number', 'slowTransitions() returns affected animation count')

  // Motion ergonomics audit: detects layout transitions, ease-in, slow micro-interactions, slow stagger delays, transition:all, and reduced-motion / --motion-scale:0 violations; passes clean compositor transitions
  const motWrap = wb.document.createElement('section')
  motWrap.innerHTML = `
    <button id="m-good" style="transition: opacity 120ms ease-out, transform 180ms cubic-bezier(0.2, 0, 0, 1)">Good</button>
    <button id="m-bad-slow" style="transition: opacity 600ms ease-in 500ms">SlowEaseIn</button>
    <div id="m-bad-layout" style="transition: width 200ms ease-out, all 150ms ease-out">LayoutAll</div>
  `
  wb.document.body.appendChild(motWrap)
  const ma = wb.dmTools.auditMotion(motWrap)
  assert.strictEqual(ma.checked, 4, 'auditMotion scans section + 3 children')
  assert.strictEqual(ma.byRule['layout-transition'], 1, 'flags layout-thrashing width transition')
  assert.strictEqual(ma.byRule['transition-all'], 1, 'flags transition: all')
  assert.strictEqual(ma.byRule['ease-in-entrance'], 1, 'flags ease-in timing curve')
  assert.strictEqual(ma.byRule['slow-micro'], 1, 'flags >400ms interactive button transition')
  assert.strictEqual(ma.byRule['slow-delay'], 1, 'flags >350ms transition delay exceeding stagger ceiling')
  assert.strictEqual(ma.issues.some((x) => x.selector.includes('#m-good')), false, 'clean compositor ease-out button produces 0 issues')
  // Verify reduced-motion check when prefers-reduced-motion: reduce OR dm-style --motion-scale: 0 is active
  const origMM = wb.matchMedia
  wb.matchMedia = (q) => ({ matches: /prefers-reduced-motion:\s*reduce/.test(q) })
  const maRed = wb.dmTools.auditMotion(motWrap)
  assert(maRed.byRule['reduced-motion-ignored'] >= 1, 'flags non-zero spatial transform transition under prefers-reduced-motion: reduce')
  wb.matchMedia = origMM
  wb.document.documentElement.style.setProperty('--motion-scale', '0')
  const maStill = wb.dmTools.auditMotion(motWrap)
  assert(maStill.byRule['reduced-motion-ignored'] >= 1, 'flags hardcoded spatial transform transition when dm-style sets --motion-scale: 0')
  wb.document.documentElement.style.removeProperty('--motion-scale')
  const snapMot = wb.dmTools.snapshot({ limit: 3, motion: true })
  assert(snapMot.motion && snapMot.motion.issueCount >= 5, 'snapshot({ motion: true }) includes structured motion audit')

  // UX Anti-Slop invariants: 3D z-order (packets above Routes), adaptive Routes angle on narrow screens, pinned close & minimized dock close/toggle
  wb.dmTools.set3d(true)
  await wait(30)
  const pktsEl = srb.getElementById('dmt-pkts'), srvEl = srb.getElementById('dmt-server')
  const cssTxt = srb.querySelector('style')?.textContent || ''
  const pktsZ = parseInt(wb.getComputedStyle(pktsEl).zIndex, 10) || +(cssTxt.match(/\.dmt-pkts\{[^}]*z-index:(\d+)/)?.[1] || 0)
  const srvZ = parseInt(wb.getComputedStyle(srvEl).zIndex, 10) || +(cssTxt.match(/\.dmt-server\{[^}]*z-index:(\d+)/)?.[1] || 0)
  assert(pktsZ > srvZ, `3D floating packets (z=${pktsZ}) must render above Routes panel (z=${srvZ})`)
  const deskRy = parseInt(srvEl.style.getPropertyValue('--dmt-srv-ry'), 10)
  assert.strictEqual(deskRy, 16, `desktop Routes yaw should be 16deg, got ${deskRy}`)
  Object.defineProperty(wb, 'innerWidth', { value: 390, configurable: true })
  wb.dispatchEvent(new wb.Event('resize'))
  await wait(40)
  const mobRy = parseInt(srvEl.style.getPropertyValue('--dmt-srv-ry'), 10)
  assert(mobRy >= 30 && mobRy <= 36, `phone (390px) Routes yaw should steepen to open space, got ${mobRy}deg`)
  const tbClose = srb.getElementById('dmt-tb-close')
  assert(tbClose && tbClose.closest('.dmt-hz-pin') && !tbClose.closest('.dmt-hz-scroll'), '3D close button must be pinned outside horizontal scroll wrapper')
  // Floating Live pill sits directly in #dmt-tl-deck (outside .dmt-tl-nav so it never steals carousel width)
  const tlLiveEl = srb.getElementById('dmt-tl-last')
  assert(tlLiveEl && tlLiveEl.parentElement === srb.getElementById('dmt-tl-deck') && !tlLiveEl.closest('.dmt-tl-nav'), '3D Live pill must float outside .dmt-tl-nav so it never eats carousel space')
  // Open carousel card close button is a direct sibling of .dmt-tray-main inside non-wrapping .dmt-tray-hd (always Row 1 top-right)
  const firstSlot = srb.querySelector('.dmt-tl-slot')
  if (firstSlot) {
    firstSlot.click(); await wait(20)
    const trayClose = srb.querySelector('#dmt-tray .dmt-tray-hd > .dmt-tray-close[data-tray-act="close"]')
    assert(trayClose, 'open inspector tray close button must be pinned directly on the top header row')
    trayClose.click(); await wait(20)
  }
  // Causal 3D packet sequencing: outbound POST launches immediately (delay=0), inbound MORPH & SIG wait for POST to reach Routes and stagger cleanly
  wb.dmTools.clear(); await wait(20)
  wb.fetch = async () => ({ ok: true, status: 200, headers: { get: () => 'text/event-stream' }, text: async () => 'event: dm-element\ndata: <div id="t0">seq</div>\n\nevent: dm-signals\ndata: {"x":1}\n\n' })
  await wb.fetch('/api/seq', { method: 'POST' }).then((r) => r.text())
  await wait(30)
  const cars = [...srb.querySelectorAll('#dmt-pkts .dmt-car')]
  const outCar = cars.find((c) => c.dataset.pktDir === 'out')
  const inCars = cars.filter((c) => c.dataset.pktDir === 'in').map((c) => +c.dataset.pktDelay)
  assert(outCar && +outCar.dataset.pktDelay === 0, 'outbound POST packet launches immediately (delay=0)')
  assert(inCars.length >= 2 && inCars[0] >= 2000, `inbound response/SSE packets must wait for outbound POST arrival at Routes, got delays [${inCars.join(',')}]`)
  assert(inCars[1] > inCars[0], `subsequent inbound packets must stagger cleanly after first, got [${inCars.join(',')}]`)

  const stateEvents = []
  wb.document.addEventListener('dm-tools:state', (e) => stateEvents.push(e.detail))
  tbClose.click()
  await wait(30)
  assert.strictEqual(wb.dmTools.getState().visible, false, 'clicking pinned 3D close hides DevTools')
  assert.strictEqual(wb.dmTools.getState().mode3d, false, 'clicking pinned 3D close exits 3D mode')
  assert.strictEqual(wb.document.documentElement.classList.contains('dm-tools-3d'), false, 'clicking pinned 3D close removes html.dm-tools-3d and restores page')
  assert.strictEqual(srb.host.hidden, true, 'dm-tools-host is hidden when tools are dismissed')
  assert(stateEvents.some((d) => d.visible === false), 'dm-tools:state reports visible: false on hide')
  wb.dmTools.show()
  await wait(30)
  assert.strictEqual(wb.dmTools.getState().visible, true, 'show() restores DevTools in minimized dock regime')
  assert.strictEqual(wb.dmTools.getState().open, false, 'show() keeps drawer minimized')
  assert.strictEqual(srb.host.hidden, false, 'dm-tools-host visible after show()')
  const fabClose = srb.getElementById('dmt-fab-close')
  assert(fabClose && fabClose.closest('#dmt-dock'), 'minimized dock has dedicated close button')
  fabClose.click()
  await wait(30)
  assert.strictEqual(wb.dmTools.getState().visible, false, 'clicking minimized dock close hides DevTools')
  wb.dmTools.toggleVisible()
  await wait(20)
  assert.strictEqual(wb.dmTools.getState().visible, true, 'toggleVisible() re-shows minimized DevTools')
  wb.dmTools.toggleVisible()
  await wait(20)
  assert.strictEqual(wb.dmTools.getState().visible, false, 'toggleVisible() hides DevTools on second call')

  // HTTP Server-Timing capture & rendering + auditUx() + snapshot({ ux: true })
  wb.dmTools.clear(); wb.dmTools.open(); await wait(20)
  wb.fetch = async () => ({
    ok: true, status: 200,
    headers: { get: (k) => /content-type/i.test(k) ? 'application/json' : /server-timing/i.test(k) ? 'db;dur=4.2, render;dur=11.8' : null },
    json: async () => ({ ok: true })
  })
  await wb.fetch('/api/timed').then((r) => r.json())
  await wb.fetch('/ipfs/bafybeigdyrzt5sfp7udm7hu76uh7y26nf3efuylqabf3oclgtqy55fbzdi').then((r) => r.json())
  await wb.fetch('/ipfs/QmYwAPJzv5CZsnA625s3Xf2nemtYgPpHdWEz79ojWnPbdG').then((r) => r.json())
  await wait(180)
  const timedSnap = wb.dmTools.snapshot({ limit: 8, ux: true })
  assert(timedSnap.recentEvents.some((e) => e.serverTiming === 'db 4.2ms, render 12ms'), `snapshot should capture parsed Server-Timing, got ${JSON.stringify(timedSnap.recentEvents[0])}`)
  assert(bBody.textContent.includes('srv db 4.2ms, render 12ms'), '2D traffic row displays parsed Server-Timing')
  const ipfsRoutes = wb.dmTools.getState().routes.filter((r) => r.endpoint === '/ipfs/:cid')
  assert.strictEqual(ipfsRoutes.length, 1, 'IPFS CIDv1 & CIDv0 paths normalize and group under single /ipfs/:cid route')
  assert(ipfsRoutes[0].count >= 2, `grouped /ipfs/:cid route should count both CID fetches, got ${ipfsRoutes[0].count}`)

  // auditUx detects unnamed interactive button, tiny target, sibling overlap, unlabeled input, nested interactive, disabled-looking toggle & duplicate indicator
  const uxBox = wb.document.createElement('header')
  uxBox.innerHTML = `<button id="ux-unnamed"></button><button id="ux-ok">OK</button><input id="ux-unlbl" type="text"><button id="ux-outer"><a id="ux-inner" href="#x">Go</a></button><button id="ux-dim" aria-pressed="false" style="opacity:0.5">Toggle</button><span id="ux-d1">Routes 2</span><span id="ux-d2">ROUTES 2</span><div id="ux-circle" style="border-radius:46px"><button id="ux-corner">X</button></div>`
  wb.document.body.appendChild(uxBox)
  const uBtn = wb.document.getElementById('ux-unnamed'), okBtn = wb.document.getElementById('ux-ok')
  const setBox = (id, l, t, w, h) => { wb.document.getElementById(id).getBoundingClientRect = () => ({ left: l, top: t, right: l + w, bottom: t + h, width: w, height: h }) }
  setBox('ux-unnamed', 10, 10, 16, 16)
  setBox('ux-ok', 18, 10, 42, 30)
  setBox('ux-unlbl', 70, 10, 80, 30)
  setBox('ux-outer', 160, 10, 60, 30)
  setBox('ux-inner', 165, 12, 40, 26)
  setBox('ux-dim', 230, 10, 60, 30)
  setBox('ux-d1', 300, 10, 60, 20)
  setBox('ux-d2', 370, 10, 60, 20)
  setBox('ux-circle', 500, 0, 92, 92)
  setBox('ux-corner', 505, 5, 26, 26)
  uxBox.getBoundingClientRect = () => ({ left: 0, top: 0, right: 620, bottom: 96, width: 620, height: 96 })
  const uxRes = wb.dmTools.auditUx(uxBox)
  assert.strictEqual(uxRes.byRule['unnamed-interactive'], 1, 'auditUx flags visible unnamed button')
  assert.strictEqual(uxRes.byRule['tiny-target'], 1, 'auditUx flags <24px interactive target')
  assert.strictEqual(uxRes.byRule['sibling-overlap'], 1, 'auditUx flags overlapping toolbar controls')
  assert.strictEqual(uxRes.byRule['unlabeled-input'], 1, 'auditUx flags unlabeled input')
  assert.strictEqual(uxRes.byRule['nested-interactive'], 1, 'auditUx flags nested interactive link inside button')
  assert.strictEqual(uxRes.byRule['disabled-looking-toggle'], 1, 'auditUx flags low-opacity inactive toggle')
  assert.strictEqual(uxRes.byRule['duplicate-indicator'], 1, 'auditUx flags repeated "Routes 2" / "ROUTES 2" indicator')
  assert.strictEqual(uxRes.byRule['clipped-by-curve'], 1, 'auditUx flags corner button clipped by circular container curve')
  uxBox.remove()

  // WebMCP document.modelContext spec alignment (registerTool + unregisterTool)
  let regTool = null, unregName = null
  const domMcp = new JSDOM(`<!doctype html><body><script>${dmTools}</script></body>`, {
    runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/',
    beforeParse(w) {
      w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder
      w.document.modelContext = { registerTool: (t) => { regTool = t }, unregisterTool: (n) => { unregName = n } }
    }
  })
  await wait(30)
  assert(regTool && regTool.name === 'dmax_devtools_snapshot' && regTool.inputSchema?.properties?.ux, `registers WebMCP tool on document.modelContext with ux schema, got ${JSON.stringify(regTool)}`)
  domMcp.window.dmTools.destroy()
  assert.strictEqual(unregName, 'dmax_devtools_snapshot', 'unregisters WebMCP tool from document.modelContext on destroy()')

  // Strict Trusted Types enforcement: dm-tools routes all innerHTML writes through dmax-tools policy
  let ttCreated = '', ttCalls = 0
  const domTt = new JSDOM(`<!doctype html><body><script>${dmTools}</script></body>`, {
    runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/',
    beforeParse(w) {
      w.TextEncoder = TextEncoder; w.TextDecoder = TextDecoder
      class FakeTrustedHTML { constructor(s) { this.v = String(s) } toString() { return this.v } }
      w.trustedTypes = {
        createPolicy(name, rules) {
          ttCreated = name
          return { createHTML(s) { ttCalls++; return new FakeTrustedHTML(rules.createHTML(s)) } }
        }
      }
      for (const proto of [w.Element.prototype, w.ShadowRoot.prototype]) {
        const desc = Object.getOwnPropertyDescriptor(proto, 'innerHTML')
        if (!desc?.set) continue
        Object.defineProperty(proto, 'innerHTML', {
          configurable: true,
          get() { return desc.get.call(this) },
          set(val) {
            if (!(val instanceof FakeTrustedHTML)) throw new TypeError('TrustedHTML required')
            return desc.set.call(this, val.v)
          }
        })
      }
    }
  })
  await wait(30)
  domTt.window.dmTools.open()
  await wait(30)
  assert.strictEqual(ttCreated, 'dmax-tools', 'dm-tools creates dmax-tools Trusted Types policy')
  assert(ttCalls >= 2, `dm-tools routed innerHTML writes through TrustedHTML (${ttCalls} calls)`)
  // Guide-don't-block: HUD opacity slider spans full 0..1 with datalist guide marks, binds --bg-s/popover/tray/plates to --hud-op, updates readout in 2D, and double-click resets to 90%
  const hostOp = domTt.window.document.documentElement.querySelector('dm-tools-host')
  const srOp = hostOp.shadowRoot
  const opInp = srOp.getElementById('dmt-pop-op'), opVal = srOp.getElementById('dmt-pop-op-v')
  assert.strictEqual(opInp.min, '0', 'HUD opacity min is uncapped at 0 (0%)')
  assert.strictEqual(opInp.max, '1', 'HUD opacity max is uncapped at 1 (100%)')
  assert(opInp.getAttribute('list') === 'dmt-op-marks' && srOp.querySelectorAll('#dmt-op-marks option').length >= 3, 'HUD opacity slider provides datalist guide ticks')
  opInp.value = '0'; opInp.dispatchEvent(new domTt.window.Event('input', { bubbles: true }))
  assert.strictEqual(hostOp.style.getPropertyValue('--hud-op'), '0', 'dragging HUD opacity to 0 sets --hud-op to 0')
  assert.strictEqual(opVal.textContent, '0%', 'HUD opacity readout updates live in 2D mode')
  opInp.value = '1'; opInp.dispatchEvent(new domTt.window.Event('input', { bubbles: true }))
  assert.strictEqual(hostOp.style.getPropertyValue('--hud-op'), '1', 'dragging HUD opacity to 1 sets --hud-op to 1')
  assert.strictEqual(opVal.textContent, '100%', 'HUD opacity readout reaches 100%')
  opInp.dispatchEvent(new domTt.window.MouseEvent('dblclick', { bubbles: true }))
  assert.strictEqual(hostOp.style.getPropertyValue('--hud-op'), '0.9', 'double-clicking HUD opacity resets to 0.9')
  const cssOp = srOp.querySelector('style')?.textContent || ''
  assert(cssOp.includes('--bg-s:var(--bg)') && cssOp.includes('.dmt-popover{') && !cssOp.includes('257/.96)') && !cssOp.includes('257/.95)'), 'all HUD overlay surfaces bind to --hud-op without hardcoded .95/.96 alpha caps')
  assert(!cssOp.includes('.dmt-hz-pin{flex:none;display:flex;align-items:center;gap:2px;padding-left:5px;margin-left:2px;border-left:'), 'no floating disconnected border-left divider before 3D button in navbar')

  domTt.window.dmTools.destroy()

  wb.dmTools.destroy()

  assert.deepStrictEqual(errors, [], 'no console errors: ' + errors.join('; '))
  console.log('dmTools smoke test passed')
})().catch((err) => {
  console.error(err && err.stack ? err.stack : err)
  process.exit(1)
})
