// @js-check
// dm-tools.js — Universal zero-dependency dmax DevTools + 3D X-Ray Traffic Visualizer
(() => {
  if (globalThis.dmTools || typeof document === 'undefined') return

  const doc = document, win = window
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
  const PORT_HUES = [210, 305, 45, 158, 252, 345, 115, 185]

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
    tab: 'traffic', // traffic | signals | attrs | stage
    filterKind: 'all', // all | sse | write | get | morph | signal
    filterEndpoint: '',
    search: '',
    selectedId: 0,
    view: { ry: -32, rx: 7, tx: 13, ty: 0, tz: -40, scale: 0.78, opacity: 0.92, slowMo: 0.38, showLanes: true, showOutlines: true, showExcerpts: true },
    events: [],
    ports: new Map(), // endpoint -> { id, endpoint, hue, count, bytes, sseOpen, lastKind, lastAt }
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

  let nextEvId = 1, nextPortNum = 1
  let lastActionEl = null, lastActionAt = 0
  let hostEl = null, shadow = null, svgLanes = null, pktLayer = null, pulseLayer = null, serverPlane = null
  let uiDirty = false, rafId = 0, alive = true
  const activePackets = [] // { id, ev, dir, kind, portEp, targetSel, targetEl, t0, dur, cardEl, pathEl, dotEl }
  const activePulses = []  // { el, boxEl, t0, dur }
  const origHandles = { applyEls: null, applySigs: null, fetchDesc: null, innerFetch: null }

  const trackUserEl = (e) => {
    const t = e.target
    if (!t || (hostEl && (t === hostEl || hostEl.contains(t)))) return
    if (t.nodeType === 1) {
      lastActionEl = t.closest?.('[data-m-get],[data-m-post],[data-m-put],[data-m-patch],[data-m-delete],button,form,input,select,a') || t
      lastActionAt = nowMs()
    }
  }

  const ensurePort = (ep, kind) => {
    let p = state.ports.get(ep)
    if (!p) {
      const idx = nextPortNum++
      p = { num: idx, endpoint: ep, hue: PORT_HUES[(idx - 1) % PORT_HUES.length], count: 0, bytes: 0, sseOpen: 0, lastKind: kind, lastAt: Date.now() }
      state.ports.set(ep, p)
    }
    p.count++; p.lastKind = kind; p.lastAt = Date.now()
    return p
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
    const p = ensurePort(ev.endpoint || '/direct', ev.kind)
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
    if (ev.dir === 'in' && ev.targets?.length) state.morphCount += ev.targets.length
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

  const rectCenter = (el) => {
    if (!el || !el.getBoundingClientRect) return { x: win.innerWidth * 0.65, y: win.innerHeight * 0.45 }
    const r = el.getBoundingClientRect()
    if (r.width === 0 && r.height === 0) return { x: win.innerWidth * 0.65, y: win.innerHeight * 0.45 }
    return { x: r.left + r.width * 0.5, y: r.top + Math.min(r.height * 0.5, 120) }
  }

  const portAnchor = (ep) => {
    const btn = serverPlane && serverPlane.querySelector(`[data-port="${typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(ep) : ep.replace(/"/g, '\\"')}"]`)
    if (btn) {
      const r = btn.getBoundingClientRect()
      const rightSide = state.view.ry > 6
      return { x: rightSide ? r.left + 6 : r.right - 6, y: r.top + r.height * 0.5 }
    }
    const rightSide = state.view.ry > 6
    return { x: rightSide ? win.innerWidth - 180 : 180, y: win.innerHeight * 0.42 }
  }

  const pulseTarget = (elOrSel, kind = 'morph', label = '') => {
    if (!pulseLayer || !state.view.showOutlines) return
    const el = typeof elOrSel === 'string' ? resolveTargetEl(elOrSel) : elOrSel
    if (!el || el === doc.body || el === doc.documentElement) return
    const r = el.getBoundingClientRect()
    if (r.width < 2 && r.height < 2) return
    const meta = KIND_META[kind] || KIND_META.morph
    const box = doc.createElement('div')
    box.className = 'dmt-pulse'
    box.style.setProperty('--pc', meta.color)
    box.style.left = `${r.left - 3}px`; box.style.top = `${r.top - 3}px`
    box.style.width = `${r.width + 6}px`; box.style.height = `${r.height + 6}px`
    if (label) box.innerHTML = `<span class="dmt-pulse-tag">${esc(clip(label, 42))}</span>`
    pulseLayer.appendChild(box)
    const dur = Math.round(1300 / Math.max(0.35, state.view.slowMo))
    activePulses.push({ el, boxEl: box, t0: nowMs(), dur })
  }

  const spawnPacket = (ev) => {
    if (!pktLayer || !svgLanes) return
    const targets = ev.targets && ev.targets.length ? ev.targets.slice(0, 3) : ['']
    const meta = KIND_META[ev.kind] || KIND_META.get
    const baseDur = ev.kind === 'sse' ? 560 : 680
    const dur = Math.max(260, Math.round(baseDur / Math.max(0.15, state.view.slowMo)))

    targets.forEach((sel, idx) => {
      const tEl = resolveTargetEl(sel, ev.sourceEl)
      const pathEl = doc.createElementNS('http://www.w3.org/2000/svg', 'path')
      pathEl.setAttribute('class', 'dmt-lane')
      pathEl.style.stroke = meta.color
      if (state.view.showLanes) svgLanes.appendChild(pathEl)

      const card = doc.createElement('button')
      card.type = 'button'
      card.className = 'dmt-car'
      card.style.setProperty('--cc', meta.color)
      card.style.setProperty('--cs', meta.soft)
      const dirGlyph = ev.dir === 'out' ? '→ SRV' : '← PAGE'
      const tagTxt = ev.method && ev.dir === 'out' ? ev.method : (ev.sseEvent || meta.label)
      const subTxt = sel || ev.endpoint || ''
      card.innerHTML = `<div class="dmt-car-top"><span class="dmt-car-badge">${esc(tagTxt)}</span><span class="dmt-car-dir">${dirGlyph}</span><span class="dmt-car-b">${fmtB(ev.bytes || 0)}</span></div>`
        + (state.view.showExcerpts ? `<div class="dmt-car-ex">${esc(clip(ev.excerpt || subTxt, 38))}</div>` : '')
      card.addEventListener('click', (e) => { e.stopPropagation(); state.selectedId = ev.id; state.open = true; state.tab = 'traffic'; scheduleRender() })
      pktLayer.appendChild(card)

      activePackets.push({
        ev, dir: ev.dir, kind: ev.kind, portEp: ev.endpoint || '/direct',
        targetSel: sel, targetEl: tEl, t0: nowMs() + idx * 110, dur,
        cardEl: card, pathEl: state.view.showLanes ? pathEl : null, pulsed: false
      })
    })
  }

  // ---- Animation loop (packets + pulses + dual FPS meter) ----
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

    for (let i = activePackets.length - 1; i >= 0; i--) {
      const p = activePackets[i]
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
      // Smooth cubic ease-in-out
      const u = raw < 0.5 ? 4 * raw * raw * raw : 1 - ((-2 * raw + 2) ** 3) / 2
      const aPort = portAnchor(p.portEp), aPage = rectCenter(p.targetEl)
      const p0 = p.dir === 'out' ? aPage : aPort
      const p3 = p.dir === 'out' ? aPort : aPage
      const dx = p3.x - p0.x, lift = Math.min(120, Math.max(40, Math.abs(dx) * 0.22)) * (p.dir === 'out' ? -1 : 1)
      const c1x = p0.x + dx * 0.35, c1y = p0.y + lift
      const c2x = p0.x + dx * 0.65, c2y = p3.y + lift * 0.65
      const m = 1 - u
      const x = m * m * m * p0.x + 3 * m * m * u * c1x + 3 * m * u * u * c2x + u * u * u * p3.x
      const y = m * m * m * p0.y + 3 * m * m * u * c1y + 3 * m * u * u * c2y + u * u * u * p3.y
      const arcScale = 0.86 + Math.sin(u * Math.PI) * 0.22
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
      const r = pu.el.getBoundingClientRect()
      pu.boxEl.style.left = `${r.left - 3}px`; pu.boxEl.style.top = `${r.top - 3}px`
      pu.boxEl.style.width = `${r.width + 6}px`; pu.boxEl.style.height = `${r.height + 6}px`
      pu.boxEl.style.opacity = String(u < 0.12 ? u / 0.12 : (1 - (u - 0.12) / 0.88) ** 1.4)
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
    const p = ensurePort(meta.endpoint, 'sse')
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
    const found = []
    try {
      for (const r of performance.getEntriesByType('resource')) {
        if (/(?:dmax|dm-style|dm-tools)(?:\.min)?\.js/.test(r.name)) {
          const name = r.name.split('/').pop().split('?')[0]
          const xfer = r.transferSize || r.encodedBodySize || 0
          if (xfer) found.push(`${name}: ${fmtB(xfer)}`)
        }
      }
    } catch (_) {}
    return found.length ? found.join(' · ') : 'dmax 19.3 KB br (83% vs 113 KB raw)'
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
      transform-style:preserve-3d;transform-origin:50% 45%;
      transform:translate3d(var(--dmt-tx,13vw),var(--dmt-ty,0px),var(--dmt-tz,-40px))
                rotateY(var(--dmt-ry,-32deg)) rotateX(var(--dmt-rx,7deg)) scale(var(--dmt-sc,0.78));
      opacity:var(--dmt-op,0.92);
      transition:transform 360ms cubic-bezier(.16,1,.3,1),opacity 220ms ease,box-shadow 360ms ease;
      border-radius:14px;max-height:100vh;overflow:auto !important;
      box-shadow:0 36px 96px rgba(0,0,0,.68),0 0 0 1px oklch(74% .14 225/.38),inset 0 1px 0 oklch(100% 0 0/.12);
      will-change:transform;
    }
  `

  const SHADOW_CSS = `
    :host{position:fixed;inset:0;z-index:2147483640;pointer-events:none;font:12.5px/1.4 ui-sans-serif,system-ui,-apple-system,sans-serif;color:oklch(93% .01 260);--bg:oklch(14% .016 260/.93);--bg2:oklch(20% .018 260/.94);--ln:oklch(32% .022 260/.85);--dim:oklch(70% .02 260);--ac:oklch(74% .16 210);--mono:ui-monospace,'SF Mono',Menlo,Consolas,monospace}
    *{box-sizing:border-box}
    svg.dmt-lanes{position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2}
    .dmt-lane{fill:none;stroke-width:2.2;stroke-linecap:round;stroke-dasharray:6 5;filter:drop-shadow(0 0 6px currentColor);animation:dmt-flow .75s linear infinite}
    @keyframes dmt-flow{to{stroke-dashoffset:-22}}
    .dmt-pkts,.dmt-pulses{position:fixed;inset:0;pointer-events:none}
    .dmt-pkts{z-index:5}
    .dmt-pulses{z-index:3}
    .dmt-pulse{position:fixed;border:2px solid var(--pc);border-radius:8px;box-shadow:0 0 0 2px color-mix(in oklab,var(--pc) 28%,transparent),0 0 22px color-mix(in oklab,var(--pc) 42%,transparent);pointer-events:none}
    .dmt-pulse-tag{position:absolute;top:-22px;left:0;padding:2px 7px;border-radius:5px;background:oklch(12% .02 260/.94);border:1px solid var(--pc);color:var(--pc);font:600 10.5px/1.2 var(--mono);white-space:nowrap;box-shadow:0 4px 12px #0006}
    .dmt-car{position:fixed;left:0;top:0;pointer-events:auto;cursor:pointer;display:grid;gap:2px;min-width:130px;max-width:240px;padding:6px 9px;border-radius:9px;border:1px solid var(--cc);background:color-mix(in oklab,var(--cs) 82%,oklch(10% .01 260));color:oklch(96% .01 260);box-shadow:0 8px 26px #0009,0 0 18px color-mix(in oklab,var(--cc) 38%,transparent);text-align:left;font:500 11px/1.25 var(--mono);will-change:transform,opacity}
    .dmt-car:hover{filter:brightness(1.15)}
    .dmt-car-top{display:flex;align-items:center;gap:6px}
    .dmt-car-badge{padding:1px 5px;border-radius:4px;background:var(--cc);color:oklch(14% .02 260);font-weight:750;font-size:9.5px;letter-spacing:.03em}
    .dmt-car-dir{font-size:9.5px;color:var(--cc);font-weight:650}
    .dmt-car-b{margin-left:auto;color:var(--dim);font-size:10px}
    .dmt-car-ex{color:oklch(90% .015 260);font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}

    /* 3D Server Backend Plane */
    .dmt-server{position:fixed;left:22px;top:50%;z-index:4;width:236px;max-height:76vh;overflow:auto;pointer-events:auto;padding:12px;border-radius:14px;border:1px solid oklch(46% .08 230/.6);background:linear-gradient(160deg,oklch(15% .025 255/.9),oklch(11% .02 270/.94));box-shadow:0 24px 64px #000a,inset 0 1px 0 oklch(100% 0 0/.12);backdrop-filter:blur(14px);transform:perspective(1100px) translateY(-50%) rotateY(22deg) rotateX(4deg);transform-origin:left center;display:none;gap:8px;transition:left 300ms ease,right 300ms ease,transform 300ms ease}
    .dmt-server.show{display:grid}
    .dmt-server.right{left:auto;right:22px;transform:perspective(1100px) translateY(-50%) rotateY(-22deg) rotateX(4deg);transform-origin:right center}
    .dmt-srv-head{display:flex;align-items:center;justify-content:space-between;gap:6px;padding-bottom:6px;border-bottom:1px solid var(--ln)}
    .dmt-srv-head strong{font:700 11px/1.2 var(--mono);text-transform:uppercase;letter-spacing:.08em;color:oklch(82% .12 210)}
    .dmt-srv-sub{font:500 10px/1.2 var(--mono);color:var(--dim)}
    .dmt-ports{display:grid;gap:6px}
    .dmt-port{display:grid;gap:2px;width:100%;text-align:left;padding:7px 9px;border-radius:9px;border:1px solid oklch(36% .04 260);border-left:3.5px solid var(--ph);background:oklch(18% .02 260/.88);color:inherit;cursor:pointer;transition:border-color 140ms,background 140ms,transform 120ms}
    .dmt-port:hover{border-color:var(--ph);transform:translateX(2px)}
    .dmt-port.active{background:color-mix(in oklab,var(--ph) 18%,oklch(16% .02 260));border-color:var(--ph);box-shadow:0 0 16px color-mix(in oklab,var(--ph) 30%,transparent)}
    .dmt-port-top{display:flex;align-items:center;gap:6px;font:650 11px/1.2 var(--mono)}
    .dmt-led{width:7px;height:7px;border-radius:999px;background:var(--ph);box-shadow:0 0 8px var(--ph);flex:none}
    .dmt-port-ep{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .dmt-port-meta{display:flex;justify-content:space-between;font:500 10px/1.2 var(--mono);color:var(--dim)}

    /* Floating FAB & Upright HUD Drawer */
    .dmt-dock{position:fixed;bottom:16px;right:16px;z-index:10;display:flex;align-items:center;gap:6px;pointer-events:auto}
    .dmt-fab{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 11px;border-radius:999px;border:1px solid var(--ln);background:var(--bg);color:oklch(94% .01 260);font:600 12px/1 var(--mono);cursor:pointer;box-shadow:0 10px 28px #0006;backdrop-filter:blur(12px);transition:border-color 140ms,transform 120ms,background 140ms}
    .dmt-fab:hover{border-color:var(--ac);transform:translateY(-1px)}
    .dmt-fab.on{background:oklch(24% .08 210/.96);border-color:var(--ac);color:oklch(96% .03 210);box-shadow:0 0 20px oklch(70% .16 210/.35)}
    .dmt-fab-cnt{padding:1px 6px;border-radius:999px;background:oklch(26% .04 260);font-size:10.5px;color:var(--ac)}

    .dmt-drawer{position:fixed;bottom:60px;right:16px;z-index:10;width:min(420px,calc(100vw - 24px));max-height:min(74vh,620px);display:none;grid-template-rows:auto auto auto 1fr auto;border-radius:14px;border:1px solid var(--ln);background:var(--bg);box-shadow:0 24px 68px #0009,inset 0 1px 0 oklch(100% 0 0/.08);backdrop-filter:blur(18px);pointer-events:auto;overflow:hidden;transition:left 260ms ease,right 260ms ease,width 220ms ease}
    .dmt-drawer.in3d{width:min(365px,calc(100vw - 24px));max-height:min(58vh,500px)}
    .dmt-drawer.flip{left:16px;right:auto}
    .dmt-drawer.open{display:grid}
    .dmt-head{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:9px 11px;border-bottom:1px solid var(--ln);background:oklch(17% .018 260/.85)}
    .dmt-title{display:flex;align-items:center;gap:6px;font:700 12px/1 var(--mono);letter-spacing:.03em}
    .dmt-hbtns{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
    .dmt-btn{padding:4px 7px;border-radius:6px;border:1px solid var(--ln);background:var(--bg2);color:inherit;font:600 10.5px/1.1 var(--mono);cursor:pointer;transition:border-color 120ms,background 120ms}
    .dmt-btn:hover{border-color:var(--ac)}
    .dmt-btn.on{background:oklch(28% .09 210);border-color:var(--ac);color:oklch(95% .04 210)}
    .dmt-btn.warn{background:oklch(26% .08 45);border-color:oklch(72% .17 45)}

    .dmt-metrics{display:flex;flex-wrap:wrap;gap:6px 10px;padding:6px 11px;border-bottom:1px solid var(--ln);background:oklch(12% .014 260/.7);font:500 10.5px/1.25 var(--mono);color:var(--dim)}
    .dmt-metrics b{color:oklch(92% .02 260);font-weight:650}

    .dmt-bar{display:grid;gap:6px;padding:7px 11px;border-bottom:1px solid var(--ln)}
    .dmt-tabs{display:flex;gap:4px}
    .dmt-tab{flex:1;padding:5px 6px;border-radius:7px;border:1px solid transparent;background:transparent;color:var(--dim);font:600 11px/1 var(--mono);cursor:pointer}
    .dmt-tab:hover{color:oklch(92% .01 260)}
    .dmt-tab.on{background:var(--bg2);border-color:var(--ln);color:oklch(95% .02 260)}
    .dmt-search{width:100%;padding:5px 8px;border-radius:7px;border:1px solid var(--ln);background:oklch(11% .012 260);color:inherit;font:11.5px/1.3 var(--mono);outline:none}
    .dmt-search:focus{border-color:var(--ac)}
    .dmt-chips{display:flex;flex-wrap:wrap;gap:4px;align-items:center}
    .dmt-chip{padding:3px 7px;border-radius:999px;border:1px solid var(--ln);background:transparent;color:var(--dim);font:600 10px/1.1 var(--mono);cursor:pointer}
    .dmt-chip.on{background:oklch(24% .07 210);border-color:var(--ac);color:oklch(95% .03 210)}

    .dmt-body{overflow:auto;padding:8px 11px;display:grid;gap:6px;align-content:start}
    .dmt-ev{display:grid;gap:3px;padding:6px 8px;border-radius:8px;border:1px solid oklch(28% .02 260);border-left:3px solid var(--ec);background:oklch(17% .016 260/.82);cursor:pointer}
    .dmt-ev:hover,.dmt-ev.sel{border-color:var(--ec);background:oklch(20% .024 260/.92)}
    .dmt-ev-top{display:flex;align-items:center;gap:6px;font:600 11px/1.2 var(--mono)}
    .dmt-ev-tag{padding:1px 5px;border-radius:4px;background:color-mix(in oklab,var(--ec) 20%,transparent);color:var(--ec);font-size:9.5px}
    .dmt-ev-ep{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1}
    .dmt-ev-meta{color:var(--dim);font-size:10px;white-space:nowrap}
    .dmt-ev-ex{font:10.5px/1.3 var(--mono);color:var(--dim);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .dmt-ev-detail{margin-top:5px;padding-top:5px;border-top:1px dashed var(--ln);display:grid;gap:5px}
    .dmt-pre{margin:0;padding:6px 7px;border-radius:6px;background:oklch(10% .012 260);border:1px solid var(--ln);font:10.5px/1.35 var(--mono);max-height:140px;overflow:auto;white-space:pre-wrap;word-break:break-word;color:oklch(88% .015 260)}

    .dmt-sig,.dmt-attr{display:grid;gap:3px;padding:6px 8px;border-radius:8px;border:1px solid oklch(28% .02 260);background:oklch(17% .016 260/.82);font:11px/1.3 var(--mono)}
    .dmt-sig-row{display:flex;align-items:center;gap:6px;justify-content:space-between}
    .dmt-sig input{flex:1;min-width:0;padding:3px 6px;border-radius:5px;border:1px solid var(--ln);background:oklch(11% .012 260);color:inherit;font:11px var(--mono)}
    .dmt-attr{cursor:pointer}
    .dmt-attr:hover{border-color:var(--ac)}
    .dmt-attr-k{color:oklch(75% .16 158)}
    .dmt-attr-v{color:var(--dim)}

    .dmt-stage-grid{display:grid;gap:9px}
    .dmt-sl{display:grid;gap:3px;font:500 11px/1.2 var(--mono);color:var(--dim)}
    .dmt-sl-top{display:flex;justify-content:space-between;color:oklch(90% .015 260)}
    .dmt-sl input[type=range]{width:100%;accent-color:var(--ac);cursor:pointer}
    .dmt-checks{display:flex;flex-wrap:wrap;gap:10px;font:11px var(--mono);color:oklch(88% .015 260)}
    .dmt-checks label{display:inline-flex;align-items:center;gap:5px;cursor:pointer}
    .dmt-empty{padding:18px 8px;text-align:center;color:var(--dim);font:11.5px/1.5 var(--mono)}
    .dmt-foot{display:flex;justify-content:space-between;align-items:center;padding:5px 11px;border-top:1px solid var(--ln);font:10px var(--mono);color:var(--dim);background:oklch(12% .014 260/.75)}
  `

  // ---- Apply 3D transform CSS vars to <html> ----
  const apply3dVars = () => {
    const r = doc.documentElement, v = state.view
    r.classList.toggle('dm-tools-3d', state.mode3d)
    r.style.setProperty('--dmt-ry', `${v.ry}deg`)
    r.style.setProperty('--dmt-rx', `${v.rx}deg`)
    r.style.setProperty('--dmt-tx', `${v.tx}vw`)
    r.style.setProperty('--dmt-ty', `${v.ty}vh`)
    r.style.setProperty('--dmt-tz', `${v.tz}px`)
    r.style.setProperty('--dmt-sc', String(v.scale))
    r.style.setProperty('--dmt-op', String(v.opacity))
    if (serverPlane) {
      serverPlane.classList.toggle('show', state.mode3d)
      serverPlane.classList.toggle('right', v.ry > 6)
    }
  }

  // ---- UI Rendering ----
  const scheduleRender = () => {
    if (uiDirty || !shadow) return
    uiDirty = true
    queueMicrotask(() => { uiDirty = false; renderUI() })
  }

  const updateFpsBadge = () => {
    const el = shadow && shadow.getElementById('dmt-fps')
    if (!el) return
    const extra = state.fpsBase && state.fps3d ? ` (base ${state.fpsBase})` : ''
    el.textContent = `${state.fpsLive || '—'} fps${extra}`
  }

  const medianMorph = () => {
    if (!state.morphTimes.length) return '—'
    const s = [...state.morphTimes].sort((a, b) => a - b)
    return s[s.length >> 1].toFixed(1) + 'ms'
  }

  const renderServerPorts = () => {
    if (!serverPlane) return
    const ports = Array.from(state.ports.values())
    const activeEp = state.filterEndpoint
    serverPlane.innerHTML = `<div class="dmt-srv-head"><strong>Server Ports</strong><span class="dmt-srv-sub">${ports.length} active</span></div>`
      + (ports.length
        ? `<div class="dmt-ports">${ports.map((p) => {
          const ph = `oklch(72% 0.17 ${p.hue})`
          const sel = activeEp === p.endpoint
          return `<button type="button" class="dmt-port${sel ? ' active' : ''}" data-port="${esc(p.endpoint)}" style="--ph:${ph}" title="Click to filter traffic by ${esc(p.endpoint)}"><div class="dmt-port-top"><span class="dmt-led"></span><span class="dmt-port-ep">:${String(p.num).padStart(2, '0')} ${esc(p.endpoint)}</span></div><div class="dmt-port-meta"><span>${p.count} pkt${p.count === 1 ? '' : 's'}${p.sseOpen ? ' · LIVE SSE' : ''}</span><span>${fmtB(p.bytes)}</span></div></button>`
        }).join('')}</div>`
        : `<div class="dmt-empty">Interact with the tilted page to see live ports &amp; packets.</div>`)
  }

  const renderTabBody = () => {
    const body = shadow.getElementById('dmt-body')
    if (!body) return

    if (state.tab === 'traffic') {
      const list = state.events.filter(matchesFilter)
      if (!list.length) {
        body.innerHTML = `<div class="dmt-empty">No matching traffic yet.<br>Interact with the page or click <b>Replay</b> / <b>3D X-Ray</b>.</div>`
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
              <button type="button" class="dmt-btn" data-replay="${ev.id}">Replay 3D</button>
              <button type="button" class="dmt-btn" data-port-pick="${esc(ev.endpoint || '')}">Filter port</button>
              ${(ev.targets || []).map((t) => `<button type="button" class="dmt-btn" data-pulse="${esc(t)}">Pulse ${esc(t)}</button>`).join('')}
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
      if (!sigs.length) { body.innerHTML = `<div class="dmt-empty">No signals matching filter.</div>`; return }
      body.innerHTML = sigs.map((s, idx) => {
        const raw = typeof s.val === 'string' ? s.val : JSON.stringify(s.val)
        const editable = s.scope === 'dm' && (typeof s.val === 'string' || typeof s.val === 'number' || typeof s.val === 'boolean')
        return `<div class="dmt-sig">
          <div class="dmt-sig-row"><strong style="color:${s.scope === 'wc' ? 'oklch(75% .17 305)' : 'oklch(75% .17 158)'}">${s.scope === 'wc' ? '_wc ' : 'dm.'}${esc(s.key)}</strong><span class="dmt-ev-meta">${typeof s.val}</span></div>
          ${editable
            ? `<div class="dmt-sig-row"><input data-sig-edit="${esc(s.key)}" value="${esc(raw)}"></div>`
            : `<pre class="dmt-pre" style="max-height:90px">${esc(JSON.stringify(s.val, null, 2))}</pre>`}
        </div>`
      }).join('')
      return
    }

    if (state.tab === 'attrs') {
      const q = state.search.toLowerCase()
      const rows = scanDmAttrs().filter((r) => !q || r.tag.includes(q) || r.id.toLowerCase().includes(q) || r.attrs.some(([k, v]) => k.includes(q) || v.toLowerCase().includes(q)))
      body._attrEls = rows.map((r) => r.el)
      if (!rows.length) { body.innerHTML = `<div class="dmt-empty">No [data-m-*] attributes found.</div>`; return }
      body.innerHTML = rows.map((r, i) => `<div class="dmt-attr" data-attr-idx="${i}">
        <div><strong>&lt;${esc(r.tag)}${r.id ? '#' + esc(r.id) : ''}&gt;</strong></div>
        ${r.attrs.map(([k, v]) => `<div><span class="dmt-attr-k">${esc(k)}</span>${v ? `=<span class="dmt-attr-v">"${esc(clip(v, 48))}"</span>` : ''}</div>`).join('')}
      </div>`).join('')
      return
    }

    if (state.tab === 'stage') {
      const v = state.view
      const sl = (key, lbl, min, max, step, unit) =>
        `<label class="dmt-sl"><span class="dmt-sl-top"><span>${lbl}</span><b>${v[key]}${unit}</b></span><input type="range" data-cam="${key}" min="${min}" max="${max}" step="${step}" value="${v[key]}"></label>`
      body.innerHTML = `<div class="dmt-stage-grid">
        <div class="dmt-chips">
          ${Object.entries({ xray: 'Side X-Ray', deep: 'Deep 3D', iso: 'Isometric', flip: 'Mirror Flip', flat: 'Flat' }).map(([k, l]) => `<button type="button" class="dmt-btn" data-preset="${k}">${l}</button>`).join('')}
        </div>
        ${sl('ry', 'Reveal Angle (rotateY)', -58, 58, 1, '°')}
        ${sl('rx', 'Tilt Pitch (rotateX)', -25, 28, 1, '°')}
        ${sl('tx', 'Horizontal Shift (X)', -24, 26, 1, 'vw')}
        ${sl('tz', '3D Depth (Z)', -200, 60, 5, 'px')}
        ${sl('scale', 'Viewport Scale', 0.55, 1, 0.02, '×')}
        ${sl('opacity', 'Page Transparency', 0.35, 1, 0.02, '')}
        ${sl('slowMo', 'Traffic Slow-Mo Speed', 0.15, 1.5, 0.05, '×')}
        <div class="dmt-checks">
          <label><input type="checkbox" data-cam-chk="showLanes"${v.showLanes ? ' checked' : ''}> 3D Lanes</label>
          <label><input type="checkbox" data-cam-chk="showOutlines"${v.showOutlines ? ' checked' : ''}> Morph Outlines</label>
          <label><input type="checkbox" data-cam-chk="showExcerpts"${v.showExcerpts ? ' checked' : ''}> Packet Excerpts</label>
        </div>
      </div>`
    }
  }

  const renderUI = () => {
    if (!shadow) return
    apply3dVars()
    renderServerPorts()

    const fab = shadow.getElementById('dmt-fab'), fab3d = shadow.getElementById('dmt-fab-3d'), drw = shadow.getElementById('dmt-drawer')
    if (fab) { fab.classList.toggle('on', state.open); shadow.getElementById('dmt-cnt').textContent = String(state.events.length) }
    if (fab3d) fab3d.classList.toggle('on', state.mode3d)
    if (drw) {
      drw.classList.toggle('open', state.open)
      drw.classList.toggle('in3d', state.mode3d)
      drw.classList.toggle('flip', state.mode3d && state.view.ry > 6)
    }

    const b3d = shadow.getElementById('dmt-3d-btn'), bp = shadow.getElementById('dmt-pause-btn')
    if (b3d) b3d.classList.toggle('on', state.mode3d)
    if (bp) { bp.classList.toggle('warn', state.paused); bp.textContent = state.paused ? 'Resume' : 'Pause' }

    const metrics = shadow.getElementById('dmt-metrics')
    if (metrics) {
      const saved = state.fullPageEstBytes > 0 ? Math.max(0, (1 - state.wireBytes / state.fullPageEstBytes) * 100).toFixed(1) + '%' : '—'
      const gzRatio = state.gzipRawBytes > 0 ? Math.max(0, (1 - state.gzipBytes / state.gzipRawBytes) * 100).toFixed(0) + '% gz' : ''
      const mVal = state.morphCount ? (state.morphTimes.length ? `${state.morphCount} (${medianMorph()})` : String(state.morphCount)) : (state.morphTimes.length ? medianMorph() : '0')
      metrics.innerHTML = `<span>${esc(runtimeSizes())}</span><span>Wire: <b>${fmtB(state.wireBytes)}</b>${gzRatio ? ' (' + gzRatio + ')' : ''}</span><span>Saved: <b>${saved}</b></span><span>Morphs: <b>${mVal}</b></span><span>FPS: <b id="dmt-fps">${state.fpsLive || '—'}</b></span>`
    }

    for (const btn of shadow.querySelectorAll('.dmt-tab')) btn.classList.toggle('on', btn.dataset.tab === state.tab)
    const chips = shadow.getElementById('dmt-chips')
    if (chips) {
      chips.style.display = state.tab === 'traffic' ? 'flex' : 'none'
      const kinds = [['all', 'All'], ['sse', 'SSE'], ['write', 'Writes'], ['get', 'GET'], ['morph', 'Morphs'], ['signal', 'Signals']]
      chips.innerHTML = kinds.map(([k, l]) => `<button type="button" class="dmt-chip${state.filterKind === k ? ' on' : ''}" data-kind="${k}">${l}</button>`).join('')
        + (state.filterEndpoint ? `<button type="button" class="dmt-chip on" data-clear-ep>Port: ${esc(state.filterEndpoint)} ×</button>` : '')
    }
    const srch = shadow.getElementById('dmt-search')
    if (srch) srch.style.display = state.tab === 'stage' ? 'none' : 'block'
    if (state.open) renderTabBody()
  }

  // ---- Replay helper ----
  const replay = (evId) => {
    if (!state.mode3d) { state.mode3d = true; apply3dVars() }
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
      <svg class="dmt-lanes" id="dmt-lanes" aria-hidden="true"></svg>
      <div class="dmt-pulses" id="dmt-pulses" aria-hidden="true"></div>
      <div class="dmt-pkts" id="dmt-pkts"></div>
      <aside class="dmt-server" id="dmt-server" aria-label="3D Server Endpoint Ports"></aside>
      <div class="dmt-dock">
        <button type="button" class="dmt-fab" id="dmt-fab-3d" title="Toggle 3D X-Ray Traffic Stage (Alt+Shift+3)">◫ 3D</button>
        <button type="button" class="dmt-fab" id="dmt-fab" title="Toggle dmax DevTools (Alt+Shift+D)">⚡ Tools <span class="dmt-fab-cnt" id="dmt-cnt">0</span></button>
      </div>
      <section class="dmt-drawer" id="dmt-drawer" aria-label="dmax DevTools">
        <header class="dmt-head">
          <div class="dmt-title"><span>⚡ dmax tools</span></div>
          <div class="dmt-hbtns">
            <button type="button" class="dmt-btn" id="dmt-3d-btn" title="Tilt viewport in 3D X-Ray">3D X-Ray</button>
            <button type="button" class="dmt-btn" id="dmt-replay-btn" title="Replay recent filtered packets in 3D slow-mo">Replay</button>
            <button type="button" class="dmt-btn" id="dmt-pause-btn">Pause</button>
            <button type="button" class="dmt-btn" id="dmt-clear-btn">Clear</button>
            <button type="button" class="dmt-btn" id="dmt-close-btn" aria-label="Close">×</button>
          </div>
        </header>
        <div class="dmt-metrics" id="dmt-metrics"></div>
        <div class="dmt-bar">
          <div class="dmt-tabs">
            <button type="button" class="dmt-tab on" data-tab="traffic">Traffic</button>
            <button type="button" class="dmt-tab" data-tab="signals">Signals</button>
            <button type="button" class="dmt-tab" data-tab="attrs">DM Attrs</button>
            <button type="button" class="dmt-tab" data-tab="stage">3D Stage</button>
          </div>
          <input type="search" class="dmt-search" id="dmt-search" placeholder="Search endpoint, #target, signal, payload…" aria-label="Search devtools">
          <div class="dmt-chips" id="dmt-chips"></div>
        </div>
        <div class="dmt-body" id="dmt-body"></div>
        <footer class="dmt-foot"><span>Alt+Shift+D drawer · Alt+Shift+3 X-Ray</span><span id="dmt-slow-lbl">Slow-mo 0.38×</span></footer>
      </section>`

    doc.documentElement.appendChild(hostEl)
    svgLanes = shadow.getElementById('dmt-lanes')
    pktLayer = shadow.getElementById('dmt-pkts')
    pulseLayer = shadow.getElementById('dmt-pulses')
    serverPlane = shadow.getElementById('dmt-server')

    // Wire events inside Shadow DOM
    shadow.getElementById('dmt-fab').addEventListener('click', () => api.toggle())
    shadow.getElementById('dmt-fab-3d').addEventListener('click', () => api.toggle3d())
    shadow.getElementById('dmt-3d-btn').addEventListener('click', () => api.toggle3d())
    shadow.getElementById('dmt-replay-btn').addEventListener('click', () => replay())
    shadow.getElementById('dmt-pause-btn').addEventListener('click', () => api.pause(!state.paused))
    shadow.getElementById('dmt-clear-btn').addEventListener('click', () => api.clear())
    shadow.getElementById('dmt-close-btn').addEventListener('click', () => api.close())
    shadow.getElementById('dmt-search').addEventListener('input', (e) => { state.search = e.target.value; scheduleRender() })

    shadow.addEventListener('click', (e) => {
      const t = e.target.closest?.('button,[data-ev-id],[data-attr-idx]')
      if (!t) return
      if (t.dataset.tab) { state.tab = t.dataset.tab; scheduleRender(); return }
      if (t.dataset.kind) { state.filterKind = t.dataset.kind; scheduleRender(); return }
      if (t.hasAttribute('data-clear-ep')) { state.filterEndpoint = ''; scheduleRender(); return }
      if (t.dataset.port) { state.filterEndpoint = state.filterEndpoint === t.dataset.port ? '' : t.dataset.port; scheduleRender(); return }
      if (t.dataset.portPick != null) { e.stopPropagation(); state.filterEndpoint = t.dataset.portPick; scheduleRender(); return }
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

    shadow.addEventListener('input', (e) => {
      const t = e.target
      if (t.dataset.cam) {
        state.view[t.dataset.cam] = +t.value
        if (t.dataset.cam === 'slowMo') { const l = shadow.getElementById('dmt-slow-lbl'); if (l) l.textContent = `Slow-mo ${state.view.slowMo}×` }
        const b = t.previousElementSibling?.querySelector('b')
        if (b) b.textContent = `${t.value}${t.dataset.cam === 'ry' || t.dataset.cam === 'rx' ? '°' : t.dataset.cam === 'tx' ? 'vw' : t.dataset.cam === 'tz' ? 'px' : t.dataset.cam === 'scale' || t.dataset.cam === 'slowMo' ? '×' : ''}`
        apply3dVars()
      }
    })

    shadow.addEventListener('change', (e) => {
      const t = e.target
      if (t.dataset.camChk) { state.view[t.dataset.camChk] = !!t.checked; scheduleRender(); return }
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

  const boot = () => {
    installDmaxHooks()
    if (!origHandles.applyEls) win.addEventListener('load', installDmaxHooks, { once: true })
    for (const ev of ['pointerdown', 'submit', 'input', 'change']) doc.addEventListener(ev, trackUserEl, true)
    doc.addEventListener('keydown', onKey)
    mount()
  }

  installFetchHook()
  installDmaxHooks()

  const api = globalThis.dmTools = {
    open() { state.open = true; scheduleRender() },
    close() { state.open = false; scheduleRender() },
    toggle() { state.open = !state.open; scheduleRender() },
    set3d(on) { state.mode3d = !!on; if (on && !state.open) state.open = true; scheduleRender() },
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
    clear() { state.events.length = 0; state.ports.clear(); state.wireBytes = state.gzipBytes = state.gzipRawBytes = state.fullPageEstBytes = state.morphCount = 0; state.morphTimes.length = 0; state.selectedId = 0; scheduleRender() },
    replay,
    highlight: pulseTarget,
    getState: () => ({ ...state, ports: Array.from(state.ports.values()), activePackets: activePackets.length }),
    destroy() {
      alive = false
      if (rafId && typeof win.cancelAnimationFrame === 'function') win.cancelAnimationFrame(rafId)
      doc.documentElement.classList.remove('dm-tools-3d')
      for (const ev of ['pointerdown', 'submit', 'input', 'change']) doc.removeEventListener(ev, trackUserEl, true)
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
