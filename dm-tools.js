// @js-check
// dm-tools.js — Universal zero-dependency dmax DevTools + 3D X-Ray Traffic Visualizer
(() => {
  if (globalThis.dmTools || typeof document === 'undefined') return

  const doc = document, win = window
  const clamp = (n, lo, hi) => n < lo ? lo : n > hi ? hi : n
  const camel = (s) => String(s || '').replace(/-([a-z])/g, (_, c) => c.toUpperCase())
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';')
  const fmtB = (n) => n < 1024 ? `${n} B` : n < 1048576 ? `${(n / 1024).toFixed(1)} KB` : `${(n / 1048576).toFixed(2)} MB`
  const clip = (s, n = 54) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t }
  const utf8Len = (s) => typeof TextEncoder === 'function' ? new TextEncoder().encode(String(s || '')).length : String(s || '').length
  const nowMs = () => typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now()

  const KIND_META = {
    get:    { label: 'GET',    color: 'oklch(74% 0.16 210)', soft: 'oklch(24% 0.06 210)' },
    write:  { label: 'WRITE',  color: 'oklch(75% 0.18 45)',  soft: 'oklch(25% 0.06 45)'  },
    sse:    { label: 'SSE',    color: 'oklch(72% 0.21 305)', soft: 'oklch(24% 0.07 305)' },
    morph:  { label: 'MORPH',  color: 'oklch(72% 0.17 252)', soft: 'oklch(24% 0.06 252)' },
    signal: { label: 'SIGNAL', color: 'oklch(75% 0.17 158)', soft: 'oklch(24% 0.06 158)' }
  }
  const ROUTE_HUES = [210, 305, 45, 158, 252, 345, 115, 185]
  const SPEED_STEPS = [0.05, 0.1, 0.25, 0.5, 1]

  const normEndpoint = (url) => {
    try {
      const u = new URL(String(url), location.href)
      let p = u.pathname.replace(/^\/[A-Za-z]:/, '')
      p = p.replace(/\/\d+(?=\/|$)/g, '/:id').replace(/\/[0-9a-f]{8,}(?=\/|$)/gi, '/:id')
      return p || '/'
    } catch (_) { return String(url || '/').split('?')[0] || '/' }
  }

  const extractHtmlTargets = (html, selector) => {
    const out = []
    if (selector) out.push(selector)
    const re = /<[a-z][\w-]*[^>]*\sid\s*=\s*(?:"([^"]+)"|'([^']+)')/gi
    let m
    while ((m = re.exec(String(html || ''))) && out.length < 6) {
      const sel = '#' + (m[1] || m[2])
      if (!out.includes(sel)) out.push(sel)
    }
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
          else if (l.startsWith('html ') || l.startsWith('elements ') || l.startsWith('dmElements ')) html += (html ? '\n' : '') + l.slice(l.indexOf(' ') + 1)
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
    if (lines.length) flush()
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
      return { bytes, excerpt: 'FormData(' + parts.slice(0, 4).join(', ') + ')' }
    }
    if (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) {
      const s = body.toString()
      return { bytes: utf8Len(s), excerpt: clip(s, 64) }
    }
    const s = typeof body === 'string' ? body : JSON.stringify(body)
    return { bytes: utf8Len(s), excerpt: clip(s, 64) }
  }

  // Optional async gzip compression ratio estimate (zero-blocking in modern browsers)
  const gzipSize = async (text) => {
    if (typeof CompressionStream !== 'function' || !text) return null
    try {
      const cs = new CompressionStream('gzip'), w = cs.writable.getWriter()
      w.write(new TextEncoder().encode(text)); w.close()
      const buf = await new Response(cs.readable).arrayBuffer()
      return buf.byteLength
    } catch (_) { return null }
  }

  // ---- Core state ----
  const state = {
    open: false,
    mode3d: false,
    paused: false,
    tab: 'traffic', // traffic | signals | wc | attrs | stage
    filterKind: 'all', // all | sse | write | get | morph | signal
    filterEndpoint: '',
    search: '',
    selectedId: 0,
    view: { ry: -32, rx: 7, tx: 13, ty: 0, tz: -40, scale: 0.78, opacity: 0.92, hudOpacity: 0.88, slowMo: 0.25, solo: false, showLanes: true, showOutlines: true, showExcerpts: true, showWcs: false, showHeat: false, showLayers: false },
    events: [],
    routes: new Map(), // endpoint -> { num, endpoint, hue, count, bytes, sseOpen, lastKind, lastAt }
    heat: new Map(), // el -> { count, sel, boxEl }
    morphTimes: [],
    morphCount: 0,
    wireBytes: 0,
    gzipBytes: 0,
    gzipRawBytes: 0,
    fullPageEstBytes: 0,
    fpsBase: 0,
    fps3d: 0,
    fpsLive: 0,
    activeSse: 0
  }

  const CAM_PRESETS = {
    xray: { ry: -32, rx: 7, tx: 13, ty: 0, tz: -40, scale: 0.78, opacity: 0.92 },
    deep: { ry: -46, rx: 14, tx: 17, ty: 2, tz: -110, scale: 0.70, opacity: 0.82 },
    iso:  { ry: -26, rx: 22, tx: 11, ty: 4, tz: -70, scale: 0.74, opacity: 0.88 },
    flip: { ry: 32,  rx: 7, tx: -13, ty: 0, tz: -40, scale: 0.78, opacity: 0.92 },
    flat: { ry: 0,   rx: 0, tx: 0,   ty: 0, tz: 0,   scale: 1,    opacity: 1 }
  }

  let nextEvId = 1, nextRouteNum = 1
  let lastActionEl = null, lastActionAt = 0
  let hostEl = null, shadow = null, svgLanes = null, topoGroup = null, pktLayer = null, pulseLayer = null, wcLayer = null, heatLayer = null, serverPlane = null
  let uiDirty = false, rafId = 0, alive = true, wcOverlayTimer = 0
  const activePackets = [] // { ev, dir, kind, routeEp, targetSel, targetEl, t0, dur, cardEl, pathEl, pulsed, frozen, frozenU }
  const activePulses = []  // { el, boxEl, t0, dur, offscreen }
  const wcOverlays = []    // { el, boxEl }
  const topoLinks = []     // { ep, el, pathEl, dotEl }
  const origHandles = { applyEls: null, applySigs: null, fetchDesc: null, innerFetch: null }

  const trackUserEl = (e) => {
    const t = e.target
    if (!t || (hostEl && (t === hostEl || hostEl.contains(t)))) return
    if (t.nodeType === 1) {
      lastActionEl = t.closest?.('[data-m-get],[data-m-post],[data-m-put],[data-m-patch],[data-m-delete],button,form,input,select,a') || t
      lastActionAt = nowMs()
    }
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

  const matchesFilter = (ev) => {
    if (state.filterKind !== 'all') {
      if (state.filterKind === 'write' && ev.kind !== 'write') return false
      if (state.filterKind === 'sse' && ev.kind !== 'sse') return false
      if (state.filterKind === 'get' && ev.kind !== 'get') return false
      if (state.filterKind === 'morph' && ev.kind !== 'morph' && !ev.targets?.length) return false
      if (state.filterKind === 'signal' && ev.kind !== 'signal' && ev.sseEvent !== 'dm-signals') return false
    }
    if (state.filterEndpoint && ev.endpoint !== state.filterEndpoint) return false
    if (state.search) {
      const q = state.search.toLowerCase()
      const hay = `${ev.method || ''} ${ev.url || ''} ${ev.endpoint || ''} ${ev.excerpt || ''} ${(ev.targets || []).join(' ')} ${ev.payload || ''}`.toLowerCase()
      if (!hay.includes(q)) return false
    }
    return true
  }

  const recordEvent = (ev) => {
    if (state.paused) return null
    ev.id = nextEvId++
    ev.ts = Date.now()
    state.events.unshift(ev)
    if (state.events.length > 140) state.events.length = 140
    const p = ensureRoute(ev.endpoint || '/direct', ev.kind)
    p.bytes += ev.bytes || 0
    if (ev.bytes > 0) {
      state.wireBytes += ev.bytes
      const docLen = Math.max(2048, doc.documentElement?.outerHTML?.length || 8192)
      if (ev.dir === 'in') state.fullPageEstBytes += docLen
      if (ev.payload && ev.payload.length >= 64) {
        const rawLen = ev.bytes
        gzipSize(ev.payload).then((gz) => {
          if (gz != null) { state.gzipBytes += gz; state.gzipRawBytes += rawLen; scheduleRender() }
        })
      }
    }
    if (ev.dir === 'in' && ev.targets?.length) {
      state.morphCount += ev.targets.length
      const resolved = ev.targets.map((sel) => { try { return [sel, doc.querySelector(sel)] } catch (_) { return [sel, null] } }).filter(([, el]) => el && el !== doc.body && el !== doc.documentElement)
      for (const [sel, el] of resolved) {
        if (!resolved.some(([, o]) => o !== el && o.contains(el))) {
          bumpHeat(el, sel)
          if (p.targets.size < 4) p.targets.add(el)
        }
      }
    } else if (ev.dir === 'in' && (ev.kind === 'signal' || ev.sseEvent === 'dm-signals')) {
      for (const s of findSignalTargets(ev.payload).slice(0, 2)) if (p.targets.size < 4) p.targets.add(s.el)
    } else if (!p.targets.size && ev.sourceEl && ev.sourceEl !== doc.body && ev.sourceEl !== doc.documentElement) {
      p.targets.add(ev.sourceEl)
    }
    if (ev.morphMs != null) {
      state.morphTimes.push(ev.morphMs)
      if (state.morphTimes.length > 60) state.morphTimes.shift()
    }
    scheduleRender()
    if (matchesFilter(ev)) {
      if (state.mode3d) spawnPacket(ev)
      else if (state.view.showOutlines && ev.dir === 'in' && ev.targets?.length) {
        for (const sel of ev.targets) pulseTarget(sel, ev.kind, `${sel} · ${fmtB(ev.bytes || 0)}${ev.morphMs != null ? ' · ' + ev.morphMs.toFixed(1) + 'ms' : ''}`)
      }
    }
    return ev
  }

  // ---- Screen coordinates for 3D packets & morph outlines ----
  const resolveTargetEl = (sel, fallbackEl) => {
    if (sel) {
      try { const el = sel[0] === '#' ? doc.getElementById(sel.slice(1)) : doc.querySelector(sel); if (el) return el } catch (_) {}
    }
    if (fallbackEl && fallbackEl.isConnected) return fallbackEl
    return doc.querySelector('main') || doc.body
  }

  const pageTargetAnchor = (el) => {
    const vw = win.innerWidth || 1280, vh = win.innerHeight || 800
    const br = doc.body?.getBoundingClientRect?.() || { left: vw * 0.35, right: vw - 40, top: 40, bottom: vh - 60 }
    const xLo = clamp(br.left + 28, 100, vw - 120), xHi = clamp(br.right - 28, xLo + 40, vw - 96)
    const yLo = 52, yHi = Math.max(120, vh - 74)
    if (!el || !el.getBoundingClientRect) return { x: (xLo + xHi) * 0.5, y: clamp(vh * 0.45, yLo, yHi), offscreen: '' }
    const r = el.getBoundingClientRect()
    if (r.width === 0 && r.height === 0) return { x: (xLo + xHi) * 0.5, y: clamp(vh * 0.45, yLo, yHi), offscreen: '' }
    const x = clamp(r.left + r.width * 0.5, xLo, xHi)
    if (r.bottom < yLo) return { x, y: yLo, offscreen: '↑' }
    if (r.top > yHi) return { x, y: yHi, offscreen: '↓' }
    return { x, y: clamp(r.top + Math.min(r.height * 0.5, 90), yLo, yHi), offscreen: '' }
  }

  const routeAnchor = (ep) => {
    const vw = win.innerWidth || 1280, vh = win.innerHeight || 800
    const btn = serverPlane && serverPlane.querySelector(`[data-route="${typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(ep) : ep.replace(/"/g, '\\"')}"]`)
    const rightSide = state.view.ry > 6
    if (btn) {
      const r = btn.getBoundingClientRect()
      return { x: rightSide ? r.left + 6 : r.right - 6, y: clamp(r.top + r.height * 0.5, 52, vh - 74) }
    }
    return { x: rightSide ? vw - 180 : 180, y: clamp(vh * 0.42, 52, vh - 74) }
  }

  const pulseTarget = (elOrSel, kind = 'morph', label = '') => {
    if (!pulseLayer || !state.view.showOutlines) return
    const el = typeof elOrSel === 'string' ? resolveTargetEl(elOrSel) : elOrSel
    if (!el || el === doc.body || el === doc.documentElement) return
    const r = el.getBoundingClientRect(), vh = win.innerHeight || 800
    if (r.width < 2 && r.height < 2) return
    const meta = KIND_META[kind] || KIND_META.morph
    const offscreen = r.bottom < 44 ? '↑' : r.top > vh - 64 ? '↓' : ''
    const box = doc.createElement('div')
    box.style.setProperty('--pc', meta.color)
    if (offscreen) {
      const a = pageTargetAnchor(el)
      box.className = 'dmt-edge-pulse'
      box.style.left = `${a.x}px`; box.style.top = `${a.y}px`
      box.textContent = `${offscreen} ${clip(label || (el.id ? '#' + el.id : el.tagName.toLowerCase()), 34)}`
      box.title = 'Target is scrolled outside view — click to scroll'
      box.addEventListener('click', (e) => { e.stopPropagation(); el.scrollIntoView?.({ behavior: 'smooth', block: 'center' }) })
    } else {
      box.className = 'dmt-pulse'
      box.style.left = `${r.left - 3}px`; box.style.top = `${r.top - 3}px`
      box.style.width = `${r.width + 6}px`; box.style.height = `${r.height + 6}px`
      if (label) box.innerHTML = `<span class="dmt-pulse-tag">${esc(clip(label, 42))}</span>`
    }
    pulseLayer.appendChild(box)
    const dur = Math.round(1300 / Math.max(0.25, state.view.slowMo))
    activePulses.push({ el, boxEl: box, t0: nowMs(), dur, offscreen })
  }

  const dropActivePackets = (keepCount = 0) => {
    let kept = 0
    for (let i = activePackets.length - 1; i >= 0; i--) {
      const p = activePackets[i]
      if (p.frozen) continue
      if (kept < keepCount) { kept++; continue }
      p.cardEl.remove(); p.pathEl?.remove(); activePackets.splice(i, 1)
    }
  }

  const renderPacketCard = (p) => {
    const ev = p.ev, meta = KIND_META[p.kind] || KIND_META.get
    const dirGlyph = ev.dir === 'out' ? '→ SRV' : '← PAGE'
    const tagTxt = ev.method && ev.dir === 'out' ? ev.method : (ev.sseEvent || meta.label)
    const subTxt = p.targetSel || ev.endpoint || ''
    const offTxt = p.offscreen ? ` ${p.offscreen}` : ''
    p.cardEl.classList.toggle('frozen', !!p.frozen)
    p.pathEl?.classList.toggle('frozen', !!p.frozen)
    p.cardEl.innerHTML = `<div class="dmt-car-top"><span class="dmt-car-badge">${esc(tagTxt)}</span><span class="dmt-car-dir">${dirGlyph}${offTxt}</span><span class="dmt-car-b">${fmtB(ev.bytes || 0)}</span>${p.frozen ? '<span class="dmt-car-pin" title="Pinned mid-air">⏸</span>' : ''}</div>`
      + (state.view.showExcerpts || p.frozen ? `<div class="dmt-car-ex">${esc(clip(ev.excerpt || subTxt, 38))}</div>` : '')
      + (p.frozen ? `<div class="dmt-car-insp"><pre class="dmt-car-pre">${esc(clip(ev.payload || ev.url || '', 360))}</pre><div class="dmt-car-acts"><button type="button" class="dmt-btn" data-car-act="release" title="Release packet to continue flight">▶ Go</button><button type="button" class="dmt-btn" data-car-act="locate" title="Scroll to &amp; pulse target element">⌖ Target</button><button type="button" class="dmt-btn" data-car-act="drop" title="Dismiss pinned packet">×</button></div></div>` : '')
  }

  const toggleFreezePacket = (p, force) => {
    const next = force != null ? !!force : !p.frozen
    if (next === p.frozen) return
    if (next) {
      p.frozen = true
      p.frozenU = clamp((nowMs() - p.t0) / p.dur, 0.02, 0.98)
      p.cardEl.style.opacity = '1'
      if (p.pathEl) p.pathEl.style.opacity = '0.9'
    } else {
      p.frozen = false
      p.t0 = nowMs() - (p.frozenU || 0.5) * p.dur
    }
    renderPacketCard(p)
  }

  // Find DOM elements reactively bound to keys in a dm-signals JSON/SSE payload (Signal -> DOM Synapses)
  const extractSigKeys = (raw) => {
    const keys = []
    try {
      const s = String(raw || '')
      const i = s.indexOf('{'), j = s.lastIndexOf('}')
      if (i < 0 || j <= i) return keys
      const obj = JSON.parse(s.slice(i, j + 1))
      const walk = (o, pre) => {
        if (!o || typeof o !== 'object' || Array.isArray(o)) return
        for (const k of Object.keys(o)) {
          const p = pre ? `${pre}.${k}` : k
          if (o[k] && typeof o[k] === 'object' && !Array.isArray(o[k])) walk(o[k], p)
          else keys.push(p)
        }
      }
      walk(obj, '')
    } catch (_) {}
    return keys
  }

  const findSignalTargets = (raw) => {
    const keys = extractSigKeys(raw)
    if (!keys.length || !doc.body) return []
    const hits = [], w = doc.createTreeWalker(doc.body, 1)
    let n
    while ((n = w.nextNode()) && hits.length < 4) {
      for (const a of n.attributes) {
        if (!a.name.startsWith('data-m-') || a.name.startsWith('data-m-si')) continue
        const hay = a.name + ' ' + a.value
        const hit = keys.find((k) => hay.includes('dm.' + k) || hay.includes('@' + k))
        if (hit) { hits.push({ el: n, label: hit }); break }
      }
    }
    return hits
  }

  const bumpHeat = (el, sel) => {
    if (!el || el === doc.body || el === doc.documentElement) return
    let h = state.heat.get(el)
    if (!h) { h = { count: 0, sel: sel || (el.id ? '#' + el.id : el.tagName.toLowerCase()), boxEl: null }; state.heat.set(el, h) }
    h.count++
    if (state.view.showHeat) syncHeatOverlays()
  }

  const syncHeatOverlays = () => {
    if (!heatLayer) return
    heatLayer.innerHTML = ''
    for (const h of state.heat.values()) h.boxEl = null
    if (!state.mode3d || !state.view.showHeat) return
    for (const [el, h] of state.heat.entries()) {
      if (!el.isConnected) continue
      const hue = h.count >= 6 ? 335 : h.count >= 3 ? 45 : 210
      const box = doc.createElement('div')
      box.className = 'dmt-heat-box'
      box.style.setProperty('--hc', `oklch(72% 0.19 ${hue})`)
      box.innerHTML = `<span class="dmt-heat-tag" title="Morphed ${h.count}× — high churn may benefit from data-m-v">🔥 ${esc(h.sel)} ×${h.count}</span>`
      heatLayer.appendChild(box)
      h.boxEl = box
    }
  }

  const spawnPacket = (ev) => {
    if (!pktLayer || !svgLanes) return
    // Solo drops competing non-frozen packets; otherwise cap at 5 non-frozen so slow-mo never piles up
    dropActivePackets(state.view.solo ? 0 : 4)
    const sigTargets = (!ev.targets?.length && (ev.kind === 'signal' || ev.sseEvent === 'dm-signals')) ? findSignalTargets(ev.payload) : []
    const entries = ev.targets?.length
      ? ev.targets.slice(0, state.view.solo ? 1 : 3).map((sel) => ({ sel, el: resolveTargetEl(sel, ev.sourceEl) }))
      : sigTargets.length
        ? sigTargets.slice(0, state.view.solo ? 1 : 3).map((s) => ({ sel: s.label, el: s.el }))
        : [{ sel: '', el: resolveTargetEl('', ev.sourceEl) }]
    const meta = KIND_META[ev.kind] || KIND_META.get
    const baseDur = ev.kind === 'sse' ? 560 : 680
    const dur = Math.max(260, Math.round(baseDur / Math.max(0.05, state.view.slowMo)))

    entries.forEach(({ sel, el: tEl }, idx) => {
      const pathEl = doc.createElementNS('http://www.w3.org/2000/svg', 'path')
      pathEl.setAttribute('class', 'dmt-lane')
      pathEl.style.stroke = meta.color
      if (state.view.showLanes) svgLanes.appendChild(pathEl)

      const card = doc.createElement('div')
      card.className = 'dmt-car'
      card.setAttribute('role', 'button')
      card.tabIndex = 0
      card.title = 'Click mid-air to freeze & inspect (other traffic keeps running)'
      card.style.setProperty('--cc', meta.color)
      card.style.setProperty('--cs', meta.soft)

      const pkt = {
        ev, dir: ev.dir, kind: ev.kind, routeEp: ev.endpoint || '/direct',
        targetSel: sel, targetEl: tEl, t0: nowMs() + idx * 140, dur,
        cardEl: card, pathEl: state.view.showLanes ? pathEl : null, pulsed: false, frozen: false, frozenU: 0, offscreen: ''
      }
      renderPacketCard(pkt)
      card.addEventListener('click', (e) => {
        e.stopPropagation()
        const act = e.target.closest?.('[data-car-act]')?.dataset.carAct
        if (act === 'release') { toggleFreezePacket(pkt, false); return }
        if (act === 'locate') { pkt.targetEl?.scrollIntoView?.({ behavior: 'smooth', block: 'center' }); pulseTarget(pkt.targetEl, pkt.kind, pkt.targetSel || pkt.ev.endpoint); return }
        if (act === 'drop') { const i = activePackets.indexOf(pkt); if (i >= 0) activePackets.splice(i, 1); pkt.cardEl.remove(); pkt.pathEl?.remove(); return }
        if (e.target.closest?.('.dmt-car-pre')) return
        toggleFreezePacket(pkt)
        state.selectedId = ev.id
        if (state.open) scheduleRender()
      })
      pktLayer.appendChild(card)
      activePackets.push(pkt)
    })
  }

  // ---- Animation loop (packets + pulses + WC 3D overlays + dual FPS meter) ----
  let fpsFrames = 0, fpsLast = nowMs()
  const tick = (t) => {
    if (!alive) return
    rafId = win.requestAnimationFrame(tick)
    fpsFrames++
    if (t - fpsLast >= 500) {
      const fps = Math.round((fpsFrames * 1000) / (t - fpsLast))
      state.fpsLive = fps
      if (state.mode3d) state.fps3d = fps; else state.fpsBase = fps
      fpsFrames = 0; fpsLast = t
      updateFpsBadge()
    }

    const vw = win.innerWidth || 1280, vh = win.innerHeight || 800
    for (let i = activePackets.length - 1; i >= 0; i--) {
      const p = activePackets[i]
      if (p.frozen) continue
      if (t < p.t0) { p.cardEl.style.opacity = '0'; continue }
      const raw = (t - p.t0) / p.dur
      if (raw >= 1) {
        if (!p.pulsed && p.dir === 'in') {
          p.pulsed = true
          pulseTarget(p.targetEl, p.kind, `${p.targetSel || p.ev.endpoint} · ${fmtB(p.ev.bytes || 0)}${p.ev.morphMs != null ? ' · ' + p.ev.morphMs.toFixed(1) + 'ms' : ''}`)
        }
        p.cardEl.remove(); p.pathEl?.remove(); activePackets.splice(i, 1)
        continue
      }
      const u = raw < 0.5 ? 4 * raw * raw * raw : 1 - ((-2 * raw + 2) ** 3) / 2
      const aRoute = routeAnchor(p.routeEp), aPage = pageTargetAnchor(p.targetEl)
      if (p.offscreen !== aPage.offscreen) { p.offscreen = aPage.offscreen; renderPacketCard(p) }
      const p0 = p.dir === 'out' ? aPage : aRoute
      const p3 = p.dir === 'out' ? aRoute : aPage
      const dx = p3.x - p0.x, lift = Math.min(95, Math.max(30, Math.abs(dx) * 0.18)) * (p.dir === 'out' ? -1 : 1)
      const c1x = p0.x + dx * 0.35, c1y = clamp(p0.y + lift, 46, vh - 68)
      const c2x = p0.x + dx * 0.65, c2y = clamp(p3.y + lift * 0.65, 46, vh - 68)
      const m = 1 - u
      const x = clamp(m * m * m * p0.x + 3 * m * m * u * c1x + 3 * m * u * u * c2x + u * u * u * p3.x, 86, vw - 86)
      const y = clamp(m * m * m * p0.y + 3 * m * m * u * c1y + 3 * m * u * u * c2y + u * u * u * p3.y, 44, vh - 66)
      const arcScale = 0.88 + Math.sin(u * Math.PI) * 0.18
      const alpha = u < 0.08 ? u / 0.08 : u > 0.88 ? (1 - u) / 0.12 : 1
      p.cardEl.style.opacity = alpha.toFixed(3)
      p.cardEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${arcScale.toFixed(3)})`
      if (p.pathEl) {
        p.pathEl.setAttribute('d', `M ${p0.x.toFixed(1)} ${p0.y.toFixed(1)} C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p3.x.toFixed(1)} ${p3.y.toFixed(1)}`)
        p.pathEl.style.opacity = (alpha * 0.72).toFixed(3)
      }
    }

    for (let i = activePulses.length - 1; i >= 0; i--) {
      const pu = activePulses[i]
      const u = (t - pu.t0) / pu.dur
      if (u >= 1 || !pu.el.isConnected) { pu.boxEl.remove(); activePulses.splice(i, 1); continue }
      if (!pu.offscreen) {
        const r = pu.el.getBoundingClientRect()
        pu.boxEl.style.left = `${r.left - 3}px`; pu.boxEl.style.top = `${r.top - 3}px`
        pu.boxEl.style.width = `${r.width + 6}px`; pu.boxEl.style.height = `${r.height + 6}px`
      }
      pu.boxEl.style.opacity = String(u < 0.12 ? u / 0.12 : (1 - (u - 0.12) / 0.88) ** 1.4)
    }

    if (state.mode3d && state.view.showLanes && topoLinks.length) {
      for (const lk of topoLinks) {
        if (!lk.el.isConnected) { lk.pathEl.style.display = lk.dotEl.style.display = 'none'; continue }
        const a0 = routeAnchor(lk.ep), a1 = pageTargetAnchor(lk.el)
        const dx = a1.x - a0.x, c1x = a0.x + dx * 0.42, c2x = a0.x + dx * 0.62
        lk.pathEl.style.display = lk.dotEl.style.display = ''
        lk.pathEl.setAttribute('d', `M ${a0.x.toFixed(1)} ${a0.y.toFixed(1)} C ${c1x.toFixed(1)} ${a0.y.toFixed(1)}, ${c2x.toFixed(1)} ${a1.y.toFixed(1)}, ${a1.x.toFixed(1)} ${a1.y.toFixed(1)}`)
        lk.dotEl.setAttribute('cx', a1.x.toFixed(1)); lk.dotEl.setAttribute('cy', a1.y.toFixed(1))
      }
    }

    if (wcOverlays.length) {
      for (const w of wcOverlays) {
        if (!w.el.isConnected) { w.boxEl.style.display = 'none'; continue }
        const r = w.el.getBoundingClientRect()
        if (r.width < 4 || r.height < 4 || r.bottom < 30 || r.top > vh - 40) { w.boxEl.style.display = 'none'; continue }
        w.boxEl.style.display = 'block'
        w.boxEl.style.left = `${r.left - 2}px`; w.boxEl.style.top = `${r.top - 2}px`
        w.boxEl.style.width = `${r.width + 4}px`; w.boxEl.style.height = `${r.height + 4}px`
      }
    }

    if (state.mode3d && state.view.showHeat && state.heat.size) {
      for (const [el, h] of state.heat.entries()) {
        if (!h.boxEl) continue
        if (!el.isConnected) { h.boxEl.style.display = 'none'; continue }
        const r = el.getBoundingClientRect()
        if (r.width < 4 || r.height < 4 || r.bottom < 30 || r.top > vh - 40) { h.boxEl.style.display = 'none'; continue }
        h.boxEl.style.display = 'block'
        h.boxEl.style.left = `${r.left - 2}px`; h.boxEl.style.top = `${r.top - 2}px`
        h.boxEl.style.width = `${r.width + 4}px`; h.boxEl.style.height = `${r.height + 4}px`
      }
    }
  }

  // ---- Instrumentation: fetch + SSE streams + direct dmax morph/signal APIs ----
  let suppressDirectMorph = 0

  const emitSseText = (text, meta) => {
    const frames = parseSseFrames(text)
    if (!frames.length) {
      const bytes = utf8Len(text)
      recordEvent({ dir: 'in', kind: meta.kind, method: meta.method, url: meta.url, endpoint: meta.endpoint, status: meta.status, bytes, excerpt: clip(text, 64), payload: text, targets: extractHtmlTargets(text, ''), sourceEl: meta.sourceEl })
      return
    }
    for (const f of frames) {
      const isSig = f.event === 'dm-signals'
      const k = meta.isSseStream ? 'sse' : isSig ? 'signal' : f.targets.length ? (meta.kind === 'write' ? 'write' : 'morph') : meta.kind
      recordEvent({
        dir: 'in', kind: k, sseEvent: f.event, method: meta.method, url: meta.url, endpoint: meta.endpoint,
        status: meta.status, bytes: f.bytes, targets: f.targets,
        excerpt: isSig ? clip(f.signals, 60) : (f.targets.length ? `${f.targets.join(', ')} (${f.event})` : clip(f.raw, 60)),
        payload: f.raw, sourceEl: meta.sourceEl
      })
    }
  }

  const tapSseStream = async (stream, meta) => {
    const p = ensureRoute(meta.endpoint, 'sse')
    p.sseOpen++; state.activeSse++; scheduleRender()
    const reader = stream.getReader(), dec = new TextDecoder()
    let buf = ''
    try {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        let idx
        while ((idx = buf.indexOf('\n\n')) >= 0) {
          const chunk = buf.slice(0, idx + 2); buf = buf.slice(idx + 2)
          emitSseText(chunk, { ...meta, isSseStream: true })
        }
      }
      if (buf.trim()) emitSseText(buf, { ...meta, isSseStream: true })
    } catch (_) {}
    p.sseOpen = Math.max(0, p.sseOpen - 1); state.activeSse = Math.max(0, state.activeSse - 1); scheduleRender()
  }

  const installFetchHook = () => {
    origHandles.fetchDesc = Object.getOwnPropertyDescriptor(win, 'fetch')
    origHandles.innerFetch = win.fetch
    const wrappedFetch = async (url, init = {}) => {
      const fn = origHandles.innerFetch
      if (typeof fn !== 'function') throw new TypeError('fetch is not a function')
      const method = (init.method || 'GET').toUpperCase()
      const urlStr = String(url), ep = normEndpoint(urlStr)
      const hdrs = init.headers || {}
      const accept = typeof hdrs.get === 'function' ? hdrs.get('accept') : (hdrs.accept || hdrs.Accept || '')
      const wantsSse = /text\/event-stream/i.test(String(accept))
      const kind = wantsSse ? 'sse' : (method === 'GET' || method === 'HEAD') ? 'get' : 'write'
      const srcEl = (nowMs() - lastActionAt < 2500 && lastActionEl?.isConnected) ? lastActionEl : doc.activeElement
      const qPart = urlStr.includes('?') ? urlStr.slice(urlStr.indexOf('?')) : ''
      const bInfo = describeBody(init.body)
      const reqBytes = utf8Len(qPart) + bInfo.bytes
      const reqExcerpt = bInfo.excerpt || (qPart ? qPart : `${method} ${ep}`)

      recordEvent({ dir: 'out', kind, method, url: urlStr, endpoint: ep, bytes: reqBytes, excerpt: reqExcerpt, payload: bInfo.excerpt || urlStr, sourceEl: srcEl })

      const t0 = nowMs()
      const res = await fn.call(win, url, init)
      const durMs = +(nowMs() - t0).toFixed(1)
      const ct = String(res?.headers?.get?.('content-type') || '')
      const isSseCt = ct.includes('text/event-stream')
      const meta = { kind: isSseCt && (wantsSse || !!res?.body) ? 'sse' : kind, isSseStream: isSseCt && (wantsSse || !!res?.body), method, url: urlStr, endpoint: ep, status: res?.status || 200, durMs, sourceEl: srcEl }

      if (res && isSseCt && res.body && typeof res.body.tee === 'function') {
        const [forApp, forTools] = res.body.tee()
        tapSseStream(forTools, meta)
        return new Proxy(res, {
          get(target, prop) {
            if (prop === 'body') return forApp
            const v = Reflect.get(target, prop, target)
            return typeof v === 'function' ? v.bind(target) : v
          }
        })
      }
      if (res && typeof res.text === 'function') {
        const origText = res.text.bind(res)
        const origJson = typeof res.json === 'function' ? res.json.bind(res) : null
        let observed = false
        const wrap = (out) => new Proxy(res, {
          get(target, prop) {
            if (prop === 'text') return async () => {
              const txt = await origText()
              if (!observed) {
                observed = true
                if (isSseCt) emitSseText(txt, meta)
                else recordEvent({ dir: 'in', kind: ct.includes('text/html') ? 'morph' : meta.kind, method, url: urlStr, endpoint: ep, status: meta.status, bytes: utf8Len(txt), targets: ct.includes('text/html') ? extractHtmlTargets(txt, '') : [], excerpt: clip(txt, 60), payload: txt, durMs, sourceEl: srcEl })
              }
              return txt
            }
            if (prop === 'json' && origJson) return async () => {
              const data = await origJson()
              if (!observed) {
                observed = true
                const raw = JSON.stringify(data)
                recordEvent({ dir: 'in', kind: 'signal', method, url: urlStr, endpoint: ep, status: meta.status, bytes: utf8Len(raw), excerpt: clip(raw, 60), payload: raw, durMs, sourceEl: srcEl })
              }
              return data
            }
            const v = Reflect.get(target, prop, target)
            return typeof v === 'function' ? v.bind(target) : v
          }
        })
        return wrap(res)
      }
      return res
    }
    try {
      Object.defineProperty(win, 'fetch', {
        configurable: true,
        get: () => wrappedFetch,
        set: (fn) => { origHandles.innerFetch = fn }
      })
    } catch (_) { win.fetch = wrappedFetch }
  }

  const installDmaxHooks = () => {
    if (typeof globalThis.applyDmaxPatchElements === 'function' && !origHandles.applyEls) {
      origHandles.applyEls = globalThis.applyDmaxPatchElements
      globalThis.applyDmaxPatchElements = (args) => {
        const t0 = nowMs()
        const out = origHandles.applyEls(args)
        const ms = +(nowMs() - t0).toFixed(2)
        const raw = args?.html || args?.dmElements || args?.dmElement || args?.elements || ''
        const targets = extractHtmlTargets(raw, args?.selector || '')
        state.morphTimes.push(ms)
        if (state.morphTimes.length > 60) state.morphTimes.shift()
        if (!suppressDirectMorph && targets.length) {
          // If no matching in-flight event recorded in last 40ms, record direct patch (e.g. wc-synergy.html)
          const recent = state.events[0]
          const isDup = recent && recent.dir === 'in' && (Date.now() - recent.ts < 80) && recent.targets?.some((t) => targets.includes(t))
          if (isDup) { recent.morphMs = ms }
          else recordEvent({ dir: 'in', kind: 'morph', method: 'MORPH', url: 'direct', endpoint: '/morph/direct', bytes: utf8Len(raw), morphMs: ms, targets, excerpt: `${targets.join(', ')} (${ms}ms)`, payload: raw })
          if (!state.mode3d && state.view.showOutlines) for (const sel of targets) pulseTarget(sel, 'morph', `${sel} · ${ms}ms`)
        }
        return out
      }
    }
    if (typeof globalThis.applyDmaxPatchSigs === 'function' && !origHandles.applySigs) {
      origHandles.applySigs = globalThis.applyDmaxPatchSigs
      globalThis.applyDmaxPatchSigs = (dKey, args) => {
        const out = origHandles.applySigs(dKey, args)
        const raw = args?.dmSignals || ''
        const recent = state.events[0]
        if (raw && !(recent && recent.sseEvent === 'dm-signals' && Date.now() - recent.ts < 80)) {
          recordEvent({ dir: 'in', kind: 'signal', sseEvent: 'dm-signals', method: 'SIG', url: dKey || 'direct', endpoint: '/signals/direct', bytes: utf8Len(raw), excerpt: clip(raw, 60), payload: raw })
        }
        return out
      }
    }
  }

  // ---- Web Components & _wc Scope Introspection ----
  const scanWcs = () => {
    const out = []
    if (!doc.body) return out
    const w = doc.createTreeWalker(doc.body, 1)
    let n, idx = 0
    while ((n = w.nextNode())) {
      const isCe = n.tagName.includes('-')
      const hasWc = !!(n._wc && typeof n._wc === 'object')
      if (!isCe && !hasWc) continue
      idx++
      const tag = n.tagName.toLowerCase()
      const mode = n.shadowRoot ? 'Shadow' : isCe ? 'Light' : 'Scope'
      const obs = Array.isArray(n.constructor?.observedAttributes) ? n.constructor.observedAttributes.map(camel) : []
      const keys = [...new Set([...obs, ...Object.keys(n._wc || {})])]
      const props = keys.map((k) => {
        let val
        try { val = hasWc && k in n._wc ? n._wc[k] : n[k] } catch (_) { val = undefined }
        return { key: k, val, isObs: obs.includes(k) }
      })
      out.push({ el: n, tag, id: n.id || '', label: `${tag}${n.id ? '#' + n.id : `[${idx}]`}`, mode, props })
      if (out.length >= 60) break
    }
    return out
  }

  const syncWcOverlays = () => {
    if (!wcLayer) return
    wcLayer.innerHTML = ''
    wcOverlays.length = 0
    if (!state.mode3d || !state.view.showWcs) return
    for (const w of scanWcs()) {
      const box = doc.createElement('div')
      box.className = 'dmt-wc-box'
      const summary = w.props.filter((p) => typeof p.val !== 'object' && p.val !== undefined).slice(0, 2).map((p) => `${p.key}:${clip(p.val, 10)}`).join(' ')
      box.innerHTML = `<button type="button" class="dmt-wc-tag" title="Inspect &amp; edit &lt;${esc(w.tag)}&gt; props">&lt;${esc(w.tag)}&gt;${summary ? ' · ' + esc(summary) : ''}</button>`
      box.querySelector('button').addEventListener('click', (e) => {
        e.stopPropagation()
        state.open = true; state.tab = 'wc'; state.search = w.id || w.tag
        const srch = shadow?.getElementById('dmt-search')
        if (srch) srch.value = state.search
        scheduleRender()
      })
      wcLayer.appendChild(box)
      wcOverlays.push({ el: w.el, boxEl: box })
    }
  }

  // ---- DM Attributes & Signals Introspection ----
  const scanDmAttrs = () => {
    const rows = []
    if (!doc.body) return rows
    const walker = doc.createTreeWalker(doc.body, 1)
    let node
    while ((node = walker.nextNode())) {
      const attrs = []
      for (const a of node.attributes) if (a.name.startsWith('data-m-')) attrs.push([a.name, a.value])
      if (attrs.length) rows.push({ el: node, tag: node.tagName.toLowerCase(), id: node.id || '', attrs })
      if (rows.length >= 250) break
    }
    return rows
  }

  const scanSignals = () => {
    const out = []
    const root = globalThis.dm
    if (root && typeof root === 'object') {
      for (const k of Object.keys(root)) {
        try { out.push({ scope: 'dm', key: k, val: root[k] }) } catch (_) {}
      }
    }
    if (doc.body) {
      const w = doc.createTreeWalker(doc.body, 1)
      let n, wcIdx = 0
      while ((n = w.nextNode())) {
        if (n._wc && typeof n._wc === 'object') {
          wcIdx++
          const label = `${n.tagName.toLowerCase()}${n.id ? '#' + n.id : `[${wcIdx}]`}`
          out.push({ scope: 'wc', host: n, key: label, val: n._wc })
        }
      }
    }
    return out
  }

  const runtimeSizes = () => {
    try {
      let total = 0
      const parts = []
      for (const r of performance.getEntriesByType('resource')) {
        if (/(?:dmax|dm-style|dm-tools)(?:\.min)?\.js/.test(r.name)) {
          const name = r.name.split('/').pop().split('?')[0]
          const xfer = r.transferSize || r.encodedBodySize || 0
          if (xfer) { total += xfer; parts.push(`${name}: ${fmtB(xfer)}`) }
        }
      }
      if (parts.length) return { short: fmtB(total), detail: parts.join(' · ') }
    } catch (_) {}
    return { short: '19.3KB', detail: 'dmax.min.js: 19.3 KB br (83% smaller than 113 KB raw)' }
  }

  // ---- 3D Viewport Stage Styles (applied to <html> & <body>) ----
  const STAGE_CSS = `
    html.dm-tools-3d{
      perspective:1400px;perspective-origin:50% 45%;
      background:radial-gradient(60rem 36rem at 18% 45%,oklch(22% .07 255/.55),transparent 70%),
                 radial-gradient(50rem 30rem at 82% 20%,oklch(20% .07 305/.45),transparent 72%),
                 oklch(10% .015 260) !important;
      min-height:100vh;overflow:hidden !important;
    }
    html.dm-tools-3d body{
      position:relative;z-index:1;
      transform-style:preserve-3d;transform-origin:50% 45%;
      transform:translate3d(var(--dmt-tx,13vw),var(--dmt-ty,0px),var(--dmt-tz,-40px))
                rotateY(var(--dmt-ry,-32deg)) rotateX(var(--dmt-rx,7deg)) scale(var(--dmt-sc,0.78));
      opacity:var(--dmt-op,0.92);
      transition:transform 360ms cubic-bezier(.16,1,.3,1),opacity 220ms ease,box-shadow 360ms ease;
      border-radius:14px;max-height:100vh;overflow:auto !important;
      box-shadow:0 36px 96px rgba(0,0,0,.68),0 0 0 1px oklch(74% .14 225/.38),inset 0 1px 0 oklch(100% 0 0/.12);
      will-change:transform;
    }
    html.dm-tools-3d::before{
      content:'';position:fixed;inset:-25vh -30vw;z-index:0;pointer-events:none;
      background:
        linear-gradient(to right,oklch(74% .1 225/.18) 1px,transparent 1px) 0 0/48px 48px,
        linear-gradient(to bottom,oklch(74% .1 225/.18) 1px,transparent 1px) 0 0/48px 48px,
        radial-gradient(46% 30% at 48% 48%,oklch(58% .15 235/.22),transparent 72%);
      transform-origin:50% 62%;
      transform:translate3d(0,26vh,-170px) rotateX(calc(72deg + var(--dmt-rx,7deg) * .45)) rotateZ(calc(var(--dmt-ry,-32deg) * -.18));
      -webkit-mask-image:radial-gradient(ellipse 72% 58% at 50% 52%,#000 18%,transparent 80%);
      mask-image:radial-gradient(ellipse 72% 58% at 50% 52%,#000 18%,transparent 80%);
      transition:transform 360ms cubic-bezier(.16,1,.3,1);
    }
    html.dm-tools-3d::after{
      content:'';position:fixed;inset:0;z-index:0;pointer-events:none;border-radius:16px;
      border:1px dashed oklch(74% .12 225/.34);
      background:
        radial-gradient(circle,oklch(76% .1 225/.26) 1px,transparent 1px) 0 0/22px 22px,
        linear-gradient(135deg,oklch(22% .05 250/.34),oklch(15% .04 295/.24));
      transform-origin:50% 45%;
      transform:translate3d(calc(var(--dmt-tx,13vw) - 3.5vw),var(--dmt-ty,0px),calc(var(--dmt-tz,-40px) - 140px))
                rotateY(var(--dmt-ry,-32deg)) rotateX(var(--dmt-rx,7deg)) scale(var(--dmt-sc,0.78));
      transition:transform 360ms cubic-bezier(.16,1,.3,1);
    }
    html.dm-tools-orbiting, html.dm-tools-orbiting *{user-select:none !important;cursor:grabbing !important}
    html.dm-tools-orbiting body, html.dm-tools-orbiting::before, html.dm-tools-orbiting::after{transition:none !important}
    html.dm-tools-3d.dm-tools-layers body main, html.dm-tools-3d.dm-tools-layers body section, html.dm-tools-3d.dm-tools-layers body div, html.dm-tools-3d.dm-tools-layers body form{transform-style:preserve-3d}
    html.dm-tools-3d.dm-tools-layers body main > *, html.dm-tools-3d.dm-tools-layers body .card{transform:translateZ(18px);box-shadow:0 14px 32px rgba(0,0,0,.26)}
    html.dm-tools-3d.dm-tools-layers body [data-m-si*="_wc"], html.dm-tools-3d.dm-tools-layers body [data-m-no\\^children]{transform:translateZ(36px);box-shadow:0 18px 40px oklch(55% .18 305/.32)}
    html.dm-tools-3d.dm-tools-layers body dialog[open]{transform:translateZ(56px);box-shadow:0 24px 56px rgba(0,0,0,.5)}
  `

  const SHADOW_CSS = `
    :host{position:fixed;inset:0;z-index:2147483640;pointer-events:none;font:12px/1.35 ui-sans-serif,system-ui,-apple-system,sans-serif;color:oklch(90% .01 260);--hud-op:.86;--bg:oklch(13% .012 260/var(--hud-op));--bg2:oklch(19% .014 260/calc(var(--hud-op) * .95));--ln:oklch(32% .016 260/.55);--dim:oklch(66% .015 260);--ac:oklch(74% .15 210);--mono:ui-monospace,'SF Mono',Menlo,Consolas,monospace}
    *{box-sizing:border-box}
    svg.dmt-lanes{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2}
    .dmt-lane{fill:none;stroke-width:2;stroke-linecap:round;stroke-dasharray:5 5;filter:drop-shadow(0 0 5px currentColor);animation:dmt-flow .8s linear infinite}
    .dmt-lane.frozen{stroke-dasharray:none;stroke-width:2.6;animation:none}
    .dmt-topo{fill:none;stroke-width:1.15;stroke-linecap:round;stroke-dasharray:2 6;transition:opacity 180ms ease}
    .dmt-topo-dot{transition:opacity 180ms ease}
    @keyframes dmt-flow{to{stroke-dashoffset:-20}}
    .dmt-pkts,.dmt-pulses,.dmt-wcs{position:fixed;inset:0;pointer-events:none}
    .dmt-pkts{z-index:5}
    .dmt-pulses{z-index:3}
    .dmt-wcs{z-index:3}
    .dmt-pulse{position:fixed;border:1.5px solid var(--pc);border-radius:7px;box-shadow:0 0 0 2px color-mix(in oklab,var(--pc) 22%,transparent),0 0 18px color-mix(in oklab,var(--pc) 36%,transparent);pointer-events:none}
    .dmt-pulse-tag{position:absolute;top:-20px;left:0;padding:1px 6px;border-radius:4px;background:oklch(12% .016 260/.92);border:1px solid color-mix(in oklab,var(--pc) 75%,transparent);color:var(--pc);font:600 10px/1.2 var(--mono);white-space:nowrap}
    .dmt-edge-pulse{position:fixed;transform:translate(-50%,-50%);padding:3px 9px;border-radius:999px;background:oklch(12% .018 260/.95);border:1.5px solid var(--pc);color:var(--pc);font:600 10.5px/1.2 var(--mono);pointer-events:auto;cursor:pointer;white-space:nowrap;box-shadow:0 6px 20px #0009}
    .dmt-wc-box{position:fixed;border:1px dashed oklch(72% .18 305/.75);border-radius:8px;background:oklch(68% .16 305/.06);pointer-events:none;display:none}
    .dmt-wc-tag{position:absolute;top:-19px;left:0;padding:1px 6px;border-radius:4px;border:1px solid oklch(72% .18 305/.8);background:oklch(15% .03 305/.92);color:oklch(86% .12 305);font:600 9.5px/1.2 var(--mono);pointer-events:auto;cursor:pointer;white-space:nowrap}
    .dmt-wc-tag:hover{background:oklch(24% .08 305)}
    .dmt-heat-box{position:fixed;border:1.5px solid var(--hc);border-radius:8px;background:color-mix(in oklab,var(--hc) 12%,transparent);pointer-events:none;display:none}
    .dmt-heat-tag{position:absolute;top:-18px;right:0;padding:1px 6px;border-radius:4px;background:oklch(12% .016 260/.92);border:1px solid var(--hc);color:var(--hc);font:650 9.5px/1.2 var(--mono);white-space:nowrap}
    .dmt-car{position:fixed;left:0;top:0;pointer-events:auto;cursor:pointer;display:grid;gap:2px;min-width:120px;max-width:228px;padding:5px 8px;border-radius:8px;border:1px solid color-mix(in oklab,var(--cc) 80%,transparent);background:color-mix(in oklab,var(--cs) 78%,oklch(10% .01 260/.92));color:oklch(95% .01 260);box-shadow:0 6px 20px #0008,0 0 14px color-mix(in oklab,var(--cc) 30%,transparent);text-align:left;font:500 10.5px/1.2 var(--mono);will-change:transform,opacity}
    .dmt-car:hover{filter:brightness(1.14)}
    .dmt-car.frozen{z-index:9;max-width:290px;border:1.5px solid oklch(86% .16 85);box-shadow:0 12px 34px #000b,0 0 22px oklch(82% .16 85/.45);cursor:default}
    .dmt-car-pin{color:oklch(86% .16 85);font-size:10px}
    .dmt-car-insp{margin-top:4px;padding-top:4px;border-top:1px dashed var(--ln);display:grid;gap:4px}
    .dmt-car-pre{margin:0;padding:4px 6px;border-radius:4px;background:oklch(9% .01 260/.94);border:1px solid var(--ln);font:9.5px/1.3 var(--mono);max-height:110px;overflow:auto;white-space:pre-wrap;word-break:break-word;color:oklch(88% .015 260);user-select:text}
    .dmt-car-acts{display:flex;gap:4px;align-items:center}
    .dmt-car-top{display:flex;align-items:center;gap:5px}
    .dmt-car-badge{padding:1px 4px;border-radius:3px;background:var(--cc);color:oklch(14% .02 260);font-weight:750;font-size:9px;letter-spacing:.03em}
    .dmt-car-dir{font-size:9px;color:var(--cc);font-weight:650}
    .dmt-car-b{margin-left:auto;color:var(--dim);font-size:9.5px;font-variant-numeric:tabular-nums}
    .dmt-car-ex{color:oklch(88% .012 260);font-size:10px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

    /* 3D Server Backend Plane (subtle, respects --hud-op) */
    .dmt-server{position:fixed;left:20px;top:50%;z-index:4;width:214px;max-height:74vh;overflow:auto;pointer-events:auto;padding:9px;border-radius:12px;border:1px solid var(--ln);background:var(--bg);box-shadow:0 16px 48px #0008;backdrop-filter:blur(12px);transform:perspective(1100px) translateY(-50%) rotateY(22deg) rotateX(4deg);transform-origin:left center;display:none;gap:6px;transition:left 260ms ease,right 260ms ease,transform 260ms ease}
    .dmt-server.show{display:grid}
    .dmt-server.right{left:auto;right:20px;transform:perspective(1100px) translateY(-50%) rotateY(-22deg) rotateX(4deg);transform-origin:right center}
    .dmt-srv-head{display:flex;align-items:center;justify-content:space-between;gap:6px;padding-bottom:5px;border-bottom:1px solid var(--ln);font:650 10px/1.2 var(--mono);text-transform:uppercase;letter-spacing:.07em;color:var(--dim)}
    .dmt-ports{display:grid;gap:5px}
    .dmt-port{display:grid;gap:2px;width:100%;text-align:left;padding:5px 8px;border-radius:7px;border:1px solid var(--ln);border-left:3px solid var(--ph);background:var(--bg2);color:inherit;cursor:pointer;transition:border-color 120ms,transform 100ms}
    .dmt-port:hover{border-color:var(--ph);transform:translateX(2px)}
    .dmt-port.active{background:color-mix(in oklab,var(--ph) 18%,oklch(15% .016 260));border-color:var(--ph)}
    .dmt-port-top{display:flex;align-items:center;gap:5px;font:600 10.5px/1.2 var(--mono)}
    .dmt-led{width:6px;height:6px;border-radius:999px;background:var(--ph);box-shadow:0 0 7px var(--ph);flex:none}
    .dmt-port-ep{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .dmt-port-meta{display:flex;justify-content:space-between;font:500 9.5px/1.2 var(--mono);color:var(--dim);font-variant-numeric:tabular-nums}

    /* Subtle 3D Depth Horizon & Bottom-Left Void Sparkline */
    .dmt-horizon{position:fixed;top:10px;left:20px;right:20px;z-index:1;display:none;align-items:center;gap:10px;pointer-events:none;font:500 10px/1 var(--mono);letter-spacing:.04em;color:oklch(72% .03 240/.72);font-variant-numeric:tabular-nums}
    .dmt-horizon.show{display:flex}
    .dmt-horizon.flip{flex-direction:row-reverse}
    .dmt-hz-rule{flex:1;height:1px;background:linear-gradient(90deg,oklch(68% .09 225/.28),oklch(68% .09 225/.08),oklch(68% .09 225/.28))}
    .dmt-hz-mid{color:oklch(76% .06 215/.8);white-space:nowrap}
    .dmt-void{position:fixed;bottom:14px;left:20px;z-index:4;display:none;align-items:center;gap:9px;height:32px;padding:0 10px;border-radius:999px;border:1px solid var(--ln);background:var(--bg);backdrop-filter:blur(12px);pointer-events:auto;opacity:.82;transition:opacity 160ms ease;font:500 10px/1 var(--mono);font-variant-numeric:tabular-nums;color:var(--dim)}
    .dmt-void.show{display:inline-flex}
    .dmt-void:hover{opacity:1}
    .dmt-spark{display:inline-flex;align-items:flex-end;gap:2px;height:16px;padding:1px 0}
    .dmt-sbar{width:4px;min-height:3px;border:0;padding:0;border-radius:1.5px;background:var(--sc);opacity:.82;cursor:pointer;transition:opacity 100ms,transform 100ms}
    .dmt-sbar:hover{opacity:1;transform:scaleY(1.2)}
    .dmt-save-bar{width:42px;height:3px;border-radius:99px;background:oklch(32% .02 260/.6);overflow:hidden;flex:none}
    .dmt-save-fill{display:block;height:100%;background:oklch(75% .16 158);border-radius:99px}

    /* Subtle Compact Telemetry Dock (fixed tabular slots, zero jitter) */
    .dmt-dock{position:fixed;bottom:14px;right:14px;z-index:10;display:flex;align-items:center;gap:5px;pointer-events:auto;opacity:.82;transition:opacity 160ms ease}
    .dmt-dock:hover,.dmt-dock.active{opacity:1}
    .dmt-fab{display:inline-flex;align-items:center;gap:6px;height:30px;padding:0 9px;border-radius:999px;border:1px solid var(--ln);background:var(--bg);color:oklch(88% .01 260);font:550 11px/1 var(--mono);font-variant-numeric:tabular-nums;cursor:pointer;box-shadow:0 6px 20px #0005;backdrop-filter:blur(12px);white-space:nowrap;transition:border-color 120ms,background 120ms,color 120ms}
    .dmt-fab.ico{width:30px;padding:0;justify-content:center;font-size:13px}
    .dmt-fab:hover{border-color:var(--ac);color:oklch(96% .01 260)}
    .dmt-fab.on{background:oklch(22% .07 210/.92);border-color:var(--ac);color:oklch(95% .03 210)}
    .dmt-pill-fps{display:inline-block;min-width:5ch;text-align:right;color:oklch(86% .02 260)}
    .dmt-pill-sep{color:oklch(48% .015 260)}
    .dmt-pill-sz{color:var(--dim)}
    .dmt-pill-cnt{display:inline-block;min-width:2.5ch;text-align:right;color:var(--ac)}

    /* Subtle Upright HUD Drawer */
    .dmt-drawer{position:fixed;bottom:52px;right:14px;z-index:10;width:min(368px,calc(100vw - 24px));max-height:min(66vh,540px);display:none;grid-template-rows:auto auto auto 1fr;border-radius:12px;border:1px solid var(--ln);background:var(--bg);opacity:calc(.45 + var(--hud-op) * .55);box-shadow:0 16px 48px #0007;backdrop-filter:blur(16px);pointer-events:auto;overflow:hidden;transition:left 240ms ease,right 240ms ease}
    .dmt-drawer.in3d{width:min(340px,calc(100vw - 24px));max-height:min(54vh,440px)}
    .dmt-drawer.flip{left:14px;right:auto}
    .dmt-drawer.open{display:grid}
    .dmt-head{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 9px;border-bottom:1px solid var(--ln);background:oklch(16% .014 260/calc(var(--hud-op) * .85))}
    .dmt-fab.spd{min-width:5.4ch;justify-content:center;padding:0 7px;color:var(--dim)}
    .dmt-fab.hid{display:none}
    .dmt-head-l{display:flex;align-items:center;gap:6px;min-width:0}
    .dmt-brand{font:700 11px/1 var(--mono);color:oklch(84% .03 210);letter-spacing:.02em;white-space:nowrap}
    .dmt-op-ctl{display:inline-flex;align-items:center;gap:3px;color:var(--dim);font:10px var(--mono)}
    .dmt-op-ctl input{width:42px;height:12px;accent-color:var(--ac);cursor:pointer;margin:0}
    .dmt-hbtns{display:flex;align-items:center;gap:3px;flex-shrink:0}
    .dmt-ibtn{display:inline-grid;place-items:center;width:24px;height:24px;padding:0;border-radius:6px;border:1px solid transparent;background:transparent;color:var(--dim);font:600 12px/1 var(--mono);cursor:pointer;transition:border-color 110ms,background 110ms,color 110ms}
    .dmt-ibtn:hover{border-color:var(--ln);background:var(--bg2);color:oklch(95% .01 260)}
    .dmt-ibtn.on{background:oklch(26% .08 210/.9);border-color:var(--ac);color:oklch(95% .04 210)}
    .dmt-ibtn.warn{background:oklch(26% .08 45/.9);border-color:oklch(72% .17 45);color:oklch(95% .03 45)}
    .dmt-btn{padding:3px 7px;border-radius:5px;border:1px solid var(--ln);background:var(--bg2);color:inherit;font:600 10px/1.15 var(--mono);cursor:pointer}
    .dmt-btn:hover{border-color:var(--ac)}

    /* Fixed-height single-line metrics bar (never wraps or shifts layout) */
    .dmt-metrics{display:grid;grid-template-columns:5.5ch 1fr auto auto;align-items:center;gap:8px;height:25px;padding:0 10px;border-bottom:1px solid var(--ln);background:oklch(11% .012 260/calc(var(--hud-op) * .75));font:500 10.5px/1 var(--mono);font-variant-numeric:tabular-nums;color:var(--dim);white-space:nowrap;overflow:hidden}
    .dmt-metrics span{overflow:hidden;text-overflow:ellipsis;cursor:help}
    .dmt-metrics b{color:oklch(89% .015 260);font-weight:600}

    .dmt-bar{display:grid;gap:5px;padding:6px 9px;border-bottom:1px solid var(--ln)}
    .dmt-tabs{display:flex;gap:3px}
    .dmt-tab{flex:1;padding:4px 5px;border-radius:6px;border:1px solid transparent;background:transparent;color:var(--dim);font:600 10.5px/1 var(--mono);cursor:pointer}
    .dmt-tab:hover{color:oklch(90% .01 260)}
    .dmt-tab.on{background:var(--bg2);border-color:var(--ln);color:oklch(94% .015 260)}
    .dmt-search{width:100%;padding:4px 7px;border-radius:6px;border:1px solid var(--ln);background:oklch(10% .01 260/.75);color:inherit;font:11px/1.25 var(--mono);outline:none}
    .dmt-search:focus{border-color:var(--ac)}
    .dmt-chips{display:flex;flex-wrap:wrap;gap:3px;align-items:center}
    .dmt-chip{padding:2px 6px;border-radius:999px;border:1px solid var(--ln);background:transparent;color:var(--dim);font:600 9.5px/1.15 var(--mono);cursor:pointer}
    .dmt-chip.on{background:oklch(24% .07 210/.9);border-color:var(--ac);color:oklch(95% .03 210)}

    .dmt-body{overflow:auto;padding:7px 9px;display:grid;gap:5px;align-content:start}
    .dmt-ev{display:grid;gap:2px;padding:5px 7px;border-radius:7px;border:1px solid var(--ln);border-left:2.5px solid var(--ec);background:var(--bg2);cursor:pointer}
    .dmt-ev:hover,.dmt-ev.sel{border-color:var(--ec)}
    .dmt-ev-top{display:flex;align-items:center;gap:5px;font:600 10.5px/1.2 var(--mono)}
    .dmt-ev-tag{padding:1px 4px;border-radius:3px;background:color-mix(in oklab,var(--ec) 18%,transparent);color:var(--ec);font-size:9px}
    .dmt-ev-ep{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}
    .dmt-ev-meta{color:var(--dim);font-size:9.5px;white-space:nowrap;font-variant-numeric:tabular-nums}
    .dmt-ev-ex{font:10px/1.25 var(--mono);color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .dmt-ev-detail{margin-top:4px;padding-top:4px;border-top:1px dashed var(--ln);display:grid;gap:4px}
    .dmt-pre{margin:0;padding:5px 6px;border-radius:5px;background:oklch(9% .01 260/.88);border:1px solid var(--ln);font:10px/1.3 var(--mono);max-height:125px;overflow:auto;white-space:pre-wrap;word-break:break-word;color:oklch(86% .015 260)}

    .dmt-sig,.dmt-attr{display:grid;gap:2px;padding:5px 7px;border-radius:7px;border:1px solid var(--ln);background:var(--bg2);font:10.5px/1.25 var(--mono)}
    .dmt-sig-row{display:flex;align-items:center;gap:5px;justify-content:space-between}
    .dmt-sig input{flex:1;min-width:0;padding:2px 5px;border-radius:4px;border:1px solid var(--ln);background:oklch(10% .01 260/.8);color:inherit;font:10.5px var(--mono)}
    .dmt-attr{cursor:pointer}
    .dmt-attr:hover{border-color:var(--ac)}
    .dmt-attr-k{color:oklch(75% .15 158)}
    .dmt-attr-v{color:var(--dim)}

    .dmt-wc{display:grid;gap:4px;padding:6px 8px;border-radius:7px;border:1px solid var(--ln);border-left:2.5px solid oklch(72% .18 305);background:var(--bg2);font:10.5px/1.25 var(--mono)}
    .dmt-wc-hd{display:flex;align-items:center;justify-content:space-between;gap:5px;cursor:pointer}
    .dmt-wc-hd:hover strong{color:var(--ac)}
    .dmt-wc-mode{padding:1px 4px;border-radius:3px;background:oklch(24% .06 305/.8);color:oklch(82% .12 305);font-size:9px}
    .dmt-wc-props{display:grid;gap:3px;padding-top:3px;border-top:1px dashed var(--ln)}
    .dmt-wc-pr{display:grid;grid-template-columns:minmax(5.5rem,auto) 1fr;align-items:center;gap:6px;font-size:10px}
    .dmt-wc-pr span{color:var(--dim);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .dmt-wc-pr input:not([type=checkbox]){width:100%;min-width:0;padding:2px 5px;border-radius:4px;border:1px solid var(--ln);background:oklch(10% .01 260/.8);color:inherit;font:10px var(--mono)}
    .dmt-wc-pr input[type=checkbox]{justify-self:start;accent-color:var(--ac);cursor:pointer;margin:0}
    .dmt-stage-grid{display:grid;gap:7px}
    .dmt-sl-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px}
    .dmt-sl{display:grid;gap:2px;font:500 10px/1.15 var(--mono);color:var(--dim);cursor:help}
    .dmt-sl-top{display:flex;justify-content:space-between;gap:4px;color:oklch(86% .012 260);font-variant-numeric:tabular-nums}
    .dmt-sl-top b{min-width:5ch;text-align:right;font-weight:600}
    .dmt-sl input[type=range]{width:100%;height:14px;accent-color:var(--ac);cursor:pointer;margin:0}
    .dmt-checks{display:flex;flex-wrap:wrap;gap:9px;font:10.5px var(--mono);color:var(--dim)}
    .dmt-checks label{display:inline-flex;align-items:center;gap:4px;cursor:pointer}
    .dmt-empty{padding:14px 6px;text-align:center;color:var(--dim);font:11px/1.4 var(--mono)}
  `

  // ---- Apply 3D transform CSS vars to <html> & HUD opacity to host ----
  const apply3dVars = () => {
    const r = doc.documentElement, v = state.view
    r.classList.toggle('dm-tools-3d', state.mode3d)
    r.classList.toggle('dm-tools-layers', state.mode3d && !!v.showLayers)
    r.style.setProperty('--dmt-ry', `${v.ry}deg`)
    r.style.setProperty('--dmt-rx', `${v.rx}deg`)
    r.style.setProperty('--dmt-tx', `${v.tx}vw`)
    r.style.setProperty('--dmt-ty', `${v.ty}vh`)
    r.style.setProperty('--dmt-tz', `${v.tz}px`)
    r.style.setProperty('--dmt-sc', String(v.scale))
    r.style.setProperty('--dmt-op', String(v.opacity))
    if (hostEl) hostEl.style.setProperty('--hud-op', String(v.hudOpacity))
    if (serverPlane) {
      serverPlane.classList.toggle('show', state.mode3d)
      serverPlane.classList.toggle('right', v.ry > 6)
    }
    renderVoidBackdrop()
  }

  const syncTopology = () => {
    if (!topoGroup) return
    topoGroup.innerHTML = ''
    topoLinks.length = 0
    if (!state.mode3d || !state.view.showLanes) return
    for (const r of state.routes.values()) {
      const col = `oklch(72% 0.16 ${r.hue})`
      const focused = !state.filterEndpoint || state.filterEndpoint === r.endpoint
      const op = state.filterEndpoint ? (focused ? 0.62 : 0.06) : 0.24
      for (const el of r.targets) {
        if (!el || !el.isConnected) continue
        const pathEl = doc.createElementNS('http://www.w3.org/2000/svg', 'path')
        pathEl.setAttribute('class', 'dmt-topo')
        pathEl.style.stroke = col; pathEl.style.opacity = String(op)
        const dotEl = doc.createElementNS('http://www.w3.org/2000/svg', 'circle')
        dotEl.setAttribute('class', 'dmt-topo-dot'); dotEl.setAttribute('r', '2.5')
        dotEl.style.fill = col; dotEl.style.opacity = String(Math.min(0.85, op * 1.9))
        topoGroup.appendChild(pathEl); topoGroup.appendChild(dotEl)
        topoLinks.push({ ep: r.endpoint, el, pathEl, dotEl })
      }
    }
  }

  const renderVoidBackdrop = () => {
    if (!shadow) return
    syncTopology()
    const hz = shadow.getElementById('dmt-horizon'), vd = shadow.getElementById('dmt-void')
    if (!hz || !vd) return
    const on = state.mode3d, v = state.view
    hz.classList.toggle('show', on)
    hz.classList.toggle('flip', v.ry > 6)
    vd.classList.toggle('show', on)
    if (!on) return
    const rawSaved = state.fullPageEstBytes > 0 ? Math.max(0, Math.min(100, (1 - state.wireBytes / state.fullPageEstBytes) * 100)) : 0
    const savedPct = rawSaved >= 99.5 && state.wireBytes > 0 ? 99 : Math.round(rawSaved)
    const savedTxt = state.fullPageEstBytes > 0 ? `-${savedPct}%` : ''
    hz.innerHTML = `<span>SERVER · ${state.routes.size}r</span><span class="dmt-hz-rule"></span><span class="dmt-hz-mid">WIRE · ${fmtB(state.wireBytes)}${savedTxt ? ' ' + savedTxt : ''} · ${v.slowMo}×</span><span class="dmt-hz-rule"></span><span>DOM · ${v.ry}° / ${v.rx}° · Z${v.tz}px${v.showLayers ? ' · LAYERS' : ''}</span>`
    const recent = state.events.slice(0, 22).reverse()
    const bars = recent.length
      ? recent.map((ev) => {
        const meta = KIND_META[ev.kind] || KIND_META.get
        const h = clamp(Math.round(Math.log2(Math.max(16, ev.bytes || 32)) * 1.45), 3, 16)
        const tip = `${ev.dir === 'out' ? '↑' : '↓'} ${ev.method || meta.label} ${ev.endpoint || ''} · ${fmtB(ev.bytes || 0)}${ev.morphMs != null ? ' · ' + ev.morphMs.toFixed(1) + 'ms' : ''} (click to replay)`
        return `<button type="button" class="dmt-sbar" data-replay="${ev.id}" style="--sc:${meta.color};height:${h}px" title="${esc(tip)}" aria-label="${esc(tip)}"></button>`
      }).join('')
      : `<span style="opacity:.6">drag void to orbit</span>`
    const metaTxt = state.fullPageEstBytes > 0
      ? `<span class="dmt-save-bar" title="Wire savings vs full-page reload (${rawSaved.toFixed(1)}%)"><i class="dmt-save-fill" style="width:${savedPct}%"></i></span><span title="Wire saved vs full-page reload · median morph">${savedPct}% saved${state.morphTimes.length ? ' · ' + medianMorph() : ''}</span>`
      : `<span>0 B wire</span>`
    vd.innerHTML = `<div class="dmt-spark">${bars}</div>${metaTxt}`
  }

  // ---- UI Rendering ----
  const scheduleRender = () => {
    if (uiDirty || !shadow) return
    uiDirty = true
    queueMicrotask(() => { uiDirty = false; renderUI() })
  }

  const buildDockTooltip = () => {
    const sz = runtimeSizes()
    const saved = state.fullPageEstBytes > 0 ? Math.max(0, (1 - state.wireBytes / state.fullPageEstBytes) * 100).toFixed(1) + '%' : '—'
    const gz = state.gzipRawBytes > 0 ? ` (${Math.max(0, (1 - state.gzipBytes / state.gzipRawBytes) * 100).toFixed(0)}% gz)` : ''
    const fpsDet = state.fpsBase && state.fps3d ? `${state.fps3d} 3D / ${state.fpsBase} base` : `${state.fpsLive || '—'}`
    return `dmax DevTools (Alt+Shift+D · 3D: Alt+Shift+3)\nFPS: ${fpsDet}\nBundle: ${sz.detail}\nWire: ${fmtB(state.wireBytes)}${gz} · Saved: ${saved}\nEvents: ${state.events.length} · Morphs: ${state.morphCount}${state.morphTimes.length ? ' (' + medianMorph() + ')' : ''}${state.activeSse ? ' · Live SSE: ' + state.activeSse : ''}`
  }

  // Updates fixed-width FPS slots in place with zero reflow / layout shift
  const updateFpsBadge = () => {
    if (!shadow) return
    const txt = state.fpsLive ? `${state.fpsLive}fps` : '—fps'
    const fpsTip = state.fpsBase && state.fps3d
      ? `Live FPS · 3D overlay: ${state.fps3d} fps · App baseline (no 3D): ${state.fpsBase} fps`
      : `Live frame rate (${txt})`
    const mFps = shadow.getElementById('dmt-m-fps')
    if (mFps) { mFps.textContent = txt; mFps.title = fpsTip }
    const pFps = shadow.getElementById('dmt-pill-fps')
    if (pFps) pFps.textContent = txt
    const fab = shadow.getElementById('dmt-fab')
    if (fab) fab.title = buildDockTooltip()
  }

  const medianMorph = () => {
    if (!state.morphTimes.length) return '—'
    const s = [...state.morphTimes].sort((a, b) => a - b)
    return s[s.length >> 1].toFixed(1) + 'ms'
  }

  const renderServerRoutes = () => {
    if (!serverPlane) return
    const routes = Array.from(state.routes.values())
    const activeEp = state.filterEndpoint
    serverPlane.innerHTML = `<div class="dmt-srv-head" title="Backend routes — click any route to isolate its traffic"><span>Routes</span><span>${routes.length}</span></div>`
      + (routes.length
        ? `<div class="dmt-ports">${routes.map((r) => {
          const ph = `oklch(72% 0.17 ${r.hue})`
          const sel = activeEp === r.endpoint
          return `<button type="button" class="dmt-port${sel ? ' active' : ''}" data-route="${esc(r.endpoint)}" style="--ph:${ph}" title="Filter traffic by route ${esc(r.endpoint)} (${r.count} pkts · ${fmtB(r.bytes)})"><div class="dmt-port-top"><span class="dmt-led"></span><span class="dmt-port-ep">${esc(r.endpoint)}</span></div><div class="dmt-port-meta"><span>${r.count}${r.sseOpen ? ' · SSE' : ''}</span><span>${fmtB(r.bytes)}</span></div></button>`
        }).join('')}</div>`
        : `<div class="dmt-empty">Interact with page</div>`)
  }

  const renderTabBody = () => {
    const body = shadow.getElementById('dmt-body')
    if (!body) return

    if (state.tab === 'traffic') {
      const list = state.events.filter(matchesFilter)
      if (!list.length) {
        body.innerHTML = `<div class="dmt-empty">No matching traffic</div>`
        return
      }
      body.innerHTML = list.slice(0, 60).map((ev) => {
        const meta = KIND_META[ev.kind] || KIND_META.get
        const sel = state.selectedId === ev.id
        const tag = ev.dir === 'out' ? `↑ ${ev.method}` : `↓ ${ev.sseEvent || meta.label}`
        const mInfo = ev.morphMs != null ? ` · ${ev.morphMs.toFixed(1)}ms` : ev.durMs != null ? ` · ${ev.durMs}ms` : ''
        return `<div class="dmt-ev${sel ? ' sel' : ''}" data-ev-id="${ev.id}" style="--ec:${meta.color}">
          <div class="dmt-ev-top"><span class="dmt-ev-tag">${esc(tag)}</span><span class="dmt-ev-ep">${esc(ev.endpoint || ev.url)}</span><span class="dmt-ev-meta">${fmtB(ev.bytes || 0)}${mInfo}</span></div>
          <div class="dmt-ev-ex">${esc(ev.excerpt || '')}</div>
          ${sel ? `<div class="dmt-ev-detail">
            <div class="dmt-chips">
              <button type="button" class="dmt-btn" data-replay="${ev.id}" title="Replay this packet in 3D slow-mo">↻ 3D</button>
              <button type="button" class="dmt-btn" data-route-pick="${esc(ev.endpoint || '')}" title="Filter to route ${esc(ev.endpoint || '')}">Route</button>
              ${(ev.targets || []).map((t) => `<button type="button" class="dmt-btn" data-pulse="${esc(t)}" title="Highlight ${esc(t)} on page">${esc(t)}</button>`).join('')}
            </div>
            <pre class="dmt-pre">${esc(ev.payload || ev.url || '')}</pre>
          </div>` : ''}
        </div>`
      }).join('')
      return
    }

    if (state.tab === 'signals') {
      const q = state.search.toLowerCase()
      const sigs = scanSignals().filter((s) => !q || s.key.toLowerCase().includes(q) || JSON.stringify(s.val ?? '').toLowerCase().includes(q))
      if (!sigs.length) { body.innerHTML = `<div class="dmt-empty">No matching signals</div>`; return }
      body.innerHTML = sigs.map((s) => {
        const raw = typeof s.val === 'string' ? s.val : JSON.stringify(s.val)
        const editable = s.scope === 'dm' && (typeof s.val === 'string' || typeof s.val === 'number' || typeof s.val === 'boolean')
        return `<div class="dmt-sig">
          <div class="dmt-sig-row"><strong style="color:${s.scope === 'wc' ? 'oklch(75% .17 305)' : 'oklch(75% .17 158)'}">${s.scope === 'wc' ? '_wc ' : 'dm.'}${esc(s.key)}</strong><span class="dmt-ev-meta">${typeof s.val}</span></div>
          ${editable
            ? `<div class="dmt-sig-row"><input data-sig-edit="${esc(s.key)}" value="${esc(raw)}" title="Edit dm.${esc(s.key)} and press Enter"></div>`
            : `<pre class="dmt-pre" style="max-height:90px">${esc(JSON.stringify(s.val, null, 2))}</pre>`}
        </div>`
      }).join('')
      return
    }

    if (state.tab === 'wc') {
      const q = state.search.toLowerCase()
      const list = scanWcs().filter((w) => !q || w.label.toLowerCase().includes(q) || w.props.some((p) => p.key.toLowerCase().includes(q)))
      body._wcEls = list.map((w) => w.el)
      if (!list.length) { body.innerHTML = `<div class="dmt-empty">No web components or _wc scopes</div>`; return }
      body.innerHTML = `<div class="dmt-chips" style="margin-bottom:2px"><button type="button" class="dmt-btn${state.view.showWcs ? ' on' : ''}" data-toggle-wcs title="Highlight all WC islands directly on the page">◫ 3D WC Tags: ${state.view.showWcs ? 'On' : 'Off'}</button></div>`
        + list.map((w, wi) => `<div class="dmt-wc">
          <div class="dmt-wc-hd" data-wc-pulse="${wi}" title="Click to scroll to &amp; pulse &lt;${esc(w.tag)}&gt;"><strong>&lt;${esc(w.label)}&gt;</strong><span class="dmt-wc-mode">${w.mode}</span></div>
          ${w.props.length ? `<div class="dmt-wc-props">${w.props.map((p) => {
            const t = typeof p.val
            if (t === 'boolean') return `<label class="dmt-wc-pr"><span>${esc(p.key)}</span><input type="checkbox" data-wc-idx="${wi}" data-wc-prop="${esc(p.key)}" data-wc-type="bool"${p.val ? ' checked' : ''}></label>`
            if (t === 'number') return `<label class="dmt-wc-pr"><span>${esc(p.key)}</span><input type="number" step="any" data-wc-idx="${wi}" data-wc-prop="${esc(p.key)}" data-wc-type="num" value="${esc(p.val)}"></label>`
            if (t === 'string' || p.val == null) return `<label class="dmt-wc-pr"><span>${esc(p.key)}</span><input type="text" data-wc-idx="${wi}" data-wc-prop="${esc(p.key)}" data-wc-type="str" value="${esc(p.val ?? '')}"></label>`
            return `<div class="dmt-wc-pr"><span>${esc(p.key)}</span><code style="color:var(--dim);overflow:hidden;text-overflow:ellipsis">${esc(clip(JSON.stringify(p.val), 36))}</code></div>`
          }).join('')}</div>` : ''}
        </div>`).join('')
      return
    }

    if (state.tab === 'attrs') {
      const q = state.search.toLowerCase()
      const rows = scanDmAttrs().filter((r) => !q || r.tag.includes(q) || r.id.toLowerCase().includes(q) || r.attrs.some(([k, v]) => k.includes(q) || v.toLowerCase().includes(q)))
      body._attrEls = rows.map((r) => r.el)
      if (!rows.length) { body.innerHTML = `<div class="dmt-empty">No [data-m-*] attributes</div>`; return }
      body.innerHTML = rows.map((r, i) => `<div class="dmt-attr" data-attr-idx="${i}" title="Click to scroll to &amp; pulse element">
        <div><strong>&lt;${esc(r.tag)}${r.id ? '#' + esc(r.id) : ''}&gt;</strong></div>
        ${r.attrs.map(([k, v]) => `<div><span class="dmt-attr-k">${esc(k)}</span>${v ? `=<span class="dmt-attr-v">"${esc(clip(v, 44))}"</span>` : ''}</div>`).join('')}
      </div>`).join('')
      return
    }

    if (state.tab === 'stage') {
      const v = state.view
      const sl = (key, lbl, tip, min, max, step, unit) =>
        `<label class="dmt-sl" title="${esc(tip)}"><span class="dmt-sl-top"><span>${lbl}</span><b>${v[key]}${unit}</b></span><input type="range" data-cam="${key}" min="${min}" max="${max}" step="${step}" value="${v[key]}"></label>`
      const presets = [['xray', 'Side', 'Side X-Ray (-32° reveal, routes left)'], ['deep', 'Deep', 'Deep perspective (-46° reveal, more Z depth)'], ['iso', 'Iso', 'Top-down isometric tilt'], ['flip', 'Flip', 'Mirror flip (+32° reveal, routes right, HUD left)'], ['flat', 'Flat', 'Reset to flat 2D viewport']]
      body.innerHTML = `<div class="dmt-stage-grid">
        <div class="dmt-chips">
          ${presets.map(([k, l, tip]) => `<button type="button" class="dmt-btn" data-preset="${k}" title="${esc(tip)}">${l}</button>`).join('')}
        </div>
        <div class="dmt-sl-grid">
          ${sl('ry', 'Angle', 'Horizontal 3D reveal angle (rotateY) — or drag dark 3D background', -58, 58, 1, '°')}
          ${sl('rx', 'Pitch', 'Vertical 3D tilt angle (rotateX) — or drag dark 3D background', -25, 28, 1, '°')}
          ${sl('tx', 'Shift', 'Horizontal viewport position (vw)', -24, 26, 1, 'vw')}
          ${sl('tz', 'Depth', '3D camera Z depth (px)', -200, 60, 5, 'px')}
          ${sl('scale', 'Scale', '3D viewport scale factor', 0.55, 1, 0.02, '×')}
          ${sl('opacity', 'Page α', 'Tilted page surface opacity', 0.35, 1, 0.02, '')}
          ${sl('hudOpacity', 'HUD α', 'DevTools & Server Routes window opacity', 0.28, 0.98, 0.02, '')}
          ${sl('slowMo', 'Speed', 'Slow-motion traffic flight speed (0.05× ultra-slow to 1.2×)', 0.05, 1.2, 0.05, '×')}
        </div>
        <div class="dmt-checks">
          <label title="Solo mode: drop older in-flight packets when new traffic arrives"><input type="checkbox" data-cam-chk="solo"${v.solo ? ' checked' : ''}> Solo</label>
          <label title="Show curved 3D traffic lanes between server routes and page targets"><input type="checkbox" data-cam-chk="showLanes"${v.showLanes ? ' checked' : ''}> Lanes</label>
          <label title="Show fading color-graded outlines on morphed DOM elements"><input type="checkbox" data-cam-chk="showOutlines"${v.showOutlines ? ' checked' : ''}> Rings</label>
          <label title="Show payload excerpts inside flying 3D packet cards"><input type="checkbox" data-cam-chk="showExcerpts"${v.showExcerpts ? ' checked' : ''}> Labels</label>
          <label title="Show clickable violet badges over Web Component islands"><input type="checkbox" data-cam-chk="showWcs"${v.showWcs ? ' checked' : ''}> WCs</label>
          <label title="Morph churn heatmap: highlight frequently morphed targets (spots data-m-v opportunities)"><input type="checkbox" data-cam-chk="showHeat"${v.showHeat ? ' checked' : ''}> Heat</label>
          <label title="3D exploded Z-layers separating cards, WC islands &amp; dialogs"><input type="checkbox" data-cam-chk="showLayers"${v.showLayers ? ' checked' : ''}> Layers</label>
        </div>
      </div>`
    }
  }

  const renderUI = () => {
    if (!shadow) return
    apply3dVars()
    renderServerRoutes()
    syncWcOverlays()
    syncHeatOverlays()

    const sz = runtimeSizes()
    const dock = shadow.getElementById('dmt-dock'), fab = shadow.getElementById('dmt-fab'), fab3d = shadow.getElementById('dmt-fab-3d'), fabSpd = shadow.getElementById('dmt-fab-spd'), fabSolo = shadow.getElementById('dmt-fab-solo'), drw = shadow.getElementById('dmt-drawer')
    if (dock) dock.classList.toggle('active', state.open || state.mode3d)
    if (fab) {
      fab.classList.toggle('on', state.open)
      fab.title = buildDockTooltip()
      shadow.getElementById('dmt-pill-sz').textContent = sz.short
      shadow.getElementById('dmt-cnt').textContent = String(state.events.length)
    }
    if (fab3d) fab3d.classList.toggle('on', state.mode3d)
    if (fabSpd) { fabSpd.classList.toggle('hid', !state.mode3d); fabSpd.textContent = `${state.view.slowMo}×` }
    if (fabSolo) { fabSolo.classList.toggle('hid', !state.mode3d); fabSolo.classList.toggle('on', state.view.solo) }
    if (drw) {
      drw.classList.toggle('open', state.open)
      drw.classList.toggle('in3d', state.mode3d)
      drw.classList.toggle('flip', state.mode3d && state.view.ry > 6)
    }

    const b3d = shadow.getElementById('dmt-3d-btn'), bp = shadow.getElementById('dmt-pause-btn'), bSolo = shadow.getElementById('dmt-solo-btn'), hOp = shadow.getElementById('dmt-hud-op'), hSpd = shadow.getElementById('dmt-hud-spd')
    if (b3d) b3d.classList.toggle('on', state.mode3d)
    if (bSolo) bSolo.classList.toggle('on', state.view.solo)
    if (bp) { bp.classList.toggle('warn', state.paused); bp.textContent = state.paused ? '▶' : '⏸'; bp.title = state.paused ? 'Resume traffic capture' : 'Pause traffic capture' }
    if (hOp) hOp.value = String(state.view.hudOpacity)
    if (hSpd) hSpd.value = String(state.view.slowMo)

    const mSz = shadow.getElementById('dmt-m-size'), mWire = shadow.getElementById('dmt-m-wire'), mMorph = shadow.getElementById('dmt-m-morph')
    const saved = state.fullPageEstBytes > 0 ? Math.max(0, (1 - state.wireBytes / state.fullPageEstBytes) * 100).toFixed(0) + '%' : ''
    const gzRatio = state.gzipRawBytes > 0 ? Math.max(0, (1 - state.gzipBytes / state.gzipRawBytes) * 100).toFixed(0) + '% gz' : ''
    if (mSz) { mSz.textContent = sz.short; mSz.title = sz.detail }
    if (mWire) { mWire.textContent = `${fmtB(state.wireBytes)}${saved ? ' · -' + saved : ''}`; mWire.title = `Cumulative wire payload: ${fmtB(state.wireBytes)}${gzRatio ? ' (' + gzRatio + ')' : ''}${saved ? ' · ' + saved + ' smaller than full-page reload' : ''}` }
    if (mMorph) { mMorph.textContent = `${state.morphCount}m`; mMorph.title = `Morphed targets: ${state.morphCount}${state.morphTimes.length ? ' · median morph: ' + medianMorph() : ''}` }
    updateFpsBadge()

    for (const btn of shadow.querySelectorAll('.dmt-tab')) btn.classList.toggle('on', btn.dataset.tab === state.tab)
    const chips = shadow.getElementById('dmt-chips')
    if (chips) {
      chips.style.display = state.tab === 'traffic' ? 'flex' : 'none'
      const kinds = [['all', 'All'], ['sse', 'SSE'], ['write', 'Writes'], ['get', 'GET'], ['morph', 'Morph'], ['signal', 'Sig']]
      chips.innerHTML = kinds.map(([k, l]) => `<button type="button" class="dmt-chip${state.filterKind === k ? ' on' : ''}" data-kind="${k}">${l}</button>`).join('')
        + (state.filterEndpoint ? `<button type="button" class="dmt-chip on" data-clear-ep title="Clear route filter">${esc(state.filterEndpoint)} ×</button>` : '')
    }
    const srch = shadow.getElementById('dmt-search')
    if (srch) srch.style.display = state.tab === 'stage' ? 'none' : 'block'
    if (state.open) renderTabBody()
  }

  // ---- Replay helper ----
  const replay = (evId) => {
    if (!state.mode3d) { state.mode3d = true; state.open = false; apply3dVars() }
    const list = evId ? state.events.filter((e) => e.id === evId) : state.events.filter(matchesFilter).slice(0, 6).reverse()
    list.forEach((ev, idx) => setTimeout(() => spawnPacket(ev), idx * 240))
    scheduleRender()
  }

  // ---- Mount Shadow DOM Host on <html> (outside <body>!) ----
  const mount = () => {
    if (hostEl) return
    if (!doc.getElementById('dm-tools-stage-css')) {
      const st = doc.createElement('style')
      st.id = 'dm-tools-stage-css'; st.textContent = STAGE_CSS
      ;(doc.head || doc.documentElement).appendChild(st)
    }
    hostEl = doc.createElement('dm-tools-host')
    shadow = hostEl.attachShadow({ mode: 'open' })
    shadow.innerHTML = `<style>${SHADOW_CSS}</style>
      <div class="dmt-horizon" id="dmt-horizon" aria-hidden="true"></div>
      <svg class="dmt-lanes" id="dmt-lanes" aria-hidden="true"><g id="dmt-topo"></g></svg>
      <div class="dmt-wcs" id="dmt-wcs"></div>
      <div class="dmt-wcs" id="dmt-heat" aria-hidden="true"></div>
      <div class="dmt-pulses" id="dmt-pulses" aria-hidden="true"></div>
      <div class="dmt-pkts" id="dmt-pkts"></div>
      <aside class="dmt-server" id="dmt-server" aria-label="3D Server Routes"></aside>
      <div class="dmt-void" id="dmt-void" aria-label="3D Traffic Sparkline and Wire Savings"></div>
      <div class="dmt-dock" id="dmt-dock">
        <button type="button" class="dmt-fab ico hid" id="dmt-fab-solo" aria-label="Solo packet focus" title="Solo mode: drop older in-flight packets when new traffic arrives">◉</button>
        <button type="button" class="dmt-fab spd hid" id="dmt-fab-spd" aria-label="Cycle slow-mo speed" title="Click to cycle packet speed (0.05× ultra-slow → 1×)">0.25×</button>
        <button type="button" class="dmt-fab ico" id="dmt-fab-3d" aria-label="Toggle 3D X-Ray" title="Toggle 3D X-Ray traffic stage (Alt+Shift+3) · drag dark space to orbit">◫</button>
        <button type="button" class="dmt-fab" id="dmt-fab" aria-label="Toggle dmax DevTools">⚡<span class="dmt-pill-fps" id="dmt-pill-fps">—fps</span><span class="dmt-pill-sep">·</span><span class="dmt-pill-sz" id="dmt-pill-sz">19.3KB</span><span class="dmt-pill-sep">·</span><span class="dmt-pill-cnt" id="dmt-cnt">0</span></button>
      </div>
      <section class="dmt-drawer" id="dmt-drawer" aria-label="dmax DevTools">
        <header class="dmt-head">
          <div class="dmt-head-l">
            <span class="dmt-brand" title="dmax DevTools (Alt+Shift+D)">⚡</span>
            <label class="dmt-op-ctl" title="Tool window opacity (α)"><span>α</span><input type="range" id="dmt-hud-op" data-cam="hudOpacity" min="0.28" max="0.98" step="0.02" value="0.88" aria-label="Tool window opacity"></label>
            <label class="dmt-op-ctl" title="Packet slow-mo speed (0.05× ultra-slow to 1.2×)"><span>⏱</span><input type="range" id="dmt-hud-spd" data-cam="slowMo" min="0.05" max="1.2" step="0.05" value="0.25" aria-label="Packet speed"></label>
          </div>
          <div class="dmt-hbtns">
            <button type="button" class="dmt-ibtn" id="dmt-solo-btn" aria-label="Solo packet focus" title="Solo mode: drop older in-flight packets when new traffic arrives">◉</button>
            <button type="button" class="dmt-ibtn" id="dmt-3d-btn" aria-label="Toggle 3D X-Ray" title="Toggle 3D X-Ray stage (minimizes drawer) · Alt+Shift+3">◫</button>
            <button type="button" class="dmt-ibtn" id="dmt-replay-btn" aria-label="Replay 3D" title="Replay recent filtered packets in 3D slow-mo">↻</button>
            <button type="button" class="dmt-ibtn" id="dmt-pause-btn" aria-label="Pause" title="Pause traffic capture">⏸</button>
            <button type="button" class="dmt-ibtn" id="dmt-clear-btn" aria-label="Clear" title="Clear captured traffic &amp; routes">⌫</button>
            <button type="button" class="dmt-ibtn" id="dmt-close-btn" aria-label="Minimize" title="Minimize to telemetry pill · Esc">—</button>
          </div>
        </header>
        <div class="dmt-metrics" id="dmt-metrics"><b id="dmt-m-fps">—fps</b><span id="dmt-m-wire">0 B</span><span id="dmt-m-size">19.3KB</span><b id="dmt-m-morph">0m</b></div>
        <div class="dmt-bar">
          <div class="dmt-tabs">
            <button type="button" class="dmt-tab on" data-tab="traffic" title="HTTP, SSE &amp; morph traffic timeline">Traffic</button>
            <button type="button" class="dmt-tab" data-tab="signals" title="Live dm.* &amp; _wc host signals">Signals</button>
            <button type="button" class="dmt-tab" data-tab="wc" title="Web Components &amp; live prop controls">WC</button>
            <button type="button" class="dmt-tab" data-tab="attrs" title="Page [data-m-*] bindings">Attrs</button>
            <button type="button" class="dmt-tab" data-tab="stage" title="3D reveal angle, depth, opacity &amp; speed">3D</button>
          </div>
          <input type="search" class="dmt-search" id="dmt-search" placeholder="Filter…" aria-label="Filter devtools">
          <div class="dmt-chips" id="dmt-chips"></div>
        </div>
        <div class="dmt-body" id="dmt-body"></div>
      </section>`

    doc.documentElement.appendChild(hostEl)
    svgLanes = shadow.getElementById('dmt-lanes')
    topoGroup = shadow.getElementById('dmt-topo')
    wcLayer = shadow.getElementById('dmt-wcs')
    heatLayer = shadow.getElementById('dmt-heat')
    pktLayer = shadow.getElementById('dmt-pkts')
    pulseLayer = shadow.getElementById('dmt-pulses')
    serverPlane = shadow.getElementById('dmt-server')

    // Wire events inside Shadow DOM
    shadow.getElementById('dmt-fab').addEventListener('click', () => api.toggle())
    shadow.getElementById('dmt-fab-3d').addEventListener('click', () => api.toggle3d())
    shadow.getElementById('dmt-fab-solo').addEventListener('click', () => { state.view.solo = !state.view.solo; if (state.view.solo) dropActivePackets(1); scheduleRender() })
    shadow.getElementById('dmt-fab-spd').addEventListener('click', () => {
      const i = SPEED_STEPS.findIndex((s) => s > state.view.slowMo + 0.001)
      setSlowMo(SPEED_STEPS[i >= 0 ? i : 0])
    })
    shadow.getElementById('dmt-solo-btn').addEventListener('click', () => { state.view.solo = !state.view.solo; if (state.view.solo) dropActivePackets(1); scheduleRender() })
    shadow.getElementById('dmt-3d-btn').addEventListener('click', () => api.toggle3d())
    shadow.getElementById('dmt-replay-btn').addEventListener('click', () => replay())
    shadow.getElementById('dmt-pause-btn').addEventListener('click', () => api.pause(!state.paused))
    shadow.getElementById('dmt-clear-btn').addEventListener('click', () => api.clear())
    shadow.getElementById('dmt-close-btn').addEventListener('click', () => api.close())
    shadow.getElementById('dmt-search').addEventListener('input', (e) => { state.search = e.target.value; scheduleRender() })

    shadow.addEventListener('click', (e) => {
      const t = e.target.closest?.('button,[data-ev-id],[data-attr-idx],[data-wc-pulse]')
      if (!t) return
      if (t.dataset.tab) { state.tab = t.dataset.tab; scheduleRender(); return }
      if (t.dataset.kind) { state.filterKind = t.dataset.kind; scheduleRender(); return }
      if (t.hasAttribute('data-clear-ep')) { state.filterEndpoint = ''; scheduleRender(); return }
      if (t.dataset.route) { state.filterEndpoint = state.filterEndpoint === t.dataset.route ? '' : t.dataset.route; scheduleRender(); return }
      if (t.dataset.routePick != null) { e.stopPropagation(); state.filterEndpoint = t.dataset.routePick; scheduleRender(); return }
      if (t.hasAttribute('data-toggle-wcs')) { state.view.showWcs = !state.view.showWcs; scheduleRender(); return }
      if (t.dataset.wcPulse != null) {
        const body = shadow.getElementById('dmt-body'), el = body?._wcEls?.[+t.dataset.wcPulse]
        if (el) { el.scrollIntoView?.({ behavior: 'smooth', block: 'center' }); pulseTarget(el, 'sse', `<${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}>`) }
        return
      }
      if (t.dataset.replay) { e.stopPropagation(); replay(+t.dataset.replay); return }
      if (t.dataset.pulse) { e.stopPropagation(); pulseTarget(t.dataset.pulse, 'morph', t.dataset.pulse); return }
      if (t.dataset.preset && CAM_PRESETS[t.dataset.preset]) {
        Object.assign(state.view, CAM_PRESETS[t.dataset.preset])
        if (t.dataset.preset !== 'flat') state.mode3d = true
        scheduleRender(); return
      }
      if (t.dataset.evId) { const id = +t.dataset.evId; state.selectedId = state.selectedId === id ? 0 : id; scheduleRender(); return }
      if (t.dataset.attrIdx != null) {
        const body = shadow.getElementById('dmt-body'), el = body?._attrEls?.[+t.dataset.attrIdx]
        if (el) { el.scrollIntoView?.({ behavior: 'smooth', block: 'center' }); pulseTarget(el, 'get', `<${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}>`) }
      }
    })

    const setSlowMo = (val) => {
      const prev = Math.max(0.05, state.view.slowMo), next = clamp(+val, 0.05, 1.2)
      state.view.slowMo = next
      // Smoothly rescale remaining flight duration of in-flight non-frozen packets
      const now = nowMs()
      for (const p of activePackets) {
        if (p.frozen || now < p.t0) continue
        const u = clamp((now - p.t0) / p.dur, 0, 0.99)
        p.dur = Math.max(260, Math.round(p.dur * (prev / next)))
        p.t0 = now - u * p.dur
      }
      for (const inp of shadow.querySelectorAll('input[data-cam="slowMo"]')) inp.value = String(next)
      const fabSpd = shadow.getElementById('dmt-fab-spd')
      if (fabSpd) fabSpd.textContent = `${next}×`
      renderVoidBackdrop()
    }

    shadow.addEventListener('input', (e) => {
      const t = e.target
      if (t.dataset.cam) {
        if (t.dataset.cam === 'slowMo') setSlowMo(+t.value)
        else {
          state.view[t.dataset.cam] = +t.value
          if (t.dataset.cam === 'hudOpacity') {
            for (const inp of shadow.querySelectorAll('input[data-cam="hudOpacity"]')) if (inp !== t) inp.value = t.value
          }
          apply3dVars()
        }
        const b = t.previousElementSibling?.querySelector?.('b')
        if (b) b.textContent = `${t.value}${t.dataset.cam === 'ry' || t.dataset.cam === 'rx' ? '°' : t.dataset.cam === 'tx' ? 'vw' : t.dataset.cam === 'tz' ? 'px' : t.dataset.cam === 'scale' || t.dataset.cam === 'slowMo' ? '×' : ''}`
      }
    })

    shadow.addEventListener('change', (e) => {
      const t = e.target
      if (t.dataset.camChk) {
        state.view[t.dataset.camChk] = !!t.checked
        if (t.dataset.camChk === 'solo' && state.view.solo) dropActivePackets(1)
        scheduleRender(); return
      }
      if (t.dataset.wcProp != null) {
        const body = shadow.getElementById('dmt-body'), host = body?._wcEls?.[+t.dataset.wcIdx]
        if (!host) return
        const k = t.dataset.wcProp, tp = t.dataset.wcType
        const next = tp === 'bool' ? !!t.checked : tp === 'num' ? Number(t.value) : t.value
        try {
          if (k in host && k !== 'style' && k !== 'id' && k !== 'className') host[k] = next
          else if (typeof globalThis.dmSetHost === 'function') globalThis.dmSetHost(host, k, next)
        } catch (_) {}
        pulseTarget(host, 'sse', `<${host.tagName.toLowerCase()}> ${k}=${clip(next, 16)}`)
        if (state.view.showWcs) syncWcOverlays()
        return
      }
      if (t.dataset.sigEdit && typeof globalThis.dmSet === 'function') {
        const k = t.dataset.sigEdit, cur = globalThis.dm?.[k], v = t.value
        const next = typeof cur === 'number' ? Number(v) : typeof cur === 'boolean' ? (v === 'true') : v
        globalThis.dmSet(k, next); scheduleRender()
      }
    })

    scheduleRender()
    if (typeof win.requestAnimationFrame === 'function') rafId = win.requestAnimationFrame(tick)
  }

  const onKey = (e) => {
    if (e.altKey && e.shiftKey && (e.key === 'D' || e.key === 'd')) { e.preventDefault(); api.toggle() }
    else if (e.altKey && e.shiftKey && e.key === '3') { e.preventDefault(); api.toggle3d() }
    else if (e.key === 'Escape' && state.open) { api.close() }
  }

  let orbit = null
  const onOrbitDown = (e) => {
    if (!state.mode3d || e.target !== doc.documentElement) return
    e.preventDefault()
    doc.documentElement.classList.add('dm-tools-orbiting')
    win.getSelection?.()?.removeAllRanges?.()
    orbit = { x: e.clientX, y: e.clientY, ry: state.view.ry, rx: state.view.rx }
  }
  const onOrbitMove = (e) => {
    if (!orbit) return
    state.view.ry = clamp(Math.round(orbit.ry + (e.clientX - orbit.x) * 0.25), -58, 58)
    state.view.rx = clamp(Math.round(orbit.rx - (e.clientY - orbit.y) * 0.2), -25, 28)
    apply3dVars()
  }
  const onOrbitUp = () => {
    if (!orbit) return
    orbit = null
    doc.documentElement.classList.remove('dm-tools-orbiting')
    if (state.open && state.tab === 'stage') scheduleRender()
  }

  const boot = () => {
    installDmaxHooks()
    if (!origHandles.applyEls) win.addEventListener('load', installDmaxHooks, { once: true })
    for (const ev of ['pointerdown', 'submit', 'input', 'change']) doc.addEventListener(ev, trackUserEl, true)
    doc.addEventListener('pointerdown', onOrbitDown)
    win.addEventListener('pointermove', onOrbitMove)
    win.addEventListener('pointerup', onOrbitUp)
    doc.addEventListener('keydown', onKey)
    mount()
  }

  installFetchHook()
  installDmaxHooks()

  const api = globalThis.dmTools = {
    open() { state.open = true; scheduleRender() },
    close() { state.open = false; scheduleRender() },
    toggle() { state.open = !state.open; scheduleRender() },
    set3d(on) {
      state.mode3d = !!on
      if (state.mode3d) state.open = false
      else { for (const p of activePackets) { p.cardEl.remove(); p.pathEl?.remove() } activePackets.length = 0 }
      scheduleRender()
    },
    toggle3d() { api.set3d(!state.mode3d) },
    setView(patch) { Object.assign(state.view, patch || {}); scheduleRender() },
    setFilter(patch) {
      if (!patch) return
      if ('kind' in patch) state.filterKind = patch.kind || 'all'
      if ('endpoint' in patch) state.filterEndpoint = patch.endpoint || ''
      if ('query' in patch) state.search = patch.query || ''
      scheduleRender()
    },
    pause(on = !state.paused) { state.paused = !!on; scheduleRender() },
    clear() { dropActivePackets(0); state.events.length = 0; state.routes.clear(); state.heat.clear(); state.wireBytes = state.gzipBytes = state.gzipRawBytes = state.fullPageEstBytes = state.morphCount = 0; state.morphTimes.length = 0; state.selectedId = 0; scheduleRender() },
    replay,
    highlight: pulseTarget,
    getState: () => ({ ...state, routes: Array.from(state.routes.values()), heatTargets: state.heat.size, activePackets: activePackets.length, frozenPackets: activePackets.filter((p) => p.frozen).length }),
    destroy() {
      alive = false
      if (rafId && typeof win.cancelAnimationFrame === 'function') win.cancelAnimationFrame(rafId)
      doc.documentElement.classList.remove('dm-tools-3d', 'dm-tools-layers', 'dm-tools-orbiting')
      for (const ev of ['pointerdown', 'submit', 'input', 'change']) doc.removeEventListener(ev, trackUserEl, true)
      doc.removeEventListener('pointerdown', onOrbitDown)
      win.removeEventListener('pointermove', onOrbitMove)
      win.removeEventListener('pointerup', onOrbitUp)
      doc.removeEventListener('keydown', onKey)
      hostEl?.remove(); hostEl = shadow = null
      doc.getElementById('dm-tools-stage-css')?.remove()
      if (origHandles.applyEls) globalThis.applyDmaxPatchElements = origHandles.applyEls
      if (origHandles.applySigs) globalThis.applyDmaxPatchSigs = origHandles.applySigs
      if (origHandles.fetchDesc) Object.defineProperty(win, 'fetch', origHandles.fetchDesc)
      else if (origHandles.innerFetch) win.fetch = origHandles.innerFetch
      delete globalThis.dmTools
    }
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot, { once: true })
  else boot()
})()
