// Shared zero-dependency navigation bar, prev/next pager, and gallery renderer for examples/*.html
(() => {
  const GROUPS = [
    {
      name: 'Server Patterns',
      desc: 'Hypermedia & SSE apps where the server owns application state.',
      items: [
        { file: 'contacts-list.html', title: 'Contacts: Search, Scroll & Bulk', blurb: 'Active search (+q), @_viewed infinite scroll, plain-form bulk PUT.' },
        { file: 'contact-edit.html', title: 'Contacts: Edit Dialog', blurb: 'Native <dialog> + commandfor, client rules & debounced server validation.' },
        { file: 'todos-live.html', title: 'Todos: Live CQRS', blurb: 'Multi-viewer SSE stream, data-m-v row skipping, CSS-only filtering.' },
        { file: 'job-progress.html', title: 'Job Progress Stream', blurb: 'One streaming POST driving <progress>, append-only log, and Cancel abort.' },
        { file: 'metrics-live.html', title: 'Live Metrics Dashboard', blurb: 'Live SSE feed, zero-JS SVG sparkline WC, and @_interval polling.' },
        { file: 'form-upload.html', title: 'Multipart & Multi-Button Form', blurb: 'Native FormData(form, submitter), binary file uploads, and form-associated WC.' },
        { file: 'table-query-vt.html', title: 'URL Query, Sort & Reorder', blurb: 'data-m-si^query + Navigation API reset, ^vt view transitions, and stateful moveBefore.' },
        { file: 'kanban-dnd.html', title: 'Kanban Drag & Drop', blurb: 'Pointer & keyboard DnD, ^vt View Transitions, server WIP limits & multi-tab SSE.' },
        { file: 'ai-chat-stream.html', title: 'Streaming AI Chat', blurb: 'Token delta append over streaming POST, collapsible tool calls, and instant abort.' },
        { file: 'command-palette.html', title: 'Cmd+K Command Palette', blurb: 'Native <dialog closedby>, server search, CSS.highlights, and CommandEvent actions.' },
        { file: 'wizard-flow.html', title: 'Multi-Step Branching Wizard', blurb: 'Zero-JS server state machine with ^vt.forward / ^vt.backward directional slides.' },
        { file: 'big-table.html', title: '10,000-Row Live Trading Grid', blurb: 'Server-windowed 10k rows, 16-tick SVG sparklines, sparse SSE ticks & commandfor sort.' }
      ]
    },
    {
      name: 'Web Components',
      desc: 'Zero-build declarative custom elements via <template data-m-wc>.',
      items: [
        { file: 'wc-inline-edit.html', title: 'Inline Edit Component', blurb: '10-line template WC with ^no-children and per-row _wc save status.' },
        { file: 'wc-standalone.html', title: 'Standalone WCs (Tier 1 & 2)', blurb: 'Light DOM, Shadow DOM adoptedStyleSheets, DSD hydration, form inputs.' },
        { file: 'wc-synergy.html', title: 'WC + Server Morph Synergy', blurb: 'ignoreChildren SVG graph islands, lexical wc.* into server patches.' }
      ]
    },
    {
      name: 'Showcases & Styling',
      desc: 'Full interactive studios combining dmax signals, SSE, and dm-style tokens.',
      items: [
        { file: 'm-ex-cel.html', title: 'm-ex-cel Spreadsheet', blurb: 'Live SSE grid, reactive formulas, and dm-style token customization.' },
        { file: 'style-starter.html', title: 'Style Studio (OKLCH · APCA)', blurb: '5 empathetic Mood profiles, OKLCH/APCA/CVD engine, Image-to-Theme & 4-level Guided Freedom.' },
        { file: 'devtools-xray.html', title: '3D X-Ray DevTools', blurb: 'Tilt the live viewport in 3D to watch slow-mo requests, SSE streams & morph outlines.' },
        { file: 'gpu-hud-island.html', title: 'GPU Swarm & HTML-in-Canvas HUD', blurb: 'WebGPU compute → WebGL2 → 2D island, drawElementImage/CSS-3D HUD & live SVG radar.' },
        { file: 'ipfs-local-first.html', title: 'IPFS & Local-First Hypermedia', blurb: 'In-browser SHA-256 CID Verified Fetch, tamper rejection, data-m-v pins & BroadcastChannel SSE.' }
      ]
    }
  ]

  const flat = GROUPS.flatMap((g) => g.items.map((it) => ({ ...it, group: g.name })))
  globalThis.dmExamples = { groups: GROUPS, items: flat }

  const curFile = (location.pathname.split('/').pop() || 'index.html').toLowerCase()
  const idx = flat.findIndex((it) => it.file.toLowerCase() === curFile)
  const cur = idx >= 0 ? flat[idx] : null
  const prev = idx > 0 ? flat[idx - 1] : null
  const next = idx >= 0 && idx < flat.length - 1 ? flat[idx + 1] : null
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';')

  if (!document.getElementById('dm-ex-nav-css')) {
    const st = document.createElement('style')
    st.id = 'dm-ex-nav-css'
    st.textContent = `${'onpagereveal' in window ? '@media (prefers-reduced-motion:no-preference){@view-transition{navigation:auto}}\n' : ''}
      .dm-ex-nav,.dm-ex-nav *{box-sizing:border-box}
      .dm-ex-nav{position:sticky;top:0;z-index:80;view-transition-name:dm-ex-nav;container-type:scroll-state;border-block-end:var(--line-1,1px) solid var(--line,#e2e8f0);background:color-mix(in oklab,var(--surface-1,var(--panel,var(--bg,#f8fafc))) 88%,transparent);backdrop-filter:blur(12px);font:13.5px/1.35 var(--font-sans,system-ui,sans-serif);color:var(--ink,#1e293b)}
      @media (prefers-reduced-transparency:reduce){.dm-ex-nav{background:var(--surface-1,var(--panel,var(--bg,#f8fafc)));backdrop-filter:none}}
      .dm-ex-nav::after{content:'';position:absolute;inset:0;pointer-events:none;box-shadow:var(--shadow-2,0 8px 24px -6px rgba(15,23,42,.12));opacity:0;transition:opacity var(--dur-base,180ms)}
      @container scroll-state(stuck: top){.dm-ex-nav::after{opacity:1}}
      .dm-ex-nav-in{max-inline-size:var(--size-wrap,72rem);margin-inline:auto;padding:.5rem 1.25rem;display:flex;align-items:center;justify-content:space-between;gap:.75rem;flex-wrap:wrap}
      .dm-ex-nav.has-fab .dm-ex-nav-in{padding-inline-end:4rem}
      .dm-ex-crumb{display:flex;align-items:center;gap:.45rem;flex-wrap:wrap;flex:1 1 auto;min-inline-size:0}
      .dm-ex-nav a{color:var(--ink,#1e293b);text-decoration:none}
      .dm-ex-crumb a{display:inline-flex;align-items:center;min-block-size:24px}
      .dm-ex-nav a:hover{color:var(--accent-ink,var(--accent,#2563eb))}
      .dm-ex-brand{font-weight:700;letter-spacing:-.01em}
      .dm-ex-sep,.dm-ex-grp{color:var(--ink-dim,var(--muted,#64748b))}
      .dm-ex-cur{font-weight:600}
      .dm-ex-actions{display:flex;align-items:center;gap:.45rem;margin-inline-start:auto;flex-shrink:0}
      .dm-ex-btn{display:inline-flex;align-items:center;justify-content:center;gap:.25rem;min-inline-size:28px;min-block-size:max(28px,calc(var(--hit-min,34px) - 6px));padding:.25rem .55rem;border:var(--line-1,1px) solid var(--line,#cbd5e1);border-radius:var(--radius-1,6px);background:var(--surface-2,var(--panel,#fff));color:var(--ink,#1e293b);font-size:12.5px;white-space:nowrap;cursor:pointer}
      .dm-ex-btn:hover{border-color:var(--accent,#2563eb)}
      .dm-ex-btn[aria-pressed='true']{border-color:var(--accent,#2563eb);background:var(--accent-soft,rgba(37,99,235,.12));color:var(--accent-soft-on,var(--ink,#1e293b))}
      .dm-ex-tools[aria-pressed='true']{box-shadow:inset 0 0 0 1px var(--accent,#2563eb)}
      .dm-ex-ic{display:block;flex:none}
      .dm-ex-btn[aria-disabled='true']{opacity:.4;pointer-events:none}
      .dm-ex-menu{position:relative}
      .dm-ex-menu>summary{list-style:none;cursor:pointer;user-select:none}
      .dm-ex-menu>summary::-webkit-details-marker{display:none}
      .dm-ex-drop{position:absolute;left:0;top:calc(100% + 6px);inline-size:min(20rem,calc(100vw - 3.5rem));max-block-size:min(76dvh,32rem);overflow:auto;padding:.65rem .75rem;border:var(--line-1,1px) solid var(--line,#cbd5e1);border-radius:var(--radius-2,10px);background:var(--surface-1,var(--panel,#fff));box-shadow:var(--shadow-2,0 12px 32px rgba(15,23,42,.16));display:grid;gap:.65rem;z-index:120}
      .dm-ex-drop[popover]{position:fixed;inset:3.1rem 1rem auto auto;margin:0;color:var(--ink,#1e293b);opacity:0;transition:opacity var(--dur-fast,120ms),transform var(--dur-fast,120ms),overlay var(--dur-fast,120ms),display var(--dur-fast,120ms);transition-behavior:allow-discrete}
      .dm-ex-drop[popover]:not(:popover-open){display:none;pointer-events:none}
      .dm-ex-drop[popover]:popover-open{opacity:1;transform:none}
      @media (prefers-reduced-motion:no-preference){.dm-ex-btn{transition:border-color var(--dur-fast,120ms),transform var(--dur-fast,120ms)}.dm-ex-btn:active{transform:scale(.97)}.dm-ex-drop[popover]{transform-origin:top left;transform:translateY(-4px) scale(.98)}@starting-style{.dm-ex-drop[popover]:popover-open{opacity:0;transform:translateY(-4px) scale(.98)}}}
      @media (prefers-reduced-motion:reduce){.dm-ex-nav::after,.dm-ex-drop[popover]{transition:none}}
      @media (forced-colors:active){.dm-ex-drop li a[aria-current='page']{outline:2px solid Highlight;outline-offset:-1px}}
      @supports (position-area: block-end span-inline-end){.dm-ex-menu-btn{anchor-name:--dm-ex-menu}.dm-ex-drop[popover]{inset:auto;position-anchor:--dm-ex-menu;position-area:block-end span-inline-end;position-try-fallbacks:flip-inline,flip-block,flip-block flip-inline;margin-block-start:6px}}
      .dm-ex-nav.has-fab .dm-ex-drop{inline-size:min(20rem,calc(100vw - 5.75rem))}
      .dm-ex-drop h4{margin:0 0 .25rem;font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--ink-dim,var(--muted,#64748b))}
      .dm-ex-drop ul{list-style:none;margin:0;padding:0;display:grid;gap:2px}
      .dm-ex-drop li a{display:flex;align-items:center;min-block-size:max(28px,calc(var(--hit-min,34px) - 6px));padding:.28rem .45rem;border-radius:var(--radius-1,6px);font-size:12.5px}
      .dm-ex-drop li a:hover{background:var(--surface-2,rgba(37,99,235,.08))}
      .dm-ex-drop li a[aria-current='page']{background:var(--accent-soft,rgba(37,99,235,.12));color:var(--accent-soft-on,var(--accent-ink,var(--accent,#2563eb)));font-weight:600}
      .dm-ex-pager{inline-size:100%;max-inline-size:var(--size-wrap,72rem);margin:1.75rem auto 3.75rem;padding:.85rem 0 0;border-block-start:var(--line-1,1px) solid var(--line,#e2e8f0);display:flex;align-items:center;justify-content:space-between;gap:.75rem;flex-wrap:wrap;font:13.5px/1.4 var(--font-sans,system-ui,sans-serif)}
      body>.dm-ex-pager{padding-inline:var(--space-4,1.25rem)}
      .dm-ex-pager a{display:inline-flex;align-items:center;min-block-size:24px;color:var(--accent-ink,var(--accent,#2563eb));text-decoration:none}
      .dm-ex-pager a:hover{text-decoration:underline}
      .dm-ex-style-slot{display:inline-flex;align-items:center}
      .dm-ex-style-slot [hidden]{display:none}
      dm-style-panel,mx-style-panel{--dm-style-top:3.5rem}
    `
    document.head.appendChild(st)
  }

  const menuHtml = GROUPS.map((g) => `<div><h4>${esc(g.name)}</h4><ul>${
    g.items.map((it) => `<li><a href="./${it.file}"${it.file.toLowerCase() === curFile ? ' aria-current="page"' : ''}>${esc(it.title)}</a></li>`).join('')
  }</ul></div>`).join('') + `<div><h4>Reference</h4><ul><li><a href="./index.html"${curFile === 'index.html' ? ' aria-current="page"' : ''}>All Examples Gallery</a></li><li><a href="../index.html">Runtime Notebook &amp; Asserts</a></li></ul></div>`

  const hasPop = 'popover' in HTMLElement.prototype
  const hasFab = !!document.querySelector('dm-style-panel, mx-style-panel')
  const nav = document.createElement('nav')
  nav.className = 'dm-ex-nav' + (hasFab ? ' has-fab' : '')
  nav.setAttribute('aria-label', 'Examples navigation')
  nav.innerHTML = `<div class="dm-ex-nav-in">
    <div class="dm-ex-crumb">
      <a class="dm-ex-brand" href="../index.html">dmax</a>
      <span class="dm-ex-sep" aria-hidden="true">/</span>
      <a href="./index.html"${curFile === 'index.html' ? ' aria-current="page"' : ''}>Examples</a>
      ${cur ? `<span class="dm-ex-sep" aria-hidden="true">/</span><span class="dm-ex-grp">${esc(cur.group)}</span><span class="dm-ex-sep" aria-hidden="true">/</span><span class="dm-ex-cur">${esc(cur.title)}</span>` : ''}
    </div>
    <div class="dm-ex-actions">
      ${hasPop
        ? `<button type="button" class="dm-ex-btn dm-ex-menu-btn" popovertarget="dm-ex-drop">Examples ▾</button><div id="dm-ex-drop" class="dm-ex-drop" popover="auto">${menuHtml}</div>`
        : `<details class="dm-ex-menu"><summary class="dm-ex-btn">Examples ▾</summary><div class="dm-ex-drop">${menuHtml}</div></details>`}
      ${cur ? `<a class="dm-ex-btn" href="${prev ? './' + prev.file : '#'}"${prev ? ` aria-label="Previous example: ${esc(prev.title)}" title="Previous: ${esc(prev.title)}"` : ' aria-label="No previous example" aria-disabled="true" tabindex="-1"'}><span aria-hidden="true">←</span></a>
      <a class="dm-ex-btn" href="${next ? './' + next.file : '#'}"${next ? ` aria-label="Next example: ${esc(next.title)}" title="Next: ${esc(next.title)}"` : ' aria-label="No next example" aria-disabled="true" tabindex="-1"'}><span aria-hidden="true">→</span></a>` : ''}
      ${curFile === 'index.html' ? '' : `<button type="button" class="dm-ex-btn dm-ex-tools" aria-label="Show dmax DevTools (minimized)" aria-pressed="false" title="Show dmax DevTools (minimized) (Shift+click to unload)"><svg class="dm-ex-ic" width="13" height="13" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M9.5 1.5 3 9h4.5L6.5 14.5 13 7H8.5z"/></svg></button>`}
      ${hasFab ? '' : `<button type="button" class="dm-ex-btn dm-ex-theme" aria-label="Toggle light or dark theme" title="Toggle light / dark theme"></button><span class="dm-ex-style-slot"><button type="button" class="dm-ex-btn dm-ex-style" aria-label="Launch dm-style live studio" aria-pressed="false" title="Try empathetic Mood profiles &amp; live dm-style studio (Shift+click to reset)"><span aria-hidden="true">◐</span></button></span>`}
    </div>
  </div>`
  document.body.prepend(nav)

  const syncSchemeMeta = (m) => {
    let meta = document.querySelector('meta[name="color-scheme"]')
    if (!meta) { meta = Object.assign(document.createElement('meta'), { name: 'color-scheme' }); document.head.appendChild(meta) }
    meta.content = m === 'dark' || m === 'light' ? m : 'light dark'
  }
  const themeBtn = nav.querySelector('.dm-ex-theme')
  let applyTheme = () => {}
  if (themeBtn) {
    const KEY = 'dmax.ex.theme', root = document.documentElement
    const sysDark = () => !!(globalThis.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches)
    applyTheme = (m) => {
      if (m === 'dark' || m === 'light') root.setAttribute('data-theme', m); else root.removeAttribute('data-theme')
      syncSchemeMeta(m)
      const dark = m === 'dark' || (m !== 'light' && sysDark())
      themeBtn.textContent = dark ? '☾' : '☀'
      themeBtn.setAttribute('aria-pressed', String(dark))
      const viaSys = m !== 'dark' && m !== 'light'
      const lbl = dark
        ? (viaSys ? 'Dark theme (system) — switch to light' : 'Dark theme — switch to light')
        : (viaSys ? 'Light theme (system) — switch to dark' : 'Light theme — switch to dark')
      themeBtn.setAttribute('aria-label', lbl); themeBtn.title = lbl
    }
    let saved = ''
    try { saved = localStorage.getItem(KEY) || '' } catch (_) {}
    applyTheme(saved)
    themeBtn.addEventListener('click', (e) => {
      if (e.shiftKey) {
        try { localStorage.removeItem(KEY) } catch (_) {}
        applyTheme('')
        if (globalThis.dmStyle && globalThis.dm && globalThis.dm.ex && globalThis.dm.ex.style) {
          globalThis.dmSet('ex.style', globalThis.dmStyle.patchMeta(globalThis.dm.ex.style, { mode: 'auto' }))
        }
        return
      }
      const next = (root.getAttribute('data-theme') === 'dark' || (!root.getAttribute('data-theme') && sysDark())) ? 'light' : 'dark'
      try { localStorage.setItem(KEY, next) } catch (_) {}
      applyTheme(next)
      if (globalThis.dmStyle && globalThis.dm && globalThis.dm.ex && globalThis.dm.ex.style) {
        globalThis.dmSet('ex.style', globalThis.dmStyle.patchMeta(globalThis.dm.ex.style, { mode: next }))
      }
    })
  }

  const styleSlot = nav.querySelector('.dm-ex-style-slot')
  const styleBtn = nav.querySelector('.dm-ex-style')
  const STYLE_ON = 'dm-style.on', STYLE_STATE = 'dm-style.state'
  const syncStylePressed = (on) => styleBtn && styleBtn.setAttribute('aria-pressed', String(!!on))
  const loadScript = (id, src, readyFn, cb) => {
    if (readyFn()) { cb(); return }
    const existing = document.getElementById(id) || document.querySelector(`script[src*="${src.replace('../', '')}"]`)
    if (existing) { existing.addEventListener('load', cb, { once: true }); return }
    const s = Object.assign(document.createElement('script'), { id, src })
    s.onload = cb
    document.head.appendChild(s)
  }
  const unloadExStyle = () => {
    const host = document.getElementById('dm-ex-style-host')
    if (host) { host._dmStyleOff?.(); host.remove() }
    styleSlot?.querySelector('dm-style-panel')?.remove()
    const root = document.documentElement
    for (const p of Array.from(root.style)) if (p.startsWith('--')) root.style.removeProperty(p)
    root.style.removeProperty('color-scheme')
    delete root._dmStyleApplied; delete root._dmStyleVars
    try { sessionStorage.removeItem(STYLE_ON); sessionStorage.removeItem(STYLE_STATE) } catch (_) {}
    if (styleBtn) { styleBtn.hidden = false; syncStylePressed(false) }
    let saved = ''
    try { saved = localStorage.getItem('dmax.ex.theme') || '' } catch (_) {}
    applyTheme(saved)
  }
  const mountExStyle = (openNow) => {
    const ds = globalThis.dmStyle
    if (!ds || !globalThis.dmSet || !styleSlot) return
    let host = document.getElementById('dm-ex-style-host')
    if (!host) {
      host = document.createElement('div')
      host.id = 'dm-ex-style-host'
      host.style.display = 'inline-flex'
      styleSlot.appendChild(host)
      const root = document.documentElement
      let saved = null
      try { saved = JSON.parse(sessionStorage.getItem(STYLE_STATE) || 'null') } catch (_) {}
      const savedTheme = (() => { try { return localStorage.getItem('dmax.ex.theme') } catch (_) { return null } })()
      const savedMode = saved && (saved.dna ? saved.dna.mode : saved.mode)
      const initMode = savedMode || (savedTheme === 'dark' || savedTheme === 'light' ? savedTheme : (globalThis.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'))
      const initVals = saved && typeof saved === 'object'
        ? (saved.dna ? ds.applyPreset(ds.initVals(), saved, { keepMode: false }) : ds.deriveTheme({ ...saved, mode: initMode }))
        : (initMode === 'dark' ? ds.deriveTheme({ mode: 'dark' }) : ds.initVals())
      if (saved && saved.dna && initVals.mode !== initMode) Object.assign(initVals, ds.patchMeta(initVals, { mode: initMode }))
      globalThis.dmSet('ex.style', initVals)
      ds.pin(host, {
        target: root, signal: 'ex.style', open: 'ex.style-panel.open', help: 'ex.oklch-help', anchor: 'inline', dock: 'right',
        onChange: (vals) => {
          if (!vals) return
          try { sessionStorage.setItem(STYLE_STATE, JSON.stringify(ds.extractRecipe(vals))) } catch (_) {}
          if (vals.mode === 'dark' || vals.mode === 'light') {
            try { localStorage.setItem('dmax.ex.theme', vals.mode) } catch (_) {}
            applyTheme(vals.mode)
          } else {
            try { localStorage.removeItem('dmax.ex.theme') } catch (_) {}
            applyTheme('')
          }
        }
      })
      if (styleBtn) styleBtn.hidden = true
      host.addEventListener('click', (e) => { if (e.shiftKey) { e.preventDefault(); e.stopPropagation(); unloadExStyle() } }, true)
    }
    syncStylePressed(true)
    if (openNow) {
      const p = host.querySelector('dm-style-panel'), dr = p && p.shadowRoot && p.shadowRoot.querySelector('details.drawer')
      if (dr) { dr.open = !dr.open; dr.dispatchEvent(new Event('toggle')) }
    }
  }
  const loadStyle = (openNow) => {
    const boot = () => loadScript('dm-style-js', '../dm-style.js', () => !!globalThis.dmStyle, () => mountExStyle(openNow))
    if (globalThis.dmSet) boot()
    else loadScript('dmax-js', '../dmax.js', () => !!globalThis.dmSet, boot)
  }
  if (styleBtn) {
    styleBtn.addEventListener('click', (e) => {
      if (e.shiftKey && document.getElementById('dm-ex-style-host')) { unloadExStyle(); return }
      try { sessionStorage.setItem(STYLE_ON, '1') } catch (_) {}
      loadStyle(true)
    })
    if (location.search.includes('style') || (() => { try { return sessionStorage.getItem(STYLE_ON) === '1' } catch (_) { return false } })()) {
      const autoBoot = () => { if (!document.querySelector('dm-style-panel, mx-style-panel')) loadStyle(false) }
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoBoot, { once: true })
      else autoBoot()
    }
  }

  const toolsBtn = nav.querySelector('.dm-ex-tools')
  const syncToolsPressed = (on) => {
    if (!toolsBtn) return
    toolsBtn.setAttribute('aria-pressed', String(!!on))
    const lbl = on ? 'Hide dmax DevTools' : 'Show dmax DevTools (minimized)'
    toolsBtn.setAttribute('aria-label', lbl)
    toolsBtn.title = lbl + ' (Shift+click to unload)'
  }
  const syncToolsFromApi = () => {
    const st = globalThis.dmTools?.getState?.()
    syncToolsPressed(!!(st && (st.visible !== false)))
  }
  const loadTools = (fromClick) => {
    if (globalThis.dmTools) {
      if (fromClick) {
        const st = globalThis.dmTools.getState?.()
        if (st && st.visible !== false) {
          globalThis.dmTools.hide()
          try { sessionStorage.removeItem('dm-tools.on') } catch (_) {}
        } else {
          globalThis.dmTools.show()
          try { sessionStorage.setItem('dm-tools.on', '1') } catch (_) {}
        }
      }
      syncToolsFromApi()
      return
    }
    const existing = document.querySelector('script[src*="dm-tools"]')
    if (existing) { existing.addEventListener('load', () => { globalThis.dmTools?.show?.(); syncToolsFromApi() }, { once: true }); return }
    const s = Object.assign(document.createElement('script'), { id: 'dm-tools-js', src: '../dm-tools.js' })
    s.onload = () => { globalThis.dmTools?.show?.(); syncToolsFromApi() }
    document.head.appendChild(s)
  }
  if (toolsBtn) {
    document.addEventListener('dm-tools:state', (e) => {
      const d = e.detail || {}
      const vis = 'visible' in d ? !!d.visible : !!(d.open || d.mode3d)
      syncToolsPressed(vis)
      if (!vis) { try { sessionStorage.removeItem('dm-tools.on') } catch (_) {} }
    })
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', syncToolsFromApi, { once: true })
    else syncToolsFromApi()
    toolsBtn.addEventListener('click', (e) => {
      if (e.shiftKey && globalThis.dmTools) {
        globalThis.dmTools.destroy()
        document.querySelectorAll('script[src*="dm-tools"]').forEach((s) => s.remove())
        try { sessionStorage.removeItem('dm-tools.on') } catch (_) {}
        syncToolsPressed(false); return
      }
      if (!globalThis.dmTools) { try { sessionStorage.setItem('dm-tools.on', '1') } catch (_) {} }
      loadTools(true)
    })
  }
  if (curFile !== 'index.html' && (location.search.includes('devtools') || (() => { try { return sessionStorage.getItem('dm-tools.on') === '1' } catch (_) { return false } })())) loadTools(false)

  if (hasPop) {
    const drop = nav.querySelector('#dm-ex-drop'), btn = nav.querySelector('.dm-ex-menu-btn')
    if (drop && btn && !(globalThis.CSS && CSS.supports?.('position-area', 'block-end span-inline-end'))) {
      drop.addEventListener('beforetoggle', (e) => {
        if (e.newState !== 'open') return
        const r = btn.getBoundingClientRect()
        const maxLeft = Math.max(8, (window.innerWidth || 1280) - Math.min(320, (window.innerWidth || 1280) - 16) - 8)
        drop.style.top = Math.round(r.bottom + 6) + 'px'
        drop.style.left = Math.max(8, Math.min(Math.round(r.left), maxLeft)) + 'px'
        drop.style.right = 'auto'
      })
    }
  } else {
    const menu = nav.querySelector('details.dm-ex-menu')
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) menu.open = false })
    document.addEventListener('pointerdown', (e) => { if (menu.open && !menu.contains(e.target)) menu.open = false })
  }

  if (cur) {
    const pager = document.createElement('nav')
    pager.className = 'dm-ex-pager'
    pager.setAttribute('aria-label', 'Example pager')
    pager.innerHTML = `<span>${prev ? `<a href="./${prev.file}">← ${esc(prev.title)}</a>` : ''}</span>`
      + `<a href="./index.html">All examples</a>`
      + `<span>${next ? `<a href="./${next.file}">${esc(next.title)} →</a>` : ''}</span>`
    const mainEl = document.querySelector('main')
    const afterFooter = mainEl?.nextElementSibling?.tagName === 'FOOTER' ? mainEl.nextElementSibling : null
    if (afterFooter) afterFooter.after(pager)
    else (mainEl || document.body).appendChild(pager)
  }

  const gallery = document.getElementById('ex-gallery')
  if (gallery) {
    gallery.innerHTML = GROUPS.map((g) => `<section class="ex-group">
      <div class="ex-group-head"><h2>${esc(g.name)}</h2><p>${esc(g.desc)}</p></div>
      <div class="ex-grid">${g.items.map((it) => `<a class="ex-card" href="./${it.file}">
        <h3>${esc(it.title)}</h3><p>${esc(it.blurb)}</p><code>examples/${it.file}</code>
      </a>`).join('')}</div>
    </section>`).join('')
  }
})()
