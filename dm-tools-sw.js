// dm-tools-sw.js — Opt-in Service Worker DevTools Server (dogfooding dmax hypermedia)
// Standalone: navigator.serviceWorker.register('/dm-tools-sw.js')
// Inside an existing PWA SW: self.DM_TOOLS_SW_MANUAL = true; importScripts('/dm-tools-sw.js')
//   then call `if (self.dmToolsSwHandle(event)) return` inside your fetch listener.
(() => {
  const enc = new TextEncoder(), dec = new TextDecoder()
  const MAX_EV = 300, STATIC_RE = /\.(?:js|mjs|css|map|png|jpe?g|gif|webp|avif|svg|ico|woff2?|ttf|eot|wasm)$/i
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';')
  const fmtB = (n) => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`
  const clip = (s, n = 64) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t }
  const normEp = (p) => p.replace(/\/\d+(?=\/|$)/g, '/:id').replace(/\/[0-9a-f]{8,}(?=\/|$)/gi, '/:id') || '/'

  const events = [], routes = new Map(), streams = new Set()
  let nextId = 1, wireBytes = 0, activeSse = 0, errCount = 0, dirty = false, flushTimer = 0

  const swUrl = (() => { try { return new URL(self.location?.href || 'http://localhost/dm-tools-sw.js') } catch (_) { return null } })()
  const prefix = swUrl?.searchParams?.get('prefix') || ''
  const rawDmax = swUrl?.searchParams?.get('dmax') || '/dmax.js'
  const dmaxSrc = /^\/(?!\/)/.test(rawDmax) ? rawDmax : '/dmax.js' // same-origin path only (prevents script injection)

  const pushAll = () => {
    for (const s of streams) {
      try { s.ctrl.enqueue(enc.encode(snapshotSse(s.client))) } catch (_) { streams.delete(s) }
    }
  }

  const snapshotSse = (clientId = '') => {
    const src = clientId ? events.filter((ev) => ev.cid === clientId) : events
    let wBytes = 0, errs = 0
    const rMap = clientId ? new Map() : routes
    if (clientId) {
      for (const ev of src) {
        wBytes += ev.bytes || 0
        if (ev.kind === 'error') errs++
        let r = rMap.get(ev.ep)
        if (!r) { r = { id: rMap.size + 1, ep: ev.ep, count: 0, bytes: 0 }; rMap.set(ev.ep, r) }
        r.count++; r.bytes += ev.bytes || 0
      }
    } else { wBytes = wireBytes; errs = errCount }
    const sigs = JSON.stringify({ count: src.length, wire: fmtB(wBytes), sse: activeSse, errs, routes: rMap.size })
    const rows = src.slice(0, 80).map((ev) => {
      const k = ev.kind
      return `<article id="ev-${ev.id}" data-m-v="v${ev.id}" class="ev" data-k="${k}" data-ep="${esc(ev.ep)}"><span class="tag">${esc(ev.verb)}</span><span class="ep">${esc(ev.ep)}</span><span class="ex">${esc(ev.ex)}</span><span class="b">${fmtB(ev.bytes)}</span></article>`
    }).join('')
    const rList = Array.from(rMap.values()).map((r) =>
      `<span id="rt-${r.id}" data-m-v="r${r.id}-${r.count}-${r.bytes}" class="rt"><b>${esc(r.ep)}</b> <i>${r.count} · ${fmtB(r.bytes)}</i></span>`
    ).join('')
    return `event: dm-signals\ndata: ${sigs}\n\n`
      + `event: dm-element\ndata: <div id="dmt-routes">${rList || '<span class="empty">Waiting for traffic…</span>'}</div>\n\n`
      + `event: dm-element\ndata: <div id="dmt-list">${rows || '<div class="empty">No captured HTTP/SSE traffic yet</div>'}</div>\n\n`
  }

  const flushUi = () => {
    flushTimer = 0
    if (!dirty || !streams.size) return
    dirty = false
    pushAll()
  }

  const record = (ev) => {
    ev.id = nextId++
    events.unshift(ev)
    if (events.length > MAX_EV) events.pop()
    wireBytes += ev.bytes || 0
    if (ev.kind === 'error') errCount++
    let r = routes.get(ev.ep)
    if (!r) { r = { id: routes.size + 1, ep: ev.ep, count: 0, bytes: 0 }; routes.set(ev.ep, r) }
    r.count++; r.bytes += ev.bytes || 0
    dirty = true
    if (streams.size && !flushTimer) flushTimer = setTimeout(flushUi, 140)
  }

  const tapSse = async (stream, ep, cid = '') => {
    activeSse++; dirty = true
    if (streams.size && !flushTimer) flushTimer = setTimeout(flushUi, 140)
    const reader = stream.getReader()
    let buf = ''
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        const parts = buf.split(/\r?\n\r?\n/)
        buf = parts.pop()
        for (const chunk of parts) {
          if (!chunk.trim()) continue
          const isSig = /^event:\s*dm-signals/m.test(chunk), isEl = /^event:\s*dm-elements?/m.test(chunk)
          const kind = isSig ? 'signal' : isEl ? 'morph' : 'sse'
          const verb = isSig ? 'SIG' : isEl ? 'MORPH' : 'SSE'
          const idMatch = isEl ? chunk.match(/\sid=["']([^"']+)["']/) : null
          const ex = idMatch ? `#${idMatch[1]}` : clip(chunk.replace(/^event:[^\n]*\n?/, '').replace(/^data:\s*/gm, ''), 48)
          record({ kind, verb, ep, cid, bytes: enc.encode(chunk).length, ex })
        }
      }
    } catch (_) {}
    activeSse = Math.max(0, activeSse - 1); dirty = true
    if (streams.size && !flushTimer) flushTimer = setTimeout(flushUi, 140)
  }

  // Declarative dmax UI served directly by the Service Worker (zero custom rendering JS)
  const uiHtml = (clientId = '') => {
    const streamUrl = clientId ? `/__dmt__/stream?client=${encodeURIComponent(clientId)}` : '/__dmt__/stream'
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<title>dmax SW DevTools</title>
<style>
  :root{--bg:oklch(14.5% .005 257);--s1:oklch(18.5% .009 257);--s2:oklch(22.5% .01 257);--ln:oklch(30% .012 257);--ink:oklch(94.5% .02 257);--dim:oklch(78% .01 257);--ac:oklch(78% .126 219);--wr:oklch(76% .155 76);--mo:oklch(74% .145 152);--si:oklch(76% .135 107);--ss:oklch(78% .143 293);--er:oklch(68% .175 25);--mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
  *{box-sizing:border-box}:where(button):focus-visible{outline:2px solid var(--ac);outline-offset:2px}
  body{margin:0;min-height:100dvh;display:grid;grid-template-rows:auto auto auto 1fr;background:var(--bg);color:var(--ink);font:11.5px/1.35 var(--mono)}
  header{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 10px;background:var(--s1);border-bottom:1px solid var(--ln)}
  .stat{display:flex;align-items:center;gap:8px;font-variant-numeric:tabular-nums;color:var(--dim)}
  .stat b{color:var(--ink)}.stat .sse{color:var(--ss)}.stat .err{color:var(--er)}
  .bar{display:flex;flex-wrap:wrap;gap:4px;padding:6px 10px;border-bottom:1px solid var(--ln);background:var(--s1)}
  button{min-height:24px;padding:0 8px;border-radius:999px;border:1px solid var(--ln);background:transparent;color:var(--dim);font:600 10.5px/1 var(--mono);cursor:pointer}
  button:hover,button[aria-pressed='true'],main[data-f='all'] button[data-k='all'],main[data-f='morph'] button[data-k='morph'],main[data-f='signal'] button[data-k='signal'],main[data-f='write'] button[data-k='write'],main[data-f='get'] button[data-k='get'],main[data-f='error'] button[data-k='error']{border-color:var(--ac);background:var(--s2);color:var(--ink)}
  #dmt-routes{display:flex;flex-wrap:wrap;gap:4px;padding:6px 10px;border-bottom:1px solid var(--ln)}
  .rt{padding:2px 7px;border-radius:999px;border:1px solid var(--ln);background:var(--s1);font-size:10px}.rt i{font-style:normal;color:var(--dim)}
  #dmt-list{overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable;scrollbar-color:oklch(54% .014 257/.85) transparent;scrollbar-width:thin;padding:7px 10px;display:grid;gap:4px;align-content:start}
  .ev{display:grid;grid-template-columns:52px minmax(90px,auto) 1fr auto;align-items:center;gap:6px;padding:4px 7px;border-radius:6px;border:1px solid var(--ln);border-left:3px solid var(--c,var(--ac));background:var(--s1);contain:layout style;content-visibility:auto;contain-intrinsic-block-size:auto 26px}
  .ev[data-k='get']{--c:var(--ac)}.ev[data-k='write']{--c:var(--wr)}.ev[data-k='morph']{--c:var(--mo)}.ev[data-k='signal']{--c:var(--si)}.ev[data-k='sse']{--c:var(--ss)}.ev[data-k='error']{--c:var(--er)}
  .tag{font-weight:750;font-size:9.5px;color:var(--c)}.ep,.ex{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ex{color:var(--dim)}.b{color:var(--c);font-variant-numeric:tabular-nums;font-size:10px}
  .empty{color:var(--dim);padding:10px 4px}
  /* Pure CSS attribute-selector filtering (zero JS DOM rebuilds) */
  main[data-f='morph'] .ev:not([data-k='morph']),main[data-f='signal'] .ev:not([data-k='signal']),main[data-f='write'] .ev:not([data-k='write']),main[data-f='get'] .ev:not([data-k='get']),main[data-f='error'] .ev:not([data-k='error']){display:none}
  @media (forced-colors:active){button[aria-pressed='true'],main[data-f='all'] button[data-k='all'],main[data-f='morph'] button[data-k='morph'],main[data-f='signal'] button[data-k='signal'],main[data-f='write'] button[data-k='write'],main[data-f='get'] button[data-k='get'],main[data-f='error'] button[data-k='error']{forced-color-adjust:none;background:Highlight;color:HighlightText}}
</style>
</head>
<body>
<main data-m-si='{"count":0,"wire":"0 B","sse":0,"errs":0,"routes":0,"f":"all"}' data-m-get^sse@_init="${esc(streamUrl)}" data-m-ex:.dataset.f@f>
  <header>
    <strong>⚡ dmax SW DevTools</strong>
    <span class="stat"><b data-m-ex:.="dm.count">0</b> ev · <b data-m-ex:.="dm.wire">0 B</b> <span class="sse" hidden data-m-sh^hidden="dm.sse > 0">● SSE <span data-m-ex:.="dm.sse">0</span></span> <span class="err" hidden data-m-sh^hidden="dm.errs > 0">ERR <span data-m-ex:.="dm.errs">0</span></span></span>
  </header>
  <nav class="bar" aria-label="Filter captured events">
    <button type="button" data-k="all" data-m-ex:.aria-pressed="String(dm.f==='all')" data-m-ex:f@.click="'all'">All</button>
    <button type="button" data-k="morph" data-m-ex:.aria-pressed="String(dm.f==='morph')" data-m-ex:f@.click="'morph'">Morph</button>
    <button type="button" data-k="signal" data-m-ex:.aria-pressed="String(dm.f==='signal')" data-m-ex:f@.click="'signal'">Sig</button>
    <button type="button" data-k="write" data-m-ex:.aria-pressed="String(dm.f==='write')" data-m-ex:f@.click="'write'">Write</button>
    <button type="button" data-k="get" data-m-ex:.aria-pressed="String(dm.f==='get')" data-m-ex:f@.click="'get'">GET</button>
    <button type="button" data-k="error" data-m-ex:.aria-pressed="String(dm.f==='error')" data-m-ex:f@.click="'error'">Err</button>
    <button type="button" style="margin-left:auto" data-m-post@.click="/__dmt__/clear">Clear</button>
  </nav>
  <section id="dmt-routes" aria-label="Discovered routes"><span class="empty">Waiting for traffic…</span></section>
  <section id="dmt-list" aria-label="Captured events"><div class="empty">No captured HTTP/SSE traffic yet</div></section>
</main>
<script src="${esc(dmaxSrc)}"></script>
</body>
</html>`
  }

  const shouldTap = (req, u) => {
    if (u.origin !== self.location?.origin) return false
    if (u.pathname.startsWith('/__dmt__/')) return false
    if (prefix) return u.pathname.startsWith(prefix)
    if (req.mode === 'navigate' || STATIC_RE.test(u.pathname)) return false
    return true
  }

  const handleFetch = (e) => {
    const u = new URL(e.request.url)
    if (u.pathname === '/__dmt__/ui') {
      const cid = u.searchParams.get('client') || ''
      e.respondWith(new Response(uiHtml(cid), { headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store' } }))
      return true
    }
    if (u.pathname === '/__dmt__/stream') {
      const cid = u.searchParams.get('client') || ''
      let sub = null
      const body = new ReadableStream({
        start(ctrl) { sub = { ctrl, client: cid }; streams.add(sub); ctrl.enqueue(enc.encode(snapshotSse(cid))) },
        cancel() { if (sub) streams.delete(sub) }
      })
      e.respondWith(new Response(body, { headers: { 'content-type': 'text/event-stream;charset=utf-8', 'cache-control': 'no-cache' } }))
      return true
    }
    if (u.pathname === '/__dmt__/clear' && e.request.method === 'POST') {
      events.length = 0; routes.clear(); wireBytes = errCount = 0; dirty = false
      pushAll()
      e.respondWith(new Response(snapshotSse(), { headers: { 'content-type': 'text/event-stream;charset=utf-8' } }))
      return true
    }
    if (!shouldTap(e.request, u)) return false
    e.respondWith((async () => {
      const m = (e.request.method || 'GET').toUpperCase(), ep = normEp(u.pathname), cid = e.clientId || ''
      record({ kind: m === 'GET' || m === 'HEAD' ? 'get' : 'write', verb: m, ep, cid, bytes: 0, ex: u.search || ep })
      let res
      try { res = await fetch(e.request) }
      catch (err) { record({ kind: 'error', verb: 'ERR', ep, cid, bytes: 0, ex: clip(err?.message || 'Network error', 48) }); throw err }
      const ct = res.headers.get('content-type') || ''
      if (res.status >= 400) record({ kind: 'error', verb: String(res.status), ep, cid, bytes: 0, ex: `HTTP ${res.status}` })
      if (ct.includes('text/event-stream') && res.body && typeof res.body.tee === 'function') {
        const [forApp, forSw] = res.body.tee()
        tapSse(forSw, ep, cid)
        return new Response(forApp, { status: res.status, statusText: res.statusText, headers: res.headers })
      }
      return res
    })())
    return true
  }

  self.dmToolsSwHandle = handleFetch
  if (!self.DM_TOOLS_SW_MANUAL) {
    self.addEventListener('install', () => self.skipWaiting?.())
    self.addEventListener('activate', (e) => e.waitUntil?.(self.clients?.claim?.()))
    self.addEventListener('fetch', handleFetch)
  }
})()
