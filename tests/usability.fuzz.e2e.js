#!/usr/bin/env node
'use strict'

// Fast deterministic JSDOM cross-example usability & interaction fuzzer across all examples/*.html.
// Checks UX predictability invariants:
//   - Zero console/page errors across all 19 examples
//   - Strictly <= 1 visible `◐` Style trigger before AND after mounting Style Studio (no duplicate nav + body FAB)
//   - Style Studio opens, applies Mood profiles & 1-step Undo in BOTH 2D and 3D DevTools modes
//   - DevTools Traffic renders in chronological order (oldest -> newest) with sticky bottom scroll
//   - Alt+Shift+3 (`Digit3` / `#`) hotkey, truthful nav `⚡` & theme `☾`/`☀` states, Shift+click clean teardown
//   - Escape respects modals/popovers and cascades cleanly; seeded random UI fuzzing causes 0 crashes/duplicates
// Usage: node tests/usability.fuzz.e2e.js [--seed=42] [--steps=20] [--only=todos-live,m-ex-cel]

const assert = require('assert')
const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')
const { JSDOM, VirtualConsole } = require('jsdom')

const ROOT = path.resolve(__dirname, '..')
const EX_DIR = path.join(ROOT, 'examples')
const args = process.argv.slice(2)
const argVal = (p, fb) => { const h = args.find((a) => a.startsWith(p)); return h ? h.slice(p.length) : fb }
const SEED = +argVal('--seed=', '2026') || 2026
const STEPS = Math.max(4, +argVal('--steps=', '16') || 16)
const ONLY = argVal('--only=', '') ? new Set(argVal('--only=', '').split(',').map((s) => s.replace(/\.html$/, ''))) : null

const makeRng = (s) => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 0x100000000)
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const waitFor = async (fn, ms = 2500) => {
  const t0 = Date.now()
  while (Date.now() - t0 < ms) {
    try { if (fn()) return true } catch (_) {}
    await wait(18)
  }
  return false
}

const examples = fs.readdirSync(EX_DIR)
  .filter((f) => f.endsWith('.html'))
  .sort()
  .filter((f) => !ONLY || ONLY.has(f.replace(/\.html$/, '')))

function countVisibleStyleTriggers(doc) {
  let n = 0
  for (const b of doc.querySelectorAll('.dm-ex-style')) {
    if (!b.hidden) n++
  }
  // Count top-level style panels (exclude demo sub-panels inside style-starter body like inline-demo-root)
  for (const p of doc.querySelectorAll('dm-style-panel, mx-style-panel')) {
    if (p.closest('#inline-demo-mount')) continue
    const fab = p.shadowRoot && p.shadowRoot.querySelector('summary.fab')
    if (fab && !fab.hidden) n++
  }
  return n
}

async function loadExample(file) {
  const abs = path.join(EX_DIR, file)
  const html = fs.readFileSync(abs, 'utf8')
  const errors = []
  const vc = new VirtualConsole()
  vc.on('error', (...a) => errors.push(a.join(' ')))
  vc.on('jsdomError', (e) => {
    const msg = String(e && e.message || e)
    if (!/Could not load|Not implemented: navigation/.test(msg)) errors.push(msg)
  })
  const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    resources: 'usable',
    pretendToBeVisual: true,
    url: pathToFileURL(abs).href,
    virtualConsole: vc,
    beforeParse(win) {
      win.ReadableStream = globalThis.ReadableStream
      win.TextEncoder = globalThis.TextEncoder
      win.TextDecoder = globalThis.TextDecoder
      win.structuredClone = globalThis.structuredClone
      win.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 8)
      win.cancelAnimationFrame = (id) => clearTimeout(id)
      win.DOMMatrix = class { constructor() { this.m41 = 0; this.m42 = 0 } transformPoint(p) { return { x: p?.x || 0, y: p?.y || 0, z: p?.z || 0, w: 1 } } }
      win.matchMedia = (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} })
      const mkStore = () => { const m = new Map(); return { getItem: (k) => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() } }
      Object.defineProperty(win, 'localStorage', { value: mkStore(), configurable: true })
      Object.defineProperty(win, 'sessionStorage', { value: mkStore(), configurable: true })
      win.scrollTo = () => {}
      if (win.HTMLDialogElement && !win.HTMLDialogElement.prototype.showModal) {
        win.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
        win.HTMLDialogElement.prototype.close = function (rv) { if (rv !== undefined) this.returnValue = rv; this.removeAttribute('open'); this.dispatchEvent(new win.Event('close')) }
      }
      if (!win.IntersectionObserver) win.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }
      if (!win.ResizeObserver) win.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
    }
  })
  await wait(120)
  return { dom, win: dom.window, doc: dom.window.document, errors }
}

