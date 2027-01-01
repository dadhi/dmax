// @js-check
// dm-tools.js — Universal 2D/3D X-Ray DevTools: Card-Catalog Timeline, Depth Pop, Ghosts, 5G/4G/3G Sim & Pure Cursor Camera
(() => {
  if (globalThis.dmTools || typeof document === 'undefined') return

  const doc = document, win = window
  const enc = typeof TextEncoder === 'function' ? new TextEncoder() : null
  const hasPopover = typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype
  const hasWaapi = typeof Element !== 'undefined' && typeof Element.prototype.animate === 'function'
  const clamp = (n, lo, hi) => n < lo ? lo : n > hi ? hi : n
  const _attr = (k) => doc.currentScript?.getAttribute?.('data-' + k)
  const _ucfg = (globalThis.dmToolsConfig && typeof globalThis.dmToolsConfig === 'object') ? globalThis.dmToolsConfig : {}
  const _bool = (v, def) => (v == null || v === '') ? def : (v !== false && v !== 'false' && v !== '0')
  const _drwOpt = _ucfg.drawer || _attr('drawer') || ''
  const cfg = {
    drawer: /^(auto|iframe|shadow)$/.test(_drwOpt) ? _drwOpt : 'auto',
    enable3d: _bool(_ucfg.enable3d ?? _attr('3d'), true),
    maxEvents: clamp(+( _ucfg.maxEvents ?? _attr('max-events')) || 300, 50, 2000)
  }
  const supports3d = cfg.enable3d && (typeof CSS === 'undefined' || typeof CSS.supports !== 'function'
    ? true
    : (CSS.supports('transform', 'perspective(1400px) rotateY(-19deg)') && (typeof win.DOMMatrix === 'function' || !hasWaapi)))
  const camel = (s) => String(s || '').replace(/-([a-z])/g, (_, c) => c.toUpperCase())
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';')
  const fmtB = (n) => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`
  const fmtMs = (ms) => ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${Math.round(ms)}ms`
  const clip = (s, n = 54) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t }
  const utf8Len = (s) => enc ? enc.encode(String(s || '')).length : String(s || '').length
  const nowMs = () => typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
  const prefersReduced = () => !!win.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
  const MOT_LAYOUT = new Set(['width', 'height', 'min-width', 'max-width', 'min-height', 'max-height', 'top', 'left', 'right', 'bottom', 'margin', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'font-size', 'border-width', 'gap', 'grid-template-columns', 'grid-template-rows'])
  const MOT_INTER = new Set(['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA', 'SUMMARY'])
  const MOT_SPATIAL = new Set(['transform', 'translate', 'scale', 'rotate'])
  const MOT_SKIP = new Set(['DM-TOOLS-HOST', 'DM-STYLE-PANEL', 'SCRIPT', 'STYLE', 'TEMPLATE', 'LINK', 'META'])
  const scrollOpt = () => ({ behavior: prefersReduced() ? 'auto' : 'smooth', block: 'center', inline: 'center' })
  const $ = (id) => shadow?.getElementById(id) || popWin?.document?.getElementById(id) || null
  const getBodyEl = () => frameBody || $('dmt-body')
  const bodyDoc = () => frameDoc || popWin?.document || doc
  const svgEl = (tag, cls, strokeOrFill, col, r) => {
    const el = doc.createElementNS('http://www.w3.org/2000/svg', tag)
    el.setAttribute('class', cls)
    if (r) el.setAttribute('r', r)
    el.style[strokeOrFill] = col
    return el
  }

  const KIND_META = {
    get:    { label: 'GET',    color: 'oklch(78% .126 219)' },
    write:  { label: 'WRITE',  color: 'oklch(76% .155 76)'  },
    sse:    { label: 'SSE',    color: 'oklch(78% .143 293)' },
    morph:  { label: 'MORPH',  color: 'oklch(74% .145 152)' },
    signal: { label: 'SIGNAL', color: 'oklch(76% .135 107)' },
    error:  { label: 'ERR',    color: 'oklch(68% .175 25)'  }
  }
  const KIND_CHIPS = [['all', 'All'], ['sse', 'SSE'], ['write', 'Writes'], ['get', 'GET'], ['morph', 'Morph'], ['signal', 'Sig']]
  const KIND_LABELS = { sse: 'SSE', write: 'Writes', get: 'GET', morph: 'Morph', signal: 'Sig', error: 'Err' }
  const ROUTE_HUES = [219, 76, 293, 152, 107, 257, 347, 192]
  const SPEED_STEPS = [0.05, 0.15, 0.35, 0.65, 1]
  const NET_KEYS = ['real', '5g', '4g', '3g']
  const NET_PROFILES = {
    real: { label: 'Real', rtt: 0,   bps: Infinity },
    '5g': { label: '5G',   rtt: 18,  bps: 10000000 },
    '4g': { label: '4G',   rtt: 75,  bps: 1500000  },
    '3g': { label: '3G',   rtt: 260, bps: 180000   }
  }
  // Angles only: fitCam sizes and places the page plane for them.
  const defaultCam = () => (win.innerWidth || 1280) >= 1000 ? { ry: -19, rx: 7, tz: -36, opacity: 0.96 } : { ry: -14, rx: 5, tz: -20, opacity: 0.97 }
  const CAM_PRESETS = {
    sweet: defaultCam,
    deep: () => ({ ry: -38, rx: 12, tz: -90, opacity: 0.92 }),
    iso:  () => ({ ry: -24, rx: 22, tz: -60, opacity: 0.94 }),
    flip: () => ({ ry: 22,  rx: 6,  tz: -20, opacity: 0.96 })
  }
  const SC_MIN = 0.2, SC_MAX = 1.4

  const normEndpoint = (url) => {
    try {
      return new URL(String(url), location.href).pathname
        .replace(/^\/[A-Za-z]:/, '')
        .replace(/\/\d+(?=\/|$)/g, '/:id')
        .replace(/\/[0-9a-f]{8,}(?=\/|$)/gi, '/:id')
        .replace(/\/(?:baf[a-z0-9]{16,}|Qm[1-9A-HJ-NP-Za-km-z]{32,})(?=\/|$)/g, '/:cid') || '/'
    } catch (_) { return String(url || '/').split('?')[0] || '/' }
  }

  const extractHtmlTargets = (html, selector) => {
    if (selector) return [selector]
    const out = [], raw = String(html || '').trim()
    if (!raw) return out
    // Fast regex path: avoids <template>.innerHTML DOM parsing on every SSE frame
    const re = /<[a-z][\w-]*[^>]*\s(?:data-m-target|id)\s*=\s*(?:"([^"]+)"|'([^']+)')/gi
    for (let m; (m = re.exec(raw)) && out.length < 6;) {
      const val = m[1] || m[2]
      const sel = m[0].includes('data-m-target') ? val : '#' + val
      if (sel && !out.includes(sel)) out.push(sel)
    }
    if (out.length) return out
    try {
      const tpl = doc.createElement('template')
      tpl.innerHTML = raw
      for (const el of (tpl.content?.children || [])) {
        const t = el.getAttribute?.('data-m-target') || (el.id ? '#' + el.id : '')
        if (t && !out.includes(t) && out.length < 6) out.push(t)
      }
    } catch (_) {}
    return out
  }

  const parseSseFrames = (raw) => {
    const frames = []
    let ev = 'message', lines = []
    const flush = () => {
      if (!lines.length && ev !== 'dm-close') { ev = 'message'; return }
      const body = lines.join('\n')
      let html = '', sel = '', sigs = ''
      if (ev === 'dm-element') html = body
      else if (ev === 'dm-elements') {
        for (const l of lines) {
          if (l.startsWith('selector ')) sel = l.slice(9).trim()
          else if (/^(?:html|elements|dmElements) /.test(l)) html += (html ? '\n' : '') + l.slice(l.indexOf(' ') + 1)
        }
      } else if (ev === 'dm-signals') {
        sigs = body.startsWith('{') ? body : lines.filter((l) => l.startsWith('dmSignals ')).map((l) => l.slice(10)).join('\n') || body
      }
      frames.push({ event: ev, raw: body, bytes: utf8Len(body), html, selector: sel, signals: sigs, targets: extractHtmlTargets(html, sel) })
      ev = 'message'; lines = []
    }
    for (const r of String(raw || '').split(/\r?\n/)) {
      if (!r) { flush(); continue }
      if (r[0] === ':') continue
      const ci = r.indexOf(':'), f = ci < 0 ? r : r.slice(0, ci)
      let v = ci < 0 ? '' : r.slice(ci + 1)
      if (v[0] === ' ') v = v.slice(1)
      if (f === 'event') ev = v || 'message'
      else if (f === 'data') lines.push(v)
    }
    if (lines.length || ev === 'dm-close') flush()
    return frames
  }

  const describeBody = (body) => {
    if (body == null) return { bytes: 0, excerpt: '' }
    if (typeof FormData !== 'undefined' && body instanceof FormData) {
      const parts = []
      let bytes = 0
      for (const [k, v] of body.entries()) {
        if (typeof v === 'string') { bytes += utf8Len(k) + utf8Len(v) + 2; parts.push(`${k}=${clip(v, 18)}`) }
        else if (v && typeof v === 'object') { bytes += v.size || 0; parts.push(`${k}:[${v.name || 'file'} ${fmtB(v.size || 0)}]`) }
      }
      return { bytes, excerpt: `FormData(${parts.slice(0, 4).join(', ')})` }
    }
    const s = (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) ? body.toString() : (typeof body === 'string' ? body : JSON.stringify(body))
    return { bytes: utf8Len(s), excerpt: clip(s, 64) }
  }

  const gzipSize = async (text) => {
    if (typeof CompressionStream !== 'function' || !enc || !text) return null
    try {
      const cs = new CompressionStream('gzip'), w = cs.writable.getWriter()
      w.write(enc.encode(text)); w.close()
      return (await new Response(cs.readable).arrayBuffer()).byteLength
    } catch (_) { return null }
  }

  const walkJsonLeaves = (raw, limit = 64) => {
    const out = []
    try {
      const s = String(raw || ''), i = s.indexOf('{'), j = s.lastIndexOf('}')
      if (i < 0 || j <= i) return out
      const walk = (o, pre) => {
        if (!o || typeof o !== 'object' || Array.isArray(o) || out.length >= limit) return
        for (const k of Object.keys(o)) {
          const p = pre ? `${pre}.${k}` : k, v = o[k]
          if (v && typeof v === 'object' && !Array.isArray(v)) walk(v, p)
          else out.push([p, v])
          if (out.length >= limit) break
        }
      }
      walk(JSON.parse(s.slice(i, j + 1)), '')
    } catch (_) {}
    return out
  }

  // ---- Core state ----
  const state = {
    visible: true, open: false, cfgOpen: false, mode3d: false, paused: false,
    tab: 'traffic', filterKind: 'all', filterEndpoint: '', search: '',
    selectedId: 0, scrubId: 0, showRoutes: true,
    view: { ...defaultCam(), tx: 0, ty: 0, scale: 0.78, vw: 0, vh: 0, hudOpacity: 0.9, slowMo: 0.15, net: 'real', solo: false, showGhosts: true, showLanes: true, showOutlines: true, showExcerpts: false, showWcs: false, showHeat: false },
    events: [], routes: new Map(), heat: new Map(), morphTimes: [],
    morphCount: 0, noopMorphs: 0, wireBytes: 0, gzipBytes: 0, gzipRawBytes: 0, fullPageEstBytes: 0,
    lastNetCmp: null, srvPos: null, userInteracted3d: false, needFit: true,
    fpsBase: 0, fps3d: 0, fpsLive: 0, activeSse: 0, lastLoaf: null, lastContainerPaint: null, lastIcp: null, worstInp: null, clsScore: 0, clsCount: 0
  }

  let nextEvId = 1, nextRouteNum = 1, lastActionEl = null, lastActionAt = 0
  let openFrom = null, hostEl = null, shadow = null, svgLanes = null, topoGroup = null, ghostGroup = null
  let pktLayer = null, pulseLayer = null, wcLayer = null, heatLayer = null, serverPlane = null, stageEl = null, gripEl = null
  let tlWrap = null, tlDeck = null, tlTrack = null, tlTray = null, popoverEl = null
  let bodyFrame = null, frameDoc = null, frameBody = null, frameFailed = false, frameTimer = 0, popWin = null
  let uiDirty = false, uiTimer = 0, lastRenderAt = 0, was3d = false, rafId = 0, alive = true, frozenPkt = null, tlPinnedEnd = true, trafficPinnedEnd = true, trafficHover = false, trafficLeaveTimer = 0, tlHover = false, tlLeaveTimer = 0, hintDismissed = false, hintTimer = 0
  let savedScroll = { x: 0, y: 0 }, lastStateKey = ''
  let cachedDocBytes = 0, cachedRuntimeSizes = null, onSrvMove = null, onSrvUp = null, perfObs = []
  let lastPopAt = 0, lastPulseAt = 0, lastPktSpawnAt = 0, lastGhostSpawnAt = 0, lastSigCacheAt = 0, cachedBodyRect = null, cachedBodyRectAt = 0
  let lastOutAt = 0, lastOutArriveAt = 0, lastInLaunchAt = 0
  let topoKey = '', routesStructKey = '', tlRenderMetaKey = '', chipsKey = '', lastTrafficKey = '', lastTlFilterKey = ''
  let lastTrafficEvId = 0, lastTlEvId = 0, burstCount = 0, burstWinAt = 0, burstMode = false
  const sigTargetCache = new Map(), routeAnchorCache = new Map(), tlSlotMap = new Map(), evRowMap = new Map()
  const scanCache = { sig: null, sigAt: 0, wc: null, wcAt: 0, attr: null, attrAt: 0 }
  const activePackets = [], activeGhosts = [], activePulses = [], wcOverlays = [], topoLinks = []
  const popTimers = new WeakMap(), poppedEls = new Set(), ringTimers = new WeakMap(), ringedEls = new Set(), copyTimers = new WeakMap()
  const origHandles = { applyEls: null, applySigs: null, fetchDesc: null, innerFetch: null }

  const estDocBytes = () => {
    if (!cachedDocBytes) {
      try { cachedDocBytes = performance.getEntriesByType('navigation')?.[0]?.decodedBodySize || 0 } catch (_) {}
      if (!cachedDocBytes) cachedDocBytes = Math.max(4096, (doc.body?.childElementCount || 32) * 280)
    }
    return cachedDocBytes
  }

  const announce = (msg) => {
    const live = $('dmt-live')
    if (!live) return
    live.textContent = ''
    queueMicrotask(() => { if (live.isConnected) live.textContent = msg })
  }

  // WAAPI runs packet/ghost/pulse motion on the compositor; rAF only tracks live WC/heat bounding boxes.
  const needsRaf = () => alive && (wcOverlays.length > 0 || (state.view.showHeat && state.heat.size > 0))
  const ensureRaf = () => {
    if (!rafId && typeof win.requestAnimationFrame === 'function' && needsRaf()) {
      fpsFrames = 0; fpsLast = nowMs(); rafId = win.requestAnimationFrame(tick)
    }
  }

  const trackUserEl = (e) => {
    const t = e.target
    if (!t || (hostEl && (t === hostEl || hostEl.contains(t))) || t.nodeType !== 1) return
    lastActionEl = t.closest?.('[data-m-get],[data-m-post],[data-m-put],[data-m-patch],[data-m-delete],button,form,input,select,a') || t
    lastActionAt = nowMs()
  }

  const ensureRoute = (ep, kind) => {
    let r = state.routes.get(ep)
    if (!r) {
      const idx = nextRouteNum++
      r = { num: idx, endpoint: ep, hue: ROUTE_HUES[(idx - 1) % ROUTE_HUES.length], count: 0, bytes: 0, sseOpen: 0, lastKind: kind, lastAt: Date.now(), targets: new Set() }
      state.routes.set(ep, r)
    }
    r.count++; r.lastKind = kind; r.lastAt = Date.now()
    return r
  }

  const evSignalPreview = (raw) => walkJsonLeaves(raw, 2).map(([p, v]) => `${p}=${typeof v === 'string' ? clip(v, 14) : JSON.stringify(v)}`).join(' ')
  const evHasError = (ev) => !!(ev && (ev.status >= 400 || ev.kind === 'error' || ev.missingTargets?.length))
  const sseDotHtml = (vis) => vis.fromSse && vis.kind !== 'sse' ? '<span class="dmt-sse-dot" title="via SSE stream"></span>' : ''

  const evVisual = (ev) => {
    const m = String(ev?.method || '').toUpperCase()
    const isHttpErr = (ev?.status >= 400) || ev?.kind === 'error'
    const allOrphan = !!(ev?.missingTargets?.length && ev?.targets?.length && ev.missingTargets.length >= ev.targets.length)
    let kind = ev?.kind || 'get', verb = ''
    if (isHttpErr) { kind = 'error'; verb = ev?.status >= 400 ? String(ev.status) : 'ERR' }
    else if (ev?.dir === 'out') {
      if (m === 'GET' || m === 'HEAD') { kind = 'get'; verb = m }
      else if (m && m !== 'MORPH' && m !== 'SIG') { kind = 'write'; verb = m }
    } else if (ev?.sseEvent === 'dm-signals' || kind === 'signal') { kind = 'signal'; verb = 'SIG' }
    else if (ev?.sseEvent === 'dm-element' || ev?.sseEvent === 'dm-elements' || kind === 'morph' || ev?.targets?.length) { kind = 'morph'; verb = 'MORPH' }
    else if (kind === 'sse') { verb = ev?.sseEvent && ev.sseEvent !== 'message' ? clip(ev.sseEvent, 6).toUpperCase() : 'SSE' }
    else if (m === 'GET' || m === 'HEAD') { kind = 'get'; verb = m }
    else if (kind === 'write' || /^(POST|PUT|PATCH|DELETE)$/.test(m)) { kind = 'write'; verb = m || 'WRITE' }
    const meta = (isHttpErr || allOrphan) ? KIND_META.error : (KIND_META[kind] || KIND_META.get)
    if (!verb) verb = kind === 'signal' ? 'SIG' : meta.label
    const shortVerb = verb === 'DELETE' ? 'DEL' : verb.length > 5 ? verb.slice(0, 5) : verb
    return { kind, meta, color: meta.color, verb, shortVerb, fromSse: !!(ev?.fromSse || (ev?.kind === 'sse' && kind !== 'sse')), isHttpErr, hasMissing: !!(ev?.missingTargets?.length) }
  }

  const evPreview = (ev, vis = evVisual(ev)) =>
    vis.isHttpErr ? (ev.endpoint || ev.excerpt || 'error')
      : ev.dir === 'out' ? (ev.endpoint || '/api')
      : ev.targets?.length ? ev.targets[0]
      : vis.kind === 'signal' ? (evSignalPreview(ev.payload) || ev.excerpt || ev.endpoint || 'signal')
      : (ev.excerpt || ev.endpoint || 'DOM')

  const matchesEv = (ev, searchOnly = false) => {
    if (!searchOnly) {
      if (state.filterKind !== 'all') {
        const vis = evVisual(ev), k = state.filterKind
        if (k === 'error' ? !evHasError(ev)
          : k === 'sse' ? (vis.kind !== 'sse' && !vis.fromSse)
          : k === 'morph' ? (vis.kind !== 'morph' && !ev.targets?.length)
          : k === 'signal' ? (vis.kind !== 'signal' && ev.sseEvent !== 'dm-signals')
          : vis.kind !== k) return false
      }
      if (state.filterEndpoint && ev.endpoint !== state.filterEndpoint) return false
    }
    const q = state.search.trim().toLowerCase()
    if (!q) return true
    if (ev._hay === undefined) ev._hay = `${ev.method || ''} ${ev.status || ''} ${ev.url || ''} ${ev.endpoint || ''} ${ev.excerpt || ''} ${(ev.targets || []).join(' ')} ${(ev.missingTargets || []).join(' ')} ${ev.payload || ''}`.toLowerCase()
    return ev._hay.includes(q)
  }

  const findSignalTargets = (raw) => {
    const keys = walkJsonLeaves(raw, 8).map(([p]) => p)
    if (!keys.length || !doc.body) return []
    const now = nowMs(), hits = [], missing = []
    for (const k of keys) {
      const cached = sigTargetCache.get(k)
      if (cached && now - lastSigCacheAt < 2500) {
        if (cached.el?.isConnected) { hits.push(cached); if (hits.length >= 4) return hits }
      } else missing.push(k)
    }
    if (!missing.length) return hits
    lastSigCacheAt = now
    const w = doc.createTreeWalker(doc.body, 1)
    let walked = 0
    for (let n; (n = w.nextNode()) && hits.length < 4 && walked < 2500; walked++) {
      for (const a of n.attributes) {
        if (!a.name.startsWith('data-m-') || a.name.startsWith('data-m-si')) continue
        const hay = a.name + ' ' + a.value, hit = missing.find((k) => hay.includes('dm.' + k) || hay.includes('@' + k))
        if (hit) {
          const entry = { el: n, label: hit }
          sigTargetCache.set(hit, entry); hits.push(entry); break
        }
      }
    }
    for (const k of missing) if (!sigTargetCache.has(k)) sigTargetCache.set(k, { el: null, label: k })
    return hits
  }

  const resolveTargetEl = (sel, fallbackEl) => {
    if (sel) try { const el = sel[0] === '#' ? doc.getElementById(sel.slice(1)) : doc.querySelector(sel); if (el) return el } catch (_) {}
    return (fallbackEl && fallbackEl.isConnected) ? fallbackEl : (doc.querySelector('main') || doc.body)
  }

  const recordEvent = (ev) => {
    if (state.paused) return null
    ev.id = nextEvId++; ev.ts = Date.now()
    if (ev.dir === 'in' && ev.targets?.length) {
      const missing = [], resolved = []
      for (const sel of ev.targets) {
        let el = null
        try { el = sel[0] === '#' ? doc.getElementById(sel.slice(1)) : doc.querySelector(sel) } catch (_) {}
        if (!el) missing.push(sel)
        else if (el !== doc.body && el !== doc.documentElement) resolved.push([sel, el])
      }
      if (missing.length) ev.missingTargets = missing
      ev._resolved = resolved
    }
    const vis = evVisual(ev)
    state.events.unshift(ev)
    if (state.events.length > cfg.maxEvents) state.events.pop()
    const nowT = nowMs()
    if (nowT - burstWinAt > 500) { burstMode = burstCount >= 5; burstCount = 0; burstWinAt = nowT }
    if (++burstCount >= 5) burstMode = true
    const p = ensureRoute(ev.endpoint || '/direct', vis.kind)
    p.bytes += ev.bytes || 0
    if (ev.bytes > 0) {
      state.wireBytes += ev.bytes
      if (ev.dir === 'in') {
        const docLen = estDocBytes(), prof = NET_PROFILES[state.view.net] || NET_PROFILES.real
        state.fullPageEstBytes += docLen
        if (prof.rtt > 0) state.lastNetCmp = { net: prof.label, bytes: ev.bytes, morphMs: Math.round(prof.rtt + (ev.bytes / prof.bps) * 1000), reloadMs: Math.round(prof.rtt + (docLen / prof.bps) * 1000) }
      }
      // Sample gzip only when visible (avoids spawning hundreds of CompressionStreams during closed/high-rate bursts)
      if ((state.open || state.mode3d) && ev.payload && ev.payload.length >= 64 && (ev.id % 8 === 0 || state.gzipRawBytes === 0)) {
        const rawLen = ev.bytes
        gzipSize(ev.payload).then((gz) => { if (gz != null) { state.gzipBytes += gz; state.gzipRawBytes += rawLen; scheduleRender(false) } })
      }
    }
    if (ev.dir === 'in' && ev._resolved) {
      const resolved = ev._resolved; delete ev._resolved
      state.morphCount += resolved.length
      for (const [sel, el] of resolved) {
        if (!resolved.some(([, o]) => o !== el && o.contains(el))) { bumpHeat(el, sel); if (state.mode3d) popElement(el, vis.kind); if (p.targets.size < 4) p.targets.add(el) }
      }
    } else if (state.mode3d && ev.dir === 'in' && vis.kind === 'signal') {
      for (const s of findSignalTargets(ev.payload).slice(0, 2)) { popElement(s.el, 'signal'); if (p.targets.size < 4) p.targets.add(s.el) }
    } else if (!p.targets.size && ev.sourceEl && ev.sourceEl !== doc.body && ev.sourceEl !== doc.documentElement) p.targets.add(ev.sourceEl)
    if (ev.morphMs != null) { state.morphTimes.push(ev.morphMs); if (state.morphTimes.length > 60) state.morphTimes.shift() }
    scheduleRender(false)
    if (matchesEv(ev)) {
      if (state.mode3d) spawnPacket(ev)
      else if (state.open && state.view.showOutlines && ev.dir === 'in' && ev.targets?.length && nowMs() - lastPulseAt >= 180) {
        lastPulseAt = nowMs()
        const missingSet = new Set(ev.missingTargets || [])
        const sel = ev.targets.find((t) => !missingSet.has(t))
        if (sel) pulseTarget(sel, vis.kind, `${sel} · ${fmtB(ev.bytes || 0)}${ev.morphMs != null ? ' · ' + ev.morphMs.toFixed(1) + 'ms' : ''}`, ev.id)
      }
    } else if (state.mode3d && state.view.showGhosts) {
      const tSel = ev.targets?.[0] || ''
      const tEl = tSel ? resolveTargetEl(tSel, ev.sourceEl) : (vis.kind === 'signal' ? findSignalTargets(ev.payload)[0]?.el : null) || resolveTargetEl('', ev.sourceEl)
      spawnGhost(ev, tEl, vis.kind, true)
    }
    return ev
  }

  // ---- Screen coordinates & batched geometry helpers ----
  const getElRect = (el, cache) => {
    if (!el?.getBoundingClientRect) return null
    if (!cache) return el.getBoundingClientRect()
    let r = cache.get(el)
    if (!r) { r = el.getBoundingClientRect(); cache.set(el, r) }
    return r
  }

  const getBodyRect = () => {
    const t = nowMs()
    if (!cachedBodyRect || t - cachedBodyRectAt > 250) { cachedBodyRect = doc.body?.getBoundingClientRect?.() || null; cachedBodyRectAt = t }
    return cachedBodyRect
  }

  const pageTargetAnchor = (el, bodyRect, vw = win.innerWidth || 1280, vh = win.innerHeight || 800, rectCache) => {
    const br = bodyRect || getBodyRect() || { left: vw * 0.35, right: vw - 40, top: 40, bottom: vh - 60 }
    const xLo = clamp(br.left + 28, 100, vw - 120), xHi = clamp(br.right - 28, xLo + 40, vw - 96), yLo = 52, yHi = Math.max(120, vh - 74)
    const r = getElRect(el, rectCache)
    if (!r || (!r.width && !r.height)) return { x: (xLo + xHi) * 0.5, y: clamp(vh * 0.45, yLo, yHi), offscreen: '' }
    const x = clamp(r.left + r.width * 0.5, xLo, xHi)
    if (r.bottom < yLo) return { x, y: yLo, offscreen: '↑' }
    if (r.top > yHi) return { x, y: yHi, offscreen: '↓' }
    return { x, y: clamp(r.top + Math.min(r.height * 0.5, 90), yLo, yHi), offscreen: '' }
  }

  const routeAnchor = (ep, bodyRect, vw = win.innerWidth || 1280, vh = win.innerHeight || 800, routeCache) => {
    if (routeCache?.has(ep)) return routeCache.get(ep)
    if (routeAnchorCache.has(ep)) return routeAnchorCache.get(ep)
    const btn = serverPlane?.querySelector(`[data-route="${typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(ep) : ep.replace(/"/g, '\\"')}"]`)
    const br = bodyRect || getBodyRect(), pageMidX = br ? br.left + br.width * 0.5 : vw * 0.55
    let out
    if (btn) {
      const r = btn.getBoundingClientRect()
      out = { x: (r.left + r.width * 0.5) > pageMidX ? r.left + 6 : r.right - 6, y: clamp(r.top + r.height * 0.5, 48, vh - 68) }
    } else out = { x: state.view.ry > 6 ? vw - 180 : 180, y: clamp(vh * 0.42, 48, vh - 68) }
    routeAnchorCache.set(ep, out); routeCache?.set(ep, out)
    return out
  }

  const bezierArc = (p0, p3, dir, vh, u) => {
    const dx = p3.x - p0.x, lift = clamp(Math.abs(dx) * 0.18, 30, 95) * (dir === 'out' ? -1 : 1)
    const c1x = p0.x + dx * 0.35, c1y = clamp(p0.y + lift, 46, vh - 68), c2x = p0.x + dx * 0.65, c2y = clamp(p3.y + lift * 0.65, 46, vh - 68), m = 1 - u
    return {
      x: m * m * m * p0.x + 3 * m * m * u * c1x + 3 * m * u * u * c2x + u * u * u * p3.x,
      y: m * m * m * p0.y + 3 * m * m * u * c1y + 3 * m * u * u * c2y + u * u * u * p3.y,
      d: `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`
    }
  }

  const clearRings = () => {
    for (const el of ringedEls) { clearTimeout(ringTimers.get(el)); el.removeAttribute('data-dmt-ring'); el.style?.removeProperty('--dmt-ring-c') }
    ringedEls.clear()
  }
  const clearPops = () => {
    for (const el of poppedEls) { clearTimeout(popTimers.get(el)); el.removeAttribute('data-dmt-pop'); el.style.removeProperty('--dmt-pop-c') }
    poppedEls.clear()
  }
  const clearStageObjects = (clearPulses = false) => {
    frozenPkt = null
    lastOutAt = lastOutArriveAt = lastInLaunchAt = 0
    for (const p of activePackets) { p.anim?.cancel(); p.laneAnim?.cancel(); p.cardEl.remove(); p.pathEl?.remove() }
    activePackets.length = 0
    for (const g of activeGhosts) { g.anim?.cancel(); g.pathEl?.remove(); g.dotEl?.remove() }
    activeGhosts.length = 0
    if (clearPulses) { for (const pu of activePulses) { pu.anim?.cancel(); clearTimeout(pu.timer); pu.boxEl.remove() }; activePulses.length = 0 }
  }

  const startWaapiPulse = (pu, el, dur) => {
    const finish = () => { el.remove(); const i = activePulses.indexOf(pu); if (i >= 0) activePulses.splice(i, 1) }
    if (!hasWaapi) { pu.timer = setTimeout(finish, dur); return }
    const a = el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.12 }, { opacity: 0 }], { duration: dur, fill: 'forwards' })
    pu.anim = a; a.onfinish = finish
  }

  const pulseTarget = (elOrSel, kind = 'morph', label = '', evId = 0) => {
    if (!pulseLayer || !state.view.showOutlines) return
    const el = typeof elOrSel === 'string' ? resolveTargetEl(elOrSel) : elOrSel
    if (!el || el === doc.body || el === doc.documentElement) return
    const r = el.getBoundingClientRect(), vw = win.innerWidth || 1280, vh = win.innerHeight || 800
    if (r.width < 2 && r.height < 2) return
    const meta = KIND_META[kind] || KIND_META.morph
    const offscreen = r.bottom < 44 ? '↑' : r.top > vh - 64 ? '↓' : ''
    const dur = Math.round(1300 / Math.max(0.25, state.view.slowMo))
    if (activePulses.length >= 6) { const old = activePulses.shift(); old?.anim?.cancel(); old?.boxEl.remove() }
    if (offscreen) {
      const box = doc.createElement('button'), a = pageTargetAnchor(el, null, vw, vh)
      box.type = 'button'; box.className = 'dmt-edge-pulse'; box.style.setProperty('--pc', meta.color)
      box.style.transform = `translate3d(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px, 0) translate(-50%, -50%)`
      box.textContent = `${offscreen} ${clip(label || (el.id ? '#' + el.id : el.tagName.toLowerCase()), 34)}`
      box.title = evId ? 'Click to scroll to target & inspect payload' : 'Target is scrolled outside view — click to scroll'
      box.addEventListener('click', (e) => { e.stopPropagation(); el.scrollIntoView?.(scrollOpt()); if (evId) selectTimelineEv(evId, false) })
      const pu = { el, boxEl: box, t0: nowMs(), dur, offscreen, hovered: false, anim: null }
      pulseLayer.appendChild(box); activePulses.push(pu); startWaapiPulse(pu, box, dur)
      return
    }
    el.setAttribute('data-dmt-ring', '1'); el.style?.setProperty('--dmt-ring-c', meta.color); ringedEls.add(el)
    clearTimeout(ringTimers.get(el))
    ringTimers.set(el, setTimeout(() => { el.removeAttribute('data-dmt-ring'); el.style?.removeProperty('--dmt-ring-c'); ringedEls.delete(el) }, dur))
    if (!label) return
    const tag = doc.createElement(evId ? 'button' : 'div')
    if (evId) tag.type = 'button'
    tag.className = 'dmt-pulse-float' + (evId ? ' clickable' : '')
    tag.style.setProperty('--pc', meta.color); tag.textContent = clip(label, 42)
    tag.style.transform = `translate3d(${clamp(r.left, 16, vw - 220).toFixed(1)}px, ${Math.max(42, r.top - 22).toFixed(1)}px, 0)`
    const pu = { el, boxEl: tag, t0: nowMs(), dur, offscreen: '', isTag: true, hovered: false, anim: null }
    tag.addEventListener('pointerenter', () => { pu.hovered = true; pu.anim?.pause(); tag.style.opacity = '1' })
    tag.addEventListener('pointerleave', () => { pu.hovered = false; pu.t0 = nowMs() - pu.dur * 0.25; tag.style.opacity = ''; pu.anim?.play() })
    if (evId) { tag.title = 'Click to inspect payload (hover pauses fade)'; tag.addEventListener('click', (e) => { e.stopPropagation(); if (state.open && !state.mode3d) { state.selectedId = evId; state.scrubId = 0; state.tab = 'traffic'; scheduleRender() } else selectTimelineEv(evId, false) }) }
    pulseLayer.appendChild(tag); activePulses.push(pu); startWaapiPulse(pu, tag, dur)
  }

  const dropActivePackets = (keepCount = 0) => {
    let kept = 0
    for (let i = activePackets.length - 1; i >= 0; i--) {
      const p = activePackets[i]
      if (p.frozen) continue
      if (kept < keepCount) { kept++; continue }
      p.anim?.cancel(); p.laneAnim?.cancel(); p.cardEl.remove(); p.pathEl?.remove(); activePackets.splice(i, 1)
    }
  }

  const popElement = (el, kind) => {
    if (!state.mode3d || !el || el === doc.body || el === doc.documentElement || !el.style) return
    const now = nowMs()
    if (now - lastPopAt < 150) return // throttle host DOM attribute mutations during high-rate SSE bursts
    lastPopAt = now
    // A pop is a colored outline and shadow: the body scrolls (overflow), which flattens 3D, so a translateZ here never showed.
    const meta = KIND_META[kind] || KIND_META.morph
    el.setAttribute('data-dmt-pop', 'active'); el.style.setProperty('--dmt-pop-c', meta.color)
    poppedEls.add(el); clearTimeout(popTimers.get(el))
    popTimers.set(el, setTimeout(() => {
      if (!el.isConnected || !state.mode3d) { el.removeAttribute('data-dmt-pop'); el.style.removeProperty('--dmt-pop-c'); poppedEls.delete(el); return }
      el.setAttribute('data-dmt-pop', 'rest')
    }, 1150))
  }

  const buildTargetChips = (ev, vis = evVisual(ev)) => {
    const out = [], missingSet = new Set(ev.missingTargets || [])
    for (const t of (ev.targets || []).slice(0, 6)) {
      out.push(missingSet.has(t)
        ? `<span class="dmt-warn-bad" title="Orphaned morph target — matches 0 DOM elements">⚠ ${esc(t)}</span>`
        : `<button type="button" class="dmt-lk-tgt" data-lk-pulse="${esc(t)}" title="Scroll to &amp; highlight ${esc(t)}">⌖ ${esc(t)}</button>`)
    }
    if (!ev.targets?.length && vis.kind === 'signal') {
      for (const s of findSignalTargets(ev.payload)) out.push(`<button type="button" class="dmt-lk-tgt" data-sig-pulse="${ev.id}" data-sig-lbl="${esc(s.label)}" title="Scroll to &amp; highlight ${esc(s.label)}">⌖ ${esc(s.label)}</button>`)
    }
    return out.join('')
  }

  const findEvent = (id) => (id ? state.events.find((e) => e.id === id) || evRowMap.get(id)?._ev || tlSlotMap.get(id)?._ev || null : null)
  const countPending = (sinceId) => {
    if (!sinceId) return 0
    let n = 0
    for (let i = 0; i < state.events.length && state.events[i].id > sinceId; i++) if (matchesEv(state.events[i])) n++
    return n
  }
  const fmtPending = (n, sinceId) => n + (n > 0 && state.events.length >= cfg.maxEvents && state.events[state.events.length - 1]?.id > sinceId ? '+' : '')

  const renderTray = () => {
    if (!tlTray) return
    const ev = findEvent(state.scrubId)
    if (!ev) { tlTray.classList.remove('show'); tlTray.replaceChildren(); return }
    const vis = evVisual(ev), isFrozen = !!(frozenPkt && frozenPkt.ev.id === ev.id)
    const latTxt = (ev.morphMs != null ? `${ev.morphMs.toFixed(1)}ms morph` : ev.durMs != null ? `${ev.durMs}ms rtt` : 'instant') + (ev.serverTiming ? ` · srv ${ev.serverTiming}` : '')
    const ssePill = vis.fromSse && vis.kind !== 'sse' ? `<span class="dmt-tray-sse" title="Arrived via SSE stream"><span class="dmt-sse-dot"></span>SSE</span>` : ''
    const statusPill = ev.status >= 400 ? `<span class="dmt-err-badge">HTTP ${ev.status}</span>` : ''
    const chipsHtml = buildTargetChips(ev, vis)
    tlTray.classList.add('show'); tlTray.classList.toggle('frozen', isFrozen); tlTray.classList.toggle('is-err', vis.isHttpErr || vis.hasMissing)
    tlTray.style.setProperty('--tc', vis.color)
    tlTray.innerHTML = `<div class="dmt-tray-hd"><div class="dmt-tray-main"><span class="dmt-tray-badge">${esc(vis.verb)}</span>${statusPill}${ssePill}<b class="dmt-tray-ep">${esc(ev.endpoint || '/direct')}</b><span class="dmt-tray-meta">#${ev.id} · ${ev.dir === 'out' ? 'DOM → ROUTE' : 'ROUTE → DOM'} · ${fmtB(ev.bytes || 0)} · ${esc(latTxt)}${isFrozen ? ' · LOCKED' : ''}</span>${chipsHtml ? `<div class="dmt-tray-tgts">${chipsHtml}</div>` : ''}<div class="dmt-tray-acts">${isFrozen ? `<button type="button" class="dmt-btn dmt-btn-go" data-tray-act="resume" title="Release frozen packet">▶ Go</button>` : ''}<button type="button" class="dmt-btn" data-copy-ev="${ev.id}" title="Copy payload">📋 Copy</button><button type="button" class="dmt-btn" data-tray-act="replay" title="Replay in 3D slow-mo">↻ 3D</button></div></div><button type="button" class="dmt-ibtn dmt-tray-close" data-tray-act="close" aria-label="Close inspector tray" title="Collapse tray (Esc)">×</button></div><pre class="dmt-tray-pre" tabindex="0">${esc(ev.payload || ev.url || '')}</pre>`
  }

  const selectTimelineEv = (evId, pulse = true) => {
    state.scrubId = state.selectedId = evId || 0
    renderTray(); renderTimeline(false)
    if (!pulse || !evId) return
    const ev = findEvent(evId)
    if (!ev) return
    const vis = evVisual(ev), missingSet = new Set(ev.missingTargets || [])
    const sel = (ev.targets || []).find((t) => !missingSet.has(t))
    if (sel) pulseTarget(sel, vis.kind, `${sel} · ${fmtB(ev.bytes || 0)}`, ev.id)
    else if (vis.kind === 'signal') { const hit = findSignalTargets(ev.payload)[0]; if (hit) pulseTarget(hit.el, 'signal', `${hit.label} · ${fmtB(ev.bytes || 0)}`, ev.id) }
  }

  const renderPacketCard = (p) => {
    const ev = p.ev, vis = evVisual(ev), destTxt = ev.dir === 'out' ? (ev.endpoint || '/api') : (p.targetSel || evPreview(ev, vis))
    p.cardEl.classList.toggle('frozen', !!p.frozen)
    p.cardEl.setAttribute('aria-pressed', String(!!p.frozen))
    p.pathEl?.classList.toggle('frozen', !!p.frozen)
    p.cardEl.innerHTML = `<div class="dmt-car-top"><span class="dmt-car-badge">${esc(vis.verb)}</span>${sseDotHtml(vis)}${vis.hasMissing ? '<span class="dmt-car-warn" title="Orphaned morph target">⚠</span>' : ''}<span class="dmt-car-dir">${ev.dir === 'out' ? '→' : '←'} ${esc(clip(destTxt, 22))}${p.offscreen ? ' ' + p.offscreen : ''}</span><span class="dmt-car-b">${fmtB(ev.bytes || 0)}</span>${p.frozen ? '<span class="dmt-car-pin" title="Locked — inspect below">🔒</span>' : ''}</div>`
      + (state.view.showExcerpts && !p.frozen && ev.excerpt && ev.excerpt !== destTxt ? `<div class="dmt-car-ex">${esc(clip(ev.excerpt, 36))}</div>` : '')
  }

  const toggleFreezePacket = (p, force) => {
    const next = force != null ? !!force : !p.frozen
    if (next === p.frozen) return
    if (next && nowMs() < p.t0) return
    if (next) {
      if (frozenPkt && frozenPkt !== p) toggleFreezePacket(frozenPkt, false)
      p.frozen = true; p.frozenU = clamp((nowMs() - p.t0) / p.dur, 0.02, 0.98)
      p.anim?.pause(); p.laneAnim?.pause()
      p.cardEl.style.opacity = '1'; if (p.pathEl) p.pathEl.style.opacity = '0.95'
      frozenPkt = p; state.scrubId = p.ev.id
    } else {
      p.frozen = false; p.t0 = nowMs() - (p.frozenU || 0.5) * p.dur
      if (frozenPkt === p) frozenPkt = null
      p.cardEl.style.opacity = ''; if (p.pathEl) p.pathEl.style.opacity = ''
      if (p.anim) { p.anim.play(); p.laneAnim?.play() } else ensureRaf()
    }
    renderPacketCard(p); renderTray(); renderTimeline(false)
  }

  const buildArcKeyframes = (p0, p3, dir, vw, vh) => {
    const kf = [], steps = 8
    for (let i = 0; i <= steps; i++) {
      const raw = i / steps, u = raw < 0.5 ? 4 * raw * raw * raw : 1 - ((-2 * raw + 2) ** 3) / 2
      const arc = bezierArc(p0, p3, dir, vh, u)
      const alpha = u < 0.08 ? u / 0.08 : u > 0.88 ? (1 - u) / 0.12 : 1
      kf.push({
        transform: `translate3d(${clamp(arc.x, 86, vw - 86).toFixed(1)}px, ${clamp(arc.y, 44, vh - 66).toFixed(1)}px, 0) translate(-50%, -50%) scale(${(0.88 + Math.sin(u * Math.PI) * 0.18).toFixed(3)})`,
        opacity: +alpha.toFixed(3)
      })
    }
    return kf
  }

  const spawnGhost = (ev, targetEl, kind, muted = false, delay = 0) => {
    if (!ghostGroup || !state.mode3d || !state.view.showGhosts || (!muted && state.view.slowMo >= 0.95) || !hasWaapi || prefersReduced()) return
    const now = nowMs()
    if (!delay && now - lastGhostSpawnAt < 90 && activeGhosts.length >= 3) return
    lastGhostSpawnAt = now
    const col = (KIND_META[kind] || KIND_META.get).color, dur = muted ? 520 : 210
    const pathEl = svgEl('path', muted ? 'dmt-ghost-lane muted' : 'dmt-ghost-lane', 'stroke', col)
    const vw = win.innerWidth || 1280, vh = win.innerHeight || 800, br = getBodyRect()
    const aRoute = routeAnchor(ev.endpoint || '/direct', br, vw, vh), aPage = pageTargetAnchor(targetEl, br, vw, vh)
    pathEl.setAttribute('d', bezierArc(ev.dir === 'out' ? aPage : aRoute, ev.dir === 'out' ? aRoute : aPage, ev.dir, vh, 0).d)
    ghostGroup.append(pathEl)
    const g = { pathEl, anim: null }
    const anim = pathEl.animate([{ opacity: 0 }, { opacity: muted ? 0.34 : 0.78, offset: 0.12 }, { opacity: 0 }], { duration: dur, delay, fill: 'both' })
    g.anim = anim; activeGhosts.push(g)
    anim.onfinish = () => { pathEl.remove(); const i = activeGhosts.indexOf(g); if (i >= 0) activeGhosts.splice(i, 1) }
  }

  const bumpHeat = (el, sel, isNoop = false) => {
    if (!el || el === doc.body || el === doc.documentElement) return
    let h = state.heat.get(el)
    if (!h) { h = { count: 0, noop: 0, sel: sel || (el.id ? '#' + el.id : el.tagName.toLowerCase()), boxEl: null, _w: 0, _h: 0 }; state.heat.set(el, h) }
    h.count++; if (isNoop) h.noop++
    if (state.view.showHeat) syncHeatOverlays()
  }

  const syncHeatOverlays = () => {
    if (!heatLayer) return
    heatLayer.replaceChildren()
    for (const h of state.heat.values()) { h.boxEl = null; h._w = h._h = 0 }
    if (!state.view.showHeat) return
    for (const [el, h] of state.heat.entries()) {
      if (!el.isConnected) continue
      const box = doc.createElement('div')
      box.className = 'dmt-heat-box'; box.style.setProperty('--hc', (h.count >= 6 ? KIND_META.error : h.count >= 3 ? KIND_META.write : KIND_META.get).color)
      const noopNote = h.noop ? ` (${h.noop} no-op)` : ''
      box.innerHTML = `<span class="dmt-heat-tag" title="Morphed ${h.count}×${noopNote} — high churn may benefit from data-m-v">🔥 ${esc(h.sel)} ×${h.count}${noopNote}</span>`
      heatLayer.appendChild(box); h.boxEl = box
    }
    if (state.heat.size) ensureRaf()
  }

  const spawnPacket = (ev, force = false) => {
    if (!pktLayer || !svgLanes) return
    const now = nowMs()
    if (!force && now - lastPktSpawnAt < 110 && activePackets.length >= 3) return
    lastPktSpawnAt = now
    dropActivePackets(state.view.solo ? 0 : 4)
    const vis = evVisual(ev), sigTargets = (!ev.targets?.length && vis.kind === 'signal') ? findSignalTargets(ev.payload) : []
    const rawEntries = ev.targets?.length
      ? ev.targets.map((sel) => ({ sel, el: resolveTargetEl(sel, ev.sourceEl) }))
      : sigTargets.length ? sigTargets.map((s) => ({ sel: s.label, el: s.el }))
      : [{ sel: '', el: resolveTargetEl('', ev.sourceEl) }]
    const entries = rawEntries.filter((e, idx, arr) => !arr.some((o, j) => j !== idx && o.el && e.el && o.el !== e.el && o.el.contains(e.el))).slice(0, state.view.solo ? 1 : 2)
    const dur = Math.max(240, Math.round((vis.fromSse || vis.kind === 'sse' ? 560 : 680) / Math.max(0.05, state.view.slowMo)))
    const vw = win.innerWidth || 1280, vh = win.innerHeight || 800, br = hasWaapi ? getBodyRect() : null
    // Causal sequencing: outbound request reaches Routes first; inbound responses/SSE/morph/signal launch upon arrival and stagger cleanly.
    let baseDelay = 0
    if (ev.dir === 'out') {
      lastOutAt = now; lastOutArriveAt = now + Math.round(dur * 0.88); lastInLaunchAt = 0
    } else if (!force && !burstMode && state.view.slowMo < 0.99) {
      const stepGap = Math.round(clamp(dur * 0.16, 150, 340))
      if (lastOutArriveAt > now && now - lastOutAt < 2500) {
        const targetAt = lastInLaunchAt > 0 ? Math.max(lastOutArriveAt, lastInLaunchAt + stepGap) : lastOutArriveAt
        baseDelay = Math.min(Math.max(0, Math.ceil(targetAt - now)), Math.max(dur + 900, 6200))
      } else if (lastInLaunchAt > now - 80) {
        baseDelay = Math.min(Math.max(0, Math.ceil(lastInLaunchAt + stepGap - now)), 1600)
      }
      lastInLaunchAt = now + baseDelay
    }

    entries.forEach(({ sel, el: tEl }, idx) => {
      const delay = baseDelay + idx * 140
      spawnGhost(ev, tEl, vis.kind, false, delay)
      const pathEl = state.view.showLanes ? svgEl('path', 'dmt-lane', 'stroke', vis.color) : null
      if (pathEl) svgLanes.appendChild(pathEl)
      const card = doc.createElement('button')
      card.type = 'button'; card.className = 'dmt-car'; card.style.setProperty('--cc', vis.color)
      card.dataset.pktDir = ev.dir; card.dataset.pktDelay = String(delay)
      card.title = 'Click mid-air to lock & inspect (other traffic keeps running)'
      const pkt = { ev, dir: ev.dir, kind: vis.kind, routeEp: ev.endpoint || '/direct', targetSel: sel, targetEl: tEl, t0: now + delay, delay, dur, cardEl: card, pathEl, pulsed: false, frozen: false, frozenU: 0, offscreen: '', anim: null, laneAnim: null }
      if (hasWaapi) {
        const aRoute = routeAnchor(pkt.routeEp, br, vw, vh), aPage = pageTargetAnchor(tEl, br, vw, vh)
        pkt.offscreen = aPage.offscreen
        const p0 = ev.dir === 'out' ? aPage : aRoute, p3 = ev.dir === 'out' ? aRoute : aPage
        if (pathEl) {
          pathEl.setAttribute('d', bezierArc(p0, p3, ev.dir, vh, 0).d)
          pkt.laneAnim = pathEl.animate([{ opacity: 0 }, { opacity: 0.72, offset: 0.1 }, { opacity: 0.72, offset: 0.88 }, { opacity: 0 }], { duration: dur, delay, fill: 'both' })
        }
        renderPacketCard(pkt)
        pktLayer.appendChild(card)
        const kf = prefersReduced()
          ? (() => { const mid = bezierArc(p0, p3, ev.dir, vh, 0.5), tf = `translate3d(${clamp(mid.x, 86, vw - 86).toFixed(1)}px, ${clamp(mid.y, 44, vh - 66).toFixed(1)}px, 0) translate(-50%, -50%)`; return [{ transform: tf, opacity: 0 }, { transform: tf, opacity: 1, offset: 0.15 }, { transform: tf, opacity: 1, offset: 0.85 }, { transform: tf, opacity: 0 }] })()
          : buildArcKeyframes(p0, p3, ev.dir, vw, vh)
        const anim = card.animate(kf, { duration: dur, delay, fill: 'both' })
        pkt.anim = anim
        anim.onfinish = () => {
          if (pkt.frozen) return
          if (!pkt.pulsed && pkt.dir === 'in' && alive && state.mode3d) {
            pkt.pulsed = true
            if (!pkt.ev.missingTargets?.includes(pkt.targetSel)) pulseTarget(pkt.targetEl, pkt.kind, `${pkt.targetSel || pkt.ev.endpoint} · ${fmtB(pkt.ev.bytes || 0)}${pkt.ev.morphMs != null ? ' · ' + pkt.ev.morphMs.toFixed(1) + 'ms' : ''}`, pkt.ev.id)
          }
          pkt.cardEl.remove(); pkt.pathEl?.remove()
          const i = activePackets.indexOf(pkt); if (i >= 0) activePackets.splice(i, 1)
        }
      } else {
        renderPacketCard(pkt)
        pktLayer.appendChild(card)
      }
      card.addEventListener('click', (e) => { e.stopPropagation(); toggleFreezePacket(pkt); state.selectedId = ev.id; if (state.open) scheduleRender() })
      activePackets.push(pkt)
    })
  }

  // ---- Lightweight overlay tracking loop (runs ONLY when WC or Heat overlays are enabled) ----
  let fpsFrames = 0, fpsLast = nowMs()
  const tick = (t) => {
    rafId = 0
    if (!alive) return
    if (++fpsFrames && t - fpsLast >= 500) {
      const fps = Math.round((fpsFrames * 1000) / (t - fpsLast))
      state.fpsLive = fps; if (state.mode3d) state.fps3d = fps; else state.fpsBase = fps
      fpsFrames = 0; fpsLast = t; updateFpsBadge()
    }
    const vh = win.innerHeight || 800, rectCache = new Map(), wcMoves = [], heatMoves = []
    const visOk = (el) => el.isConnected && (typeof el.checkVisibility !== 'function' || el.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
    for (const w of wcOverlays) wcMoves.push([w, visOk(w.el) ? getElRect(w.el, rectCache) : null])
    if (state.view.showHeat && state.heat.size) for (const [el, h] of state.heat.entries()) if (h.boxEl) heatMoves.push([h, visOk(el) ? getElRect(el, rectCache) : null])
    const syncBox = (item, r) => {
      if (!r || r.width < 4 || r.height < 4 || r.bottom < 30 || r.top > vh - 40) { item.boxEl.style.display = 'none'; return }
      item.boxEl.style.display = 'block'
      item.boxEl.style.transform = `translate3d(${(r.left - 2).toFixed(1)}px, ${(r.top - 2).toFixed(1)}px, 0)`
      const w = Math.round(r.width + 4), h = Math.round(r.height + 4)
      if (item._w !== w) { item._w = w; item.boxEl.style.width = `${w}px` }
      if (item._h !== h) { item._h = h; item.boxEl.style.height = `${h}px` }
    }
    for (const [w, r] of wcMoves) syncBox(w, r)
    for (const [h, r] of heatMoves) syncBox(h, r)
    if (needsRaf()) rafId = win.requestAnimationFrame(tick)
  }

  // ---- Instrumentation: fetch + SSE streams + direct dmax APIs ----
  const emitSseText = (text, meta) => {
    const frames = parseSseFrames(text), fromSse = !!meta.isSseStream
    if (!frames.length) {
      const targets = extractHtmlTargets(text, '')
      recordEvent({ dir: 'in', kind: targets.length ? 'morph' : meta.isSseStream ? 'sse' : meta.kind, fromSse, method: meta.method, url: meta.url, endpoint: meta.endpoint, status: meta.status, bytes: utf8Len(text), excerpt: clip(text, 64), payload: text, targets, sourceEl: meta.sourceEl })
      return
    }
    for (const f of frames) {
      const isSig = f.event === 'dm-signals', isMorph = f.event === 'dm-element' || f.event === 'dm-elements'
      recordEvent({ dir: 'in', kind: isSig ? 'signal' : (isMorph || f.targets.length) ? 'morph' : meta.isSseStream ? 'sse' : meta.kind, fromSse, sseEvent: f.event, method: meta.method, url: meta.url, endpoint: meta.endpoint, status: meta.status, bytes: f.bytes, targets: f.targets, excerpt: isSig ? clip(f.signals, 60) : (f.targets.length ? `${f.targets.join(', ')} (${f.event})` : clip(f.raw, 60)), payload: f.raw, sourceEl: meta.sourceEl })
    }
  }

  const tapSseStream = async (stream, meta) => {
    const p = meta.isSseStream ? ensureRoute(meta.endpoint, 'sse') : null
    if (p) { p.sseOpen++; state.activeSse++; scheduleRender() }
    const reader = stream.getReader(), dec = new TextDecoder()
    let buf = ''
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        const parts = buf.split(/\r?\n\r?\n/)
        buf = parts.pop()
        for (const chunk of parts) if (chunk.trim()) emitSseText(chunk, meta)
      }
      buf += dec.decode()
      for (const chunk of buf.split(/\r?\n\r?\n/)) if (chunk.trim()) emitSseText(chunk, meta)
    } catch (_) {}
    if (p) { p.sseOpen = Math.max(0, p.sseOpen - 1); state.activeSse = Math.max(0, state.activeSse - 1); scheduleRender() }
  }

  const proxyRes = (res, overrides) => new Proxy(res, {
    get(target, prop) {
      if (prop in overrides) return overrides[prop]
      const v = Reflect.get(target, prop, target)
      return typeof v === 'function' ? v.bind(target) : v
    }
  })

  const parseServerTiming = (hdr) => {
    if (!hdr) return ''
    const out = []
    for (const part of String(hdr).split(',')) {
      const segs = part.trim().split(';'), name = (segs[0] || '').trim()
      if (!name) continue
      const dSeg = segs.find((s) => /^\s*dur\s*=/i.test(s)), dur = dSeg ? parseFloat(dSeg.split('=')[1]) : NaN
      out.push(Number.isFinite(dur) ? `${name} ${dur.toFixed(dur < 10 ? 1 : 0)}ms` : name)
      if (out.length >= 4) break
    }
    return out.join(', ')
  }

  const installFetchHook = () => {
    origHandles.fetchDesc = Object.getOwnPropertyDescriptor(win, 'fetch')
    origHandles.innerFetch = win.fetch
    const fetchChain = [win.fetch]
    const runInstrumented = async (fn, url, init = {}) => {
      if (typeof fn !== 'function') throw new TypeError('fetch is not a function')
      const method = (init.method || 'GET').toUpperCase(), urlStr = String(url), ep = normEndpoint(urlStr), hdrs = init.headers || {}
      const wantsSse = /text\/event-stream/i.test(String(typeof hdrs.get === 'function' ? hdrs.get('accept') : (hdrs.accept || hdrs.Accept || '')))
      const kind = (method === 'GET' || method === 'HEAD') ? 'get' : 'write'
      const srcEl = (nowMs() - lastActionAt < 2500 && lastActionEl?.isConnected) ? lastActionEl : doc.activeElement
      const qPart = urlStr.includes('?') ? urlStr.slice(urlStr.indexOf('?')) : '', bInfo = describeBody(init.body), reqBytes = utf8Len(qPart) + bInfo.bytes

      recordEvent({ dir: 'out', kind, fromSse: wantsSse, method, url: urlStr, endpoint: ep, bytes: reqBytes, excerpt: bInfo.excerpt || qPart || `${method} ${ep}`, payload: bInfo.excerpt || urlStr, sourceEl: srcEl })

      const t0 = nowMs(), prof = NET_PROFILES[state.view.net] || NET_PROFILES.real
      if (prof.rtt > 0) await sleep(Math.round(prof.rtt + (reqBytes / prof.bps) * 1000))
      let res
      try { res = await fn.call(win, url, init) }
      catch (err) {
        if (err?.name !== 'AbortError') {
          const msg = err?.message || String(err || 'Network error')
          recordEvent({ dir: 'in', kind: 'error', method, url: urlStr, endpoint: ep, status: 0, bytes: 0, excerpt: clip(msg, 60), payload: msg, durMs: +(nowMs() - t0).toFixed(1), sourceEl: srcEl })
        }
        throw err
      }

      const durMs = +(nowMs() - t0).toFixed(1), ct = String(res?.headers?.get?.('content-type') || ''), serverTiming = parseServerTiming(res?.headers?.get?.('server-timing'))
      const isSseCt = ct.includes('text/event-stream'), hasStream = !!(res?.body && typeof res.body.tee === 'function')
      const isSseStream = isSseCt && hasStream
      const status = res?.status ?? 200, isHttpErr = status >= 400 || res?.ok === false
      const meta = { kind: isHttpErr ? 'error' : isSseStream ? 'sse' : kind, isSseStream, isSseCt, method, url: urlStr, endpoint: ep, status, durMs, serverTiming, sourceEl: srcEl }

      if (res && isHttpErr) {
        const statusMsg = `HTTP ${status}${res.statusText ? ' ' + res.statusText : ''}`
        const errEv = recordEvent({ dir: 'in', kind: 'error', method, url: urlStr, endpoint: ep, status, bytes: 0, excerpt: statusMsg, payload: statusMsg, durMs, serverTiming, sourceEl: srcEl })
        let enriched = false
        const enrich = (txt) => {
          if (enriched || !errEv || !txt) return
          enriched = true; const b = utf8Len(txt)
          errEv.bytes = b; errEv.excerpt = clip(txt, 60); errEv.payload = txt; state.wireBytes += b
          const r = state.routes.get(ep); if (r) r.bytes += b
          scheduleRender()
        }
        if (typeof res.clone === 'function') try { res.clone().text().then(enrich).catch(() => {}) } catch (_) {}
        if (typeof res.text === 'function' || typeof res.json === 'function') {
          const origText = typeof res.text === 'function' ? res.text.bind(res) : null, origJson = typeof res.json === 'function' ? res.json.bind(res) : null
          const ov = {}
          if (origText) ov.text = async () => { const txt = await origText(); enrich(txt); return txt }
          if (origJson) ov.json = async () => { const data = await origJson(); enrich(JSON.stringify(data)); return data }
          return proxyRes(res, ov)
        }
        return res
      }
      if (res && isSseCt && hasStream) {
        const [forApp, forTools] = res.body.tee()
        tapSseStream(forTools, meta)
        return proxyRes(res, { body: forApp })
      }
      if (res && (typeof res.text === 'function' || typeof res.json === 'function')) {
        const origText = typeof res.text === 'function' ? res.text.bind(res) : null, origJson = typeof res.json === 'function' ? res.json.bind(res) : null
        let observed = false
        const ov = {}
        if (origText) ov.text = async () => {
          const txt = await origText()
          if (!observed) {
            observed = true
            if (isSseCt) emitSseText(txt, meta)
            else recordEvent({ dir: 'in', kind: ct.includes('text/html') ? 'morph' : meta.kind, method, url: urlStr, endpoint: ep, status: meta.status, bytes: utf8Len(txt), targets: ct.includes('text/html') ? extractHtmlTargets(txt, '') : [], excerpt: clip(txt, 60), payload: txt, durMs, serverTiming, sourceEl: srcEl })
          }
          return txt
        }
        if (origJson) ov.json = async () => {
          const data = await origJson()
          if (!observed) { observed = true; const raw = JSON.stringify(data); recordEvent({ dir: 'in', kind: 'signal', method, url: urlStr, endpoint: ep, status: meta.status, bytes: utf8Len(raw), excerpt: clip(raw, 60), payload: raw, durMs, serverTiming, sourceEl: srcEl }) }
          return data
        }
        return proxyRes(res, ov)
      }
      return res
    }
    // Each stack slot gets its own wrapper so concurrent fetches never collide and mock -> realFetch delegation falls straight through to the prior layer.
    const mkWrapper = (idx) => {
      const w = (url, init = {}) => {
        const fn = fetchChain[idx]
        if (!alive || idx < fetchChain.length - 1) {
          if (typeof fn !== 'function') return Promise.reject(new TypeError('fetch is not a function'))
          return fn.call(win, url, init)
        }
        return runInstrumented(fn, url, init)
      }
      w._dmt = 1
      return w
    }
    let topWrapper = mkWrapper(0)
    try {
      Object.defineProperty(win, 'fetch', {
        configurable: true,
        get: () => topWrapper,
        set: (fn) => {
          if (fn && fn._dmt) return
          origHandles.innerFetch = fn
          fetchChain.push(fn)
          topWrapper = mkWrapper(fetchChain.length - 1)
        }
      })
    } catch (_) { win.fetch = topWrapper }
  }

  const installDmaxHooks = () => {
    if (typeof globalThis.applyDmaxPatchElements === 'function' && !origHandles.applyEls) {
      origHandles.applyEls = globalThis.applyDmaxPatchElements
      origHandles.wrappedEls = globalThis.applyDmaxPatchElements = (args) => {
        if (!alive) return origHandles.applyEls(args)
        const raw = args?.html || args?.dmElements || args?.dmElement || args?.elements || ''
        const targets = extractHtmlTargets(raw, args?.selector || '')
        const mode = (args?.mode || 'outer').toLowerCase()
        let probeEl = null, preHtml = null
        if (targets.length === 1 && (mode === 'outer' || mode === 'inner') && raw.length <= 65536) {
          try { probeEl = targets[0][0] === '#' ? doc.getElementById(targets[0].slice(1)) : doc.querySelector(targets[0]); if (probeEl) preHtml = probeEl.outerHTML } catch (_) {}
        }
        const t0 = nowMs(), out = origHandles.applyEls(args), ms = +(nowMs() - t0).toFixed(2)
        const isNoop = !!(probeEl && preHtml !== null && probeEl.isConnected && probeEl.outerHTML === preHtml)
        if (isNoop) {
          state.noopMorphs++
          const h = state.heat.get(probeEl)
          if (h) { h.noop = (h.noop || 0) + 1; if (state.view.showHeat) syncHeatOverlays() }
          else bumpHeat(probeEl, targets[0], true)
        }
        state.morphTimes.push(ms); if (state.morphTimes.length > 60) state.morphTimes.shift()
        if (targets.length) {
          const recent = state.events[0]
          const isDup = recent && recent.dir === 'in' && (Date.now() - recent.ts < 80) && recent.targets?.some((t) => targets.includes(t))
          if (isDup) { recent.morphMs = ms; if (isNoop) recent.noop = true; scheduleRender() }
          else recordEvent({ dir: 'in', kind: 'morph', method: 'MORPH', url: 'direct', endpoint: '/morph/direct', bytes: utf8Len(raw), morphMs: ms, noop: isNoop, targets, excerpt: `${targets.join(', ')} (${ms}ms${isNoop ? ', no-op' : ''})`, payload: raw })
        }
        return out
      }
    }
    if (typeof globalThis.applyDmaxPatchSigs === 'function' && !origHandles.applySigs) {
      origHandles.applySigs = globalThis.applyDmaxPatchSigs
      origHandles.wrappedSigs = globalThis.applyDmaxPatchSigs = (dKey, args) => {
        if (!alive) return origHandles.applySigs(dKey, args)
        const out = origHandles.applySigs(dKey, args), raw = args?.dmSignals || '', recent = state.events[0]
        if (raw && !(recent && recent.sseEvent === 'dm-signals' && Date.now() - recent.ts < 80)) {
          recordEvent({ dir: 'in', kind: 'signal', sseEvent: 'dm-signals', method: 'SIG', url: dKey || 'direct', endpoint: '/signals/direct', bytes: utf8Len(raw), excerpt: clip(raw, 60), payload: raw })
        }
        return out
      }
    }
  }

  // ---- Web Components, DM Attributes & Signals Introspection ----
  const scanWcs = () => {
    const out = []
    if (!doc.body) return out
    const w = doc.createTreeWalker(doc.body, 1)
    for (let n, idx = 0; (n = w.nextNode()) && out.length < 60;) {
      const isCe = n.tagName.includes('-'), hasWc = !!(n._wc && typeof n._wc === 'object')
      if (!isCe && !hasWc) continue
      idx++
      const tag = n.tagName.toLowerCase(), obs = Array.isArray(n.constructor?.observedAttributes) ? n.constructor.observedAttributes.map(camel) : []
      const props = [...new Set([...obs, ...Object.keys(n._wc || {})])].map((k) => { let val; try { val = hasWc && k in n._wc ? n._wc[k] : n[k] } catch (_) {} return { key: k, val } })
      out.push({ el: n, tag, id: n.id || '', label: `${tag}${n.id ? '#' + n.id : `[${idx}]`}`, mode: n.shadowRoot ? 'Shadow' : isCe ? 'Light' : 'Scope', props })
    }
    return out
  }

  const syncWcOverlays = () => {
    if (!wcLayer) return
    wcLayer.replaceChildren(); wcOverlays.length = 0
    if (!state.view.showWcs) return
    for (const w of scanWcs()) {
      const box = doc.createElement('div')
      box.className = 'dmt-wc-box'
      const summary = w.props.filter((p) => typeof p.val !== 'object' && p.val !== undefined).slice(0, 2).map((p) => `${p.key}:${clip(p.val, 10)}`).join(' ')
      box.innerHTML = `<button type="button" class="dmt-wc-tag" title="Inspect &amp; edit &lt;${esc(w.tag)}&gt; props">&lt;${esc(w.tag)}&gt;${summary ? ' · ' + esc(summary) : ''}</button>`
      box.firstChild.addEventListener('click', (e) => {
        e.stopPropagation(); state.open = true; state.tab = 'wc'; state.search = w.id || w.tag
        const srch = $('dmt-search'); if (srch) srch.value = state.search
        scheduleRender()
      })
      wcLayer.appendChild(box); wcOverlays.push({ el: w.el, boxEl: box, _w: 0, _h: 0 })
    }
    if (wcOverlays.length) ensureRaf()
  }

  const scanDmAttrs = () => {
    const rows = []
    if (!doc.body) return rows
    const w = doc.createTreeWalker(doc.body, 1)
    for (let n; (n = w.nextNode()) && rows.length < 250;) {
      const attrs = []
      for (const a of n.attributes) if (a.name.startsWith('data-m-')) attrs.push([a.name, a.value])
      if (attrs.length) rows.push({ el: n, tag: n.tagName.toLowerCase(), id: n.id || '', attrs })
    }
    return rows
  }

  const scanSignals = () => {
    const dm = [], root = globalThis.dm
    let wcCount = 0
    if (root && typeof root === 'object') for (const k of Object.keys(root)) try { dm.push({ key: k, val: root[k] }) } catch (_) {}
    if (doc.body) { const w = doc.createTreeWalker(doc.body, 1); for (let n; (n = w.nextNode());) if (n._wc && typeof n._wc === 'object') wcCount++ }
    return { dm, wcCount }
  }

  const runtimeSizes = () => {
    if (cachedRuntimeSizes) return cachedRuntimeSizes
    try {
      let total = 0; const parts = []
      for (const r of performance.getEntriesByType('resource')) {
        if (/(?:dmax|dm-style|dm-tools)(?:\.min)?\.js/.test(r.name)) {
          const xfer = r.transferSize || r.encodedBodySize || 0
          if (xfer) { total += xfer; parts.push(`${r.name.split('/').pop().split('?')[0]}: ${fmtB(xfer)}`) }
        }
      }
      if (parts.length) return (cachedRuntimeSizes = { short: fmtB(total), detail: parts.join(' · ') })
    } catch (_) {}
    return (cachedRuntimeSizes = { short: '19.3KB', detail: 'dmax.min.js: 19.3 KB br (83% smaller than 113 KB raw)' })
  }

  // ---- Compact Styles ----
  const STAGE_CSS = [
    `html.dm-tools-3d{background:radial-gradient(60rem 36rem at 18% 45%,oklch(22.8% .06 257/.48),transparent 70%),radial-gradient(50rem 30rem at 82% 20%,oklch(22% .05 293/.36),transparent 72%),oklch(12.5% .006 257) !important;margin:0 !important;padding:0 !important;width:100% !important;height:100dvh !important;overflow:clip !important;cursor:grab}`,
    `html.dm-tools-3d body{position:relative;z-index:1;cursor:auto;box-sizing:border-box;transform-origin:50% 50%;border-radius:14px;margin:0 !important;overflow:auto !important}`,
    // The plane's shadow and edge sit on a twin behind the body: any box-shadow or outline on the scrolling body made each pan frame 110-180 ms against 20.
    `dm-tools-stage>i{position:absolute;left:0;top:0;transform-origin:50% 50%;border-radius:14px;box-shadow:0 36px 96px oklch(2% .01 257/.75),0 0 0 1px oklch(38% .014 257/.72)}`,
    `[data-dmt-ring]{outline:2px solid var(--dmt-ring-c,oklch(74% .145 152)) !important;outline-offset:2px;box-shadow:0 0 0 3px color-mix(in oklab,var(--dmt-ring-c,oklch(74% .145 152)) 24%,transparent),0 0 14px color-mix(in oklab,var(--dmt-ring-c,oklch(74% .145 152)) 32%,transparent) !important}`,
    `dm-tools-stage{display:none}html.dm-tools-3d dm-tools-stage{display:block;position:fixed;inset:0;z-index:0;pointer-events:none}dm-tools-stage::before,dm-tools-stage::after{content:'';position:absolute;inset:0;pointer-events:none}`,
    `dm-tools-stage::before{background:linear-gradient(to right,oklch(78% .06 257/.14) 1px,transparent 1px) 0 0/48px 48px,linear-gradient(to bottom,oklch(78% .06 257/.14) 1px,transparent 1px) 0 0/48px 48px,radial-gradient(46% 30% at 48% 48%,oklch(48% .1 257/.18),transparent 72%);transform-origin:50% 62%;transform:perspective(1400px) translate3d(0,26dvh,-170px) rotateX(calc(72deg + var(--dmt-rx,6deg) * .45)) rotateZ(calc(var(--dmt-ry,-22deg) * -.18)) scale(1.65);-webkit-mask-image:radial-gradient(ellipse 72% 58% at 50% 52%,#000 18%,transparent 80%);mask-image:radial-gradient(ellipse 72% 58% at 50% 52%,#000 18%,transparent 80%)}`,
    `dm-tools-stage::after{border-radius:16px;border:1px dashed oklch(48% .05 257/.38);background:radial-gradient(circle,oklch(72% .06 257/.22) 1px,transparent 1px) 0 0/22px 22px,linear-gradient(135deg,oklch(21.4% .02 257/.3),oklch(17.8% .02 293/.22));inset:auto;left:0;top:0;width:var(--dmt-pw,100%);height:var(--dmt-ph,100%);transform-origin:50% 50%;transform:perspective(1400px) translate3d(calc(var(--dmt-tx,7dvw) - 3.5dvw),var(--dmt-ty,0px),calc(var(--dmt-tz,-20px) - 140px)) rotateY(var(--dmt-ry,-22deg)) rotateX(var(--dmt-rx,6deg)) scale(var(--dmt-sc,.84))}`,
    `html.dm-tools-orbiting body{will-change:transform}`,
    `html.dm-tools-orbiting body,html.dm-tools-orbiting dm-tools-stage>i,html.dm-tools-orbiting dm-tools-stage::before,html.dm-tools-orbiting dm-tools-stage::after{transition:none !important}`,
    `html.dm-tools-3d [data-dmt-pop="active"]{box-shadow:0 20px 44px oklch(2% .01 257/.55),0 0 0 1.5px var(--dmt-pop-c,oklch(74% .145 152)),0 0 18px color-mix(in oklab,var(--dmt-pop-c,oklch(74% .145 152)) 30%,transparent) !important}`,
    `html.dm-tools-3d [data-dmt-pop="rest"]{box-shadow:0 8px 18px oklch(2% .01 257/.28),0 0 0 1px color-mix(in oklab,var(--dmt-pop-c,oklch(74% .145 152)) 36%,transparent)}`,
    `@media (prefers-reduced-motion:no-preference){html.dm-tools-3d body,dm-tools-stage>i{transition:transform 360ms cubic-bezier(.16,1,.3,1),opacity 220ms ease}dm-tools-stage::before,dm-tools-stage::after{transition:transform 360ms cubic-bezier(.16,1,.3,1)}html.dm-tools-3d [data-dmt-pop]{transition:box-shadow 420ms ease}[data-dmt-ring]{transition:outline-color 200ms ease,box-shadow 200ms ease}}`
  ].join('')

  const TOKENS_CSS = `color-scheme:dark;--hud-op:.9;--bg:oklch(14.5% .005 257/var(--hud-op));--bg-s:oklch(14.5% .005 257/.95);--s1:oklch(17.8% .009 257/var(--hud-op));--s2:oklch(21.4% .01 257/var(--hud-op));--ln:oklch(29% .012 257/.72);--ln-s:oklch(38% .014 257/.85);--ink:oklch(94.5% .02 257);--dim:oklch(80% .01 257);--on-s:oklch(14% .015 257);--ac:oklch(78% .126 219);--ac-s:oklch(24% .053 219/.92);--good:oklch(74% .145 152);--good-s:oklch(24% .061 152/.9);--warn:oklch(76% .155 76);--warn-s:oklch(24% .065 76/.9);--bad:oklch(68% .175 25);--bad-i:oklch(86% .12 25);--bad-s:oklch(22% .06 25/.94);--sse:oklch(78% .143 293);--sse-s:oklch(24% .06 293/.9);--r1:.5rem;--r2:.875rem;--sh2:0 8px 24px -4px oklch(3% .01 257/.62),0 2px 6px oklch(3% .01 257/.4),inset 0 1px 0 oklch(100% 0 0/.06);--sh3:0 20px 48px -10px oklch(2% .01 257/.75),0 4px 12px oklch(2% .01 257/.5),inset 0 1px 0 oklch(100% 0 0/.07);--mono:ui-monospace,'SF Mono',Menlo,Consolas,'Liberation Mono',monospace;font:12px/1.35 system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:var(--ink)`

  const BODY_CSS = [
    `*{box-sizing:border-box}:where(button,input,[tabindex]):focus-visible{outline:2px solid var(--ac);outline-offset:2px}`,
    `.dmt-body,.dmt-ports,.dmt-pre,.dmt-tray-pre,.dmt-tl-track{scrollbar-color:oklch(54% .014 257/.85) transparent;scrollbar-width:thin}`,
    `@supports not (scrollbar-color:auto){::-webkit-scrollbar{width:5px;height:4px}::-webkit-scrollbar-track{background:transparent}::-webkit-scrollbar-thumb{background:oklch(54% .014 257/.85);border-radius:99px}}`,
    `.hid{display:none !important}`,
    `.dmt-ev-ep,.dmt-ev-ex,.dmt-wc-pr span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}`,
    `.dmt-ev-meta{font-variant-numeric:tabular-nums}`,
    `.dmt-btn{display:inline-flex;align-items:center;justify-content:center;min-height:24px;padding:0 7px;border-radius:5px;border:1px solid var(--ln);background:var(--s1);color:var(--ink);font:600 10px/1.15 var(--mono);cursor:pointer}.dmt-btn.on{background:var(--ac-s);border-color:var(--ac);color:var(--ink)}.dmt-btn:hover{border-color:var(--ac);background:var(--s2)}`,
    `.dmt-chips{display:flex;flex-wrap:wrap;gap:3px;align-items:center}`,
    `.dmt-sse-dot{display:inline-block;width:5px;height:5px;border-radius:999px;flex:none;background:var(--sse);box-shadow:0 0 5px var(--sse)}`,
    `.dmt-warn-bad{display:inline-flex;align-items:center;gap:3px;padding:1.5px 6px;border-radius:999px;border:1px solid color-mix(in oklab,var(--bad) 75%,transparent);background:var(--bad-s);color:var(--bad-i);white-space:nowrap;font:650 9.5px/1.2 var(--mono)}`,
    `.dmt-lk-tgt{display:inline-flex;align-items:center;min-height:24px;padding:0 7px;border-radius:999px;border:1px solid color-mix(in oklab,var(--tc,var(--ac)) 80%,transparent);background:color-mix(in oklab,var(--tc,var(--ac)) 16%,oklch(17.8% .009 257));color:var(--ink);font:600 9.5px/1.2 var(--mono);cursor:pointer}.dmt-lk-tgt:hover{background:var(--tc,var(--ac));color:var(--on-s)}`,
    `.dmt-pre{margin:0;border:1px solid var(--ln);overflow:auto;overscroll-behavior:contain;white-space:pre-wrap;word-break:break-word;color:var(--ink);user-select:text;cursor:text;padding:5px 6px;border-radius:5px;background:oklch(12% .005 257/.92);font:10px/1.3 var(--mono);max-height:125px}`,
    `.dmt-body{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable;padding:7px 9px;display:grid;gap:5px;align-content:start}.dmt-body.dmt-traffic{align-content:end}.dmt-ev{display:grid;gap:2px;padding:5px 7px;border-radius:var(--r1);border:1px solid var(--ln);border-left:2.5px solid var(--ec);background:var(--s1);contain:layout style;content-visibility:auto;contain-intrinsic-block-size:auto 42px}.dmt-ev:hover,.dmt-ev.sel{border-color:var(--ec);background:var(--s2)}.dmt-ev-btn{display:grid;gap:2px;width:100%;padding:0;border:0;background:transparent;color:inherit;text-align:left;cursor:pointer;font:inherit}.dmt-ev-top{display:flex;align-items:center;gap:5px;font:600 10.5px/1.2 var(--mono)}.dmt-ev-tag{padding:1px 4px;border-radius:3px;background:color-mix(in oklab,var(--ec) 18%,transparent);color:var(--ec);font-size:9px;flex:none}.dmt-ev-ep{flex:1}.dmt-ev-meta{color:var(--dim);font-size:9.5px;white-space:nowrap}.dmt-ev-ex{font:10px/1.25 var(--mono);color:var(--dim)}.dmt-ev-detail{margin-top:4px;padding-top:4px;border-top:1px dashed var(--ln);display:grid;gap:4px}`,
    `@media (prefers-reduced-motion:no-preference){.dmt-body:not(.dmt-burst) .dmt-ev{transition:opacity 140ms ease,transform 140ms cubic-bezier(.16,1,.3,1)}@starting-style{.dmt-body:not(.dmt-burst) .dmt-ev{opacity:0;transform:translateY(6px)}}}`,
    `.dmt-sig,.dmt-attr{display:grid;gap:2px;padding:5px 7px;border-radius:var(--r1);border:1px solid var(--ln);background:var(--s1);font:10.5px/1.25 var(--mono);color:var(--ink);content-visibility:auto;contain-intrinsic-block-size:auto 44px}.dmt-sig-row{display:flex;align-items:center;gap:5px;justify-content:space-between}.dmt-sig input{flex:1;min-width:0;min-height:24px;padding:2px 5px;border-radius:4px;border:1px solid var(--ln);background:var(--s2);color:var(--ink);font:10.5px var(--mono)}.dmt-wc-jump{display:flex;align-items:center;justify-content:space-between;width:100%;min-height:26px;padding:4px 8px;border-radius:var(--r1);border:1px solid color-mix(in oklab,var(--sse) 55%,transparent);background:var(--sse-s);color:var(--ink);font:600 10px/1.2 var(--mono);cursor:pointer;text-align:left}.dmt-wc-jump:hover{border-color:var(--sse)}.dmt-attr{width:100%;text-align:left;cursor:pointer}.dmt-attr:hover{border-color:var(--ac);background:var(--s2)}.dmt-attr-k{color:var(--good)}.dmt-attr-v{color:var(--dim)}`,
    `.dmt-wc{display:grid;gap:4px;padding:6px 8px;border-radius:var(--r1);border:1px solid var(--ln);border-left:2.5px solid var(--sse);background:var(--s1);font:10.5px/1.25 var(--mono);content-visibility:auto;contain-intrinsic-block-size:auto 56px}.dmt-wc-hd{display:flex;align-items:center;justify-content:space-between;gap:5px;width:100%;min-height:24px;padding:0;border:0;background:transparent;color:inherit;text-align:left;font:inherit;cursor:pointer}.dmt-wc-hd:hover strong{color:var(--ac)}.dmt-wc-mode{padding:1px 4px;border-radius:3px;background:var(--sse-s);color:var(--sse);font-size:9px}.dmt-wc-props{display:grid;gap:3px;padding-top:3px;border-top:1px dashed var(--ln)}.dmt-wc-pr{display:grid;grid-template-columns:minmax(5.5rem,auto) 1fr;align-items:center;gap:6px;font-size:10px}.dmt-wc-pr span{color:var(--dim)}.dmt-wc-pr input:not([type=checkbox]){width:100%;min-width:0;min-height:24px;padding:2px 5px;border-radius:4px;border:1px solid var(--ln);background:var(--s2);color:var(--ink);font:10px var(--mono)}.dmt-wc-pr input[type=checkbox]{justify-self:start;accent-color:var(--ac);cursor:pointer;margin:0}.dmt-empty{padding:14px 6px;text-align:center;color:var(--dim);font:11px/1.4 var(--mono)}`,
    `::highlight(dmt-search){background:oklch(78% .15 95/.38);color:var(--ink)}`,
    `@media (forced-colors:active){.dmt-sse-dot{border:1px solid CanvasText}.on,.dmt-ev.sel{outline:2px solid Highlight;outline-offset:1px}::highlight(dmt-search){background:Mark;color:MarkText}}`
  ].join('')

  const BODY_IFRAME_CSS = `:root{${TOKENS_CSS}}html,body{height:100%;margin:0;overflow:hidden;background:transparent}${BODY_CSS}.dmt-body{height:100%}`

  const SHADOW_CSS = [
    `:host{position:fixed;inset:0;z-index:2147483640;pointer-events:none;${TOKENS_CSS}}:host([hidden]){display:none!important}`,
    BODY_CSS,
    `.dmt-sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}`,
    `svg.dmt-lanes,.dmt-pkts,.dmt-pulses,.dmt-wcs{position:fixed;inset:0;pointer-events:none}svg.dmt-lanes{width:100%;height:100%;z-index:2}.dmt-pkts{z-index:7}.dmt-pulses,.dmt-wcs{z-index:3}`,
    `.dmt-lane,.dmt-topo,.dmt-ghost-lane{fill:none;stroke-linecap:round}.dmt-lane{stroke-width:2;stroke-dasharray:5 5}.dmt-lane.frozen{stroke-dasharray:none;stroke-width:2.5;animation:none}.dmt-topo{stroke-width:1.15;stroke-dasharray:2 6}.dmt-ghost-lane{stroke-width:1.5}.dmt-ghost-lane.muted{stroke-width:1.1;stroke-dasharray:3 5}@keyframes dmt-flow{to{stroke-dashoffset:-20}}`,
    `.dmt-car-dir,.dmt-car-ex,.dmt-port-ep,.dmt-tl-d,.dmt-status,.dmt-hz-flt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}`,
    `.dmt-car-b,.dmt-port-meta,.dmt-horizon,.dmt-hz-btn,.dmt-lag,.dmt-tray-meta,.dmt-tl-deck,.dmt-fab,.dmt-metrics{font-variant-numeric:tabular-nums}`,
    `.dmt-hz-btn.on,.dmt-fab.on,.dmt-ibtn.on,.dmt-chip.on{background:var(--ac-s);border-color:var(--ac);color:var(--ink)}`,
    `.dmt-hz-btn.warn,.dmt-ibtn.warn{background:var(--warn-s);border-color:var(--warn);color:var(--ink)}`,
    `.dmt-hz-btn:hover,.dmt-ibtn:hover{border-color:var(--ln-s);background:var(--s2);color:var(--ink)}`,
    `.dmt-tl-btn:hover{border-color:var(--ac);background:var(--s2)}`,
    `.dmt-pulse-float,.dmt-edge-pulse{position:fixed;left:0;top:0;background:var(--bg-s);color:var(--pc);white-space:nowrap;pointer-events:auto;box-shadow:var(--sh2)}`,
    `.dmt-pulse-float{padding:2px 7px;border-radius:4px;border:1px solid color-mix(in oklab,var(--pc) 78%,transparent);font:600 10px/1.2 var(--mono)}.dmt-pulse-float.clickable{cursor:pointer}.dmt-pulse-float.clickable:hover{background:oklch(21.4% .01 257/.98);border-color:var(--pc)}`,
    `.dmt-edge-pulse{min-height:24px;padding:3px 9px;border-radius:999px;border:1.5px solid var(--pc);font:600 10.5px/1.2 var(--mono);cursor:pointer}`,
    `.dmt-wc-box,.dmt-heat-box{position:fixed;left:0;top:0;border-radius:var(--r1);pointer-events:none;display:none}`,
    `.dmt-wc-box{border:1px dashed color-mix(in oklab,var(--sse) 78%,transparent);background:color-mix(in oklab,var(--sse) 7%,transparent)}`,
    `.dmt-wc-tag{position:absolute;top:-25px;left:0;display:inline-flex;align-items:center;min-height:24px;padding:0 7px;border-radius:4px;border:1px solid color-mix(in oklab,var(--sse) 75%,transparent);background:var(--sse-s);color:var(--ink);font:600 9.5px/1.2 var(--mono);pointer-events:auto;cursor:pointer;white-space:nowrap}.dmt-wc-tag:hover{background:color-mix(in oklab,var(--sse) 34%,oklch(17.8% .009 257))}`,
    `.dmt-heat-box{border:1.5px solid var(--hc);background:color-mix(in oklab,var(--hc) 11%,transparent)}.dmt-heat-tag{position:absolute;top:-19px;right:0;padding:1px 6px;border-radius:4px;background:var(--bg-s);border:1px solid var(--hc);color:var(--hc);font:650 9.5px/1.2 var(--mono);white-space:nowrap;pointer-events:auto;cursor:help}`,
    `.dmt-car{position:fixed;left:0;top:0;pointer-events:auto;cursor:pointer;display:grid;gap:2px;min-width:132px;max-width:244px;padding:4px 7px;border-radius:6px;border:1.5px solid var(--cc);background:var(--bg-s);color:var(--ink);box-shadow:var(--sh2),0 0 12px color-mix(in oklab,var(--cc) 26%,transparent);text-align:left;font:550 10.5px/1.2 var(--mono)}.dmt-car:hover{filter:brightness(1.12)}.dmt-car.frozen{z-index:9;border:2px solid var(--bad);box-shadow:0 0 0 3px color-mix(in oklab,var(--bad) 28%,transparent),var(--sh3)}`,
    `.dmt-car-pin,.dmt-car-warn{font-size:10px;color:var(--bad-i)}.dmt-car-top{display:flex;align-items:center;gap:5px}.dmt-car-badge{padding:1.5px 5px;border-radius:3px;background:var(--cc);color:var(--on-s);font-weight:800;font-size:9.5px;letter-spacing:.03em}.dmt-car-dir{font-size:10px;font-weight:600}.dmt-car-b{margin-left:auto;color:var(--cc);font-size:9.5px;font-weight:650;white-space:nowrap}.dmt-car-ex{color:var(--dim);font-size:9.5px}`,
    `.dmt-server{position:fixed;left:14px;top:50%;z-index:4;width:clamp(138px,36dvw,196px);max-height:min(56dvh,420px);display:none;grid-template-rows:auto 1fr;pointer-events:auto;border-radius:var(--r2);border:1px solid var(--ln);background:var(--bg-s);box-shadow:var(--sh3);transform:perspective(960px) translateY(-50%) rotateY(var(--dmt-srv-ry,16deg)) rotateX(3deg);transform-origin:left center;overflow:hidden;contain:layout paint style}.dmt-server.show{display:grid}.dmt-server.right{left:auto;right:14px;transform:perspective(960px) translateY(-50%) rotateY(calc(var(--dmt-srv-ry,16deg) * -1)) rotateX(3deg);transform-origin:right center}.dmt-server.custom{right:auto;transform:none;transition:none}`,
    `.dmt-srv-head{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 9px 6px;border-bottom:1px solid var(--ln);font:650 10px/1.2 var(--mono);text-transform:uppercase;letter-spacing:.07em;color:var(--dim);cursor:grab;user-select:none;-webkit-user-select:none;touch-action:none;background:var(--s1)}.dmt-srv-head:active{cursor:grabbing}`,
    `.dmt-ports{display:grid;gap:5px;padding:7px;overflow-y:auto;overscroll-behavior:contain;scrollbar-gutter:stable;align-content:start}.dmt-port{display:grid;gap:2px;width:100%;text-align:left;padding:5px 7px;border-radius:var(--r1);border:1px solid var(--ln);border-left:3px solid var(--ph);background:var(--s1);color:var(--ink);cursor:pointer}.dmt-port:hover{border-color:var(--ph);background:var(--s2)}.dmt-port.active{background:color-mix(in oklab,var(--ph) 18%,oklch(17.8% .009 257));border-color:var(--ph)}.dmt-port.dimmed{opacity:.44}.dmt-port.match{box-shadow:0 0 0 1px var(--ph),0 0 10px color-mix(in oklab,var(--ph) 28%,transparent)}.dmt-port-top{display:flex;align-items:center;gap:5px;font:600 10.5px/1.2 var(--mono)}.dmt-led{width:6px;height:6px;border-radius:999px;background:var(--ph);box-shadow:0 0 6px var(--ph);flex:none}.dmt-port-meta{display:flex;justify-content:space-between;font:500 9.5px/1.2 var(--mono);color:var(--dim)}`,
    `.dmt-horizon{position:fixed;top:8px;left:14px;right:14px;z-index:10;height:32px;display:none;flex-wrap:nowrap;align-items:center;gap:4px;min-width:0;padding:0 6px 0 8px;border-radius:999px;border:1px solid var(--ln);background:var(--bg-s);box-shadow:var(--sh2);pointer-events:auto;font:550 10.5px/1 var(--mono);color:var(--ink);overflow:hidden;contain:layout paint style}.dmt-horizon.show{display:flex}.dmt-hz-scroll{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:4px;overflow-x:auto;scrollbar-width:none}.dmt-hz-scroll::-webkit-scrollbar{display:none}.dmt-hz-pin{flex:none;display:flex;align-items:center;gap:2px;padding-left:5px;margin-left:2px;border-left:1px solid var(--ln)}.dmt-hz-close{min-width:24px;padding:0 5px;font-size:13px}.dmt-hz-grp{display:flex;align-items:center;gap:3px;min-width:0;flex:0 0 auto}.dmt-hz-sep{width:1px;height:14px;background:var(--ln);flex:none}.dmt-hz-sp{flex:1 1 4px;min-width:2px}.dmt-hz-item{cursor:help;padding:3px 5px;border-radius:4px;white-space:nowrap;color:var(--dim)}.dmt-hz-item:hover{background:var(--s2);color:var(--ink)}`,
    `.dmt-hz-ic{padding:0 4px;min-width:24px}.dmt-grip{position:fixed;z-index:9;display:none;width:24px;height:24px;margin:-12px 0 0 -12px;padding:0;border-radius:4px;border:1px solid var(--ln-s);background:var(--bg);color:var(--ink);font:12px/1 var(--mono);cursor:nwse-resize;touch-action:none;pointer-events:auto}.dmt-grip.show{display:block}.dmt-grip[data-size]::after{content:attr(data-size);position:absolute;left:28px;top:0;padding:2px 5px;border-radius:4px;background:var(--bg);white-space:nowrap;font-size:10px}.dmt-hz-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;min-height:24px;padding:0 7px;border-radius:999px;border:1px solid transparent;background:transparent;color:var(--dim);font:600 10px/1 var(--mono);cursor:pointer;white-space:nowrap;flex:none}.dmt-hz-btn.live{border-color:color-mix(in oklab,var(--good) 65%,transparent);color:var(--good)}.dmt-hz-btn.live:hover{background:var(--good-s);color:var(--ink)}.dmt-hz-flt{max-width:152px}.dmt-hz-netcmp{padding:3px 6px;border-radius:999px;background:var(--good-s);border:1px solid color-mix(in oklab,var(--good) 55%,transparent);color:var(--good);font:650 9.5px/1 var(--mono);white-space:nowrap;flex:none}`,
    `.dmt-hz-srch-wrap{display:inline-flex;align-items:center;gap:3px;height:24px;padding:0 7px;border-radius:999px;border:1px solid var(--ln);background:var(--s1);flex:0 1 auto;min-width:0}.dmt-hz-srch-wrap:focus-within{border-color:var(--ac);outline:2px solid var(--ac);outline-offset:1px}.dmt-hz-srch{width:88px;border:0;background:transparent;color:var(--ink);font:10.5px/1 var(--mono)}.dmt-hz-srch:focus{width:118px}@supports (field-sizing:content){.dmt-hz-srch,.dmt-hz-srch:focus{width:auto;field-sizing:content;min-width:72px;max-width:180px}}.dmt-hz-srch:focus-visible{outline:2px solid transparent}.dmt-hz-srch::placeholder,.dmt-search::placeholder{color:oklch(72% .01 257)}.dmt-hz-match{font-size:9.5px;color:var(--ac);white-space:nowrap}.dmt-lag{display:inline-flex;align-items:center;padding:2px 6px;border-radius:999px;background:var(--warn-s);border:1px solid color-mix(in oklab,var(--warn) 65%,transparent);color:var(--warn);font:650 9.5px/1 var(--mono);white-space:nowrap;flex:none}`,
    `.dmt-hint-toast{position:fixed;left:50%;bottom:138px;transform:translateX(-50%);z-index:8;max-width:calc(100dvw - 28px);padding:4px 10px;border-radius:12px;border:1px solid var(--ln);background:oklch(14.5% .005 257/.88);color:var(--dim);font:500 10px/1.3 var(--mono);text-align:center;pointer-events:none;box-shadow:var(--sh2);opacity:0}.dmt-hint-toast.show{opacity:1}`,
    `@media (max-width:1120px){.dmt-hz-netcmp{display:none}}@media (max-width:960px){.dmt-horizon{left:8px;right:8px;padding:0 6px;gap:2px}.dmt-hz-sep{display:none}.dmt-hz-btn{padding:0 5px;font-size:9.5px}.dmt-hz-item{padding:2px 4px;font-size:9.5px}.dmt-hz-srch{width:54px}.dmt-hz-srch:focus{width:84px}@supports (field-sizing:content){.dmt-hz-srch,.dmt-hz-srch:focus{width:auto;min-width:54px;max-width:110px}}.dmt-hz-flt{max-width:96px}}`,
    `.dmt-err-dot{display:inline-block;width:5px;height:5px;border-radius:999px;flex:none;background:var(--bad);box-shadow:0 0 5px var(--bad)}`,
    `.dmt-err-badge{display:inline-flex;align-items:center;background:var(--bad-s);color:var(--bad-i);white-space:nowrap;padding:1.5px 5px;border-radius:4px;border:1px solid color-mix(in oklab,var(--bad) 70%,transparent);font:700 9px/1.1 var(--mono)}`,
    `.dmt-tl-wrap{position:fixed;left:14px;right:14px;bottom:8px;z-index:11;display:none;gap:6px;pointer-events:none}.dmt-tl-wrap.show{display:grid}.dmt-tl-wrap.in2d{bottom:52px;left:auto;right:14px;width:min(640px,calc(100dvw - 28px))}@media (min-width:900px){.dmt-tl-wrap.in2d.shift-l{right:394px;width:min(540px,calc(100dvw - 412px))}}`,
    `.dmt-tray{display:none;gap:6px;padding:8px 10px;border-radius:var(--r2);border:1px solid var(--tc,var(--ln-s));background:oklch(14.5% .005 257/.96);color:var(--ink);box-shadow:var(--sh3);pointer-events:auto;contain:layout paint style;font:10.5px/1.3 var(--mono)}.dmt-tray.show{display:grid}.dmt-tray.frozen,.dmt-tray.is-err{border-color:var(--bad);box-shadow:var(--sh3),0 0 18px color-mix(in oklab,var(--bad) 22%,transparent)}.dmt-tray-hd{display:flex;align-items:flex-start;gap:6px;flex-wrap:nowrap}.dmt-tray-main{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:5px 6px;flex-wrap:wrap}.dmt-tray-badge{padding:2px 6px;border-radius:4px;background:var(--tc);color:var(--on-s);font-weight:800;font-size:9.5px;letter-spacing:.03em}.dmt-tray-sse{display:inline-flex;align-items:center;gap:4px;padding:1.5px 5px;border-radius:999px;border:1px solid color-mix(in oklab,var(--sse) 58%,transparent);background:var(--sse-s);color:var(--sse);font-weight:700;font-size:8.5px;letter-spacing:.04em}.dmt-tray-ep{font-weight:650}.dmt-tray-meta{color:var(--dim);font-size:10px}.dmt-tray-tgts{display:flex;flex-wrap:wrap;gap:4px}`,
    `.dmt-tray-acts{display:flex;gap:4px;align-items:center;flex-wrap:wrap}.dmt-tray-close{flex:none;margin-left:auto;align-self:flex-start}.dmt-btn-go{background:var(--warn);color:var(--on-s);border-color:transparent;font-weight:750}`,
    `.dmt-tray-pre{margin:0;border:1px solid var(--ln);overflow:auto;overscroll-behavior:contain;white-space:pre-wrap;word-break:break-word;color:var(--ink);user-select:text;cursor:text;padding:6px 8px;border-radius:var(--r1);background:oklch(12% .005 257/.96);font:10px/1.38 var(--mono);max-height:112px}`,
    `.dmt-tl-deck{position:relative;display:grid;grid-template-columns:auto 1fr auto;align-items:end;gap:0;height:140px;padding:0 7px;pointer-events:none;font:550 10px/1 var(--mono);color:var(--dim)}.dmt-tl-rail{position:absolute;left:0;right:0;bottom:0;height:34px;border-radius:var(--r2);border:1px solid var(--ln);background:var(--bg-s);box-shadow:var(--sh2);pointer-events:auto;z-index:0;contain:strict}.dmt-tl-nav{grid-row:1;position:relative;z-index:4;display:inline-flex;align-items:center;gap:4px;height:34px;padding:0 2px;border-radius:var(--r2);background:var(--bg-s);pointer-events:auto}.dmt-tl-nav-l{grid-column:1}.dmt-tl-nav-r{grid-column:3}.dmt-tl-btn{display:inline-grid;place-items:center;min-height:24px;min-width:24px;padding:0 6px;border-radius:6px;border:1px solid var(--ln);background:var(--s1);color:var(--ink);font:600 10px/1 var(--mono);cursor:pointer}.dmt-tl-btn:disabled{opacity:.35;cursor:default}.dmt-tl-live{position:absolute;right:7px;bottom:40px;z-index:6;pointer-events:auto;border-color:color-mix(in oklab,var(--good) 75%,transparent);color:var(--good);background:color-mix(in oklab,var(--good) 16%,var(--bg-s));box-shadow:var(--sh2)}.dmt-tl-live:hover{border-color:var(--good);color:var(--ink)}`,
    `.dmt-tl-track{grid-column:1/-1;grid-row:1;position:relative;z-index:1;display:flex;align-items:flex-end;height:140px;overflow-x:auto;overflow-y:hidden;overscroll-behavior-x:contain;padding:0 68px 8px 38px;pointer-events:none}.dmt-tl-empty{min-width:0;flex:0 1 auto;line-height:20px;color:var(--dim);padding:0 8px;pointer-events:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}`,
    `.dmt-tl-slot{position:relative;flex:none;width:118px;height:28px;margin-right:-82px;padding:0;border:0;background:transparent;cursor:pointer;pointer-events:auto;transform:rotate(-45deg);transform-origin:0 100%;z-index:1;contain:layout style}.dmt-tl-slot:last-child{margin-right:0}.dmt-tl-slot::after{content:'';position:absolute;left:0;bottom:0;width:14px;height:3px;border-radius:2px;background:var(--pc);opacity:0;transform:rotate(45deg);transform-origin:0 100%;pointer-events:none}.dmt-tl-slot:hover,.dmt-tl-slot:focus-visible{z-index:20}.dmt-tl-slot.active{z-index:15}.dmt-tl-slot.active:hover{z-index:22}.dmt-tl-slot.nomatch{opacity:.42}.dmt-tl-slot.nomatch:hover{opacity:1}.dmt-tl-slot:hover::after,.dmt-tl-slot:focus-visible::after,.dmt-tl-slot.active::after{opacity:.92;box-shadow:0 0 8px var(--pc)}`,
    `.dmt-tl-plate{position:absolute;left:0;bottom:0;width:118px;height:28px;display:inline-flex;align-items:stretch;border-radius:5px;border:1px solid color-mix(in oklab,var(--pc) 72%,transparent);background:oklch(16% .008 257/.95);color:var(--ink);font:600 9.5px/1.15 var(--mono);text-align:left;overflow:hidden;box-shadow:-3px 3px 10px oklch(2% .01 257/.58);transform-origin:0 100%;transform:translateX(0) scale(1)}.dmt-tl-slot.match .dmt-tl-plate{border-color:var(--pc);box-shadow:0 0 0 1px var(--pc),0 0 10px color-mix(in oklab,var(--pc) 38%,transparent);transform:translateX(8px)}.dmt-tl-slot:hover .dmt-tl-plate,.dmt-tl-slot:focus-visible .dmt-tl-plate{transform:translateX(16px) scale(1.04);border-color:var(--pc);background:oklch(21.4% .01 257/.98);box-shadow:var(--sh2),0 0 12px color-mix(in oklab,var(--pc) 38%,transparent)}.dmt-tl-slot.active .dmt-tl-plate{transform:translateX(22px) scale(1.06);border:1.5px solid var(--pc);background:color-mix(in oklab,var(--pc) 18%,oklch(17.8% .009 257/.98));box-shadow:var(--sh3),0 0 14px color-mix(in oklab,var(--pc) 44%,transparent)}`,
    `.dmt-tl-v{flex:none;display:inline-flex;align-items:center;justify-content:center;width:15px;height:100%;background:var(--pc);color:var(--on-s);font-weight:850;font-size:7px;line-height:1;letter-spacing:.01em;writing-mode:vertical-rl}.dmt-tl-body{flex:1;min-width:0;display:grid;align-content:center;gap:1.5px;padding:2px 6px 2px 5px}.dmt-tl-d{font-size:9.5px;font-weight:600;line-height:1.15}.dmt-tl-sub{display:flex;align-items:center;gap:4px;min-width:0;font-size:8.5px;line-height:1;white-space:nowrap}.dmt-tl-b{color:var(--pc);font-weight:650;flex:none}.dmt-tl-id{margin-left:auto;color:var(--dim);font-size:8px;flex:none}.dmt-tl-stat{white-space:nowrap;padding:0 4px;font-size:9.5px;color:var(--dim)}`,
    `.dmt-dock{position:fixed;bottom:14px;right:14px;z-index:10;display:flex;align-items:center;gap:6px;pointer-events:auto;opacity:.88}.dmt-dock:hover,.dmt-dock.active{opacity:1}.dmt-fab{display:inline-flex;align-items:center;gap:5px;height:30px;padding:0 10px;border-radius:999px;border:1px solid var(--ln);background:var(--bg-s);color:var(--ink);font:550 11px/1 var(--mono);cursor:pointer;box-shadow:var(--sh2);white-space:nowrap}.dmt-fab:hover{border-color:var(--ac);background:var(--s1)}.dmt-fab-close{padding:0;min-width:30px;justify-content:center;font-size:14px;color:var(--dim)}.dmt-fab-close:hover{color:var(--ink);border-color:var(--bad)}.dmt-pill-sep{color:var(--ln-s)}.dmt-pill-cnt{color:var(--ac);font-weight:700}.dmt-pill-wire{color:var(--dim)}.dmt-pill-sse{display:inline-flex;align-items:center;gap:3px;color:var(--sse);font-weight:650;font-size:10px}.dmt-pill-err{display:inline-flex;align-items:center;gap:3px;color:var(--bad-i);font-weight:700;font-size:10px}`,
    `.dmt-popover{position:fixed;inset:auto 14px 58px auto;margin:0;z-index:12;width:258px;display:none;gap:8px;padding:9px 10px;border-radius:var(--r2);border:1px solid var(--ln-s);background:oklch(16% .008 257/.96);color:var(--ink);box-shadow:var(--sh3);pointer-events:auto;contain:layout paint style;font:500 10.5px/1.3 var(--mono)}.dmt-popover.open{display:grid}.dmt-popover:popover-open{display:grid}.dmt-popover.in3d{top:44px;bottom:auto}@supports (position-area: top){.dmt-popover:popover-open{inset:auto;position-area:block-start span-inline-start;position-try-fallbacks:flip-block,flip-inline,flip-block flip-inline;margin:6px 0}.dmt-popover.in3d:popover-open{position-area:block-end span-inline-start}}.dmt-pop-hd{display:flex;align-items:center;justify-content:space-between;font-weight:700;font-size:10.5px;padding-bottom:4px;border-bottom:1px solid var(--ln)}.dmt-pop-row{display:grid;gap:4px}.dmt-pop-lbl{display:flex;align-items:center;justify-content:space-between;color:var(--dim);font-size:9.5px;text-transform:uppercase;letter-spacing:.05em}.dmt-pop-row input[type=range]{width:100%;min-height:24px;height:24px;accent-color:var(--ac);cursor:pointer;margin:0}.dmt-pop-chks{display:grid;grid-template-columns:1fr 1fr;gap:5px 8px}.dmt-pop-chks label{display:inline-flex;align-items:center;gap:5px;min-height:24px;cursor:pointer}.dmt-pop-chks input{accent-color:var(--ac);cursor:pointer;margin:0}`,
    `.dmt-drawer{position:fixed;bottom:52px;right:14px;transform-origin:100% 100%;z-index:10;width:min(368px,calc(100dvw - 24px));max-height:min(66dvh,540px);display:none;flex-direction:column;border-radius:var(--r2);border:1px solid var(--ln);background:var(--bg-s);box-shadow:var(--sh3);pointer-events:auto;overflow:hidden;contain:layout paint style}.dmt-drawer.has-frame{height:min(66dvh,540px)}.dmt-drawer.in3d.flip{transform-origin:0 0}.dmt-drawer.in3d{transform-origin:100% 0;top:44px;bottom:auto;width:min(340px,calc(100dvw - 24px));max-height:min(54dvh,440px)}.dmt-drawer.in3d.has-frame{height:min(54dvh,440px)}.dmt-drawer.in3d :is(#dmt-metrics,#dmt-search,#dmt-pause-btn,#dmt-clear-btn,#dmt-3d-btn,#dmt-cfg-btn){display:none}.dmt-drawer.flip{left:14px;right:auto}.dmt-drawer.open{display:flex}.dmt-drawer.popout{position:static;width:100%;height:100%;max-height:none;border:0;border-radius:0;box-shadow:none;transform:none !important;scale:1 !important;opacity:1 !important}.dmt-drawer.popout #dmt-cfg-btn{display:none}`,
    `.dmt-body-frame{position:absolute;width:0;height:0;border:0;pointer-events:none;background:transparent}.dmt-body-frame.ready{position:static;flex:1 1 0;width:100%;min-height:0;display:block;pointer-events:auto}`,
    `.dmt-head{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 9px;border-bottom:1px solid var(--ln);background:var(--s1);flex:none}.dmt-head-l{display:flex;align-items:center;gap:6px;min-width:0}.dmt-status{font:650 10.5px/1 var(--mono)}.dmt-status-dot{width:6px;height:6px;border-radius:999px;background:var(--good);flex:none}.dmt-status-dot.paused{background:var(--warn)}.dmt-hold-pill{display:inline-flex;align-items:center;gap:3px;min-height:20px;padding:0 6px;border-radius:999px;border:1px solid color-mix(in oklab,var(--warn) 65%,transparent);background:var(--warn-s);color:var(--warn);font:650 9.5px/1 var(--mono);cursor:pointer;white-space:nowrap;flex:none}.dmt-hold-pill:hover{border-color:var(--warn);color:var(--ink)}.dmt-hbtns{display:flex;align-items:center;gap:3px;flex-shrink:0}.dmt-ibtn{display:inline-grid;place-items:center;width:24px;height:24px;padding:0;border-radius:6px;border:1px solid transparent;background:transparent;color:var(--dim);font:600 12px/1 var(--mono);cursor:pointer}`,
    `.dmt-metrics{display:flex;align-items:center;justify-content:space-between;gap:8px;height:26px;padding:0 10px;border-bottom:1px solid var(--ln);background:var(--s1);font:500 10.5px/1 var(--mono);color:var(--dim);white-space:nowrap;overflow:hidden;flex:none}.dmt-metrics span{overflow:hidden;text-overflow:ellipsis;cursor:help}.dmt-metrics b{color:var(--ink);font-weight:600;cursor:help}`,
    `.dmt-bar{display:grid;gap:5px;padding:6px 9px;border-bottom:1px solid var(--ln);flex:none}.dmt-tabs{display:flex;gap:3px}.dmt-tab{flex:1;min-height:24px;padding:0 5px;border-radius:6px;border:1px solid transparent;background:transparent;color:var(--dim);font:600 10px/1 var(--mono);cursor:pointer;white-space:nowrap}.dmt-tab:hover{color:var(--ink)}.dmt-tab.on{background:var(--s2);border-color:var(--ln-s);color:var(--ink)}.dmt-search{width:100%;min-height:26px;padding:4px 7px;border-radius:6px;border:1px solid var(--ln);background:var(--s1);color:var(--ink);font:11px/1.25 var(--mono)}.dmt-search:focus{border-color:var(--ac)}.dmt-chip{display:inline-flex;align-items:center;min-height:24px;padding:0 7px;border-radius:999px;border:1px solid var(--ln);background:transparent;color:var(--dim);font:600 9.5px/1.15 var(--mono);cursor:pointer}.dmt-chip:hover{color:var(--ink);border-color:var(--ln-s)}.dmt-chip.err{border-color:color-mix(in oklab,var(--bad) 70%,transparent);background:var(--bad-s);color:var(--bad-i)}.dmt-chip.err.on{border-color:var(--bad);color:var(--ink)}`,
    `@media (prefers-reduced-motion:no-preference){.dmt-lane{animation:dmt-flow .8s linear infinite}.dmt-topo,.dmt-topo-dot,.dmt-dock{transition:opacity 180ms ease}.dmt-hint-toast{transition:opacity 240ms ease}.dmt-server{transition:left 220ms ease,right 220ms ease,transform 220ms ease}.dmt-drawer{transition:left 240ms ease,right 240ms ease,display 220ms,opacity 180ms ease,scale 220ms cubic-bezier(.2,.9,.3,1);transition-behavior:allow-discrete}.dmt-drawer:not(.open){opacity:0;scale:.05}@starting-style{.dmt-drawer.open{opacity:0;scale:.05}}.dmt-port{transition:border-color 120ms,transform 100ms,opacity 120ms}.dmt-port:hover{transform:translateX(2px)}.dmt-hz-srch{transition:width 180ms cubic-bezier(.2,0,0,1)}.dmt-tl-slot,.dmt-tl-slot::after{transition:opacity 140ms ease}.dmt-tl-plate{transition:transform 150ms cubic-bezier(.16,1,.3,1),background 130ms ease,border-color 130ms ease,box-shadow 130ms ease}.dmt-popover:popover-open{opacity:1;transition:opacity 140ms ease,overlay 140ms,display 140ms;transition-behavior:allow-discrete}@starting-style{.dmt-popover:popover-open{opacity:0}}}`,
    `@media (prefers-reduced-transparency:reduce){.dmt-drawer,.dmt-dock,.dmt-server,.dmt-horizon,.dmt-popover,.dmt-tray,.dmt-tl-plate,.dmt-hint-toast{background:var(--bg);backdrop-filter:none}}`,
    `@media (prefers-contrast:more){:host{--ln:oklch(58% .02 255);--dim:oklch(84% .015 255)}.dmt-pill,.dmt-btn,.dmt-port,.dmt-tl-plate{border-width:1.5px}}`,
    `@media (max-height:500px){.dmt-tl-deck,.dmt-tl-track{height:92px}.dmt-tray{padding:5px 8px;gap:4px}.dmt-tray-pre{max-height:52px}.dmt-server{max-height:min(50dvh,210px)}.dmt-hint-toast{bottom:98px}.dmt-tl-live{bottom:38px}}`,
    `@media (pointer:coarse){.dmt-horizon{height:40px}.dmt-hz-btn,.dmt-ibtn,.dmt-tl-btn{min-height:32px;min-width:32px}.dmt-tl-rail,.dmt-tl-nav{height:40px}.dmt-fab{height:36px}.dmt-fab-close{min-width:36px}.dmt-tl-live{bottom:46px}}`,
    `@media (forced-colors:active){.dmt-led,.dmt-err-dot,.dmt-status-dot{border:1px solid CanvasText}.active,.frozen{outline:2px solid Highlight;outline-offset:1px}.dmt-tl-slot.active .dmt-tl-plate{border:2px solid Highlight}}`
  ].join('')

  const clampSrvPos = () => {
    if (!state.srvPos || !serverPlane) return
    const vw = win.innerWidth || 1280, vh = win.innerHeight || 800
    state.srvPos.x = clamp(Math.round(state.srvPos.x), 8, Math.max(8, vw - (serverPlane.offsetWidth || 196) - 8))
    state.srvPos.y = clamp(Math.round(state.srvPos.y), 44, Math.max(44, vh - (serverPlane.offsetHeight || 160) - 148))
  }

  const syncCfgBtns = () => {
    for (const id of ['dmt-tb-cfg', 'dmt-cfg-btn']) {
      const b = $(id); if (b) { b.classList.toggle('on', state.cfgOpen); b.setAttribute('aria-expanded', String(state.cfgOpen)) }
    }
  }

  const syncPauseBtn = (b) => {
    if (!b) return
    b.classList.toggle('warn', state.paused); b.textContent = state.paused ? '▶' : '⏸'
    b.title = state.paused ? 'Resume traffic capture' : 'Pause traffic capture'
    b.setAttribute('aria-label', 'Pause traffic capture'); b.setAttribute('aria-pressed', String(state.paused))
  }

  const setCfgOpen = (open) => {
    if (!popoverEl) { state.cfgOpen = !!open; return }
    if (hasPopover) {
      try {
        const isOpen = popoverEl.matches(':popover-open')
        if (open && !isOpen) popoverEl.showPopover()
        else if (!open && isOpen) popoverEl.hidePopover()
        else { state.cfgOpen = isOpen; renderPopover(); syncCfgBtns() }
        return
      } catch (_) {}
    }
    state.cfgOpen = !!open; renderPopover(); syncCfgBtns()
  }

  // The page plane is the body laid out at the window size (or the size the grip sets), so it shows as in 2D, then turned and scaled.
  // The camera writes only the body's inline transform and the stage's own variables: a variable on <html> restyles every element
  // of the page (about 90 ms a pointer move on a 10k-element page), the body's transform restyles the body alone.
  let camRaf = 0, camSettle = 0, bodySaved = null
  const planeSize = () => [state.view.vw || win.innerWidth || 1280, state.view.vh || win.innerHeight || 800]
  const camTransform = (v) => `perspective(1400px) translate3d(${v.tx}px,${v.ty}px,${v.tz}px) rotateY(${v.ry}deg) rotateX(${v.rx}deg) scale(${v.scale})`
  // Screen corners of the plane (top-left, top-right, bottom-right, bottom-left); null without DOMMatrix (jsdom).
  const projectPlane = (v) => {
    if (typeof win.DOMMatrix !== 'function') return null
    const [w, h] = planeSize(), m = new win.DOMMatrix(camTransform(v))
    return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([x, y]) => { const p = m.transformPoint({ x, y }); return [w / 2 + p.x / p.w, h / 2 + p.y / p.w] })
  }
  // Scales and centres the plane so it fills the free area between the top bar, the timeline and the Routes panel, without a scrollbar.
  const fitCam = () => {
    if (typeof win.DOMMatrix !== 'function') return
    const v = state.view, W = win.innerWidth || 1280, deck = tlWrap?.getBoundingClientRect(), srv = state.showRoutes && !state.srvPos ? serverPlane?.getBoundingClientRect() : null
    let l = 14, r = W - 14
    const t = 48, b = deck?.height ? deck.top - 8 : (win.innerHeight || 800) - 14
    if (srv?.width) { if (srv.left < W / 2) l = srv.right + 8; else r = srv.left - 8 }
    v.tx = v.ty = 0; v.scale = 1
    for (let i = 0; i < 4; i++) { // perspective is not linear in scale: a few rounds converge
      const pts = projectPlane(v), xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys)
      v.scale = clamp(+(v.scale * Math.min((r - l) / (x1 - x0), (b - t) / (y1 - y0))).toFixed(4), SC_MIN, SC_MAX)
      v.tx = Math.round(v.tx + (l + r - x0 - x1) / 2); v.ty = Math.round(v.ty + (t + b - y0 - y1) / 2)
    }
  }
  const applyCam = () => {
    camRaf = 0
    const body = doc.body
    if (!body) return
    if (!state.mode3d) { if (bodySaved) { for (const [p, val, pri] of bodySaved) body.style.setProperty(p, val, pri); bodySaved = null } return }
    bodySaved ||= ['transform', 'width', 'height', 'opacity'].map((p) => [p, body.style.getPropertyValue(p), body.style.getPropertyPriority(p)])
    const v = state.view, [w, h] = planeSize()
    body.style.setProperty('width', `${w}px`, 'important'); body.style.setProperty('height', `${h}px`, 'important')
    const tf = camTransform(v); body.style.transform = tf; body.style.opacity = String(v.opacity)
    const st = stageEl?.style
    if (st) {
      const tw = stageEl.firstChild.style; tw.width = `${w}px`; tw.height = `${h}px`; tw.transform = tf
      st.setProperty('--dmt-ry', `${v.ry}deg`); st.setProperty('--dmt-rx', `${v.rx}deg`); st.setProperty('--dmt-tx', `${v.tx}px`); st.setProperty('--dmt-ty', `${v.ty}px`)
      st.setProperty('--dmt-tz', `${v.tz}px`); st.setProperty('--dmt-sc', String(v.scale)); st.setProperty('--dmt-pw', `${w}px`); st.setProperty('--dmt-ph', `${h}px`)
    }
    const br = gripEl && projectPlane(v)?.[2]
    if (br) { gripEl.style.left = `${Math.round(br[0])}px`; gripEl.style.top = `${Math.round(br[1])}px` }
  }
  // Drag, wheel and step moves: the camera on the next frame, the HUD (Routes side, popover) once the moves stop.
  const moveCam = () => {
    state.userInteracted3d = true
    camRaf ||= win.requestAnimationFrame?.(applyCam) || (applyCam(), 0)
    clearTimeout(camSettle); camSettle = setTimeout(() => { if (!camDrag && !gripDrag) scheduleRender() }, 160)
  }
  const fitView = (angles) => { if (angles) Object.assign(state.view, angles); state.needFit = true; state.userInteracted3d = true; scheduleRender() }
  const camStep = (k) => {
    const v = state.view, W = win.innerWidth || 1280, H = win.innerHeight || 800
    if (k === 'in' || k === 'out') v.scale = clamp(+(v.scale * (k === 'in' ? 1.1 : 1 / 1.1)).toFixed(4), SC_MIN, SC_MAX)
    else if (k === 'l' || k === 'r') v.tx = clamp(v.tx + (k === 'l' ? -48 : 48), -W, W)
    else if (k === 'u' || k === 'd') v.ty = clamp(v.ty + (k === 'u' ? -48 : 48), -H, H)
    else if (k === 'tu' || k === 'td') v.rx = clamp(v.rx + (k === 'tu' ? 5 : -5), -32, 60)
    else if (k === 'rl' || k === 'rr') v.ry = clamp(v.ry + (k === 'rl' ? -6 : 6), -68, 68)
    else if (k === 'fit') return fitView()
    moveCam()
  }

  const apply3dVars = () => {
    const v = state.view
    if (hostEl) hostEl.style.setProperty('--hud-op', String(v.hudOpacity))
    if (frameDoc?.documentElement) frameDoc.documentElement.style.setProperty('--hud-op', String(v.hudOpacity))
    if (popWin?.document?.documentElement) popWin.document.documentElement.style.setProperty('--hud-op', String(v.hudOpacity))
    if (!state.mode3d && !was3d) {
      if (state.scrubId) { renderTray(); renderTimeline(false) }
      return
    }
    was3d = state.mode3d
    cachedBodyRect = null; routeAnchorCache.clear()
    doc.documentElement.classList.toggle('dm-tools-3d', state.mode3d); gripEl?.classList.toggle('show', state.mode3d)
    if (serverPlane) {
      serverPlane.classList.toggle('show', state.mode3d && state.showRoutes)
      const srvRy = Math.round(clamp(16 + Math.max(0, 960 - (win.innerWidth || 1280)) * 0.032, 16, 34))
      serverPlane.style.setProperty('--dmt-srv-ry', `${srvRy}deg`)
      if (state.srvPos) {
        clampSrvPos(); serverPlane.classList.add('custom'); serverPlane.classList.remove('right')
        serverPlane.style.left = `${state.srvPos.x}px`; serverPlane.style.top = `${state.srvPos.y}px`
      } else {
        serverPlane.classList.remove('custom'); serverPlane.style.left = serverPlane.style.top = ''
        serverPlane.classList.toggle('right', v.ry > 6)
      }
    }
    if (!state.mode3d) clearPops()
    renderTray(); renderTopBar(); renderTimeline(false); renderPopover()
    if (state.mode3d && state.needFit) { state.needFit = false; fitCam() }
    applyCam()
    if (state.mode3d) positionTopology()
  }

  const positionTopology = () => {
    if (!topoLinks.length || !state.mode3d) return
    const vw = win.innerWidth || 1280, vh = win.innerHeight || 800, br = getBodyRect(), rectCache = new Map()
    for (const lk of topoLinks) {
      if (!lk.el?.isConnected) { lk.pathEl.style.display = lk.dotEl.style.display = 'none'; continue }
      const a0 = routeAnchor(lk.ep, br, vw, vh), a1 = pageTargetAnchor(lk.el, br, vw, vh, rectCache), dx = a1.x - a0.x
      lk.pathEl.style.display = lk.dotEl.style.display = ''
      lk.pathEl.setAttribute('d', `M ${a0.x.toFixed(1)} ${a0.y.toFixed(1)} C ${(a0.x + dx * 0.42).toFixed(1)} ${a0.y.toFixed(1)}, ${(a0.x + dx * 0.62).toFixed(1)} ${a1.y.toFixed(1)}, ${a1.x.toFixed(1)} ${a1.y.toFixed(1)}`)
      lk.dotEl.setAttribute('cx', a1.x.toFixed(1)); lk.dotEl.setAttribute('cy', a1.y.toFixed(1))
    }
  }

  const syncTopology = () => {
    if (!topoGroup) return
    if (!state.mode3d || !state.view.showLanes) {
      if (topoLinks.length) { topoGroup.replaceChildren(); topoLinks.length = 0; topoKey = '' }
      return
    }
    let key = state.filterEndpoint + '|'
    for (const r of state.routes.values()) key += r.endpoint + ':' + r.targets.size + ';'
    if (key === topoKey) return
    topoKey = key
    topoGroup.replaceChildren(); topoLinks.length = 0
    for (const r of state.routes.values()) {
      const col = `oklch(74% .13 ${r.hue})`, op = state.filterEndpoint ? (state.filterEndpoint === r.endpoint ? 0.62 : 0.06) : 0.24
      for (const el of r.targets) {
        if (!el?.isConnected) continue
        const pathEl = svgEl('path', 'dmt-topo', 'stroke', col), dotEl = svgEl('circle', 'dmt-topo-dot', 'fill', col, '2.5')
        pathEl.style.opacity = String(op); dotEl.style.opacity = String(Math.min(0.85, op * 1.9))
        topoGroup.append(pathEl, dotEl); topoLinks.push({ ep: r.endpoint, el, pathEl, dotEl })
      }
    }
    positionTopology()
  }

  const renderHintToast = () => $('dmt-tb-hint')?.classList.toggle('show', state.mode3d && !state.userInteracted3d && !hintDismissed && !state.scrubId)

  const renderTopBar = () => {
    if (!shadow) return
    syncTopology(); renderHintToast()
    const hz = $('dmt-horizon')
    if (!hz) return
    hz.classList.toggle('show', state.mode3d)
    if (!state.mode3d) return
    const v = state.view, prof = NET_PROFILES[v.net] || NET_PROFILES.real
    const rawSaved = state.fullPageEstBytes > 0 ? clamp((1 - state.wireBytes / state.fullPageEstBytes) * 100, 0, 100) : 0
    const savedTxt = state.fullPageEstBytes > 0 ? `-${rawSaved >= 99.5 && state.wireBytes > 0 ? 99 : Math.round(rawSaved)}%` : ''

    const bSrv = $('dmt-tb-srv')
    if (bSrv) { bSrv.textContent = `Routes ${state.routes.size}`; bSrv.classList.toggle('on', state.showRoutes); bSrv.setAttribute('aria-pressed', String(state.showRoutes)); bSrv.title = `Discovered backend routes (${state.routes.size}). Click to show/hide Routes panel.` }
    const bFlt = $('dmt-tb-flt')
    if (bFlt) {
      const parts = [...(state.filterEndpoint ? [state.filterEndpoint] : []), ...(state.filterKind !== 'all' ? [KIND_LABELS[state.filterKind] || state.filterKind] : [])]
      bFlt.classList.toggle('hid', !parts.length)
      if (parts.length) { bFlt.textContent = `${parts.join(' · ')} ×`; bFlt.title = `Active filter (${parts.join(' · ')}) — click to clear` }
    }
    const elWire = $('dmt-tb-wire')
    if (elWire) { elWire.textContent = `${fmtB(state.wireBytes)}${savedTxt ? ' ' + savedTxt : ''}`; elWire.title = `Cumulative wire bytes (${fmtB(state.wireBytes)})${savedTxt ? ` — ${rawSaved.toFixed(1)}% smaller than full HTML (~${fmtB(state.fullPageEstBytes)})` : ''}${state.morphTimes.length ? ` · median morph ${medianMorph()}` : ''}` }
    const bNet = $('dmt-tb-net')
    if (bNet) { bNet.textContent = prof.label; bNet.classList.toggle('on', v.net !== 'real'); bNet.title = `Simulated network (${prof.label}${prof.rtt ? `: ${prof.rtt}ms RTT` : ': unthrottled'}). Click to cycle.` }
    const elNetCmp = $('dmt-tb-netcmp'), c = state.lastNetCmp, showCmp = !!(c && v.net !== 'real')
    if (elNetCmp) { elNetCmp.classList.toggle('hid', !showCmp); if (showCmp) { elNetCmp.textContent = `${c.net}: ${fmtMs(c.morphMs)} vs ${fmtMs(c.reloadMs)}`; elNetCmp.title = `Simulated ${c.net}: morph (${fmtMs(c.morphMs)}) vs reload (${fmtMs(c.reloadMs)})` } }
    const bSpd = $('dmt-tb-spd')
    if (bSpd) { bSpd.textContent = v.slowMo === 1 ? '1×' : `${v.slowMo}×`; bSpd.title = `Slow-motion speed (${v.slowMo}×). Click to cycle 0.05× → 1×.` }
    $('dmt-tb-live')?.classList.toggle('hid', v.slowMo >= 0.99)
    syncPauseBtn($('dmt-tb-pause')); syncCfgBtns()
    const elMatch = $('dmt-tb-match')
    if (elMatch) elMatch.textContent = state.search.trim() ? `${state.events.filter((e) => matchesEv(e, true)).length}/${state.events.length}` : ''
    const bTools = $('dmt-tb-tools')
    if (bTools) { const isOp = state.open || !!popWin; bTools.classList.toggle('on', isOp); bTools.setAttribute('aria-expanded', String(isOp)); bTools.title = buildDockTooltip() }
  }

  const isTrafficHovered = () => trafficHover || !!(getBodyEl()?.matches?.(':hover') || bodyFrame?.matches?.(':hover'))
  const isTlHovered = () => tlHover || !!tlDeck?.matches?.(':hover')

  const updateTrafficLivePill = () => {
    const pill = $('dmt-live-pill')
    if (!pill) return
    const onTraffic = state.tab === 'traffic' && (state.open || !!popWin)
    const held = onTraffic && evRowMap.size > 0 && (isTrafficHovered() || !!state.selectedId || !trafficPinnedEnd)
    const pending = held ? countPending(lastTrafficEvId) : 0
    const show = held && (pending > 0 || !trafficPinnedEnd || !!state.selectedId)
    pill.classList.toggle('hid', !show)
    if (!show) return
    pill.textContent = pending > 0 ? `⏸ +${fmtPending(pending, lastTrafficEvId)} ↓` : 'Live ↓'
    pill.title = pending > 0
      ? `View held while inspecting (${fmtPending(pending, lastTrafficEvId)} new) — click to resume live tail`
      : 'Jump to latest live traffic'
  }

  const updateTlLiveBtn = () => {
    const b = $('dmt-tl-last')
    if (!b) return
    const pending = tlSlotMap.size > 0 ? countPending(lastTlEvId) : 0
    const show = !tlPinnedEnd || !!state.scrubId || pending > 0
    b.classList.toggle('hid', !show || !state.events.length)
    if (show) b.textContent = pending > 0 ? `Live +${fmtPending(pending, lastTlEvId)} ⏭` : 'Live ⏭'
  }

  const makeTlSlot = (ev, hasQ, focusable = false) => {
    const vis = evVisual(ev), preview = evPreview(ev, vis), isActive = ev.id === state.scrubId
    const isMatch = hasQ && matchesEv(ev, true), dim = !matchesEv(ev)
    const btn = doc.createElement('button')
    btn.type = 'button'; btn.setAttribute('role', 'option'); btn.setAttribute('aria-selected', String(isActive)); btn.tabIndex = focusable ? 0 : -1
    btn.className = `dmt-tl-slot${isActive ? ' active' : ''}${isMatch ? ' match' : ''}${dim && !isActive ? ' nomatch' : ''}`
    btn.dataset.tlId = String(ev.id); btn.dataset.tlKind = vis.kind; btn._ev = ev
    btn.style.setProperty('--pc', vis.color)
    btn.title = `#${ev.id} ${vis.verb}${vis.fromSse && vis.kind !== 'sse' ? ' (SSE)' : ''} ${preview} · ${fmtB(ev.bytes || 0)}`
    btn.innerHTML = `<span class="dmt-tl-plate"><span class="dmt-tl-v">${esc(vis.shortVerb)}</span><span class="dmt-tl-body"><span class="dmt-tl-d">${esc(clip(preview, 22))}</span><span class="dmt-tl-sub">${sseDotHtml(vis)}${vis.hasMissing ? '<span style="color:var(--bad-i)" title="Orphaned target">⚠</span>' : ''}<span class="dmt-tl-b">${fmtB(ev.bytes || 0)}</span><span class="dmt-tl-id">#${ev.id}</span></span></span></span>`
    return btn
  }

  const renderTimeline = (scrollToActive = false, forceTl = false) => {
    if (!tlWrap || !tlTrack) return
    const in3d = state.mode3d, hasScrub = !!state.scrubId
    tlWrap.classList.toggle('show', in3d || hasScrub)
    tlWrap.classList.toggle('in2d', !in3d && hasScrub)
    tlWrap.classList.toggle('shift-l', !in3d && hasScrub && state.open)
    tlDeck?.classList.toggle('hid', !in3d)
    renderHintToast()
    if (!in3d) return

    const total = state.events.length, hasQ = !!state.search.trim()
    const tlFilterKey = `${state.filterKind}|${state.filterEndpoint}|${state.search}`
    const tlFilterChanged = tlFilterKey !== lastTlFilterKey
    const tlHeld = !forceTl && !scrollToActive && !tlFilterChanged && tlSlotMap.size > 0 && (isTlHovered() || hasScrub || !tlPinnedEnd)

    if (!total) {
      if (tlSlotMap.size || !tlTrack.querySelector('.dmt-tl-empty')) {
        tlSlotMap.clear(); lastTlEvId = 0; tlTrack.innerHTML = `<span class="dmt-tl-empty">Interact with the page to record timeline cards…</span>`
      }
    } else {
      tlTrack.querySelector('.dmt-tl-empty')?.remove()
      let appended = 0
      if (!tlHeld) {
        lastTlFilterKey = tlFilterKey
        const liveIds = new Set(state.events.map((e) => e.id))
        for (const [id, btn] of tlSlotMap) if (!liveIds.has(id)) { btn.remove(); tlSlotMap.delete(id) }
        // Append only events not yet in tlSlotMap (newest-last order without rebuilding existing cards)
        const frag = doc.createDocumentFragment()
        for (let i = total - 1; i >= 0; i--) {
          const ev = state.events[i]
          if (tlSlotMap.has(ev.id)) continue
          const btn = makeTlSlot(ev, hasQ)
          tlSlotMap.set(ev.id, btn); frag.appendChild(btn); appended++
        }
        if (appended) tlTrack.appendChild(frag)
        lastTlEvId = state.events[0]?.id || 0
      }
      // Update active/match/nomatch & roving tabindex in place across rendered slots
      const metaKey = `${state.scrubId}|${tlFilterKey}|${tlSlotMap.size}|${lastTlEvId}`
      if (metaKey !== tlRenderMetaKey) {
        tlRenderMetaKey = metaKey
        const focusId = state.scrubId || lastTlEvId || state.events[0]?.id || 0
        for (const [id, btn] of tlSlotMap) {
          const ev = btn._ev
          if (!ev) continue
          const isActive = id === state.scrubId, isMatch = hasQ && matchesEv(ev, true), dim = !matchesEv(ev)
          btn.setAttribute('aria-selected', String(isActive))
          btn.tabIndex = id === focusId ? 0 : -1
          btn.classList.toggle('active', isActive)
          btn.classList.toggle('match', isMatch)
          btn.classList.toggle('nomatch', dim && !isActive)
        }
      }
      if (scrollToActive && state.scrubId) tlSlotMap.get(state.scrubId)?.scrollIntoView?.(scrollOpt())
      else if (!tlHeld && (appended || forceTl) && tlPinnedEnd && !state.scrubId) tlTrack.scrollLeft = 1e9 // avoids forcing sync scrollWidth layout
    }

    const slotIds = [...tlSlotMap.keys()], slotCount = slotIds.length || total
    const activeIdx = state.scrubId ? slotIds.indexOf(state.scrubId) : -1
    const statEl = $('dmt-tl-stat'), bPrev = $('dmt-tl-prev'), bNext = $('dmt-tl-next')
    if (statEl) statEl.textContent = (state.scrubId && activeIdx >= 0) ? `${activeIdx + 1}/${slotCount}` : `${total}`
    if (bPrev) bPrev.disabled = !slotCount || activeIdx === 0
    if (bNext) bNext.disabled = !slotCount || (state.scrubId && activeIdx === slotCount - 1)
    updateTlLiveBtn()
  }

  const scrubStep = (dir, focusSlot = false) => {
    if (dir === 'last') {
      tlPinnedEnd = true; state.scrubId = state.selectedId = 0; renderTray(); renderTimeline(false, true)
      if (tlTrack) tlTrack.scrollLeft = tlTrack.scrollWidth
      return
    }
    const list = tlSlotMap.size ? [...tlSlotMap.values()].map((b) => b._ev).filter(Boolean) : state.events.toReversed()
    if (!list.length) return
    let idx = state.scrubId ? list.findIndex((e) => e.id === state.scrubId) : -1
    idx = dir === 'prev' ? (idx < 0 ? list.length - 1 : Math.max(0, idx - 1))
      : dir === 'next' ? (idx < 0 ? 0 : Math.min(list.length - 1, idx + 1))
      : dir === 'first' ? 0 : list.length - 1
    tlPinnedEnd = idx === list.length - 1
    selectTimelineEv(list[idx].id, true)
    const el = tlSlotMap.get(list[idx].id) || tlTrack?.querySelector(`[data-tl-id="${list[idx].id}"]`)
    el?.scrollIntoView?.(scrollOpt())
    if (focusSlot) el?.focus?.()
  }

  // ---- UI Rendering (immediate on user actions, coalesced at ~7 Hz normal / ~3.5 Hz burst) ----
  const flushRender = () => {
    uiDirty = false; uiTimer = 0; lastRenderAt = nowMs()
    if (burstMode && lastRenderAt - burstWinAt > 650) { burstMode = false; burstCount = 0 }
    if (alive) renderUI()
  }
  const scheduleRender = (immediate = true) => {
    if (!shadow || !alive) return
    if (immediate) {
      if (uiTimer) { clearTimeout(uiTimer); uiTimer = 0 }
      if (uiDirty) return
      uiDirty = true
      queueMicrotask(flushRender)
      return
    }
    if (uiDirty || uiTimer) return
    const pace = burstMode ? 280 : 140
    const elapsed = nowMs() - lastRenderAt
    if (elapsed >= pace) { uiDirty = true; queueMicrotask(flushRender) }
    else uiTimer = setTimeout(flushRender, pace - elapsed)
  }
  const medianMorph = () => state.morphTimes.length ? state.morphTimes.toSorted((a, b) => a - b)[state.morphTimes.length >> 1].toFixed(1) + 'ms' : '—'

  const buildDockTooltip = () => {
    const saved = state.fullPageEstBytes > 0 ? Math.max(0, (1 - state.wireBytes / state.fullPageEstBytes) * 100).toFixed(1) + '%' : '—'
    const gz = state.gzipRawBytes > 0 ? ` (${Math.max(0, (1 - state.gzipBytes / state.gzipRawBytes) * 100).toFixed(0)}% gz)` : ''
    const fpsDet = state.fpsBase && state.fps3d ? `${state.fps3d} 3D / ${state.fpsBase} base` : `${state.fpsLive || '—'}`
    const perfParts = []
    if (state.lastLoaf) perfParts.push(`LoAF ${state.lastLoaf.ms}ms${state.lastLoaf.blockingMs ? ' (blk ' + state.lastLoaf.blockingMs + 'ms)' : ''}${state.lastLoaf.src ? ' · ' + state.lastLoaf.src : ''}`)
    if (state.lastContainerPaint) perfParts.push(`Container(${state.lastContainerPaint.id}) ${state.lastContainerPaint.ms}ms`)
    if (state.lastIcp) perfParts.push(`ICP ${state.lastIcp.ms}ms`)
    const sty = win.dmStyle?.diagnose && win.dm?.style ? win.dmStyle.diagnose(win.dm.style) : null
    if (sty) perfParts.push(`Style(${win.dm.style.profile || 'custom'}): ${sty.ok ? 'OK' : sty.issues.length + ' hint' + (sty.issues.length > 1 ? 's' : '')}`)
    return `dmax DevTools (Alt+Shift+D${supports3d ? ' · 3D: Alt+Shift+3' : ''})\nFPS: ${fpsDet}\nBundle: ${runtimeSizes().detail}\nWire: ${fmtB(state.wireBytes)}${gz} · Saved: ${saved}\nEvents: ${state.events.length} · Morphs: ${state.morphCount}${state.morphTimes.length ? ' (' + medianMorph() + ')' : ''}${state.activeSse ? ' · Live SSE: ' + state.activeSse : ''}${perfParts.length ? '\n' + perfParts.join(' · ') : ''}`
  }

  const updateFpsBadge = () => {
    if (!shadow) return
    const lag = state.fpsLive > 0 && state.fpsLive < 55, txt = `${state.fpsLive}fps`, lf = state.lastLoaf
    const loafInfo = lf ? ` · last long frame ${lf.ms}ms${lf.src ? ' (' + lf.src + ')' : ''}` : ''
    const vitalsInfo = (state.worstInp ? ` · INP ${state.worstInp.ms}ms (${state.worstInp.name})` : '') + (state.clsCount ? ` · CLS ${state.clsScore.toFixed(3)}` : '')
    const tip = (state.fpsBase && state.fps3d ? `Low frame rate (${txt}) · 3D: ${state.fps3d}fps · base: ${state.fpsBase}fps` : `Low frame rate (${txt})`) + loafInfo + vitalsInfo
    for (const id of ['dmt-pill-lag', 'dmt-tb-lag', 'dmt-m-lag']) {
      const el = $(id); if (!el) continue
      el.classList.toggle('hid', !lag); if (lag) { el.textContent = txt; el.title = tip }
    }
    const tipAll = buildDockTooltip()
    for (const id of ['dmt-fab', 'dmt-tb-tools']) { const el = $(id); if (el) el.title = tipAll }
  }

  const renderServerRoutes = () => {
    if (!serverPlane || !state.mode3d || !state.showRoutes) return
    const routes = Array.from(state.routes.values()), activeEp = state.filterEndpoint, q = state.search.trim().toLowerCase()
    const structKey = `${activeEp}|${q}|${routes.map((r) => r.endpoint).join(',')}`
    if (structKey === routesStructKey && routes.length) {
      // In-place text update without rebuilding DOM or invalidating route anchors
      const btns = serverPlane.querySelectorAll('.dmt-port')
      if (btns.length === routes.length) {
        for (let i = 0; i < routes.length; i++) {
          const r = routes[i], meta = btns[i].lastElementChild
          if (meta) {
            const cTxt = `${r.count}${r.sseOpen ? ' · SSE' : ''}`, bTxt = fmtB(r.bytes)
            if (meta.firstChild.textContent !== cTxt) meta.firstChild.textContent = cTxt
            if (meta.lastChild.textContent !== bTxt) meta.lastChild.textContent = bTxt
          }
        }
        return
      }
    }
    routesStructKey = structKey; routeAnchorCache.clear()
    serverPlane.innerHTML = `<div class="dmt-srv-head" data-srv-drag title="Drag to move Routes panel"><span>⋮⋮ Routes</span><span>${routes.length}</span></div>`
      + (routes.length ? `<div class="dmt-ports">${routes.map((r) => {
        const sel = activeEp === r.endpoint, hit = q && r.endpoint.toLowerCase().includes(q), dim = (activeEp && !sel) || (q && !hit)
        return `<button type="button" class="dmt-port${sel ? ' active' : ''}${hit ? ' match' : ''}${dim ? ' dimmed' : ''}" data-route="${esc(r.endpoint)}" aria-pressed="${sel}" style="--ph:oklch(74% .13 ${r.hue})" title="${sel ? 'Clear route filter' : `Filter to ${esc(r.endpoint)}`} · ${r.count} pkts · ${fmtB(r.bytes)}"><div class="dmt-port-top"><span class="dmt-led"></span><span class="dmt-port-ep">${esc(r.endpoint)}</span></div><div class="dmt-port-meta"><span>${r.count}${r.sseOpen ? ' · SSE' : ''}</span><span>${fmtB(r.bytes)}</span></div></button>`
      }).join('')}</div>` : `<div class="dmt-empty">Interact with page</div>`)
  }

  const hasAnchorPos = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('position-area', 'top')
  const applySearchHighlight = (qStr = state.search) => {
    const q = (qStr || '').trim().toLowerCase()
    const applyTo = (w, root) => {
      const hlReg = w?.CSS?.highlights, Hl = w?.Highlight, SR = w?.StaticRange
      if (!hlReg || typeof Hl !== 'function') return
      if (!q || !root) { hlReg.delete('dmt-search'); return }
      const ranges = [], nodes = root.querySelectorAll('.dmt-pre,.dmt-tray-pre,.dmt-ev-ep,.dmt-ev-ex,.dmt-attr-k,.dmt-attr-v,.dmt-sig-row strong,.dmt-wc-hd strong')
      for (const el of nodes) {
        for (const ch of el.childNodes) {
          if (ch.nodeType !== 3 || !ch.nodeValue) continue
          const low = ch.nodeValue.toLowerCase()
          for (let i = 0; (i = low.indexOf(q, i)) >= 0 && ranges.length < 120; i += q.length) {
            try {
              if (typeof SR === 'function') ranges.push(new SR({ startContainer: ch, startOffset: i, endContainer: ch, endOffset: i + q.length }))
              else { const r = el.ownerDocument.createRange(); r.setStart(ch, i); r.setEnd(ch, i + q.length); ranges.push(r) }
            } catch (_) {}
          }
          if (ranges.length >= 120) break
        }
        if (ranges.length >= 120) break
      }
      if (ranges.length) hlReg.set('dmt-search', new Hl(...ranges))
      else hlReg.delete('dmt-search')
    }
    applyTo(win, shadow)
    if (frameDoc?.defaultView) applyTo(frameDoc.defaultView, frameBody)
    if (popWin && !popWin.closed) applyTo(popWin, popWin.document.getElementById('dmt-body'))
  }

  const renderPopover = () => {
    if (!popoverEl) return
    if (!hasPopover) popoverEl.classList.toggle('open', state.cfgOpen)
    popoverEl.classList.toggle('in3d', state.mode3d)
    if (!state.cfgOpen) return
    if (!state.mode3d && !(hasPopover && hasAnchorPos)) {
      const drw = $('dmt-drawer'), r = state.open && drw ? drw.getBoundingClientRect() : null, vh = win.innerHeight || 800
      popoverEl.style.bottom = `${r && r.height > 0 ? clamp(Math.round(vh - r.top + 8), 58, Math.max(58, vh - 240)) : 58}px`
    } else popoverEl.style.bottom = ''
    for (const el of popoverEl.querySelectorAll('[data-only3d]')) el.classList.toggle('hid', !state.mode3d || !supports3d)
    for (const el of popoverEl.querySelectorAll('[data-need3d]')) el.classList.toggle('hid', !supports3d)
    const v = state.view, opInp = $('dmt-pop-op'), opVal = $('dmt-pop-op-v')
    if (opInp) opInp.value = String(v.hudOpacity)
    if (opVal) opVal.textContent = `${Math.round(v.hudOpacity * 100)}%`
    for (const chk of popoverEl.querySelectorAll('input[data-cam-chk]')) chk.checked = !!v[chk.dataset.camChk]
  }

  const makeEvRow = (ev, sel) => {
    const vis = evVisual(ev)
    const warnPills = ev.missingTargets?.length ? ev.missingTargets.map((t) => `<span class="dmt-warn-bad" title="Orphaned morph target">⚠ ${esc(t)}</span>`).join('') : ''
    const mInfo = (ev.morphMs != null ? ` · ${ev.morphMs.toFixed(1)}ms` : ev.durMs != null ? ` · ${ev.durMs}ms` : '') + (ev.serverTiming ? ` · srv ${ev.serverTiming}` : '')
    const div = bodyDoc().createElement('div')
    div.className = `dmt-ev${sel ? ' sel' : ''}`
    div.style.setProperty('--ec', vis.color); div.style.setProperty('--tc', vis.color)
    div._sel = sel; div._evId = ev.id; div._ev = ev
    const replayBtn = supports3d ? `<button type="button" class="dmt-btn" data-replay="${ev.id}" title="Replay in 3D">↻ 3D</button>` : ''
    div.innerHTML = `<button type="button" class="dmt-ev-btn" data-ev-id="${ev.id}" aria-expanded="${sel}"><div class="dmt-ev-top"><span class="dmt-ev-tag">${esc((ev.dir === 'out' ? '↑ ' : '↓ ') + vis.verb)}</span>${sseDotHtml(vis)}<span class="dmt-ev-ep">${esc(ev.endpoint || ev.url)}</span>${warnPills}<span class="dmt-ev-meta">${fmtB(ev.bytes || 0)}${mInfo}</span></div><div class="dmt-ev-ex">${esc(ev.excerpt || '')}</div></button>${sel ? `<div class="dmt-ev-detail"><div class="dmt-chips"><button type="button" class="dmt-btn" data-copy-ev="${ev.id}" title="Copy payload">📋 Copy</button>${replayBtn}<button type="button" class="dmt-btn" data-route-pick="${esc(ev.endpoint || '')}" title="Filter to route">Route</button>${buildTargetChips(ev, vis)}</div><pre class="dmt-pre" tabindex="0">${esc(ev.payload || ev.url || '')}</pre></div>` : ''}`
    return div
  }

  const renderTabBody = (scans, forceTraffic = false) => {
    const body = getBodyEl()
    if (!body) return
    const ae = (frameDoc || popWin?.document || shadow)?.activeElement
    if (body._renderedTab === state.tab && ae?.tagName === 'INPUT' && body.contains(ae) && (ae.dataset.sigEdit != null || ae.dataset.wcProp != null)) return
    const switched = body._renderedTab !== state.tab
    body._renderedTab = state.tab
    body.classList.toggle('dmt-traffic', state.tab === 'traffic')
    body.classList.toggle('dmt-burst', burstMode)

    if (state.tab === 'traffic') {
      const filterKey = `${state.filterKind}|${state.filterEndpoint}|${state.search}`
      const filterChanged = switched || filterKey !== lastTrafficKey
      const held = !forceTraffic && !filterChanged && evRowMap.size > 0 && (isTrafficHovered() || !!state.selectedId || !trafficPinnedEnd)
      if (held) {
        // Freeze DOM rows while hovering, inspecting an open event, or scrolled up — toggle .sel in place with zero row shift
        for (const [id, row] of evRowMap) {
          const sel = state.selectedId === id
          if (row._sel !== sel && row._ev) {
            const hadFocus = !!(ae && row.contains(ae))
            const nextRow = makeEvRow(row._ev, sel)
            if (row.parentNode === body) body.replaceChild(nextRow, row)
            evRowMap.set(id, nextRow)
            if (sel) nextRow.scrollIntoView?.({ block: 'nearest' })
            if (hadFocus) queueMicrotask(() => nextRow.querySelector('.dmt-ev-btn')?.focus?.())
          }
        }
        updateTrafficLivePill()
        applySearchHighlight()
        return
      }
      lastTrafficKey = filterKey
      // Chronological order (oldest -> newest) matching 3D timeline & browser Network, bottom-anchored like chat
      const list = state.events.filter((e) => matchesEv(e)).slice(0, 60).toReversed()
      if (!list.length) { evRowMap.clear(); lastTrafficEvId = 0; body.innerHTML = `<div class="dmt-empty">No matching traffic</div>` }
      else {
        if (switched) { body.replaceChildren(); evRowMap.clear(); trafficPinnedEnd = true }
        else body.querySelector('.dmt-empty')?.remove()
        const keep = new Set(list.map((e) => e.id))
        // Evict stale rows BEFORE cursor walk so unchanged rows stay in place (0 DOM moves, 0 @starting-style flicker)
        for (const [id, r] of evRowMap) if (!keep.has(id)) { r.remove(); evRowMap.delete(id) }
        let cursor = body.firstElementChild, added = 0
        for (const ev of list) {
          const sel = state.selectedId === ev.id
          let row = evRowMap.get(ev.id)
          if (!row) { row = makeEvRow(ev, sel); evRowMap.set(ev.id, row); added++ }
          else if (row._sel !== sel) {
            const hadFocus = !!(ae && row.contains(ae))
            const nextRow = makeEvRow(ev, sel)
            if (row.parentNode === body) { body.replaceChild(nextRow, row); if (cursor === row) cursor = nextRow }
            row = nextRow; evRowMap.set(ev.id, row)
            if (hadFocus) queueMicrotask(() => row.querySelector('.dmt-ev-btn')?.focus?.())
          }
          if (row !== cursor) body.insertBefore(row, cursor)
          else cursor = cursor.nextElementSibling
        }
        while (cursor) { const next = cursor.nextElementSibling; cursor.remove(); cursor = next }
        lastTrafficEvId = list[list.length - 1]?.id || 0
        if (trafficPinnedEnd && (switched || filterChanged || forceTraffic || added > 0)) body.scrollTop = body.scrollHeight
      }
      updateTrafficLivePill()
      applySearchHighlight()
      return
    }
    updateTrafficLivePill()
    if (!switched && (bodyDoc().defaultView?.getSelection?.()?.toString() || '').length > 0) return

    const q = state.search.toLowerCase()
    if (state.tab === 'signals') {
      const sigData = scans?.sigData || scanSignals()
      const sigs = sigData.dm.filter((s) => !q || s.key.toLowerCase().includes(q) || JSON.stringify(s.val ?? '').toLowerCase().includes(q))
      const wcJump = sigData.wcCount > 0 ? `<button type="button" class="dmt-wc-jump" data-tab="wc"><span>${sigData.wcCount} _wc scope${sigData.wcCount === 1 ? '' : 's'} → WC</span><span>→</span></button>` : ''
      body.innerHTML = wcJump + (!sigs.length ? `<div class="dmt-empty">${sigData.wcCount ? 'No matching dm.* signals' : 'No matching signals'}</div>` : sigs.map((s) => {
        const raw = typeof s.val === 'string' ? s.val : JSON.stringify(s.val), editable = typeof s.val !== 'object' && s.val !== undefined
        return `<div class="dmt-sig"><div class="dmt-sig-row"><strong style="color:var(--good)">dm.${esc(s.key)}</strong><span class="dmt-ev-meta">${typeof s.val}</span></div>${editable ? `<div class="dmt-sig-row"><input data-sig-edit="${esc(s.key)}" value="${esc(raw)}" aria-label="Edit dm.${esc(s.key)}" title="Edit dm.${esc(s.key)} and press Enter"></div>` : `<pre class="dmt-pre" tabindex="0" style="max-height:90px">${esc(JSON.stringify(s.val, null, 2))}</pre>`}</div>`
      }).join(''))
    } else if (state.tab === 'wc') {
      const list = (scans?.wcList || scanWcs()).filter((w) => !q || w.label.toLowerCase().includes(q) || w.props.some((p) => p.key.toLowerCase().includes(q)))
      body._wcEls = list.map((w) => w.el)
      body.innerHTML = !list.length ? `<div class="dmt-empty">No web components or _wc scopes</div>`
        : `<div class="dmt-chips" style="margin-bottom:2px"><button type="button" class="dmt-btn${state.view.showWcs ? ' on' : ''}" aria-pressed="${state.view.showWcs}" data-toggle-wcs>◫ WC Tags: ${state.view.showWcs ? 'On' : 'Off'}</button></div>`
        + list.map((w, wi) => `<div class="dmt-wc"><button type="button" class="dmt-wc-hd" data-wc-pulse="${wi}" title="Scroll to &amp; pulse &lt;${esc(w.tag)}&gt;"><strong>&lt;${esc(w.label)}&gt;</strong><span class="dmt-wc-mode">${w.mode}</span></button>${w.props.length ? `<div class="dmt-wc-props">${w.props.map((p) => {
          const t = typeof p.val
          if (t === 'boolean') return `<label class="dmt-wc-pr"><span>${esc(p.key)}</span><input type="checkbox" data-wc-idx="${wi}" data-wc-prop="${esc(p.key)}" data-wc-type="bool"${p.val ? ' checked' : ''}></label>`
          if (t === 'number') return `<label class="dmt-wc-pr"><span>${esc(p.key)}</span><input type="number" step="any" data-wc-idx="${wi}" data-wc-prop="${esc(p.key)}" data-wc-type="num" value="${esc(p.val)}"></label>`
          if (t === 'string' || p.val == null) return `<label class="dmt-wc-pr"><span>${esc(p.key)}</span><input type="text" data-wc-idx="${wi}" data-wc-prop="${esc(p.key)}" data-wc-type="str" value="${esc(p.val ?? '')}"></label>`
          return `<div class="dmt-wc-pr"><span>${esc(p.key)}</span><code style="color:var(--dim);overflow:hidden;text-overflow:ellipsis">${esc(clip(JSON.stringify(p.val), 36))}</code></div>`
        }).join('')}</div>` : ''}</div>`).join('')
    } else if (state.tab === 'attrs') {
      const rows = (scans?.attrList || scanDmAttrs()).filter((r) => !q || r.tag.includes(q) || r.id.toLowerCase().includes(q) || r.attrs.some(([k, v]) => k.includes(q) || v.toLowerCase().includes(q)))
      body._attrEls = rows.map((r) => r.el)
      body.innerHTML = !rows.length ? `<div class="dmt-empty">No [data-m-*] attributes</div>` : rows.map((r, i) => `<button type="button" class="dmt-attr" data-attr-idx="${i}" title="Scroll to &amp; pulse element"><div><strong>&lt;${esc(r.tag)}${r.id ? '#' + esc(r.id) : ''}&gt;</strong></div>${r.attrs.map(([k, v]) => `<div><span class="dmt-attr-k">${esc(k)}</span>${v ? `=<span class="dmt-attr-v">"${esc(clip(v, 44))}"</span>` : ''}</div>`).join('')}</button>`).join('')
    }
    applySearchHighlight()
  }

  const getCachedScan = (kind, force = false) => {
    const now = nowMs(), ttl = 1500
    if (kind === 'sig') {
      if (!force && scanCache.sig && now - scanCache.sigAt < ttl) return scanCache.sig
      scanCache.sigAt = now; return (scanCache.sig = scanSignals())
    }
    if (kind === 'wc') {
      if (!force && scanCache.wc && now - scanCache.wcAt < ttl) return scanCache.wc
      scanCache.wcAt = now; return (scanCache.wc = scanWcs())
    }
    if (!force && scanCache.attr && now - scanCache.attrAt < ttl) return scanCache.attr
    scanCache.attrAt = now; return (scanCache.attr = scanDmAttrs())
  }

  const renderUI = () => {
    if (!shadow) return
    if (hostEl) hostEl.hidden = !state.visible
    apply3dVars()
    if (!state.visible) {
      const stKey = `0|0|0`
      if (stKey !== lastStateKey) {
        lastStateKey = stKey
        try { doc.dispatchEvent(new CustomEvent('dm-tools:state', { detail: { visible: false, open: false, mode3d: false } })) } catch (_) {}
      }
      return
    }
    renderServerRoutes()
    if (state.view.showWcs || wcOverlays.length) syncWcOverlays()
    if (state.view.showHeat || heatLayer?.childElementCount) syncHeatOverlays()
    const errCount = state.events.reduce((n, e) => n + (evHasError(e) ? 1 : 0), 0)
    const dock = $('dmt-dock'), fab = $('dmt-fab'), fab3d = $('dmt-fab-3d'), drw = $('dmt-drawer')
    if (dock) { dock.classList.toggle('hid', state.mode3d); dock.classList.toggle('active', state.open) }
    if (fab) {
      fab.classList.toggle('on', state.open); fab.setAttribute('aria-expanded', String(state.open)); fab.title = buildDockTooltip()
      const cntEl = $('dmt-cnt'), wireEl = $('dmt-pill-wire'), sseEl = $('dmt-pill-sse'), errEl = $('dmt-pill-err')
      if (cntEl) cntEl.textContent = String(state.events.length)
      if (wireEl) wireEl.textContent = fmtB(state.wireBytes)
      if (sseEl) { sseEl.classList.toggle('hid', state.activeSse <= 0); if (state.activeSse > 0) sseEl.innerHTML = `<span class="dmt-pill-sep">·</span><span class="dmt-sse-dot"></span>SSE ${state.activeSse}` }
      if (errEl) { errEl.classList.toggle('hid', errCount <= 0); if (errCount > 0) errEl.innerHTML = `<span class="dmt-pill-sep">·</span><span class="dmt-err-dot"></span>ERR${errCount > 1 ? ' ' + errCount : ''}` }
    }
    if (fab3d) { fab3d.classList.toggle('on', state.mode3d); fab3d.setAttribute('aria-pressed', String(state.mode3d)) }
    if (drw) { drw.classList.toggle('in3d', state.mode3d && !popWin); drw.classList.toggle('flip', state.mode3d && !popWin && state.view.ry > 6) } // placed before it is measured
    if (drw && state.open && !popWin && !drw.classList.contains('open')) { // the drawer grows out of the button that opened it
      const a = openFrom?.getBoundingClientRect()
      drw.classList.add('open') // displayed so offsetLeft/Top exist; read openFrom before write to avoid forced reflow
      drw.style.transformOrigin = a ? `${Math.round(a.left + a.width / 2 - drw.offsetLeft)}px ${Math.round(a.top + a.height / 2 - drw.offsetTop)}px` : ''
    }
    openFrom = null
    if (drw) drw.classList.toggle('open', state.open || !!popWin)
    const stKey = `${state.visible ? 1 : 0}|${state.open || !!popWin ? 1 : 0}|${state.mode3d ? 1 : 0}`
    if (stKey !== lastStateKey) {
      lastStateKey = stKey
      try { doc.dispatchEvent(new CustomEvent('dm-tools:state', { detail: { visible: state.visible, open: state.open || !!popWin, mode3d: state.mode3d } })) } catch (_) {}
    }
    if (!state.open && !state.mode3d && !popWin) { if (state.cfgOpen) renderPopover(); return }

    $('dmt-status-dot')?.classList.toggle('paused', state.paused)
    const stTxt = $('dmt-status')
    if (stTxt) stTxt.textContent = `${state.paused ? 'Paused' : state.activeSse > 0 ? `Live · SSE ${state.activeSse}` : 'Live'} · ${state.events.length}`
    const b3d = $('dmt-3d-btn')
    if (b3d) { b3d.classList.toggle('on', state.mode3d); b3d.setAttribute('aria-pressed', String(state.mode3d)) }
    const bPop = $('dmt-popout-btn')
    if (bPop) { bPop.classList.toggle('on', !!popWin); bPop.setAttribute('aria-pressed', String(!!popWin)); bPop.textContent = popWin ? '↙' : '↗'; bPop.title = popWin ? 'Dock drawer back into page' : 'Pop out drawer into its own window' }
    syncPauseBtn($('dmt-pause-btn')); syncCfgBtns()

    const mWire = $('dmt-m-wire'), mMorph = $('dmt-m-morph')
    const saved = state.fullPageEstBytes > 0 ? Math.max(0, (1 - state.wireBytes / state.fullPageEstBytes) * 100).toFixed(0) + '%' : ''
    const gzRatio = state.gzipRawBytes > 0 ? Math.max(0, (1 - state.gzipBytes / state.gzipRawBytes) * 100).toFixed(0) + '% gz' : ''
    if (mWire) { mWire.textContent = `${fmtB(state.wireBytes)}${saved ? ' · -' + saved : ''}`; mWire.title = `Wire: ${fmtB(state.wireBytes)}${gzRatio ? ' (' + gzRatio + ')' : ''}${saved ? ' · ' + saved + ' smaller than reload' : ''}` }
    if (mMorph) { mMorph.textContent = `${state.morphCount}m${state.morphTimes.length ? ' · ' + medianMorph() : ''}`; mMorph.title = `Morphed targets: ${state.morphCount}${state.morphTimes.length ? ' · median: ' + medianMorph() : ''}` }
    updateFpsBadge()

    if (state.open || popWin) {
      if (!popWin) ensureBodyFrame()
      // Only scan the DOM for the active tab (throttled), avoiding 3× O(N_dom) TreeWalkers on every SSE frame
      const scans = {}
      if (state.tab === 'signals') scans.sigData = getCachedScan('sig')
      else if (state.tab === 'wc') scans.wcList = getCachedScan('wc')
      else if (state.tab === 'attrs') scans.attrList = getCachedScan('attr')
      const dmLen = globalThis.dm && typeof globalThis.dm === 'object' ? Object.keys(globalThis.dm).length : 0
      const counts = {
        traffic: state.events.length,
        signals: scans.sigData ? scans.sigData.dm.length : dmLen,
        wc: (scans.wcList || scanCache.wc)?.length,
        attrs: (scans.attrList || scanCache.attr)?.length
      }
      const labels = { traffic: 'Traffic', signals: 'Signals', wc: 'WC', attrs: 'Attrs' }
      for (const btn of (drw || shadow).querySelectorAll('.dmt-tab')) {
        const k = btn.dataset.tab, on = k === state.tab
        btn.classList.toggle('on', on); btn.setAttribute('aria-selected', String(on)); btn.tabIndex = on ? 0 : -1
        if (k in labels) btn.textContent = counts[k] != null ? `${labels[k]} ${counts[k]}` : labels[k]
      }
      const chips = $('dmt-chips')
      if (chips) {
        chips.style.display = state.tab === 'traffic' ? 'flex' : 'none'
        const ck = `${state.tab}|${state.filterKind}|${state.filterEndpoint}|${state.mode3d}|${errCount}`
        if (ck !== chipsKey) {
          chipsKey = ck
          const kinds = errCount > 0 || state.filterKind === 'error' ? [...KIND_CHIPS, ['error', `Err${errCount ? ' ' + errCount : ''}`]] : KIND_CHIPS
          chips.innerHTML = kinds.map(([k, l]) => `<button type="button" class="dmt-chip${k === 'error' ? ' err' : ''}${state.filterKind === k ? ' on' : ''}" aria-pressed="${state.filterKind === k}" data-kind="${k}">${l}</button>`).join('')
            + (!state.mode3d && state.filterEndpoint ? `<button type="button" class="dmt-chip on" aria-pressed="true" data-clear-ep title="Clear route filter">${esc(state.filterEndpoint)} ×</button>` : '')
        }
      }
      renderTabBody(scans)
    }
    renderPopover()
  }

  const replay = (evId) => {
    if (!supports3d) return
    if (!state.mode3d) api.set3d(true)
    const list = evId ? [findEvent(evId)].filter(Boolean) : state.events.filter((e) => matchesEv(e)).slice(0, 6).reverse()
    list.forEach((ev, idx) => setTimeout(() => spawnPacket(ev, true), idx * 240))
    scheduleRender()
  }

  // ---- Shared UI delegation (Shadow DOM, Tier 2 body iframe, and pop-out window) ----
  const focusEl = (el, kind, label, evId = 0) => { if (el) { el.scrollIntoView?.(scrollOpt()); pulseTarget(el, kind, label, evId) } }
  const onUiClick = (e) => {
    const t = e.target.closest?.('button,[data-ev-id],[data-attr-idx],[data-wc-pulse]')
    if (!t) return
    const d = t.dataset
    if (d.tab) { state.tab = d.tab; scheduleRender(); return }
    if (d.kind) { state.filterKind = d.kind; scheduleRender(); return }
    if (t.hasAttribute('data-clear-flt')) { state.filterEndpoint = ''; state.filterKind = 'all'; scheduleRender(); return }
    if (t.hasAttribute('data-clear-ep')) { state.filterEndpoint = ''; scheduleRender(); return }
    if (d.route) { state.filterEndpoint = state.filterEndpoint === d.route ? '' : d.route; scheduleRender(); return }
    if (d.routePick != null) { e.stopPropagation(); state.filterEndpoint = d.routePick; scheduleRender(); return }
    if (t.hasAttribute('data-toggle-wcs')) { state.view.showWcs = !state.view.showWcs; scheduleRender(); return }
    if (d.wcPulse != null) { const el = getBodyEl()?._wcEls?.[+d.wcPulse]; if (el) focusEl(el, 'sse', `<${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}>`); return }
    if (d.tlId) { const id = +d.tlId; selectTimelineEv(state.scrubId === id ? 0 : id, true); return }
    if (d.copyEv) {
      e.stopPropagation()
      const ev = findEvent(+d.copyEv)
      if (!ev) return
      clearTimeout(copyTimers.get(t))
      ;(async () => {
        let ok = false
        try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(ev.payload || ev.url || ''); ok = true } } catch (_) {}
        if (t.isConnected) t.textContent = ok ? '✓ Copied' : 'Copy failed'
        announce(ok ? 'Payload copied' : 'Copy failed')
        copyTimers.set(t, setTimeout(() => { if (t.isConnected) t.textContent = '📋 Copy' }, 1100))
      })()
      return
    }
    if (d.trayAct) {
      const ev = findEvent(state.scrubId)
      if (d.trayAct === 'resume' && frozenPkt) toggleFreezePacket(frozenPkt, false)
      else if (d.trayAct === 'replay' && ev) replay(ev.id)
      else if (d.trayAct === 'close') { if (frozenPkt?.ev.id === state.scrubId) toggleFreezePacket(frozenPkt, false); selectTimelineEv(0, false) }
      return
    }
    if (d.lkPulse) { e.stopPropagation(); focusEl(resolveTargetEl(d.lkPulse), 'morph', d.lkPulse); return }
    if (d.sigPulse) {
      e.stopPropagation()
      const ev = findEvent(+d.sigPulse), hit = ev && findSignalTargets(ev.payload).find((s) => s.label === d.sigLbl)
      if (hit) focusEl(hit.el, 'signal', hit.label, ev.id)
      return
    }
    if (d.replay) { e.stopPropagation(); replay(+d.replay); return }
    if (d.cs) { camStep(d.cs); return }
    if (d.preset && CAM_PRESETS[d.preset] && supports3d) {
      if (d.preset === 'sweet') state.srvPos = null
      if (!state.mode3d) api.set3d(true)
      fitView(CAM_PRESETS[d.preset]()); return
    }
    if (d.evId) { const id = +d.evId; state.selectedId = state.selectedId === id ? 0 : id; if (!state.mode3d) state.scrubId = 0; scheduleRender(); return }
    if (d.attrIdx != null) { const el = getBodyEl()?._attrEls?.[+d.attrIdx]; if (el) focusEl(el, 'get', `<${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}>`) }
  }
  const onUiInput = (e) => {
    const t = e.target
    if (t.dataset.cam) { state.view[t.dataset.cam] = t.dataset.cam === 'hudOpacity' ? clamp(+t.value, 0.65, 0.98) : +t.value; apply3dVars() }
  }
  const onUiChange = (e) => {
    const t = e.target, d = t.dataset
    if (d.camChk) { state.view[d.camChk] = !!t.checked; if (d.camChk === 'solo' && state.view.solo) dropActivePackets(1); scheduleRender(); return }
    if (d.wcProp != null) {
      const host = getBodyEl()?._wcEls?.[+d.wcIdx]
      if (!host) return
      const k = d.wcProp, next = d.wcType === 'bool' ? !!t.checked : d.wcType === 'num' ? Number(t.value) : t.value
      try {
        if (k in host && k !== 'style' && k !== 'id' && k !== 'className') host[k] = next
        else if (typeof globalThis.dmSetHost === 'function') globalThis.dmSetHost(host, k, next)
      } catch (_) {}
      pulseTarget(host, 'sse', `<${host.tagName.toLowerCase()}> ${k}=${clip(next, 16)}`)
      if (state.view.showWcs) syncWcOverlays()
      return
    }
    if (d.sigEdit && typeof globalThis.dmSet === 'function') {
      const cur = globalThis.dm?.[d.sigEdit], v = t.value
      globalThis.dmSet(d.sigEdit, typeof cur === 'number' ? Number(v) : typeof cur === 'boolean' ? (v === 'true') : v)
      scheduleRender()
    }
  }

  const enterTrafficHover = () => { clearTimeout(trafficLeaveTimer); trafficLeaveTimer = 0; if (!trafficHover) { trafficHover = true; updateTrafficLivePill() } }
  const leaveTrafficHover = () => {
    clearTimeout(trafficLeaveTimer)
    trafficLeaveTimer = setTimeout(() => {
      trafficLeaveTimer = 0
      if (getBodyEl()?.matches?.(':hover') || bodyFrame?.matches?.(':hover')) return
      trafficHover = false
      if (alive && state.tab === 'traffic' && !state.selectedId && trafficPinnedEnd) renderTabBody()
      else updateTrafficLivePill()
    }, 220)
  }
  const bindTrafficBody = (bEl) => {
    if (!bEl) return
    bEl.addEventListener('scroll', () => {
      if (state.tab !== 'traffic') return
      const wasPinned = trafficPinnedEnd
      trafficPinnedEnd = bEl.scrollTop + bEl.clientHeight >= bEl.scrollHeight - 24
      if (trafficPinnedEnd && !wasPinned && !trafficHover && !state.selectedId) renderTabBody()
      else updateTrafficLivePill()
    }, { passive: true })
    bEl.addEventListener('pointerenter', enterTrafficHover)
    bEl.addEventListener('pointermove', enterTrafficHover, { passive: true })
    bEl.addEventListener('mouseenter', enterTrafficHover)
    bEl.addEventListener('mousemove', enterTrafficHover, { passive: true })
    bEl.addEventListener('pointerleave', leaveTrafficHover)
    bEl.addEventListener('mouseleave', leaveTrafficHover)
  }

  // ---- Tier 2: Zero-script about:blank body iframe (isolated layout tree, Trusted-Types/CSP safe, auto Shadow fallback) ----
  const teardownBodyFrame = () => {
    clearTimeout(frameTimer); frameTimer = 0; clearTimeout(trafficLeaveTimer); trafficLeaveTimer = 0
    if (bodyFrame) { bodyFrame.remove(); bodyFrame = null }
    frameDoc = frameBody = null; trafficHover = false
    const sb = $('dmt-body')
    if (sb) { sb.classList.remove('hid'); sb._renderedTab = ''; sb.replaceChildren() }
    $('dmt-drawer')?.classList.remove('has-frame')
    evRowMap.clear()
  }
  const ensureBodyFrame = () => {
    if (popWin || bodyFrame || frameFailed || cfg.drawer === 'shadow') return
    if (cfg.drawer === 'auto' && !hasWaapi) return
    const drw = $('dmt-drawer')
    if (!drw) return
    const frame = doc.createElement('iframe')
    frame.className = 'dmt-body-frame'
    frame.title = 'dmax DevTools Inspector'
    const initFrame = () => {
      if (!alive || !frame.isConnected || bodyFrame !== frame) return
      clearTimeout(frameTimer); frameTimer = 0
      let fDoc = null
      try { fDoc = frame.contentDocument } catch (_) {}
      if (!fDoc || !fDoc.head || !fDoc.body) { frameFailed = true; frame.remove(); bodyFrame = null; return }
      if (fDoc.getElementById('dmt-body')) return
      const st = fDoc.createElement('style'); st.textContent = BODY_IFRAME_CSS; fDoc.head.appendChild(st)
      fDoc.documentElement.style.setProperty('--hud-op', String(state.view.hudOpacity))
      const bEl = fDoc.createElement('div'); bEl.className = 'dmt-body'; bEl.id = 'dmt-body'; bEl.setAttribute('role', 'tabpanel')
      bindTrafficBody(bEl)
      fDoc.body.replaceChildren(bEl)
      fDoc.addEventListener('click', onUiClick); fDoc.addEventListener('input', onUiInput); fDoc.addEventListener('change', onUiChange); fDoc.addEventListener('keydown', onKey)
      frameDoc = fDoc; frameBody = bEl
      $('dmt-body')?.classList.add('hid'); drw.classList.add('has-frame'); frame.classList.add('ready')
      evRowMap.clear()
      if (state.open) renderTabBody()
      else applySearchHighlight()
    }
    bodyFrame = frame
    frame.addEventListener('pointerenter', enterTrafficHover)
    frame.addEventListener('mouseenter', enterTrafficHover)
    frame.addEventListener('pointerleave', leaveTrafficHover)
    frame.addEventListener('mouseleave', leaveTrafficHover)
    frame.addEventListener('load', initFrame)
    drw.appendChild(frame)
    frameTimer = setTimeout(() => { frameTimer = 0; if (bodyFrame === frame && !frameBody) initFrame() }, 150)
  }

  // ---- Pop-out drawer (Document PiP -> window.open fallback, docks cleanly back into Shadow DOM) ----
  const dockPopout = (keepOpen = true) => {
    if (!popWin) return
    const pw = popWin; popWin = null
    const drw = pw.document?.getElementById('dmt-drawer') || shadow?.getElementById('dmt-drawer')
    if (drw) {
      drw.classList.remove('popout')
      if (shadow && drw.parentNode !== shadow) shadow.appendChild(drw)
    }
    const sb = $('dmt-body')
    if (sb) { sb._renderedTab = ''; sb.replaceChildren() }
    evRowMap.clear()
    try { if (!pw.closed) pw.close() } catch (_) {}
    if (alive) { if (!keepOpen) state.open = false; scheduleRender() }
  }
  const togglePopout = async () => {
    if (popWin) { dockPopout(true); return }
    const drw = $('dmt-drawer')
    if (!drw) return
    let pw = null
    try {
      if (win.documentPictureInPicture?.requestWindow) pw = await win.documentPictureInPicture.requestWindow({ width: 400, height: 580 })
    } catch (_) {}
    if (!pw) { try { pw = win.open('', 'dmax-devtools', 'popup,width=400,height=600') } catch (_) {} }
    if (!pw || !pw.document) { announce('Pop-out blocked by browser'); return }
    teardownBodyFrame()
    pw.document.title = 'dmax DevTools'
    pw.document.head.replaceChildren()
    const st = pw.document.createElement('style')
    st.textContent = SHADOW_CSS.replace(/:host\b/g, ':root') + 'html,body{margin:0;height:100%;background:var(--bg-s);overflow:hidden}'
    pw.document.head.appendChild(st)
    pw.document.documentElement.style.setProperty('--hud-op', String(state.view.hudOpacity))
    pw.document.body.replaceChildren(drw)
    drw.classList.add('popout', 'open'); drw.classList.remove('in3d', 'flip')
    popWin = pw; state.open = true; setCfgOpen(false); evRowMap.clear()
    pw.document.addEventListener('click', onUiClick); pw.document.addEventListener('input', onUiInput); pw.document.addEventListener('change', onUiChange); pw.document.addEventListener('keydown', onKey)
    pw.addEventListener('pagehide', () => dockPopout(true), { once: true })
    renderUI()
  }

  // ---- Mount Shadow DOM Host on <html> (outside <body>) ----
  const mount = () => {
    if (hostEl) return
    if (!doc.getElementById('dm-tools-stage-css')) {
      const st = doc.createElement('style')
      st.id = 'dm-tools-stage-css'; st.textContent = STAGE_CSS
      ;(doc.head || doc.documentElement).appendChild(st)
    }
    hostEl = doc.createElement('dm-tools-host')
    shadow = hostEl.attachShadow({ mode: 'open' })
    let usedAdopted = false
    if (typeof CSSStyleSheet === 'function' && 'adoptedStyleSheets' in ShadowRoot.prototype) {
      try { const sh = new CSSStyleSheet(); sh.replaceSync(SHADOW_CSS); shadow.adoptedStyleSheets = [sh]; usedAdopted = true } catch (_) {}
    }
    shadow.innerHTML = (usedAdopted ? '' : `<style>${SHADOW_CSS}</style>`)
      + `<div id="dmt-live" class="dmt-sr-only" role="status" aria-live="polite"></div>`
      + `<header class="dmt-horizon" id="dmt-horizon" aria-label="3D DevTools Control Bar">`
      + `<div class="dmt-hz-scroll">`
      + `<div class="dmt-hz-grp"><button type="button" class="dmt-hz-btn on" id="dmt-tb-srv" aria-pressed="true">Routes 0</button><button type="button" class="dmt-hz-btn warn dmt-hz-flt hid" id="dmt-tb-flt" data-clear-flt></button><span class="dmt-hz-sep"></span><span class="dmt-hz-item" id="dmt-tb-wire">0 B</span></div>`
      + `<span class="dmt-hz-sp"></span>`
      + `<div class="dmt-hz-grp"><label class="dmt-hz-srch-wrap" title="Live search across timeline &amp; routes"><span style="opacity:.7" aria-hidden="true">🔍</span><input type="search" class="dmt-hz-srch" id="dmt-top-search" placeholder="Search…" aria-label="Search timeline and routes"><span class="dmt-hz-match" id="dmt-tb-match"></span></label><button type="button" class="dmt-hz-btn" id="dmt-tb-net">Real</button><span class="dmt-hz-netcmp hid" id="dmt-tb-netcmp"></span><button type="button" class="dmt-hz-btn" id="dmt-tb-spd">0.15×</button><button type="button" class="dmt-hz-btn" id="dmt-tb-live" title="Reset slow-motion speed to 1× real-time">→ 1×</button><span class="dmt-lag hid" id="dmt-tb-lag"></span></div>`
      + `<span class="dmt-hz-sp"></span>`
      + `<div class="dmt-hz-grp"><button type="button" class="dmt-hz-btn" id="dmt-tb-pause" aria-label="Pause traffic capture" aria-pressed="false" title="Pause traffic capture">⏸</button><button type="button" class="dmt-hz-btn" id="dmt-tb-clear" aria-label="Clear captured history and routes" title="Clear history &amp; routes">⌫</button><button type="button" class="dmt-hz-btn" id="dmt-tb-reset" aria-label="Reset 3D camera and routes position" title="Reset 3D camera &amp; Routes">↺</button><button type="button" class="dmt-hz-btn" id="dmt-tb-cfg" popovertarget="dmt-popover" aria-label="Settings" aria-expanded="false" title="Settings &amp; 3D camera">⚙</button></div>`
      + `</div>`
      + `<div class="dmt-hz-pin"><button type="button" class="dmt-hz-btn on" id="dmt-tb-3d" aria-pressed="true" title="Exit 3D stage (Alt+Shift+3)">◫ 3D</button><button type="button" class="dmt-hz-btn" id="dmt-tb-tools" aria-label="Toggle DevTools drawer" aria-expanded="false" title="Open DevTools drawer (Alt+Shift+D)">⚡</button><button type="button" class="dmt-hz-btn dmt-hz-close" id="dmt-tb-close" aria-label="Hide DevTools" title="Hide DevTools">×</button></div>`
      + `</header>`
      + `<div class="dmt-hint-toast" id="dmt-tb-hint" aria-hidden="true">Drag space: tilt · Shift/Right: pan · Wheel: zoom · Dbl-click: reset · ⇲ corner: page size</div>`
      + `<button type="button" class="dmt-grip" id="dmt-grip" aria-label="Page size: drag or arrow keys, double-click for the window size" title="Drag or arrow keys: page width and height · Double-click: window size">⇲</button>`
      + `<div class="dmt-popover" id="dmt-popover" popover="auto" role="dialog" aria-label="DevTools Settings">`
      + `<div class="dmt-pop-hd"><span>⚙ Settings</span><button type="button" class="dmt-ibtn" id="dmt-pop-close" popovertarget="dmt-popover" popovertargetaction="hide" aria-label="Close settings" title="Close settings">×</button></div>`
      + `<div class="dmt-pop-row" data-need3d><div class="dmt-pop-lbl"><span>Camera</span></div><div class="dmt-chips"><button type="button" class="dmt-btn" data-preset="sweet">Default</button><button type="button" class="dmt-btn" data-preset="deep">Deep</button><button type="button" class="dmt-btn" data-preset="iso">Iso</button><button type="button" class="dmt-btn" data-preset="flip">Flip</button></div></div>`
      + `<div class="dmt-pop-row" data-only3d><div class="dmt-pop-lbl"><span>3D Nudge</span></div><div class="dmt-chips"><button type="button" class="dmt-btn" data-cs="out" aria-label="Zoom out" title="Zoom out (Alt+-)">−</button><button type="button" class="dmt-btn" data-cs="in" aria-label="Zoom in" title="Zoom in (Alt+=)">+</button><button type="button" class="dmt-btn" data-cs="l" aria-label="Move left" title="Move left (Alt+←)">←</button><button type="button" class="dmt-btn" data-cs="u" aria-label="Move up" title="Move up (Alt+↑)">↑</button><button type="button" class="dmt-btn" data-cs="d" aria-label="Move down" title="Move down (Alt+↓)">↓</button><button type="button" class="dmt-btn" data-cs="r" aria-label="Move right" title="Move right (Alt+→)">→</button><button type="button" class="dmt-btn" data-cs="tu" aria-label="Tilt back" title="Tilt back">⤒</button><button type="button" class="dmt-btn" data-cs="td" aria-label="Tilt forward" title="Tilt forward">⤓</button><button type="button" class="dmt-btn" data-cs="rl" aria-label="Turn left" title="Turn left">↶</button><button type="button" class="dmt-btn" data-cs="rr" aria-label="Turn right" title="Turn right">↷</button><button type="button" class="dmt-btn" data-cs="fit" aria-label="Fit page in view" title="Fit page">⤢</button></div></div>`
      + `<div class="dmt-pop-row"><div class="dmt-pop-lbl"><span>HUD Opacity (α)</span><b id="dmt-pop-op-v">90%</b></div><input type="range" id="dmt-pop-op" data-cam="hudOpacity" min="0.65" max="0.98" step="0.02" value="0.9" aria-label="HUD opacity"></div>`
      + `<div class="dmt-pop-chks"><label data-only3d><input type="checkbox" data-cam-chk="showGhosts"> Ghosts</label><label data-only3d><input type="checkbox" data-cam-chk="showLanes"> Lanes</label><label><input type="checkbox" data-cam-chk="showOutlines"> Rings</label><label data-only3d><input type="checkbox" data-cam-chk="showExcerpts"> Excerpts</label><label data-only3d><input type="checkbox" data-cam-chk="solo"> Solo</label><label><input type="checkbox" data-cam-chk="showWcs"> WCs</label><label><input type="checkbox" data-cam-chk="showHeat"> Heat</label></div>`
      + `</div>`
      + `<svg class="dmt-lanes" id="dmt-lanes" aria-hidden="true"><g id="dmt-topo"></g><g id="dmt-ghosts"></g></svg>`
      + `<div class="dmt-wcs" id="dmt-wcs"></div><div class="dmt-wcs" id="dmt-heat" aria-hidden="true"></div><div class="dmt-pulses" id="dmt-pulses"></div><div class="dmt-pkts" id="dmt-pkts"></div>`
      + `<aside class="dmt-server" id="dmt-server" aria-label="3D Server Routes"></aside>`
      + `<section class="dmt-tl-wrap" id="dmt-tl-wrap" aria-label="Traffic Inspector &amp; Timeline"><div class="dmt-tray" id="dmt-tray"></div><div class="dmt-tl-deck" id="dmt-tl-deck"><div class="dmt-tl-rail" aria-hidden="true"></div><div class="dmt-tl-nav dmt-tl-nav-l"><button type="button" class="dmt-tl-btn" id="dmt-tl-prev" aria-label="Previous message" title="Previous message ( [ )">◀</button></div><div class="dmt-tl-track" id="dmt-tl-track" role="listbox" aria-label="Captured messages timeline"></div><div class="dmt-tl-nav dmt-tl-nav-r"><button type="button" class="dmt-tl-btn" id="dmt-tl-next" aria-label="Next message" title="Next message ( ] )">▶</button><span class="dmt-tl-stat" id="dmt-tl-stat">0</span></div><button type="button" class="dmt-tl-btn dmt-tl-live hid" id="dmt-tl-last" title="Jump to latest">Live ⏭</button></div></section>`
      + `<div class="dmt-dock" id="dmt-dock"><button type="button" class="dmt-fab" id="dmt-fab-3d" aria-label="Toggle 3D X-Ray" aria-pressed="false" title="Enter 3D stage (Alt+Shift+3)">◫ 3D</button><button type="button" class="dmt-fab" id="dmt-fab" aria-label="Toggle dmax DevTools" aria-expanded="false">⚡ <span class="dmt-pill-cnt" id="dmt-cnt">0</span><span class="dmt-pill-sep">·</span><span class="dmt-pill-wire" id="dmt-pill-wire">0 B</span><span class="dmt-pill-sse hid" id="dmt-pill-sse"></span><span class="dmt-pill-err hid" id="dmt-pill-err"></span><span class="dmt-lag hid" id="dmt-pill-lag"></span></button><button type="button" class="dmt-fab dmt-fab-close" id="dmt-fab-close" aria-label="Hide dmax DevTools" title="Hide DevTools">×</button></div>`
      + `<section class="dmt-drawer" id="dmt-drawer" aria-label="dmax DevTools"><header class="dmt-head"><div class="dmt-head-l"><span class="dmt-status-dot" id="dmt-status-dot"></span><span class="dmt-status" id="dmt-status">Live · 0</span><button type="button" class="dmt-hold-pill hid" id="dmt-live-pill" title="Resume live traffic tail"></button></div><div class="dmt-hbtns"><button type="button" class="dmt-ibtn" id="dmt-pause-btn" aria-label="Pause traffic capture" aria-pressed="false" title="Pause">⏸</button><button type="button" class="dmt-ibtn" id="dmt-clear-btn" aria-label="Clear" title="Clear">⌫</button><button type="button" class="dmt-ibtn" id="dmt-3d-btn" aria-label="Toggle 3D X-Ray" aria-pressed="false" title="3D stage (Alt+Shift+3)">◫</button><button type="button" class="dmt-ibtn" id="dmt-cfg-btn" popovertarget="dmt-popover" aria-label="Settings" aria-expanded="false" title="Settings">⚙</button><button type="button" class="dmt-ibtn" id="dmt-popout-btn" aria-label="Pop out DevTools drawer" aria-pressed="false" title="Pop out drawer into its own window">↗</button><button type="button" class="dmt-ibtn" id="dmt-close-btn" aria-label="Close" title="Minimize (Esc)">×</button></div></header><div class="dmt-metrics" id="dmt-metrics"><span id="dmt-m-wire">0 B</span><b id="dmt-m-morph">0m</b><span class="dmt-lag hid" id="dmt-m-lag"></span></div><div class="dmt-bar"><div class="dmt-tabs" role="tablist" aria-label="DevTools views"><button type="button" role="tab" aria-selected="true" tabindex="0" class="dmt-tab on" data-tab="traffic">Traffic 0</button><button type="button" role="tab" aria-selected="false" tabindex="-1" class="dmt-tab" data-tab="signals">Signals 0</button><button type="button" role="tab" aria-selected="false" tabindex="-1" class="dmt-tab" data-tab="wc">WC 0</button><button type="button" role="tab" aria-selected="false" tabindex="-1" class="dmt-tab" data-tab="attrs">Attrs 0</button></div><input type="search" class="dmt-search" id="dmt-search" placeholder="Filter…" aria-label="Filter devtools"><div class="dmt-chips" id="dmt-chips"></div></div><div class="dmt-body" id="dmt-body" role="tabpanel"></div></section>`

    if (!supports3d) { $('dmt-fab-3d')?.classList.add('hid'); $('dmt-3d-btn')?.classList.add('hid') }

    stageEl = doc.createElement('dm-tools-stage'); stageEl.setAttribute('aria-hidden', 'true'); stageEl.append(doc.createElement('i'))
    doc.documentElement.append(stageEl, hostEl)
    svgLanes = $('dmt-lanes'); topoGroup = $('dmt-topo'); ghostGroup = $('dmt-ghosts')
    wcLayer = $('dmt-wcs'); heatLayer = $('dmt-heat'); pktLayer = $('dmt-pkts'); pulseLayer = $('dmt-pulses')
    serverPlane = $('dmt-server'); tlWrap = $('dmt-tl-wrap'); tlDeck = $('dmt-tl-deck')
    tlTrack = $('dmt-tl-track'); tlTray = $('dmt-tray'); popoverEl = $('dmt-popover')

    const on = (id, fn, ev = 'click') => $(id)?.addEventListener(ev, fn)
    if (hasPopover) {
      popoverEl.addEventListener('toggle', (e) => { state.cfgOpen = e.newState === 'open'; renderPopover(); syncCfgBtns() })
    } else {
      const toggleCfg = (e) => { e.stopPropagation(); setCfgOpen(!state.cfgOpen) }
      on('dmt-tb-cfg', toggleCfg); on('dmt-cfg-btn', toggleCfg); on('dmt-pop-close', () => setCfgOpen(false))
    }

    const setSlowMo = (val) => {
      const prev = Math.max(0.05, state.view.slowMo), next = clamp(+val, 0.05, 1.2), now = nowMs(), ratio = next / prev
      state.view.slowMo = next
      for (const p of activePackets) {
        if (p.frozen) continue
        if (p.anim) { p.anim.playbackRate = ratio; if (p.laneAnim) p.laneAnim.playbackRate = ratio }
        if (now < p.t0) {
          p.t0 = now + Math.round((p.t0 - now) / ratio)
          p.dur = Math.max(260, Math.round(p.dur / ratio))
        } else {
          const u = clamp((now - p.t0) / p.dur, 0, 0.99)
          p.dur = Math.max(260, Math.round(p.dur / ratio)); p.t0 = now - u * p.dur
        }
      }
      if (lastOutArriveAt > now) lastOutArriveAt = now + Math.round((lastOutArriveAt - now) / ratio)
      if (lastInLaunchAt > now) lastInLaunchAt = now + Math.round((lastInLaunchAt - now) / ratio)
      renderTopBar()
    }

    const syncSearch = (val, jump = false) => {
      state.search = val
      for (const id of ['dmt-top-search', 'dmt-search']) { const el = $(id); if (el && el.value !== val) el.value = val }
      renderTopBar(); renderServerRoutes(); renderTimeline(false)
      if (jump && val.trim()) { const hit = state.events.find((e) => matchesEv(e, true)); if (hit) tlTrack?.querySelector(`[data-tl-id="${hit.id}"]`)?.scrollIntoView?.(scrollOpt()) }
      if (state.open) renderTabBody()
      else applySearchHighlight()
    }

    on('dmt-fab', () => api.toggle($('dmt-fab'))); on('dmt-fab-3d', () => api.toggle3d()); on('dmt-fab-close', () => api.hide())
    on('dmt-tb-close', () => api.hide())
    on('dmt-tb-srv', () => { state.showRoutes = !state.showRoutes; scheduleRender() })
    on('dmt-tb-net', () => { state.view.net = NET_KEYS[(NET_KEYS.indexOf(state.view.net) + 1) % NET_KEYS.length]; scheduleRender() })
    on('dmt-tb-spd', () => { const i = SPEED_STEPS.findIndex((s) => s > state.view.slowMo + 0.001); setSlowMo(SPEED_STEPS[i >= 0 ? i : 0]); scheduleRender() })
    on('dmt-tb-live', () => { setSlowMo(1); scheduleRender() })
    on('dmt-tb-pause', () => api.pause(!state.paused)); on('dmt-pause-btn', () => api.pause(!state.paused))
    on('dmt-tb-clear', () => api.clear()); on('dmt-clear-btn', () => api.clear())
    on('dmt-tb-reset', resetCam)
    gripEl = $('dmt-grip'); on('dmt-grip', onGripDown, 'pointerdown'); on('dmt-grip', onGripMove, 'pointermove'); on('dmt-grip', onGripUp, 'pointerup'); on('dmt-grip', onGripUp, 'pointercancel')
    on('dmt-grip', onGripKey, 'keydown'); on('dmt-grip', () => { state.view.vw = state.view.vh = 0; fitView() }, 'dblclick')
    on('dmt-tb-3d', () => api.toggle3d()); on('dmt-3d-btn', () => api.toggle3d())
    on('dmt-popout-btn', togglePopout)
    on('dmt-tb-tools', () => api.toggle($('dmt-tb-tools'))); on('dmt-close-btn', () => api.close())
    on('dmt-top-search', (e) => syncSearch(e.target.value, true), 'input')
    on('dmt-search', (e) => syncSearch(e.target.value, false), 'input')
    on('dmt-tl-prev', () => scrubStep('prev')); on('dmt-tl-next', () => scrubStep('next')); on('dmt-tl-last', () => scrubStep('last'))
    on('dmt-live-pill', () => { state.selectedId = 0; trafficPinnedEnd = true; renderTabBody(null, true) })

    const tabsEl = shadow.querySelector('.dmt-tabs')
    tabsEl.addEventListener('keydown', (e) => {
      const tabs = [...tabsEl.querySelectorAll('.dmt-tab')], i = tabs.indexOf(e.target)
      if (i < 0) return
      const next = e.key === 'ArrowRight' ? (i + 1) % tabs.length : e.key === 'ArrowLeft' ? (i - 1 + tabs.length) % tabs.length : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : -1
      if (next < 0) return
      e.preventDefault(); state.tab = tabs[next].dataset.tab; renderUI(); tabs[next].focus()
    })
    tlTrack.addEventListener('keydown', (e) => {
      const map = { ArrowLeft: 'prev', ArrowRight: 'next', Home: 'first', End: 'end' }
      if (map[e.key]) { e.preventDefault(); scrubStep(map[e.key], true) }
    })
    const hz = $('dmt-horizon')
    hz?.addEventListener('wheel', (e) => {
      if (hz.scrollWidth <= hz.clientWidth || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
      e.preventDefault(); e.stopPropagation(); hz.scrollLeft += e.deltaY
    }, { passive: false })
    tlDeck.addEventListener('wheel', (e) => {
      if (!e.target.closest?.('.dmt-tl-slot,.dmt-tl-rail,.dmt-tl-nav')) return
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      if (!delta) return
      e.preventDefault(); e.stopPropagation(); tlTrack.scrollLeft += delta
      tlPinnedEnd = delta >= 0 && (tlTrack.scrollLeft + tlTrack.clientWidth >= tlTrack.scrollWidth - 20)
      updateTlLiveBtn()
    }, { passive: false })
    const onTlEnter = () => { clearTimeout(tlLeaveTimer); tlLeaveTimer = 0; if (!tlHover) { tlHover = true; updateTlLiveBtn() } }
    tlDeck.addEventListener('pointerenter', onTlEnter)
    tlDeck.addEventListener('pointermove', onTlEnter, { passive: true })
    tlDeck.addEventListener('pointerleave', () => {
      clearTimeout(tlLeaveTimer)
      tlLeaveTimer = setTimeout(() => { tlLeaveTimer = 0; if (tlDeck?.matches?.(':hover')) return; tlHover = false; if (alive && state.mode3d && !state.scrubId && tlPinnedEnd) renderTimeline(false); else updateTlLiveBtn() }, 220)
    })
    tlTrack.addEventListener('scroll', () => { tlPinnedEnd = tlTrack.scrollLeft + tlTrack.clientWidth >= tlTrack.scrollWidth - 20; updateTlLiveBtn() })
    bindTrafficBody($('dmt-body'))

    let srvDrag = null
    serverPlane.addEventListener('pointerdown', (e) => {
      if (!e.target.closest?.('[data-srv-drag]')) return
      e.preventDefault(); e.stopPropagation(); state.userInteracted3d = true
      const r = serverPlane.getBoundingClientRect()
      srvDrag = { dx: e.clientX - r.left, dy: e.clientY - r.top }
      doc.documentElement.classList.add('dm-tools-orbiting'); renderTopBar()
    })
    onSrvMove = (e) => { if (!srvDrag || !serverPlane) return; state.srvPos = { x: e.clientX - srvDrag.dx, y: e.clientY - srvDrag.dy }; apply3dVars() }
    onSrvUp = () => { if (!srvDrag) return; srvDrag = null; doc.documentElement.classList.remove('dm-tools-orbiting') }
    win.addEventListener('pointermove', onSrvMove); win.addEventListener('pointerup', onSrvUp)

    shadow.addEventListener('click', onUiClick)
    shadow.addEventListener('input', onUiInput)
    shadow.addEventListener('change', onUiChange)

    scheduleRender(); ensureRaf()
  }

  const onKey = (e) => {
    const activeEl = e.composedPath?.()[0] || frameDoc?.activeElement || popWin?.document?.activeElement || shadow?.activeElement || doc.activeElement
    const inField = !!(activeEl && (/^(INPUT|TEXTAREA|SELECT)$/.test(activeEl.tagName || '') || activeEl.isContentEditable))
    const isD = e.code === 'KeyD' || e.key === 'D' || e.key === 'd'
    const is3 = e.code === 'Digit3' || e.key === '3' || e.key === '#'
    if (e.altKey && e.shiftKey && isD) { e.preventDefault(); api.toggle() }
    else if (e.altKey && e.shiftKey && is3) { e.preventDefault(); api.toggle3d() }
    else if (state.mode3d && e.altKey && /^(ArrowLeft|ArrowRight|ArrowUp|ArrowDown)$/.test(e.key)) {
      e.preventDefault(); camStep(e.key[5].toLowerCase()) // ArrowLeft -> l, ArrowRight -> r, ArrowUp -> u, ArrowDown -> d
    } else if (state.mode3d && e.altKey && (e.key === '=' || e.key === '+' || e.key === '-')) {
      e.preventDefault(); camStep(e.key === '-' ? 'out' : 'in')
    } else if (state.mode3d && (e.key === '[' || e.key === ']') && !inField && !e.ctrlKey && !e.metaKey && !e.altKey) {
      e.preventDefault(); scrubStep(e.key === '[' ? 'prev' : 'next')
    } else if (e.key === 'Escape') {
      if (e.defaultPrevented || e._dmHandled || doc.querySelector('dialog:modal,[popover]:popover-open') || [...doc.querySelectorAll('dm-style-panel,mx-style-panel')].some((p) => p.shadowRoot?.querySelector('details.drawer[open]'))) return
      if (state.cfgOpen) { if (!hasPopover) setCfgOpen(false) }
      else if (frozenPkt) toggleFreezePacket(frozenPkt, false)
      else if (state.scrubId) selectTimelineEv(0, false)
      else if (state.open) api.close()
      else if (state.mode3d) api.set3d(false)
    }
  }

  let camDrag = null, gripDrag = null
  const isVoidTarget = (t) => t === doc.documentElement
  const onOrbitDown = (e) => {
    if (!state.mode3d || (!isVoidTarget(e.target) && !e.altKey)) return
    e.preventDefault(); state.userInteracted3d = true
    doc.documentElement.classList.add('dm-tools-orbiting'); win.getSelection?.()?.removeAllRanges?.()
    camDrag = { pan: e.shiftKey || e.button === 1 || e.button === 2, x: e.clientX, y: e.clientY, ry: state.view.ry, rx: state.view.rx, tx: state.view.tx, ty: state.view.ty }
  }
  const onOrbitMove = (e) => {
    if (!camDrag) return
    const v = state.view, dx = e.clientX - camDrag.x, dy = e.clientY - camDrag.y, W = win.innerWidth || 1280, H = win.innerHeight || 800
    if (camDrag.pan) { v.tx = clamp(camDrag.tx + dx, -W, W); v.ty = clamp(camDrag.ty + dy, -H, H) }
    else { v.ry = clamp(Math.round(camDrag.ry + dx * 0.25), -68, 68); v.rx = clamp(Math.round(camDrag.rx - dy * 0.22), -32, 60) }
    moveCam()
  }
  const onOrbitUp = () => { if (!camDrag) return; camDrag = null; doc.documentElement.classList.remove('dm-tools-orbiting'); scheduleRender() }
  const onVoidWheel = (e) => {
    if (!state.mode3d || (!isVoidTarget(e.target) && !e.altKey)) return
    e.preventDefault(); camStep(e.deltaY > 0 ? 'out' : 'in')
  }
  const resetCam = () => { state.view.vw = state.view.vh = 0; state.srvPos = null; state.showRoutes = true; fitView(defaultCam()) }
  const onVoidDblClick = (e) => { if (state.mode3d && isVoidTarget(e.target)) resetCam() }
  const onVoidCtx = (e) => { if (state.mode3d && isVoidTarget(e.target)) e.preventDefault() }
  // Not user-select on <html>: an inherited property there restyles every element at each drag start and end (40-50 ms on 10k elements).
  const onSelectStart = (e) => { if (camDrag || gripDrag) e.preventDefault() }
  // The plane follows the window until the grip sizes it.
  const onResize = () => { if (state.mode3d) { state.needFit ||= !state.view.vw; scheduleRender() } else if (state.cfgOpen) renderPopover() }
  const onGripDown = (e) => {
    e.preventDefault(); const [w, h] = planeSize(); gripDrag = { x: e.clientX, y: e.clientY, w, h }
    doc.documentElement.classList.add('dm-tools-orbiting')
    try { gripEl.setPointerCapture(e.pointerId) } catch { } // keeps the moves when the pointer leaves the small grip; absent for synthetic pointers
  }
  const onGripMove = (e) => {
    if (!gripDrag) return
    // A screen pixel is about 1/scale plane pixels (the turn is ignored).
    resizePlane(Math.round(gripDrag.w + (e.clientX - gripDrag.x) / state.view.scale), Math.round(gripDrag.h + (e.clientY - gripDrag.y) / state.view.scale))
    gripEl.dataset.size = `${state.view.vw}×${state.view.vh}`
  }
  // shortcut: the body takes the size, but the page's vh/vw units and media queries still follow the window; an iframe would be needed for that.
  const resizePlane = (w, h) => {
    const v = state.view, tl0 = projectPlane(v)?.[0]
    v.vw = clamp(w, 320, 3840); v.vh = clamp(h, 240, 2160)
    const tl1 = projectPlane(v)?.[0] // the origin is the plane's centre: keep the top-left corner where it was on screen
    if (tl0 && tl1) { v.tx = Math.round(v.tx + tl0[0] - tl1[0]); v.ty = Math.round(v.ty + tl0[1] - tl1[1]) }
    moveCam()
  }
  const onGripUp = () => { if (!gripDrag) return; gripDrag = null; delete gripEl.dataset.size; doc.documentElement.classList.remove('dm-tools-orbiting'); scheduleRender() }
  const onGripKey = (e) => {
    const k = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, -40], ArrowDown: [0, 40] }[e.key]
    if (!k) return
    e.preventDefault(); const [w, h] = planeSize(); resizePlane(w + k[0], h + k[1]); announce(`Page ${state.view.vw} by ${state.view.vh}`)
  }

  const boot = () => {
    installDmaxHooks()
    if (!origHandles.applyEls) win.addEventListener('load', installDmaxHooks, { once: true })
    for (const ev of ['pointerdown', 'submit', 'input', 'change']) doc.addEventListener(ev, trackUserEl, true)
    doc.addEventListener('pointerdown', onOrbitDown); win.addEventListener('pointermove', onOrbitMove); win.addEventListener('pointerup', onOrbitUp); win.addEventListener('pointercancel', onOrbitUp)
    win.addEventListener('resize', onResize); doc.addEventListener('wheel', onVoidWheel, { passive: false })
    doc.addEventListener('dblclick', onVoidDblClick); doc.addEventListener('contextmenu', onVoidCtx); doc.addEventListener('keydown', onKey); doc.addEventListener('selectstart', onSelectStart)
    if (typeof PerformanceObserver === 'function') {
      const supported = PerformanceObserver.supportedEntryTypes || null
      const addObs = (type, onEntries) => {
        if (supported && !supported.includes(type)) return
        try { const o = new PerformanceObserver((list) => onEntries(list.getEntries())); o.observe({ type, buffered: true }); perfObs.push(o) } catch (_) {}
      }
      addObs('long-animation-frame', (entries) => {
        let worst = 0, worstBlk = 0, topScript = null
        for (const e of entries) if (e.duration > worst) {
          worst = e.duration; worstBlk = e.blockingDuration || 0
          topScript = (e.scripts || []).reduce((best, s) => (!best || s.duration > best.duration) ? s : best, null)
        }
        if (worst >= 50) {
          const src = topScript?.sourceURL ? topScript.sourceURL.split('/').pop().split('?')[0] : ''
          state.lastLoaf = { ms: Math.round(worst), blockingMs: Math.round(worstBlk), src: src ? `${src} ${Math.round(topScript.duration)}ms` : '' }
          state.fpsLive = Math.max(1, Math.round(1000 / worst))
          if (state.mode3d) state.fps3d = state.fpsLive; else state.fpsBase = state.fpsLive
          updateFpsBadge()
        }
      })
      addObs('container', (entries) => {
        const last = entries[entries.length - 1]
        if (last) { state.lastContainerPaint = { id: last.identifier || 'region', ms: Math.round(last.startTime || last.renderTime || 0) }; updateFpsBadge() }
      })
      addObs('interaction-contentful-paint', (entries) => {
        const last = entries[entries.length - 1]
        if (last) { state.lastIcp = { ms: Math.round(last.renderTime || last.startTime || 0) }; updateFpsBadge() }
      })
      addObs('event', (entries) => {
        for (const e of entries) {
          if (!e.interactionId || e.duration < 40) continue
          const ms = Math.round(e.duration)
          if (!state.worstInp || ms > state.worstInp.ms) {
            const t = e.target, tag = t?.tagName ? t.tagName.toLowerCase() + (t.id ? '#' + t.id : '') : ''
            state.worstInp = { ms, name: e.name || 'input', target: tag }
            updateFpsBadge()
          }
        }
      })
      addObs('layout-shift', (entries) => {
        let bumped = false
        for (const e of entries) {
          if (e.hadRecentInput || !(e.value > 0)) continue
          state.clsScore += e.value; state.clsCount++; bumped = true
          if (state.mode3d && e.sources?.[0]?.node?.nodeType === 1) pulseTarget(e.sources[0].node, KIND_META.error.color)
        }
        if (bumped) updateFpsBadge()
      })
    }
    try {
      const mctx = doc.modelContext ?? (typeof navigator !== 'undefined' ? navigator.modelContext : null)
      if (typeof mctx?.registerTool === 'function') {
        mctx.registerTool({
          name: 'dmax_devtools_snapshot',
          description: 'Read-only live telemetry snapshot of dmax signals, routes, morphs, no-op patches, Server-Timing, Core Web Vitals (LoAF, INP, CLS), and optional motion/UX audits.',
          inputSchema: { type: 'object', properties: { limit: { type: 'number' }, motion: { type: 'boolean' }, ux: { type: 'boolean' } } },
          execute: (args) => api.snapshot(args || {})
        })
      }
    } catch (_) {}
    mount()
  }

  installFetchHook(); installDmaxHooks()

  const api = globalThis.dmTools = {
    show() { state.visible = true; if (hostEl) hostEl.hidden = false; scheduleRender() },
    hide() {
      clearTimeout(trafficLeaveTimer); trafficLeaveTimer = 0; trafficHover = false
      if (state.mode3d) api.set3d(false)
      if (popWin) dockPopout(false)
      state.open = false; setCfgOpen(false); state.visible = false
      if (hostEl) hostEl.hidden = true
      renderUI()
    },
    toggleVisible() { state.visible ? api.hide() : api.show() },
    // from: the element that opened the drawer; it grows out of it (the dock's ⚡ by default).
    open(from) { state.visible = true; if (hostEl) hostEl.hidden = false; state.open = true; openFrom = from || null; scheduleRender() },
    close() { clearTimeout(trafficLeaveTimer); trafficLeaveTimer = 0; trafficHover = false; if (popWin) { dockPopout(false); return } state.open = false; setCfgOpen(false); scheduleRender() },
    toggle(from) { if (popWin) { dockPopout(false); return } state.visible = true; if (hostEl) hostEl.hidden = false; state.open = !state.open; if (!state.open) setCfgOpen(false); else openFrom = from || null; scheduleRender() },
    popout: togglePopout,
    set3d(on) {
      if (on && !supports3d) return
      if (on) { state.visible = true; if (hostEl) hostEl.hidden = false }
      const prev3d = state.mode3d
      state.mode3d = !!on; setCfgOpen(false); clearTimeout(hintTimer); hintTimer = 0
      if (state.mode3d) {
        if (!prev3d) savedScroll = { x: win.scrollX || 0, y: win.scrollY || 0 }
        state.open = false; state.needFit = true; if (win.scrollX || win.scrollY) win.scrollTo?.(0, 0); doc.documentElement.scrollLeft = doc.documentElement.scrollTop = 0
        if (!state.userInteracted3d && !hintDismissed) hintTimer = setTimeout(() => { hintDismissed = true; hintTimer = 0; renderHintToast() }, 6000)
        ensureRaf()
        if (!prev3d && (savedScroll.x || savedScroll.y)) queueMicrotask(() => { if (state.mode3d && doc.body) { doc.body.scrollLeft = savedScroll.x; doc.body.scrollTop = savedScroll.y } })
      } else {
        const rx = prev3d && doc.body ? doc.body.scrollLeft : savedScroll.x, ry = prev3d && doc.body ? doc.body.scrollTop : savedScroll.y
        clearTimeout(tlLeaveTimer); tlLeaveTimer = 0; tlHover = false
        state.scrubId = 0; clearStageObjects(true); clearPops(); clearRings()
        if (prev3d && (rx || ry)) queueMicrotask(() => win.scrollTo?.(rx, ry))
      }
      scheduleRender()
    },
    toggle3d() { api.set3d(!state.mode3d) },
    setView(patch) {
      Object.assign(state.view, patch || {})
      if (patch && ('tx' in patch || 'ty' in patch || 'scale' in patch)) state.needFit = false // a position the caller set wins over the fit
      scheduleRender()
    },
    setFilter(patch) {
      if (!patch) return
      if ('kind' in patch) state.filterKind = patch.kind || 'all'
      if ('endpoint' in patch) state.filterEndpoint = patch.endpoint || ''
      if ('query' in patch) state.search = patch.query || ''
      scheduleRender()
    },
    pause(on = !state.paused) { state.paused = !!on; scheduleRender() },
    clear() {
      clearStageObjects(true)
      state.events.length = 0; state.routes.clear(); state.heat.clear()
      tlSlotMap.clear(); evRowMap.clear(); routeAnchorCache.clear(); sigTargetCache.clear(); topoKey = routesStructKey = tlRenderMetaKey = chipsKey = lastTrafficKey = lastTlFilterKey = ''
      lastTrafficEvId = lastTlEvId = burstCount = 0; burstMode = false
      state.wireBytes = state.gzipBytes = state.gzipRawBytes = state.fullPageEstBytes = state.morphCount = state.noopMorphs = 0
      state.morphTimes.length = 0; state.selectedId = state.scrubId = 0
      state.filterEndpoint = ''; state.filterKind = 'all'; state.lastNetCmp = null; trafficPinnedEnd = tlPinnedEnd = true
      state.lastLoaf = state.lastContainerPaint = state.lastIcp = state.worstInp = null; state.clsScore = state.clsCount = 0
      clearPops(); clearRings(); scheduleRender()
    },
    replay, highlight: pulseTarget,
    slowTransitions(rate = 0.25) {
      const r = clamp(+rate || 0.25, 0.05, 4); let n = 0
      for (const a of (doc.getAnimations?.() || [])) if (a.effect?.pseudoElement?.startsWith('::view-transition')) { try { a.playbackRate = r; n++ } catch (_) {} }
      return n
    },
    auditMotion(root = doc.body, opts = {}) {
      const parseMs = (s) => !s ? [] : String(s).split(',').map((t) => { const v = parseFloat(t); return Number.isFinite(v) ? (/ms\s*$/i.test(t) ? v : v * 1000) : 0 })
      const splitFns = (s) => {
        if (!s) return []
        const out = []; let cur = '', d = 0
        for (let i = 0; i < s.length; i++) { const c = s[i]; if (c === '(') d++; else if (c === ')') d--; if (c === ',' && d === 0) { out.push(cur.trim().toLowerCase()); cur = '' } else cur += c }
        if (cur.trim()) out.push(cur.trim().toLowerCase())
        return out
      }
      const isEaseIn = (fn) => fn === 'ease-in' || (!!fn && ((m) => !!m && +m[1] >= 0.4 && +m[2] <= 0.05 && +m[4] <= 0.95)(/^cubic-bezier\(\s*([\d.-]+)\s*,\s*([\d.-]+)\s*,\s*([\d.-]+)\s*,\s*([\d.-]+)\s*\)$/.exec(fn)))
      const maxEls = clamp(+opts?.maxEls || 400, 10, 2000), maxIssues = clamp(+opts?.maxIssues || 50, 1, 200)
      let stillMot = prefersReduced()
      try { if (!stillMot && win.getComputedStyle?.(doc.documentElement)?.getPropertyValue('--motion-scale')?.trim() === '0') stillMot = true } catch (_) {}
      const issues = [], byRule = {}; let checked = 0
      const elSel = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.classList?.[0] ? '.' + el.classList[0] : '')
      const add = (rule, severity, el, prop, durMs, timing, detail) => {
        byRule[rule] = (byRule[rule] || 0) + 1
        if (issues.length < maxIssues) issues.push({ rule, severity, selector: elSel(el), prop, durMs: Math.round(durMs), timing, detail })
      }
      const walk = (el) => {
        if (!el || el.nodeType !== 1 || checked >= maxEls || MOT_SKIP.has(el.tagName)) return
        checked++
        let cs
        try { cs = win.getComputedStyle?.(el) } catch (_) { cs = null }
        if (cs) {
          let props = cs.transitionProperty ? cs.transitionProperty.split(',').map((s) => s.trim().toLowerCase()) : []
          let durs = parseMs(cs.transitionDuration), fns = splitFns(cs.transitionTimingFunction), dels = parseMs(cs.transitionDelay)
          if (!props.length && cs.transition && cs.transition !== 'none') {
            for (const part of splitFns(cs.transition)) {
              const toks = part.match(/(?:cubic-bezier|linear|steps)\([^)]*\)|\S+/g) || []
              const tDurs = toks.filter((t) => /^[\d.]+m?s$/i.test(t))
              const tFn = toks.find((t) => /^(?:ease|linear|cubic-bezier|steps)/i.test(t)) || 'ease'
              const tProp = toks.find((t) => !tDurs.includes(t) && t !== tFn && !/^(?:allow-discrete|normal)$/i.test(t)) || 'all'
              props.push(tProp.toLowerCase()); durs.push(parseMs(tDurs[0] || '0ms')[0] || 0); dels.push(parseMs(tDurs[1] || '0ms')[0] || 0); fns.push(tFn.toLowerCase())
            }
          }
          const role = (el.getAttribute?.('role') || '').toLowerCase(), isInter = MOT_INTER.has(el.tagName) || /^(?:button|tab|menuitem|switch|checkbox)$/.test(role), allowKw = cs.interpolateSize === 'allow-keywords'
          for (let i = 0; i < props.length; i++) {
            const p = props[i], dur = durs.length ? durs[i % durs.length] : 0, del = dels.length ? dels[i % dels.length] : 0, fn = fns.length ? fns[i % fns.length] : ''
            if (!p || p === 'none' || dur <= 0) continue
            if (p === 'all') add('transition-all', 'warn', el, p, dur, fn, 'Avoid transition: all; list compositor properties explicitly')
            else if (MOT_LAYOUT.has(p) && !(allowKw && (p === 'height' || p === 'block-size')) && !(el.tagName === 'DETAILS' && p === 'height')) add('layout-transition', 'high', el, p, dur, fn, `Layout property "${p}" triggers main-thread reflow per frame`)
            if (isEaseIn(fn)) add('ease-in-entrance', 'warn', el, p, dur, fn, 'ease-in feels sluggish on frame 1; prefer ease-out or a linear() spring')
            if (isInter && dur > 400) add('slow-micro', 'warn', el, p, dur, fn, `Interactive transition (${Math.round(dur)}ms) exceeds 300-400ms UX budget`)
            if (del > 350) add('slow-delay', 'warn', el, p, del, fn, `Transition delay (${Math.round(del)}ms) exceeds 350ms stagger ceiling`)
            if (stillMot && MOT_SPATIAL.has(p)) add('reduced-motion-ignored', 'warn', el, p, dur, fn, `Spatial "${p}" transition active under reduced-motion / --motion-scale: 0`)
          }
          const aNames = (cs.animationName || '').split(',').map((s) => s.trim()), aDurs = parseMs(cs.animationDuration), aDels = parseMs(cs.animationDelay), aFns = splitFns(cs.animationTimingFunction), aIter = (cs.animationIterationCount || '').split(',').map((s) => s.trim().toLowerCase())
          for (let i = 0; i < aNames.length; i++) {
            const an = aNames[i], dur = aDurs.length ? aDurs[i % aDurs.length] : 0, del = aDels.length ? aDels[i % aDels.length] : 0, fn = aFns.length ? aFns[i % aFns.length] : '', it = aIter.length ? aIter[i % aIter.length] : ''
            if (!an || an === 'none' || dur <= 0) continue
            if (isEaseIn(fn)) add('ease-in-entrance', 'warn', el, `animation:${an}`, dur, fn, 'Avoid ease-in animation timing; prefer ease-out or linear() spring')
            if (del > 350) add('slow-delay', 'warn', el, `animation:${an}`, del, fn, `Animation delay (${Math.round(del)}ms) exceeds 350ms stagger ceiling`)
            if (stillMot && it === 'infinite') add('reduced-motion-ignored', 'warn', el, `animation:${an}`, dur, fn, 'Infinite animation still running under reduced-motion / --motion-scale: 0')
          }
        }
        for (let ch = el.firstElementChild; ch && checked < maxEls; ch = ch.nextElementSibling) walk(ch)
      }
      walk(root)
      return { checked, issueCount: Object.values(byRule).reduce((a, b) => a + b, 0), byRule, issues }
    },
    auditUx(root = doc.body, opts = {}) {
      if (!root) return { checked: 0, issueCount: 0, byRule: {}, issues: [] }
      const maxEls = clamp(+opts?.maxEls || 500, 10, 2000), maxIssues = clamp(+opts?.maxIssues || 50, 1, 200)
      const vw = doc.documentElement?.clientWidth || win.innerWidth || 0
      const coarse = !!(win.matchMedia?.('(pointer: coarse)')?.matches), minHit = coarse ? 32 : 24
      const issues = [], byRule = {}; let checked = 0
      const elSel = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : el.classList?.[0] ? '.' + el.classList[0] : '')
      const add = (rule, severity, el, detail) => {
        byRule[rule] = (byRule[rule] || 0) + 1
        if (issues.length < maxIssues) issues.push({ rule, severity, selector: el ? elSel(el) : 'html', detail })
      }
      if (vw > 0 && (doc.documentElement.scrollWidth || 0) > vw + 1) {
        add('horizontal-overflow', 'high', doc.documentElement, `Document overflows viewport by ${Math.round(doc.documentElement.scrollWidth - vw)}px`)
      }
      const skipTags = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'SVG', 'PATH', 'DM-TOOLS-HOST', 'DM-TOOLS-STAGE'])
      const isCtrl = (el) => el.tagName === 'BUTTON' || (el.tagName === 'A' && el.hasAttribute('href')) || (el.tagName === 'INPUT' && el.type !== 'hidden') || el.tagName === 'SELECT'
      const barEls = []
      const walk = (el) => {
        if (!el || el.nodeType !== 1 || checked >= maxEls || skipTags.has(el.tagName)) return
        checked++
        let cs, r
        try { cs = win.getComputedStyle?.(el); r = el.getBoundingClientRect?.() } catch (_) {}
        const vis = !!(r && r.width > 1 && r.height > 1 && cs?.visibility !== 'hidden' && cs?.display !== 'none')
        if (vis) {
          if (el.tagName === 'HEADER' || el.tagName === 'NAV' || el.getAttribute?.('role') === 'toolbar') barEls.push(el)
          if (isCtrl(el)) {
            if (el.tagName === 'BUTTON' || el.tagName === 'A') {
              const nm = (el.textContent || '').trim() || (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.getAttribute('title') || '').trim()
              if (!nm) add('unnamed-interactive', 'high', el, 'Visible interactive control has no accessible name')
            }
            const inProse = el.tagName === 'A' && !el.closest('nav,header,[role="toolbar"]')
            if (!inProse && (r.width < minHit || r.height < minHit)) {
              add('tiny-target', 'warn', el, `Interactive target ${Math.round(r.width)}x${Math.round(r.height)}px below ${minHit}px minimum`)
            }
            if (vw > 0 && (cs?.position === 'fixed' || cs?.position === 'sticky') && (r.left < -1 || r.right > vw + 1)) {
              add('clipped-fixed', 'high', el, `Pinned control clipped outside ${vw}px viewport`)
            }
          }
        }
        for (let ch = el.firstElementChild; ch && checked < maxEls; ch = ch.nextElementSibling) walk(ch)
      }
      walk(root)
      for (const bar of barEls) {
        const ctrls = [...bar.querySelectorAll('button,a[href],input:not([type="hidden"]),select')].filter((el) => {
          if (el.closest('dialog:not([open]),[popover]:not(:popover-open),[hidden]')) return false
          const r = el.getBoundingClientRect?.()
          return r && r.width > 1 && r.height > 1
        })
        for (let i = 0; i < ctrls.length; i++) {
          const a = ctrls[i].getBoundingClientRect()
          for (let j = i + 1; j < ctrls.length; j++) {
            if (ctrls[i].contains(ctrls[j]) || ctrls[j].contains(ctrls[i])) continue
            const b = ctrls[j].getBoundingClientRect()
            if (a.right > b.left + 1.5 && b.right > a.left + 1.5 && a.bottom > b.top + 1.5 && b.bottom > a.top + 1.5) {
              add('sibling-overlap', 'high', ctrls[i], `Overlaps sibling control ${elSel(ctrls[j])} inside ${elSel(bar)}`)
            }
          }
        }
      }
      return { checked, issueCount: Object.values(byRule).reduce((a, b) => a + b, 0), byRule, issues }
    },
    snapshot(opts = {}) {
      const lim = clamp(+(opts?.limit) || 20, 1, 200)
      const sigs = {}; const dm = globalThis.dm
      if (dm && typeof dm === 'object') for (const k of Object.keys(dm)) try { sigs[k] = dm[k] } catch (_) {}
      const topChurn = Array.from(state.heat.values()).sort((a, b) => b.count - a.count).slice(0, 10).map((h) => ({ selector: h.sel, morphs: h.count, noop: h.noop || 0 }))
      const out = {
        wireBytes: state.wireBytes, morphCount: state.morphCount, noopMorphs: state.noopMorphs,
        medianMorphMs: state.morphTimes.length ? +state.morphTimes.toSorted((a, b) => a - b)[Math.floor(state.morphTimes.length / 2)].toFixed(2) : 0,
        vitals: { lastLoaf: state.lastLoaf, worstInp: state.worstInp, cls: +state.clsScore.toFixed(4), clsCount: state.clsCount, lastIcp: state.lastIcp, lastContainerPaint: state.lastContainerPaint },
        routes: Array.from(state.routes.values()).map((r) => ({ endpoint: r.endpoint, count: r.count, bytes: r.bytes, sseOpen: r.sseOpen })),
        topChurn, signals: sigs,
        recentEvents: state.events.slice(0, lim).map((e) => ({ id: e.id, dir: e.dir, kind: e.kind, method: e.method, endpoint: e.endpoint, status: e.status, bytes: e.bytes, morphMs: e.morphMs, ...(e.serverTiming ? { serverTiming: e.serverTiming } : {}), noop: !!e.noop, targets: e.targets || [] }))
      }
      if (opts?.motion) out.motion = api.auditMotion()
      if (opts?.ux) out.ux = api.auditUx()
      return out
    },
    getState: () => ({ ...state, supports3d, drawerMode: popWin ? 'popout' : frameBody ? 'iframe' : 'shadow', popout: !!popWin, config: { ...cfg }, routes: Array.from(state.routes.values()), heatTargets: state.heat.size, activePackets: activePackets.length, frozenPackets: activePackets.filter((p) => p.frozen).length }),
    destroy() {
      alive = false; clearTimeout(hintTimer); hintTimer = 0; clearTimeout(uiTimer); uiTimer = 0; clearTimeout(trafficLeaveTimer); trafficLeaveTimer = 0; clearTimeout(tlLeaveTimer); tlLeaveTimer = 0; trafficHover = tlHover = burstMode = false
      try { (doc.modelContext ?? (typeof navigator !== 'undefined' ? navigator.modelContext : null))?.unregisterTool?.('dmax_devtools_snapshot') } catch (_) {}
      try { win.CSS?.highlights?.delete('dmt-search') } catch (_) {}
      dockPopout(false); teardownBodyFrame()
      for (const o of perfObs) try { o.disconnect() } catch (_) {} perfObs.length = 0
      if (rafId && typeof win.cancelAnimationFrame === 'function') { win.cancelAnimationFrame(rafId); rafId = 0 }
      clearStageObjects(true); clearPops(); clearRings()
      state.mode3d = false; win.cancelAnimationFrame?.(camRaf); clearTimeout(camSettle); camDrag = gripDrag = null; applyCam(); stageEl?.remove(); stageEl = gripEl = null
      doc.documentElement.classList.remove('dm-tools-3d', 'dm-tools-orbiting')
      try { doc.dispatchEvent(new CustomEvent('dm-tools:state', { detail: { visible: false, open: false, mode3d: false, destroyed: true } })) } catch (_) {}
      for (const ev of ['pointerdown', 'submit', 'input', 'change']) doc.removeEventListener(ev, trackUserEl, true)
      doc.removeEventListener('pointerdown', onOrbitDown); win.removeEventListener('pointermove', onOrbitMove); win.removeEventListener('pointerup', onOrbitUp); win.removeEventListener('pointercancel', onOrbitUp)
      win.removeEventListener('resize', onResize)
      if (onSrvMove) win.removeEventListener('pointermove', onSrvMove)
      if (onSrvUp) win.removeEventListener('pointerup', onSrvUp)
      doc.removeEventListener('wheel', onVoidWheel); doc.removeEventListener('dblclick', onVoidDblClick); doc.removeEventListener('contextmenu', onVoidCtx); doc.removeEventListener('keydown', onKey); doc.removeEventListener('selectstart', onSelectStart)
      hostEl?.remove(); hostEl = shadow = null; doc.getElementById('dm-tools-stage-css')?.remove()
      if (origHandles.applyEls && globalThis.applyDmaxPatchElements === origHandles.wrappedEls) globalThis.applyDmaxPatchElements = origHandles.applyEls
      if (origHandles.applySigs && globalThis.applyDmaxPatchSigs === origHandles.wrappedSigs) globalThis.applyDmaxPatchSigs = origHandles.applySigs
      if (origHandles.fetchDesc) Object.defineProperty(win, 'fetch', origHandles.fetchDesc)
      else if (origHandles.innerFetch) win.fetch = origHandles.innerFetch
      delete globalThis.dmTools
    }
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot, { once: true })
  else boot()
})()
