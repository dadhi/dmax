const assert = require('assert')
const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')
const { JSDOM, VirtualConsole } = require('jsdom')

function waitFor(conditionFn, timeout = 5000, interval = 50) {
  const start = Date.now()
  return new Promise((resolve, reject) => {
    ;(function poll() {
      try {
        const value = conditionFn()
        if (value) return resolve(value)
      } catch (err) { return reject(err) }
      if (Date.now() - start > timeout) return reject(new Error('timeout'))
      setTimeout(poll, interval)
    })()
  })
}

;(async () => {
  const p = path.join(process.cwd(), 'examples', 'm-ex-cel.html')
  const html = fs.readFileSync(p, 'utf8')
  const errors = []
  const vc = new VirtualConsole()
  vc.on('error', (...a) => errors.push(a.join(' ')))
  vc.on('warn', (...a) => errors.push(a.join(' ')))
  const dom = new JSDOM(html, {
    runScripts: 'dangerously',
    resources: 'usable',
    pretendToBeVisual: true,
    url: pathToFileURL(p).href,
    virtualConsole: vc,
    beforeParse(win) {
      win.ReadableStream = globalThis.ReadableStream
      win.TextEncoder = globalThis.TextEncoder
      win.TextDecoder = globalThis.TextDecoder
      win.structuredClone = globalThis.structuredClone
    }
  })
  const { window } = dom
  const { document } = window
  await waitFor(() => window.dm && document.getElementById('m-ex-cel'))
  await new Promise((r) => setTimeout(r, 100))

  const root = document.getElementById('m-ex-cel'), cssRoot = document.documentElement
  assert(root, 'm-ex-cel root exists')
  assert.strictEqual(typeof window.dmWc, 'function', 'public dmWc exists')
  assert.strictEqual(typeof window.dmStyle, 'object', 'dmStyle helper exists')
  assert(window.customElements.get('mx-style-panel'), 'mx-style-panel custom element is registered from dm-style.js')
  const panelEl = () => document.querySelector('mx-style-panel')
  const panelRoot = () => { const p = panelEl(); return p && (p.shadowRoot || p) }
  const panelQsa = (sel) => { const r = panelRoot(); return r ? Array.from(r.querySelectorAll(sel)) : [] }
  const panelQs = (sel) => { const r = panelRoot(); return r ? r.querySelector(sel) : null }
  await waitFor(() => panelQsa('input[type=range]').length >= 10)
  await waitFor(() => panelQsa('input[type=color]').length >= 5)
  assert.strictEqual(panelQsa('.oklch-tools').length, 0, 'style panel no longer renders L/C/H chip row')
  const allColorInputs = [...document.querySelectorAll('input[type=color]'), ...panelQsa('input[type=color]')]
  const uniqueColors = [...new Set(allColorInputs.map(i => i.outerHTML))]
  assert(uniqueColors.length >= 6, 'accent control plus five tone pickers render')
  assert.strictEqual(document.querySelectorAll('.sw').length, 0, 'color swatches removed')
  assert(panelQsa('input[type=range]').length >= 10, 'style panel layout controls render as range inputs')
  assert.strictEqual([...document.querySelectorAll('input[type=text]'), ...panelQsa('input[type=text]')].some((i) => i.getAttribute('aria-label') === 'dm.mxToneDefs[0].label'), false, 'template placeholders are not left in aria-labels')

  const accentTxt = [...document.querySelectorAll('input[type=text]'), ...panelQsa('input[type=text]')].find((i) => i.getAttribute('aria-label') === 'Accent OKLCH')
  const accentColor = document.querySelector('input[type=color][aria-label="Accent color"]') || panelQs('input[type=color][aria-label="Accent color"]')
  const toneBgTxt = panelQs('input[type=text][aria-label="Tone bg"]')
  const toneBgColor = panelQs('input[type=color][aria-label="Tone bg color"]')
  const toneHelp = window.dm.mx.oklchHelp
  assert(accentTxt, 'accent OKLCH input exists')
  assert(accentColor, 'single accent color input exists')
  assert(toneBgTxt, 'tone bg text input exists in style panel')
  assert(toneBgColor, 'tone bg color input exists in style panel')
  assert.strictEqual(toneBgTxt.title, toneHelp, 'tone text input uses shared OKLCH help tooltip')
  assert.strictEqual(toneBgColor.title, toneHelp, 'tone color input uses shared OKLCH help tooltip')
  accentColor.value = '#3366ff'
  accentColor.dispatchEvent(new window.Event('input', { bubbles: true }))
  await waitFor(() => /^oklch\(/.test(window.dm.mx.style.toneAccent))
  await waitFor(() => !!accentColor.style.backgroundColor)
  accentTxt.value = 'oklch(40% .2 20)'
  accentTxt.dispatchEvent(new window.Event('input', { bubbles: true }))
  await waitFor(() => window.dm.mx.style.toneAccent === 'oklch(40% .2 20)')
  assert.strictEqual(cssRoot.style.getPropertyValue('--tone-accent'), 'oklch(40% .2 20)', 'accent token updates root custom property inline')
  await waitFor(() => /^#[0-9a-f]{6}$/i.test(accentColor.value))

  const prevToneBg = window.dm.mx.style.toneBg
  toneBgColor.value = '#112233'
  toneBgColor.dispatchEvent(new window.Event('input', { bubbles: true }))
  await waitFor(() => window.dm.mx.style.toneBg !== prevToneBg)
  await waitFor(() => !!toneBgColor.style.backgroundColor)
  assert.strictEqual(cssRoot.style.getPropertyValue('--tone-bg'), window.dm.mx.style.toneBg, 'tone bg picker updates root custom property inline')
  toneBgTxt.value = 'oklch(96% .01 240)'
  toneBgTxt.dispatchEvent(new window.Event('input', { bubbles: true }))
  await waitFor(() => window.dm.mx.style.toneBg === 'oklch(96% .01 240)')
  await waitFor(() => /^#[0-9a-f]{6}$/i.test(toneBgColor.value))

  const sizeRange = [...document.querySelectorAll('input[type=range]'), ...panelQsa('input[type=range]')].find((i) => i.getAttribute('min') === '3' && i.getAttribute('max') === '7')
  const radiusRange = panelQsa('input[type=range]').find((i) => i.getAttribute('aria-label') === 'Radius 3')
  const speedRange = [...document.querySelectorAll('input[type=range]'), ...panelQsa('input[type=range]')].find((i) => i.getAttribute('min') === '250' && i.getAttribute('max') === '1600')
  assert(sizeRange, 'cell size range exists')
  assert(radiusRange, 'radius range exists')
  assert(speedRange, 'speed range exists')
  speedRange.value = '700'
  speedRange.dispatchEvent(new window.Event('input', { bubbles: true }))
  await waitFor(() => window.dm.mx.speedMs === 700)
  sizeRange.value = '6'
  sizeRange.dispatchEvent(new window.Event('input', { bubbles: true }))
  await waitFor(() => window.dm.mx.style.sizeCell === 6)
  assert.strictEqual(cssRoot.style.getPropertyValue('--size-cell'), '6rem', 'cell size range updates root custom property inline')
  radiusRange.value = '0'
  radiusRange.dispatchEvent(new window.Event('input', { bubbles: true }))
  await waitFor(() => window.dm.mx.style.radius3 === 0)
  assert.strictEqual(cssRoot.style.getPropertyValue('--radius-3'), '0rem', 'radius range updates root custom property inline down to zero')

  // Stream lifecycle: Start enables Stop immediately and keeps it enabled across SSE ticks; Stop and Reset halt cleanly
  const ctrlBtns = Array.from(document.querySelectorAll('#mx-controls .controls button'))
  const [startBtn, stopBtn, resetBtn] = ctrlBtns
  assert.strictEqual(stopBtn.disabled, true, 'Stop starts disabled before stream opens')
  assert.strictEqual(startBtn.disabled, false, 'Start starts enabled')
  speedRange.value = '250'
  speedRange.dispatchEvent(new window.Event('input', { bubbles: true }))
  await waitFor(() => window.dm.mx.speedMs === 250)
  startBtn.click()
  await waitFor(() => window.dm.mx.feed.open === true)
  assert.strictEqual(stopBtn.disabled, false, 'Stop enables as soon as stream opens')
  assert.strictEqual(startBtn.disabled, true, 'Start disables while stream is open')
  await waitFor(() => window.dm.mx.updates >= 2)
  assert.strictEqual(window.dm.mx.feed.open, true, 'feed.open stays true across SSE signal patches')
  assert.strictEqual(stopBtn.disabled, false, 'Stop stays enabled after SSE patches arrive')
  stopBtn.click()
  await waitFor(() => window.dm.mx.feed.open === false && stopBtn.disabled === true)
  assert.strictEqual(startBtn.disabled, false, 'Start re-enables after Stop')
  const updatesAtStop = window.dm.mx.updates
  await new Promise((r) => setTimeout(r, 380))
  assert.strictEqual(window.dm.mx.updates, updatesAtStop, 'no further ticks arrive after Stop')

  // Reset while streaming aborts the active feed instead of leaving a zombie timer
  startBtn.click()
  await waitFor(() => window.dm.mx.feed.open === true && window.dm.mx.updates > updatesAtStop)
  resetBtn.click()
  await waitFor(() => window.dm.mx.updates === 0 && window.dm.mx.feed.open === false)
  await new Promise((r) => setTimeout(r, 380))
  assert.strictEqual(window.dm.mx.updates, 0, 'Reset aborts active stream cleanly with no post-reset ticks')

  const dmaxErrs = errors.filter((s) => s.includes('[dmax]'))
  assert.deepStrictEqual(dmaxErrs, [], `expected no dmax console errors, got: ${dmaxErrs.join(' | ')}`)
  console.log('m-ex-cel smoke test passed')
})().catch((err) => {
  console.error(err && err.stack ? err.stack : err)
  process.exit(1)
})