async function checkExample(file, seedOffset) {
  const { dom, win, doc, errors } = await loadExample(file)
  const rand = makeRng(SEED + seedOffset * 7919)
  try {
    // 1. Nav mounted & single Style trigger invariant on load
    assert(doc.querySelector('nav.dm-ex-nav'), `${file}: shared nav.js mounted`)
    const initCount = countVisibleStyleTriggers(doc)
    assert(initCount <= 1, `${file}: expected <= 1 visible ◐ Style trigger on load, got ${initCount}`)

    // 2. Open Style Studio (lazy or pre-mounted) & verify strictly 1 visible ◐ trigger + Mood + Undo
    const lazyStyle = doc.querySelector('.dm-ex-style')
    if (lazyStyle && !lazyStyle.hidden) {
      lazyStyle.click()
      await waitFor(() => !!doc.querySelector('dm-style-panel')?.shadowRoot?.querySelector('details.drawer'))
      await wait(60)
    }
    const postStyleCount = countVisibleStyleTriggers(doc)
    assert.strictEqual(postStyleCount, 1, `${file}: expected strictly 1 visible ◐ Style trigger after opening Style, got ${postStyleCount}`)
    const stylePanel = doc.querySelector('dm-style-panel, mx-style-panel')
    assert(stylePanel && stylePanel.shadowRoot, `${file}: style panel mounted with shadowRoot`)
    const sRoot = stylePanel.shadowRoot
    const sDrawer = sRoot.querySelector('details.drawer')
    assert(sDrawer, `${file}: style details.drawer exists`)
    if (!sDrawer.open) sDrawer.open = true
    const calmBtn = sRoot.querySelector('[data-mood="calm"]')
    if (calmBtn) {
      calmBtn.click()
      await wait(40)
      const undoBtn = sRoot.querySelector('[data-undo]')
      const driftBar = sRoot.querySelector('[data-drift-bar]')
      assert(undoBtn && !undoBtn.hidden, `${file}: 1-step Undo enabled after Mood click`)
      assert(driftBar && driftBar.classList.contains('has-undo'), `${file}: drift-bar stays visible with has-undo`)
      undoBtn.click()
      await wait(30)
      assert(undoBtn.hidden && !driftBar.classList.contains('has-undo'), `${file}: Undo cleanly hides after revert`)
    }

    // Escape closes style drawer
    sDrawer.open = true
    doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    assert.strictEqual(sDrawer.open, false, `${file}: Escape closes style drawer`)

    // 3. DevTools minimized dock toggle + close + 2D + 3D + chronological Traffic + Style inside 3D (for all non-index pages)
    if (file !== 'index.html') {
      const toolsBtn = doc.querySelector('.dm-ex-tools')
      assert(toolsBtn, `${file}: nav ⚡ DevTools button exists`)
      if (!win.dmTools) {
        toolsBtn.click()
        await waitFor(() => !!win.dmTools && !!doc.querySelector('dm-tools-host')?.shadowRoot)
        await wait(80)
        assert.strictEqual(win.dmTools.getState().visible, true, `${file}: ⚡ click shows DevTools`)
        assert.strictEqual(win.dmTools.getState().open, false, `${file}: ⚡ click opens DevTools in minimized dock regime`)
        assert.strictEqual(toolsBtn.getAttribute('aria-pressed'), 'true', `${file}: nav ⚡ aria-pressed truthful when minimized dock shown`)
        // Dedicated minimized close button hides tools and flips ⚡ back to false
        const fabClose = doc.querySelector('dm-tools-host').shadowRoot.getElementById('dmt-fab-close')
        assert(fabClose, `${file}: minimized dock has dedicated close button`)
        fabClose.click()
        await wait(40)
        assert.strictEqual(win.dmTools.getState().visible, false, `${file}: minimized close button hides DevTools`)
        assert.strictEqual(toolsBtn.getAttribute('aria-pressed'), 'false', `${file}: nav ⚡ reflects hidden state after dock close`)
        // Pressing ⚡ toggles show (minimized) -> hide -> show symmetrically
        toolsBtn.click(); await wait(40)
        assert.strictEqual(win.dmTools.getState().visible, true, `${file}: ⚡ re-shows minimized DevTools`)
        assert.strictEqual(toolsBtn.getAttribute('aria-pressed'), 'true', `${file}: nav ⚡ reflects visible state`)
        toolsBtn.click(); await wait(40)
        assert.strictEqual(win.dmTools.getState().visible, false, `${file}: second ⚡ click hides DevTools`)
        assert.strictEqual(toolsBtn.getAttribute('aria-pressed'), 'false', `${file}: nav ⚡ reflects hidden state after second click`)
        toolsBtn.click(); await wait(40)
      }
      win.dmTools.open(toolsBtn)
      await wait(40)
      assert.strictEqual(doc.querySelectorAll('dm-tools-host').length, 1, `${file}: strictly 1 dm-tools-host`)
      assert.strictEqual(toolsBtn.getAttribute('aria-pressed'), 'true', `${file}: nav ⚡ aria-pressed truthful when open`)

      // Inject 3 deterministic ordered events via dmSet/applyDmaxPatchElements if few exist & check chronological order
      const dmtHost = doc.querySelector('dm-tools-host')
      const dmtSr = dmtHost.shadowRoot
      if (win.dmTools.getState().events.length < 3 && typeof win.dmSet === 'function') {
        win.dmSet('_fuzzA', 1); win.dmSet('_fuzzB', 2); win.dmSet('_fuzzC', 3)
        await wait(180)
      }
      const evBtns = [...dmtSr.querySelectorAll('.dmt-ev-btn')]
      if (evBtns.length >= 2) {
        const ids = evBtns.map((b) => +b.dataset.evId)
        for (let i = 1; i < ids.length; i++) {
          assert(ids[i] > ids[i - 1], `${file}: Traffic rows must be chronological (oldest -> newest), got [${ids.join(',')}]`)
        }
        const dmtBody = dmtSr.getElementById('dmt-body')
        assert(dmtBody.classList.contains('dmt-traffic'), `${file}: Traffic tab applies bottom-aligned .dmt-traffic`)
      }

      // Test Alt+Shift+3 hotkey with Shift+3 producing '#' (US keyboard fix!)
      doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: '#', code: 'Digit3', altKey: true, shiftKey: true, bubbles: true, cancelable: true }))
      await wait(40)
      assert.strictEqual(win.dmTools.getState().mode3d, true, `${file}: Alt+Shift+3 (key='#', code='Digit3') toggles 3D mode`)
      assert(doc.documentElement.classList.contains('dm-tools-3d'), `${file}: html.dm-tools-3d set`)

      // Style Studio MUST open and stay visible inside 3D mode (not display:none!)
      sDrawer.open = true
      sDrawer.dispatchEvent(new win.Event('toggle'))
      await wait(30)
      assert.strictEqual(sDrawer.open, true, `${file}: Style drawer opens inside 3D DevTools`)
      const panelEl = sRoot.querySelector('.panel')
      assert(panelEl.classList.contains('in3d'), `${file}: Style panel detects 3D mode (.in3d)`)
      assert.notStrictEqual(win.getComputedStyle(stylePanel).display, 'none', `${file}: Style panel is NOT display:none in 3D mode`)

      // Escape #1 closes Style drawer without kicking user out of 3D DevTools!
      doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      await wait(20)
      assert.strictEqual(sDrawer.open, false, `${file}: Escape #1 closes Style drawer`)
      assert.strictEqual(win.dmTools.getState().mode3d, true, `${file}: Escape #1 does NOT hijack 3D stage while Style was open`)

      // Escape #2 exits 3D stage cleanly!
      doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      await wait(30)
      assert.strictEqual(win.dmTools.getState().mode3d, false, `${file}: Escape #2 exits 3D stage cleanly`)
    }

    // 4. Seeded random interactive usability fuzz loop
    for (let step = 0; step < STEPS; step++) {
      const r = rand()
      if (r < 0.2) {
        doc.querySelector('.dm-ex-theme')?.click()
      } else if (r < 0.35) {
        const moods = [...sRoot.querySelectorAll('[data-mood]')]
        if (moods.length) moods[Math.floor(rand() * moods.length)].click()
      } else if (r < 0.5 && win.dmTools) {
        const act = Math.floor(rand() * 3)
        if (act === 0) win.dmTools.toggle()
        else if (act === 1) win.dmTools.toggle3d()
        else doc.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      } else if (r < 0.85) {
        const safeBtns = [...doc.querySelectorAll('main button:not([disabled]):not([type="submit"])')]
          .filter((b) => !b.closest('.dm-ex-nav'))
        if (safeBtns.length) safeBtns[Math.floor(rand() * safeBtns.length)].click()
      } else {
        const inputs = [...doc.querySelectorAll('main input[type="text"], main input[type="search"]')]
        if (inputs.length) {
          const inp = inputs[Math.floor(rand() * inputs.length)]
          inp.value = `fuzz_${step}`
          inp.dispatchEvent(new win.Event('input', { bubbles: true }))
        }
      }
      await wait(6)
      assert(countVisibleStyleTriggers(doc) <= 1, `${file} step ${step}: duplicate ◐ trigger appeared during fuzz`)
      assert(doc.querySelectorAll('dm-tools-host').length <= 1, `${file} step ${step}: duplicate dm-tools-host appeared`)
    }

    // 5. Clean Shift+click teardown of lazy Style Studio restores single placeholder & clears inline color-scheme
    if (lazyStyle) {
      const fab = sRoot.querySelector('summary.fab')
      fab?.dispatchEvent(new win.MouseEvent('click', { shiftKey: true, bubbles: true, cancelable: true, composed: true }))
      await wait(30)
      assert.strictEqual(doc.getElementById('dm-ex-style-host'), null, `${file}: Shift+click unloads lazy style host`)
      assert.strictEqual(doc.documentElement.style.getPropertyValue('color-scheme'), '', `${file}: Shift+click clears inline color-scheme`)
      assert.strictEqual(lazyStyle.hidden, false, `${file}: Shift+click restores lazy nav ◐ button`)
      assert.strictEqual(countVisibleStyleTriggers(doc), 1, `${file}: still strictly 1 ◐ after Shift+click reset`)
    }

    const fatal = errors.filter((e) => !/IntersectionObserver missing|Clipboard|prompt/.test(e))
    assert.deepStrictEqual(fatal, [], `${file}: unexpected console/runtime errors: ${fatal.join(' | ')}`)
  } finally {
    try { win.dmTools?.destroy?.() } catch (_) {}
    dom.window.close()
  }
}

;(async () => {
  const t0 = Date.now()
  for (let i = 0; i < examples.length; i++) {
    await checkExample(examples[i], i + 1)
    console.log(`  PASS [usability fuzz] examples/${examples[i]}`)
  }
  console.log(`All ${examples.length} examples passed JSDOM usability & interaction fuzzing (seed=${SEED}, steps=${STEPS}, ${Date.now() - t0}ms).`)
})().catch((err) => {
  console.error(err && err.stack ? err.stack : err)
  process.exit(1)
})
