const assert = require('assert')
const fs = require('fs')
const path = require('path')
const { JSDOM } = require('jsdom')

function waitFor(conditionFn, timeout = 5000, interval = 20) {
  const start = Date.now()
  return new Promise((resolve, reject) => {
    ;(function poll() {
      try {
        const value = conditionFn()
        if (value) return resolve(value)
      } catch (err) { return reject(err) }
      if (Date.now() - start > timeout) return reject(new Error('timeout: ' + String(conditionFn)))
      setTimeout(poll, interval)
    })()
  })
}

;(async () => {
  const dmax = fs.readFileSync(path.join(process.cwd(), 'dmax.js'), 'utf8')
  const dmStyle = fs.readFileSync(path.join(process.cwd(), 'dm-style.js'), 'utf8')
  const html = `<!doctype html><body><div id="app" data-m-si='{"stylePanel":{"open":true},"oklchHelp":"oklch help text","style":{"space1":.25,"space2":.5,"space3":.75,"space4":1,"space5":1.5,"space6":2,"radius1":.5,"radius2":.875,"radius3":1.25,"line1":1,"line2":2,"sizeCell":4.5,"sizeWrap":72,"toneBg":"oklch(98% .008 250)","toneInk":"oklch(28% .03 255)","toneAccent":"oklch(62% .18 257)","toneGood":"oklch(68% .17 148)","toneBad":"oklch(62% .19 25)"}}' data-m-ex:.style@style="dmStyle.reconcileVars(this, val, dmStyle.defs)"><dm-style-panel></dm-style-panel></div><script>${dmax}</script><script>${dmStyle}</script><script>dmStyle.panel('dm-style-panel', dmStyle.defs, { signal: 'style', open: 'style-panel.open', help: 'oklch-help' }); navigator.clipboard = { last: '', writeText(v) { this.last = v } }; prompt = () => '{"radius3":0,"toneBg":"oklch(96% .01 240)"}'</script></body>`
  const dom = new JSDOM(html, { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/' })
  const { window } = dom
  const { document } = window

  window.dispatchEvent(new window.Event('load'))
  const findInPanel = (sel) => {
    const p = document.querySelector('dm-style-panel')
    if (!p) return null
    return p.shadowRoot ? p.shadowRoot.querySelector(sel) : p.querySelector(sel)
  }
  const findAllInPanel = (sel) => {
    const p = document.querySelector('dm-style-panel')
    if (!p) return []
    return Array.from(p.shadowRoot ? p.shadowRoot.querySelectorAll(sel) : p.querySelectorAll(sel))
  }
  await waitFor(() => window.dmStyle && findInPanel('input[type=color]'))
  assert.strictEqual(typeof window.dmStyle.exportCss, 'function', 'dmStyle export helper exists')
  assert.strictEqual(typeof window.dmStyle.importVals, 'function', 'dmStyle import helper exists')
  assert.strictEqual(findAllInPanel('input[type=color]').length >= 5, true, 'style panel renders tone color pickers')
  assert.notStrictEqual(window.dmStyle.initVals(), window.dmStyle.initVals(), 'initVals returns a fresh object each time')

  const cssImport = window.dmStyle.importVals({ keep: 1, radius3: 1 }, ':root { --radius-3: 0rem; --tone-bg: oklch(96% .01 240); }')
  assert.strictEqual(cssImport.keep, 1, 'importVals preserves unrelated keys')
  assert.strictEqual(cssImport.radius3, 0, 'importVals parses numeric CSS vars')
  assert.strictEqual(cssImport.toneBg, 'oklch(96% .01 240)', 'importVals parses tone CSS vars')
  const badCssImport = window.dmStyle.importVals({ radius3: 1 }, ':root { --radius-3: nope; }')
  assert.strictEqual(badCssImport.radius3, 1, 'importVals ignores malformed numeric CSS values')
  const badJsonImport = window.dmStyle.importVals({ radius3: 1 }, '{"radius3":"nope"}')
  assert.strictEqual(badJsonImport.radius3, 1, 'importVals ignores malformed numeric JSON values')

  const root = document.getElementById('app')
  assert.strictEqual(root.style.getPropertyValue('--tone-accent'), 'oklch(62% .18 257)', 'root custom props applied from style signal')
  const sameVars = window.dmStyle.reconcileVars(root, window.dm.style, window.dmStyle.defs)
  assert.strictEqual(sameVars, root._dmStyleVars, 'reconcileVars reuses cached vars when unchanged')

  const radius = [...findAllInPanel('input[type=range]')].find((i) => i.getAttribute('aria-label') === 'Radius 3')
  radius.value = '0'
  radius.dispatchEvent(new window.Event('input', { bubbles: true }))
  await waitFor(() => window.dm.style.radius3 === 0)
  assert.strictEqual(root.style.getPropertyValue('--radius-3'), '0rem', 'range writes mapped css vars')

  const toneTxt = findInPanel('input[type=text][aria-label="Tone bg"]')
  const toneColor = findInPanel('input[type=color][aria-label="Tone bg color"]')
  const prevToneBg = window.dm.style.toneBg
  toneColor.value = '#112233'
  toneColor.dispatchEvent(new window.Event('input', { bubbles: true }))
  await waitFor(() => window.dm.style.toneBg !== prevToneBg)
  assert.strictEqual(root.style.getPropertyValue('--tone-bg'), window.dm.style.toneBg, 'color picker updates signal and root var')
  toneTxt.value = 'oklch(95% .02 200)'
  toneTxt.dispatchEvent(new window.Event('input', { bubbles: true }))
  await waitFor(() => window.dm.style.toneBg === 'oklch(95% .02 200)')
  assert.strictEqual(toneColor.title, 'oklch help text', 'shared help tooltip bound to panel inputs')

  const copyBtn = [...findAllInPanel('button')].find((b) => b.textContent === 'copy styles')
  copyBtn.click()
  await waitFor(() => window.navigator.clipboard.last.includes('--tone-bg'))
  assert(window.navigator.clipboard.last.includes(':root {'), 'copy exports css block')
  window.navigator.clipboard.writeText = () => Promise.reject(new Error('denied'))
  const rejectedCopy = window.dmStyle.copy(window.dm.style, window.dmStyle.defs)
  assert(rejectedCopy.includes('--tone-bg'), 'copy still returns css when clipboard write rejects')

  const importBtn = [...findAllInPanel('button')].find((b) => b.textContent === 'import')
  importBtn.click()
  await waitFor(() => window.dm.style.radius3 === 0 && window.dm.style.toneBg === 'oklch(96% .01 240)')

  const customDefs = [
    { type: 'range', key: 'gap1', css: '--gap-1', label: 'Gap 1', min: '0', max: '4', step: '.5', val: 1, unit: 'rem' },
    { type: 'tone', key: 'toneAlt', css: '--tone-alt', label: 'Tone alt', val: 'oklch(90% .02 200)' },
  ]
  window.dmStyle.panel('dm-style-mini', customDefs, { signal: 'mini', open: 'mini-panel.open', help: 'mini-help', title: 'Mini props' })
  const wrap = document.createElement('div')
  wrap.innerHTML = `<div id="mini" data-m-si='{"miniPanel":{"open":true},"miniHelp":"mini help","mini":{"gap1":1,"toneAlt":"oklch(90% .02 200)"}}' data-m-ex:.style@mini="dmStyle.reconcileVars(this, val, dmStyle.panels['dm-style-mini'])"><dm-style-mini></dm-style-mini></div>`
  const host = wrap.firstElementChild
  document.body.appendChild(host)
  window.dmScan(host)
  await waitFor(() => {
    const m = host.querySelector('dm-style-mini')
    if (!m) return null
    const root = m.shadowRoot || m
    return root.querySelector('input[type=range]')
  })
  const findInMini = (sel) => {
    const m = host.querySelector('dm-style-mini')
    if (!m) return null
    return m.shadowRoot ? m.shadowRoot.querySelector(sel) : m.querySelector(sel)
  }
  const miniRange = findInMini('input[type=range][aria-label="Gap 1"]')
  const miniTone = findInMini('input[type=text][aria-label="Tone alt"]')
  miniRange.value = '2'
  miniRange.dispatchEvent(new window.Event('input', { bubbles: true }))
  miniTone.value = 'oklch(88% .03 180)'
  miniTone.dispatchEvent(new window.Event('input', { bubbles: true }))
  await waitFor(() => window.dm.mini.gap1 === 2 && window.dm.mini.toneAlt === 'oklch(88% .03 180)')
  assert.strictEqual(host.style.getPropertyValue('--gap-1'), '2rem', 'custom panel range updates root vars through custom defs')
  assert.strictEqual(host.style.getPropertyValue('--tone-alt'), 'oklch(88% .03 180)', 'custom panel tone updates root vars through custom defs')
  assert.strictEqual((function () { const m = host.querySelector('dm-style-mini'); const root = m.shadowRoot || m; return root.querySelector('.panel h2'); })().textContent, 'Mini props', 'custom panel title renders')

  const pinHost = document.createElement('div')
  pinHost.id = 'pin'
  pinHost.setAttribute('data-m-si', '{"stylePanel":{"open":true},"oklchHelp":"pin help","style":{"toneAccent":"oklch(60% .2 200)"}}')
  document.body.appendChild(pinHost)
  const pinInfo = window.dmStyle.pin(pinHost)
  const findInPinPanel = (sel) => { const p = pinHost.querySelector('dm-style-panel'); return p && (p.shadowRoot ? p.shadowRoot.querySelector(sel) : p.querySelector(sel)); }
  await waitFor(() => findInPinPanel('input[type=color]'))
  assert.strictEqual(pinInfo.open, 'style-panel.open', 'pin uses kebab-case html path defaults')
  assert.strictEqual(pinInfo.help, 'oklch-help', 'pin uses kebab-case html path defaults for help')
  assert.strictEqual(pinHost.querySelector('[data-dm-style-bind]'), null, 'pin subscribes via dmSub without injecting hidden DOM elements')
  assert.strictEqual(typeof pinInfo.off, 'function', 'pin returns off() teardown function')
  assert.strictEqual(pinHost.style.getPropertyValue('--tone-accent'), 'oklch(60% .2 200)', 'pin wires root style binding from signal')
  assert(findInPinPanel('input'), 'pin finds or creates panel element')
  window.dmSet('style.toneAccent', 'oklch(70% .15 120)')
  await waitFor(() => pinHost.style.getPropertyValue('--tone-accent') === 'oklch(70% .15 120)')

  const repinHost = document.createElement('div')
  repinHost.setAttribute('data-m-si', '{"style":{"toneAccent":"oklch(60% .2 200)"},"altStyle":{"toneAccent":"oklch(50% .12 170)"}}')
  document.body.appendChild(repinHost)
  window.dmStyle.pin(repinHost, { signal: 'style' })
  window.dmStyle.pin(repinHost, { signal: 'alt-style' })
  assert.strictEqual(repinHost.querySelector('[data-dm-style-bind]'), null, 're-pin does not inject hidden binding elements')
  await waitFor(() => repinHost.style.getPropertyValue('--tone-accent') === 'oklch(50% .12 170)')
  window.dmSet('style.toneAccent', 'oklch(45% .1 30)')
  assert.strictEqual(repinHost.style.getPropertyValue('--tone-accent'), 'oklch(50% .12 170)', 're-pin unsubscribes previous signal')
  window.dmSet('altStyle.toneAccent', 'oklch(72% .19 240)')
  await waitFor(() => repinHost.style.getPropertyValue('--tone-accent') === 'oklch(72% .19 240)')

  const docHit = window.dmEl('app')
  assert.strictEqual(docHit, root, 'dmEl resolves ids in document roots')
  const elRoot = document.createElement('div')
  elRoot.innerHTML = '<input id="root-local" value="x">'
  const localHit = window.dmEl('root-local', elRoot)
  assert.strictEqual(localHit.id, 'root-local', 'dmEl resolves ids under element roots')
  const shadowHost = document.createElement('section')
  const shadow = shadowHost.attachShadow({ mode: 'open' })
  shadow.innerHTML = '<input id="shadow-local" value="x">'
  document.body.appendChild(shadowHost)
  const shadowHit = window.dmEl('shadow-local', shadow)
  assert.strictEqual(shadowHit.id, 'shadow-local', 'dmEl resolves ids under shadow roots')

  // Principled OKLCH / APCA / WCAG / theme derivation / image-to-theme tests
  const hexBlue = window.dmStyle.oklchToHex('oklch(56% 0.175 257)')
  assert.strictEqual(/^#[0-9a-f]{6}$/i.test(hexBlue), true, 'pure oklchToHex resolves valid hex without DOM probe')
  const parsed = window.dmStyle.parseOklch(window.dmStyle.hexToOklch(hexBlue))
  assert.strictEqual(Math.abs(parsed.H - 257) <= 3, true, 'hexToOklch roundtrips hue within 3 degrees')

  const bwContrast = window.dmStyle.contrastInfo('#111111', '#fafafa')
  assert.strictEqual(bwContrast.absLc >= 95, true, 'APCA reports high Lc for dark-on-light')
  assert.strictEqual(bwContrast.ratio >= 15, true, 'WCAG ratio reports high contrast for dark-on-light')
  assert.strictEqual(bwContrast.grade, 'AAA', 'contrastInfo classifies AAA grade')

  const onDark = window.dmStyle.bestOn('oklch(16% 0.01 255)', 86, 255)
  const onLight = window.dmStyle.bestOn('oklch(97% 0.01 255)', 86, 255)
  assert.strictEqual(window.dmStyle.contrastInfo(onDark, 'oklch(16% 0.01 255)').absLc >= 80, true, 'bestOn dark surface meets APCA target')
  assert.strictEqual(window.dmStyle.contrastInfo(onLight, 'oklch(97% 0.01 255)').absLc >= 80, true, 'bestOn light surface meets APCA target')

  const lightTheme = window.dmStyle.deriveTheme({ seed: '#c96a4a', mode: 'light', harmony: 'triadic', density: 'compact', radiusPreset: 'sharp', fontPair: 'editorial' })
  const darkTheme = window.dmStyle.deriveTheme({ seed: '#2563eb', mode: 'dark', harmony: 'complementary', density: 'spacious', radiusPreset: 'pill', fontPair: 'technical' })
  assert.strictEqual(lightTheme.mode, 'light', 'deriveTheme sets light polarity')
  assert.strictEqual(darkTheme.mode, 'dark', 'deriveTheme sets dark polarity')
  assert.strictEqual(lightTheme.radius1, 0, 'sharp radius preset zeroes radii')
  assert.strictEqual(darkTheme.space4 > lightTheme.space4, true, 'spacious density scales space above compact')

  const darkVars = window.dmStyle.valsToVars(darkTheme)
  assert.strictEqual(darkVars['color-scheme'], 'dark', 'dark theme emits dark color-scheme')
  assert.strictEqual(typeof darkVars['--neutral-12'], 'string', 'valsToVars emits 12-step neutral ramp')
  assert.strictEqual(typeof darkVars['--primary-12'], 'string', 'valsToVars emits 12-step primary ramp')
  assert.strictEqual(typeof darkVars['--chart-6'], 'string', 'valsToVars emits harmonized chart palette')
  assert.strictEqual(window.dmStyle.contrastInfo(darkVars['--ink'], darkVars['--bg']).absLc >= 85, true, 'dark theme body text meets high APCA contrast')
  assert.strictEqual(window.dmStyle.contrastInfo(darkVars['--accent-on'], darkVars['--accent']).absLc >= 75, true, 'dark theme accent button clears APCA Lc >= 75')

  // Deterministic OKLab k-means++ palette extraction from synthetic RGBA pixels
  const w = 16, h = 16, rgba = new Uint8ClampedArray(w * h * 4)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4
    if (x < 8) { rgba[i] = 16; rgba[i + 1] = 185; rgba[i + 2] = 129; rgba[i + 3] = 255 } // emerald
    else if (y < 8) { rgba[i] = 245; rgba[i + 1] = 158; rgba[i + 2] = 11; rgba[i + 3] = 255 } // amber
    else { rgba[i] = 15; rgba[i + 1] = 23; rgba[i + 2] = 42; rgba[i + 3] = 255 } // deep slate
  }
  const pal = window.dmStyle.extractPaletteFromPixels(rgba, w, h, 4)
  assert.strictEqual(pal.swatches.length >= 2, true, 'extractPaletteFromPixels extracts distinct color clusters')
  const derivedFromPal = window.dmStyle.themeFromPalette(pal, 0)
  assert.strictEqual(/^oklch\(/.test(derivedFromPal.toneAccent), true, 'themeFromPalette produces valid OKLCH accent')
  const altAnchor = window.dmStyle.themeFromPalette(pal, 1)
  assert.notStrictEqual(altAnchor.toneAccent, derivedFromPal.toneAccent, 'selecting a different swatch index re-anchors the theme')

  // Right-aligned floating panel CSS contract (prevents left-button / right-popup split)
  const panelHost = document.querySelector('dm-style-panel')
  const cssText = panelHost.shadowRoot.adoptedStyleSheets?.length
    ? Array.from(panelHost.shadowRoot.adoptedStyleSheets[0].cssRules || []).map((r) => r.cssText).join('\n')
    : (panelHost.shadowRoot.querySelector('style')?.textContent || '')
  assert.strictEqual(/justify-items:\s*end/.test(cssText) && /right:\s*0/.test(cssText), true, 'panel CSS right-aligns trigger button with right-anchored drawer')
  assert.strictEqual(/:host\(\[anchor='inline'\]\)/.test(cssText) && /display:\s*inline-flex/.test(cssText), true, 'panel CSS supports inline toolbar anchor')

  // Progressive disclosure on standalone studio panel: Level 1 Mood Cards open at top, Tier 2 & Tier 3 collapsed by default
  const stdLevel1 = panelHost.shadowRoot.querySelector('section[data-level="1"]')
  const stdTier2 = panelHost.shadowRoot.querySelector('details[data-tier="2"]')
  const stdTier3 = panelHost.shadowRoot.querySelector('details[data-tier="3"]')
  assert(stdLevel1, 'standalone panel shows Level 1 Mood Cards & Brand Accent row by default')
  assert.strictEqual(stdTier2 && stdTier2.open, false, 'standalone panel keeps Tier 2 collapsed by default for cognitive focus')
  assert.strictEqual(stdTier3 && stdTier3.open, false, 'standalone panel keeps Tier 3 fine-grain tokens collapsed by default')

  // Complete semantic CSS variable contract
  const requiredVars = [
    '--bg', '--surface-1', '--surface-2', '--panel', '--ink', '--ink-dim', '--muted',
    '--line', '--line-strong', '--accent', '--accent-on', '--accent-soft',
    '--good', '--warn', '--bad', '--r', '--font-sans', '--font-serif', '--font-mono',
    '--shadow-in', '--shadow-1', '--shadow-2', '--shadow-3',
    ...Array.from({ length: 12 }, (_, i) => `--neutral-${i + 1}`),
    ...Array.from({ length: 12 }, (_, i) => `--primary-${i + 1}`),
    ...Array.from({ length: 6 }, (_, i) => `--chart-${i + 1}`),
    ...Array.from({ length: 6 }, (_, i) => `--sp-${i + 1}`)
  ]
  for (const k of requiredVars) assert.strictEqual(typeof darkVars[k] === 'string' && darkVars[k].length > 0, true, `valsToVars emits ${k}`)

  // Tier 1 appDefs + inline toolbar anchor + persist + onChange + preservation across polarity/palette changes
  const appDefs = [
    { key: 'heatLow', css: '--heat-low', label: 'Heatmap low', kind: 'color', def: '#e0f2fe' },
    { key: 'heatHigh', css: '--heat-high', label: 'Heatmap high', kind: 'color', def: '#0284c7' },
    { key: 'tileLabel', css: '--tile-label', label: 'Label size', kind: 'range', min: 10, max: 18, step: 1, unit: 'px', def: 13 },
    { key: 'tileTint', css: '--tile-tint', label: 'Tile tint', kind: 'tone', def: 'oklch(62% .14 210)' }
  ]
  const vizRoot = document.createElement('div')
  vizRoot.id = 'viz-app'
  const toolbar = document.createElement('header')
  toolbar.id = 'viz-toolbar'
  vizRoot.appendChild(toolbar)
  document.body.appendChild(vizRoot)

  const changeLog = []
  const vizPin = window.dmStyle.pin(vizRoot, {
    signal: 'viz.style',
    open: 'viz.open',
    panelName: 'viz-style-panel',
    title: 'Workspace Style',
    appTitle: 'Heatmap',
    appDefs,
    anchor: 'inline',
    mount: toolbar,
    triggerLabel: 'Style',
    persist: 'viz.style.v1',
    onChange(vals, vars) { changeLog.push({ vals: { ...vals }, heatLow: vars['--heat-low'] }) }
  })

  const vizPanel = toolbar.querySelector('viz-style-panel')
  assert(vizPanel, 'anchor inline with mount places panel inside toolbar container')
  assert.strictEqual(vizPanel.getAttribute('anchor'), 'inline', 'inline panel carries anchor="inline" attribute')
  await waitFor(() => vizPanel.shadowRoot && vizPanel.shadowRoot.querySelector('[data-tier="1"]'))

  const vizShadow = vizPanel.shadowRoot
  assert.strictEqual(vizShadow.querySelector('.fab.inline .fab-lbl').textContent, 'Style', 'inline trigger renders triggerLabel')
  assert.strictEqual(vizShadow.querySelector('[data-tier="1"] h3').textContent, 'Heatmap', 'Tier 1 renders appTitle heading')
  assert.strictEqual(vizShadow.querySelector('details[data-tier="2"]').open, false, 'Tier 2 collapses by default when appDefs are present')
  assert.strictEqual(vizShadow.querySelector('details[data-tier="3"]').open, false, 'Tier 3 stays collapsed by default')

  await waitFor(() => vizRoot.style.getPropertyValue('--heat-low') === '#e0f2fe')
  assert.strictEqual(vizRoot.style.getPropertyValue('--tile-label'), '13px', 'appDefs range applies CSS var with unit')
  assert.strictEqual(vizRoot.style.getPropertyValue('--tile-tint'), 'oklch(62% .14 210)', 'appDefs tone applies CSS var')
  assert.strictEqual(changeLog.length >= 1, true, 'onChange invoked on initial pin apply')

  // Edit Tier 1 color & range controls
  const heatColor = vizShadow.querySelector('input[type=color][aria-label="Heatmap low color"]')
  heatColor.value = '#11aa55'
  heatColor.dispatchEvent(new window.Event('input', { bubbles: true }))
  const tileRange = vizShadow.querySelector('input[type=range][aria-label="Label size"]')
  tileRange.value = '16'
  tileRange.dispatchEvent(new window.Event('input', { bubbles: true }))
  await waitFor(() => window.dm.viz.style.heatLow === '#11aa55' && window.dm.viz.style.tileLabel === 16)
  assert.strictEqual(vizRoot.style.getPropertyValue('--heat-low'), '#11aa55', 'appDefs color updates root CSS var')
  assert.strictEqual(vizRoot.style.getPropertyValue('--tile-label'), '16px', 'appDefs range updates root CSS var')
  assert.strictEqual(vizShadow.querySelector('.range-val').textContent, '16px', 'appDefs range displays live value+unit readout')

  // Export & import include appDefs
  const vizCss = window.dmStyle.exportCss(window.dm.viz.style, vizPin.defs)
  assert.strictEqual(vizCss.includes('--heat-low: #11aa55;') && vizCss.includes('--tile-label: 16px;') && vizCss.includes('--bg:'), true, 'exportCss includes both appDefs and semantic tokens')
  const importedApp = window.dmStyle.importVals(window.dmStyle.initVals(vizPin.defs), ':root { --heat-low: #abcdef; --tile-label: 15px; }', vizPin.defs)
  assert.strictEqual(importedApp.heatLow, '#abcdef', 'importVals parses appDefs color from CSS')
  assert.strictEqual(importedApp.tileLabel, 15, 'importVals parses appDefs range from CSS')

  // App controls survive patchMeta (polarity/harmony flips) and themeFromPalette
  const flippedDark = window.dmStyle.patchMeta(window.dm.viz.style, { mode: 'dark', harmony: 'triadic' })
  assert.strictEqual(flippedDark.mode, 'dark', 'patchMeta switches polarity to dark')
  assert.strictEqual(flippedDark.heatLow, '#11aa55', 'patchMeta preserves appDefs color value')
  assert.strictEqual(flippedDark.tileLabel, 16, 'patchMeta preserves appDefs range value')
  assert.strictEqual(flippedDark.tileTint, 'oklch(62% .14 210)', 'patchMeta preserves appDefs tone value')

  const fromImg = window.dmStyle.themeFromPalette(pal, 0, flippedDark)
  assert.strictEqual(fromImg.heatLow, '#11aa55', 'themeFromPalette preserves appDefs color value')
  assert.strictEqual(fromImg.tileLabel, 16, 'themeFromPalette preserves appDefs range value')
  assert.strictEqual(fromImg.tileTint, 'oklch(62% .14 210)', 'themeFromPalette preserves appDefs tone value')

  // localStorage persistence: saved on change & hydrated on a fresh pin()
  const savedRaw = window.localStorage.getItem('viz.style.v1')
  assert(savedRaw && JSON.parse(savedRaw).heatLow === '#11aa55', 'persist saves live values to localStorage')

  const hydrateRoot = document.createElement('div')
  hydrateRoot.id = 'viz-hydrate'
  document.body.appendChild(hydrateRoot)
  window.dmStyle.pin(hydrateRoot, {
    signal: 'viz2.style',
    open: 'viz2.open',
    panelName: 'viz-style-panel-2',
    appDefs,
    persist: 'viz.style.v1'
  })
  await waitFor(() => hydrateRoot.style.getPropertyValue('--heat-low') === '#11aa55' && hydrateRoot.style.getPropertyValue('--tile-label') === '16px')
  assert.strictEqual(window.dm.viz2.style.heatLow, '#11aa55', 'persist hydrates stored appDefs values into fresh signal')
  assert.strictEqual(window.dm.viz2.style.heatHigh, '#0284c7', 'persist merges defaults with stored values')

  // Separate CSS target from dmax signal scope root
  const scopedRoot = document.createElement('div')
  const varTarget = document.createElement('div')
  document.body.appendChild(scopedRoot)
  document.body.appendChild(varTarget)
  window.dmStyle.pin(scopedRoot, {
    signal: 'viz3.style',
    open: 'viz3.open',
    panelName: 'viz-style-panel-3',
    target: varTarget,
    appDefs
  })
  await waitFor(() => varTarget.style.getPropertyValue('--heat-low') === '#e0f2fe')
  assert.strictEqual(scopedRoot.querySelector('[data-dm-style-bind]'), null, 'scoped pin does not inject hidden DOM nodes')
  assert.strictEqual(scopedRoot.style.getPropertyValue('--heat-low'), '', 'CSS variables are written to target, not signal root')
  assert.strictEqual(varTarget.style.getPropertyValue('--bg').length > 0, true, 'semantic variables apply to target element')

  // Inline anchor auto-dismisses on outside pointerdown & Escape
  const vizDrawer = vizShadow.querySelector('details.drawer')
  vizDrawer.open = true
  document.body.dispatchEvent(new window.Event('pointerdown', { bubbles: true }))
  assert.strictEqual(vizDrawer.open, false, 'inline anchor closes on outside pointerdown')
  vizDrawer.open = true
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  assert.strictEqual(vizDrawer.open, false, 'drawer closes on Escape key')

  // appPresets, promote: ['fontPair'], subtle .sw-pick swatches, and compact title-less header
  const proRoot = document.createElement('div')
  document.body.appendChild(proRoot)
  window.dmStyle.pin(proRoot, {
    signal: 'viz4.style',
    open: 'viz4.open',
    panelName: 'viz-style-panel-4',
    anchor: 'inline',
    triggerLabel: 'Style',
    title: '',
    note: '',
    appTitle: 'Code Map',
    persist: 'viz4.style.v1',
    promote: ['fontPair'],
    appPresets: [
      { name: 'YlGnBu', vals: { heatLow: '#c7e9b4', heatHigh: '#0c2c84' } },
      { name: 'Viridis', vals: { heatLow: '#fde725', heatHigh: '#440154' } }
    ],
    appDefs: [
      ...appDefs,
      { key: 'codeSize', css: '--code-size', label: 'Code size', kind: 'select', options: [9, 10, 11, 12], unit: 'px', def: 10 }
    ]
  })
  const proShadow = proRoot.querySelector('viz-style-panel-4').shadowRoot
  assert.strictEqual(proShadow.querySelector('h2'), null, 'empty title omits redundant h2 heading')
  assert.strictEqual(proShadow.querySelector('.note'), null, 'empty note omits redundant subtitle')
  assert.strictEqual(proShadow.querySelectorAll('.sw-pick').length >= 2, true, 'subtle .sw-pick swatch wrappers render for color inputs')
  assert.strictEqual(proShadow.querySelector('[data-tier="1"] select[aria-label="Typography pairing"]') !== null, true, 'promote moves fontPair into Tier 1')
  assert.strictEqual(proShadow.querySelector('[data-tier="2"] select[aria-label="Typography pairing"]'), null, 'promoted control is not duplicated in Tier 2')
  const codeSel = proShadow.querySelector('[data-tier="1"] select[aria-label="Code size"]')
  assert(codeSel, 'appDefs kind:select renders combo box in Tier 1')
  codeSel.value = '12'
  codeSel.dispatchEvent(new window.Event('change', { bubbles: true }))
  await waitFor(() => window.dm.viz4.style.codeSize === 12 && proRoot.style.getPropertyValue('--code-size') === '12px')
  const viridisBtn = [...proShadow.querySelectorAll('.pre-btn')].find((b) => b.textContent.includes('Viridis'))
  assert(viridisBtn, 'appPresets renders preset buttons')
  viridisBtn.click()
  await waitFor(() => window.dm.viz4.style.heatLow === '#fde725' && window.dm.viz4.style.heatHigh === '#440154')
  const cPills = [...proShadow.querySelectorAll('.contrast-bar .c-pill')]
  assert.strictEqual(cPills.length, 2, 'contrast bar renders two color-coded pills (Text + Accent)')
  assert(cPills[0].getAttribute('data-level') === 'good' && cPills[1].getAttribute('data-level') === 'good', 'default light theme pills are green (good)')
  assert.strictEqual(window.dmStyle.contrastLevel({ toneBg: 'oklch(80% .01 250)', toneInk: 'oklch(70% .01 250)' }, 'text'), 'bad', 'low-contrast text reports bad')
  assert(proShadow.querySelector('style').textContent.includes('details.drawer[open] .fab .fab-ico{transform:rotate(-90deg)}'), 'the open style icon turns its filled half down, toward the panel below it')

  const iconOnlyHost = document.createElement('div')
  document.body.appendChild(iconOnlyHost)
  const iconPin = window.dmStyle.pin(iconOnlyHost, { signal: 'viz5.style', open: 'viz5.open', panelName: 'viz-style-panel-5', anchor: 'inline', triggerLabel: '', title: '' })
  const iconFab = iconOnlyHost.querySelector('viz-style-panel-5').shadowRoot.querySelector('summary.fab')
  assert(iconFab.classList.contains('inline') && iconFab.classList.contains('icon-only'), 'empty triggerLabel on inline anchor renders compact icon-only trigger')
  assert.strictEqual(iconFab.querySelector('.fab-lbl'), null, 'icon-only trigger omits text label')
  assert.strictEqual(iconFab.getAttribute('title'), 'Style', 'icon-only trigger keeps Style tooltip')
  assert.strictEqual(iconOnlyHost.querySelector('viz-style-panel-5').shadowRoot.querySelector('.sample-chips'), null, 'sample chips omitted when no samples provided')
  iconPin.off()
  window.dmSet('viz5.style.toneAccent', 'oklch(40% .12 10)')
  assert.notStrictEqual(iconOnlyHost.style.getPropertyValue('--tone-accent'), 'oklch(40% .12 10)', 'off() unsubscribes pinned signal')

  // tools: a DevTools switch beside the style icon loads dm-tools.js on first use, is kept for the tab, and takes the tools down when off
  assert.strictEqual(iconFab.parentNode.querySelector('.tg'), null, 'no DevTools switch without opts.tools')
  const toolsHost = document.createElement('div')
  document.body.appendChild(toolsHost)
  window.dmStyle.pin(toolsHost, { signal: 'viz6.style', open: 'viz6.open', panelName: 'viz-style-panel-6', anchor: 'inline', triggerLabel: '', title: '', tools: '/vendor/dm-tools.js' })
  const tg = toolsHost.querySelector('viz-style-panel-6').shadowRoot.querySelector('button.tg')
  assert(tg && tg.getAttribute('aria-pressed') === 'false' && !document.getElementById('dm-tools-js'), 'DevTools switch starts off and loads nothing')
  tg.click()
  const tScript = document.getElementById('dm-tools-js')
  assert(tg.getAttribute('aria-pressed') === 'true' && tScript && tScript.getAttribute('src') === '/vendor/dm-tools.js', 'switching on loads dm-tools.js from opts.tools')
  assert.strictEqual(window.sessionStorage.getItem('dm-tools.on'), '1', 'the DevTools switch is kept for the tab')
  let destroyed = 0
  window.dmTools = { destroy: () => { destroyed++ }, open: () => {} }
  tg.click()
  assert(tg.getAttribute('aria-pressed') === 'false' && !document.getElementById('dm-tools-js') && destroyed === 1, 'switching off destroys the tools and removes their script')
  assert.strictEqual(window.sessionStorage.getItem('dm-tools.on'), null, 'switching off forgets the tab setting')
  let openedFrom = null
  window.dmTools = { destroy: () => {}, open: (from) => { openedFrom = from } }
  tg.click()
  assert(openedFrom === tg && !document.getElementById('dm-tools-js'), 'with the tools already on the page, switching on opens their drawer from the switch and loads nothing')
  window.sessionStorage.removeItem('dm-tools.on')
  delete window.dmTools
  window.dmTools = { destroy: () => {}, open: () => {} }
  const staticHost = document.createElement('div')
  document.body.appendChild(staticHost)
  window.dmStyle.pin(staticHost, { signal: 'viz7.style', open: 'viz7.open', panelName: 'viz-style-panel-7', anchor: 'inline', triggerLabel: '', title: '', tools: '/vendor/dm-tools.js' })
  const staticTg = staticHost.querySelector('viz-style-panel-7').shadowRoot.querySelector('button.tg')
  assert(staticTg.getAttribute('aria-pressed') === 'true' && window.sessionStorage.getItem('dm-tools.on') === null, 'tools the page loaded itself show as on without being remembered for the tab')
  delete window.dmTools

  // mode: 'auto' tracks matchMedia('(prefers-color-scheme: dark)')
  let mqDark = true
  const mqListeners = new Set()
  window.matchMedia = () => ({
    get matches() { return mqDark },
    addEventListener: (_e, fn) => mqListeners.add(fn),
    removeEventListener: (_e, fn) => mqListeners.delete(fn)
  })
  const autoHost = document.createElement('div')
  document.body.appendChild(autoHost)
  const autoPin = window.dmStyle.pin(autoHost, {
    signal: 'autoTheme.style', open: 'autoTheme.open', panelName: 'auto-style-panel',
    title: 'Safe <img onerror=x> "Title"',
    samples: [{ id: 's1', name: 'Demo Scene', src: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>' }],
    appDefs: [{ key: 'tag', css: '--tag-size', label: 'Tag <script>"x"', kind: 'range', min: 10, max: 20, step: 1, unit: 'px', def: 12 }]
  })
  const autoShadow = autoHost.querySelector('auto-style-panel').shadowRoot
  assert.strictEqual(autoShadow.querySelector('img'), null, 'panel HTML-escapes title')
  assert.strictEqual(autoShadow.querySelector('script'), null, 'panel HTML-escapes appDefs labels')
  assert.strictEqual(autoShadow.querySelector('h2').textContent, 'Safe <img onerror=x> "Title"', 'escaped title preserves text')
  assert(autoShadow.querySelector('.sample-chips [data-sample="s1"]'), 'opts.samples renders sample chips')
  window.dmSet('autoTheme.style', window.dmStyle.deriveTheme({ mode: 'auto' }))
  await waitFor(() => autoHost.style.getPropertyValue('color-scheme') === 'dark')
  mqDark = false
  mqListeners.forEach((fn) => fn())
  await waitFor(() => autoHost.style.getPropertyValue('color-scheme') === 'light')
  autoPin.off()
  assert.strictEqual(mqListeners.size, 0, 'off() removes matchMedia listener')

  // Dual-mode light-dark() CSS export + 3-way Light -> Dark -> Auto panel cycle
  const dualCss = window.dmStyle.exportCss(window.dmStyle.initVals(), window.dmStyle.defs, { dual: true })
  assert(dualCss.includes('color-scheme: light dark;'), 'dual export emits light dark color-scheme')
  assert(dualCss.includes('--bg: light-dark('), 'dual export emits light-dark() color pairs')
  assert(dualCss.includes('--shadow-in: ') && /--shadow-in:[^\n]*light-dark\(/.test(dualCss), 'dual export embeds light-dark() inside matching shadow tokens')
  assert(dualCss.includes('@media (prefers-color-scheme: dark)'), 'dual export emits dark media block for geometry-differing shadows')
  assert(!dualCss.includes('--space-1: light-dark('), 'dual export keeps identical layout vars plain')
  const modeBtn = findInPanel('.mode-btn')
  window.dmSet('style', window.dmStyle.deriveTheme({ mode: 'light' }))
  modeBtn.click()
  await waitFor(() => window.dm.style.mode === 'dark')
  modeBtn.click()
  await waitFor(() => window.dm.style.mode === 'auto')
  modeBtn.click()
  await waitFor(() => window.dm.style.mode === 'light')

  // Graceful OKLCH -> sRGB fallback for Chrome 92-110 / Firefox 90-112 / Safari 15.4-16.1
  const origCss = window.CSS
  window.CSS = { supports: () => false }
  const fallbackVars = window.dmStyle.valsToVars(window.dmStyle.deriveTheme({ mode: 'dark' }))
  window.CSS = origCss
  assert(/^#[0-9a-f]{6}$/i.test(fallbackVars['--bg']), `expected hex --bg fallback, got ${fallbackVars['--bg']}`)
  assert(/^#[0-9a-f]{6}$/i.test(fallbackVars['--accent']), `expected hex --accent fallback, got ${fallbackVars['--accent']}`)
  assert(!fallbackVars['--shadow-2'].includes('oklch(') && fallbackVars['--shadow-2'].includes('rgba('), 'shadow tokens convert embedded oklch() alpha colors to rgba()')

  // Modern Web Guidance: reduced-motion, forced-colors swatches, visible copy feedback, and non-nested custom preset delete button
  assert(cssText.includes('@media (prefers-reduced-motion:no-preference)'), 'transitions gated by prefers-reduced-motion')
  assert(cssText.includes('.sw-pick,.sw-btn,.pre-sw,.mood-sw,.b-dot{forced-color-adjust:none}'), 'color swatches preserved under forced-colors')
  const addPreBtn = proShadow.querySelector('.pre-add')
  const prevPrompt = window.prompt
  window.prompt = () => 'My Custom'
  addPreBtn.click()
  window.prompt = prevPrompt
  const preChip = proShadow.querySelector('.pre-chip')
  assert(preChip, 'custom preset renders inside sibling .pre-chip wrapper')
  const chipBtn = preChip.querySelector('button.pre-btn')
  const chipDel = preChip.querySelector('button.pre-del')
  assert(chipBtn && chipDel && !chipBtn.contains(chipDel), 'delete control is a real sibling <button>, not nested inside preset <button>')
  chipDel.click()
  assert.strictEqual(proShadow.querySelector('.pre-chip'), null, 'sibling delete button removes custom preset')

  // Copy feedback on failure shows visible status without unhandled rejection
  const copyBtn2 = findInPanel('[data-copy-css]')
  copyBtn2.click()
  await waitFor(() => copyBtn2.textContent === 'copy failed')
  assert.strictEqual(findInPanel('[data-live]').textContent, 'Copy failed', 'copy failure announces to aria-live region')

  // Wave 2A: @scope export, live light-dark() auto mode, exclusive accordions, Anchor Positioning, @starting-style, <dialog closedby="any">
  const scopedCss = window.dmStyle.exportCss(window.dm.style, window.dmStyle.defs, { scope: '.viz', dual: true })
  assert(scopedCss.startsWith('@scope (.viz) {') && scopedCss.includes(':scope {') && scopedCss.includes('light-dark('), 'exportCss supports @scope with dual light-dark()')
  assert(cssText.includes('@supports (anchor-name: --a)') && cssText.includes('@starting-style') && cssText.includes('interpolate-size:allow-keywords'), 'panel CSS includes Anchor Positioning, @starting-style, and interpolate-size')
  const t2 = findInPanel('details[data-tier="2"]'), t3 = findInPanel('details[data-tier="3"]')
  assert.strictEqual(t2.getAttribute('name'), 'dm-style-tier', 'Tier 2 accordion uses exclusive name')
  assert.strictEqual(t3.getAttribute('name'), 'dm-style-tier', 'Tier 3 accordion uses exclusive name')
  const impDlg = findInPanel('dialog.imp-dlg')
  assert(impDlg && impDlg.getAttribute('closedby') === 'any', 'in-shadow import modal uses <dialog closedby="any">')

  window.CSS = { supports: (p, v) => p === 'color' && (v.includes('oklch(') || v.includes('light-dark(')) }
  window.dmSet('style', window.dmStyle.patchMeta(window.dm.style, { mode: 'auto' }))
  await waitFor(() => pinHost.style.getPropertyValue('color-scheme') === 'light dark')
  assert(pinHost.style.getPropertyValue('--bg').startsWith('light-dark('), 'auto mode applies live light-dark() CSS vars when supported')
  window.CSS = origCss

  // Stage 1: Empathetic color engine, 5 multi-axis PROFILES, CVD guard, dirty-axis pinned overrides, diagnose/harmonize & CSS-first OS empathy
  assert(cssText.includes('@media (prefers-reduced-transparency:reduce)'), 'panel CSS includes prefers-reduced-transparency fallback')
  for (const prof of ['balanced', 'focused', 'calm', 'editorial', 'clarity']) {
    for (const mode of ['light', 'dark']) {
      const th = window.dmStyle.deriveTheme({ seed: '#2563eb', mode, profile: prof })
      const tv = window.dmStyle.valsToVars(th)
      const diag = window.dmStyle.diagnose(th)
      assert.strictEqual(diag.ok, true, `${prof}/${mode} passes all perceptual diagnostics: ${diag.issues.map((i) => i.id).join(',')}`)
      const lineLc = window.dmStyle.contrastInfo(tv['--line'], tv['--surface-1']).absLc
      assert(lineLc >= 12, `${prof}/${mode} hairline --line clears APCA >= 12 (got ${lineLc})`)
      const gbDeut = window.dmStyle.cvdDeltaE(tv['--good'], tv['--bad'], 'deutan')
      assert(gbDeut >= 0.08, `${prof}/${mode} good/bad deuteranopia ΔE >= 0.08 (got ${gbDeut})`)
      assert(tv['--accent-ink'] && tv['--leading-body'] && tv['--measure'] && tv['--hit-min'] && tv['--motion-scale'], `${prof}/${mode} emits coupled ergonomic tokens`)
    }
  }
  const yellowTheme = window.dmStyle.deriveTheme({ seed: 'oklch(82% 0.17 95)', mode: 'light' })
  assert(window.dmStyle.parseOklch(yellowTheme.toneAccent).L >= 0.75, 'yellow brand seed stays golden instead of muddy olive')
  const monoTheme = window.dmStyle.deriveTheme({ seed: 'oklch(50% 0 0)', mode: 'light' })
  assert.strictEqual(window.dmStyle.parseOklch(monoTheme.toneAccent).C, 0, 'monochrome seed stays pure achromatic')

  // Dirty-axis patchMeta + setToken pinned overrides + applyProfile
  let custom = window.dmStyle.setToken(window.dmStyle.initVals(), 'toneBg', 'oklch(96% 0.01 85)')
  custom = window.dmStyle.setToken(custom, 'radius2', 1.25)
  custom.appKeep = '#ff00aa'
  const afterFont = window.dmStyle.patchMeta(custom, { fontPair: 'editorial', motion: 'serene' })
  assert.strictEqual(afterFont.toneBg, 'oklch(96% 0.01 85)', 'non-color patchMeta preserves pinned toneBg')
  assert.strictEqual(afterFont.radius2, 1.25, 'non-radius patchMeta preserves pinned radius2')
  const afterProf = window.dmStyle.applyProfile(afterFont, 'focused', { keepPins: true })
  assert.strictEqual(afterProf.profile, 'focused')
  assert.strictEqual(afterProf.toneBg, 'oklch(96% 0.01 85)', 'applyProfile(keepPins:true) preserves pinned toneBg')
  assert.strictEqual(afterProf.radius2, 1.25, 'applyProfile(keepPins:true) preserves pinned radius2')
  assert.strictEqual(afterProf.appKeep, '#ff00aa', 'applyProfile preserves appDefs keys')

  // diagnose() + harmonize() heal glare, low contrast, CVD collision, and cramped text scale
  const broken = { ...window.dmStyle.initVals(), mode: 'dark', toneBg: 'oklch(0% 0 0)', toneInk: 'oklch(100% 0 0)', toneGood: 'oklch(55% 0.14 152)', toneBad: 'oklch(56% 0.17 25)', density: 'compact', textScale: 1.25, appKeep: 'ok' }
  const bDiag = window.dmStyle.diagnose(broken)
  assert.strictEqual(bDiag.ok, false)
  assert(bDiag.issues.some((i) => i.id === 'dark-halation') && bDiag.issues.some((i) => i.id === 'cvd-status') && bDiag.issues.some((i) => i.id === 'ergo-fit'), 'diagnose flags halation, CVD collision, and cramped text scale')
  const healed = window.dmStyle.harmonize(broken)
  assert.strictEqual(window.dmStyle.diagnose(healed).ok, true, 'harmonize heals all flagged issues cleanly')
  assert.strictEqual(healed.appKeep, 'ok', 'harmonize preserves appDefs keys')

  // CSS-first OS empathy blocks in dual export
  assert(dualCss.includes('@media (prefers-reduced-motion: reduce)') && dualCss.includes('@media (prefers-reduced-transparency: reduce)') && dualCss.includes('@media (prefers-contrast: more)') && dualCss.includes('@media (pointer: coarse)'), 'dual export emits OS empathy media queries')

  // Stage 2: 4-level Guided Freedom drawer (Mood cards, Brand accent quick-row, Tier-3 readouts + per-row unpin + 1-step Undo)
  const moodBtns = findAllInPanel('.mood-btn')
  assert.strictEqual(moodBtns.length, 5, 'Level 1 renders 5 empathetic mood profile cards')
  const calmBtn = findInPanel('[data-mood="calm"]')
  calmBtn.click()
  await waitFor(() => window.dm.style.profile === 'calm' && window.dm.style.density === 'spacious' && window.dm.style.motion === 'serene')
  assert.strictEqual(calmBtn.getAttribute('aria-pressed'), 'true', 'active mood card marks aria-pressed="true"')
  const undoBtn = findInPanel('[data-undo]')
  assert.strictEqual(undoBtn.hidden, false, 'clicking mood card enables 1-step Undo')
  undoBtn.click()
  await waitFor(() => window.dm.style.profile !== 'calm')
  assert.strictEqual(undoBtn.hidden, true, 'Undo reverts previous style and hides itself')
  calmBtn.click()
  await waitFor(() => window.dm.style.profile === 'calm')
  const r3 = [...findAllInPanel('input[type=range]')].find((i) => i.getAttribute('aria-label') === 'Radius 3')
  const r3Row = r3.closest('.range-row')
  assert(r3Row && r3Row.querySelector('.range-val'), 'Tier-3 standard layout sliders include live numeric readout')
  r3.value = '0.25'
  r3.dispatchEvent(new window.Event('input', { bubbles: true }))
  await waitFor(() => window.dm.style.radius3 === 0.25 && Array.isArray(window.dm.style.pinned) && window.dm.style.pinned.includes('radius3'))
  const unpinR3 = r3Row.querySelector('.unpin')
  assert(unpinR3 && unpinR3.hidden === false, 'pinned Tier-3 slider reveals per-row ↺ micro-reset')
  const driftBar = findInPanel('[data-drift-bar]')
  assert(driftBar && driftBar.hidden === false && driftBar.textContent.includes('1 custom'), 'Guided Freedom drift bar shows custom count')
  unpinR3.click()
  await waitFor(() => window.dm.style.radius3 !== 0.25 && (!window.dm.style.pinned || !window.dm.style.pinned.includes('radius3')))
  assert(findInPanel('[data-copy-dual]'), 'Tier-3 tools bar includes dual CSS copy action')

  // Stage 3: Foundation fixes, 25 Profile-Guarded Schemes, Saved User Presets (Semantic DNA) & 4+1 Coupled Mood-Spectrum Levers
  // 1) Zero chroma hysteresis across repeated profile switches
  let cyc = window.dmStyle.deriveTheme({ seed: 'oklch(54% 0.175 257)', seedSource: 'custom', profile: 'balanced', mode: 'light' })
  const origC = window.dmStyle.parseOklch(cyc.toneAccent).C
  cyc = window.dmStyle.applyProfile(cyc, 'calm')
  cyc = window.dmStyle.applyProfile(cyc, 'editorial')
  cyc = window.dmStyle.applyProfile(cyc, 'calm')
  cyc = window.dmStyle.applyProfile(cyc, 'balanced')
  assert(Math.abs(window.dmStyle.parseOklch(cyc.toneAccent).C - origC) < 0.002, 'repeated profile switching has zero chroma hysteresis')

  // 2) Soft-knee chroma cap keeps neon #ff00ff strictly inside Calm envelope (C <= 0.115) & burnt ochre (58°) stays rich
  const neonCalm = window.dmStyle.deriveTheme({ seed: '#ff00ff', profile: 'calm', mode: 'light' })
  assert(window.dmStyle.parseOklch(neonCalm.toneAccent).C <= 0.116, `neon seed projected into Calm stays <= 0.115 (got ${neonCalm.toneAccent})`)
  const ochreEd = window.dmStyle.deriveTheme({ seed: 'oklch(55% 0.165 58)', profile: 'editorial', mode: 'light' })
  assert(window.dmStyle.parseOklch(ochreEd.toneAccent).L < 0.65, `burnt ochre 58° stays rich instead of jumping to pale yellow (got ${ochreEd.toneAccent})`)

  // 3) deriveTheme overrides survive space/radius loops
  const ovTheme = window.dmStyle.deriveTheme({ profile: 'balanced', overrides: { space2: 0.75, radius2: 1.5 } })
  assert.strictEqual(ovTheme.space2, 0.75, 'deriveTheme overrides preserve space tokens')
  assert.strictEqual(ovTheme.radius2, 1.5, 'deriveTheme overrides preserve radius tokens')

  // 4) All 25 curated PROFILE_SCHEMES x 2 modes (50/50) pass diagnose().ok AND dark --secondary-on >= 60 Lc
  let schemeTotal = 0
  for (const [prof, list] of Object.entries(window.dmStyle.PROFILE_SCHEMES)) {
    assert.strictEqual(list.length, 5, `${prof} defines 5 curated schemes`)
    for (const sc of list) {
      schemeTotal++
      for (const mode of ['light', 'dark']) {
        const base = window.dmStyle.deriveTheme({ profile: prof, mode })
        const applied = window.dmStyle.applyScheme(base, sc.id)
        const diag = window.dmStyle.diagnose(applied)
        assert.strictEqual(diag.ok, true, `${prof}/${sc.id}/${mode} passes diagnose(): ${diag.issues.map((i) => i.id).join(',')}`)
        const vars = window.dmStyle.valsToVars(applied)
        const secLc = window.dmStyle.contrastInfo(vars['--secondary-on'], vars['--secondary']).absLc
        assert(secLc >= 60, `${prof}/${sc.id}/${mode} --secondary-on clears APCA >= 60 (got ${secLc})`)
      }
    }
  }
  assert.strictEqual(schemeTotal, 25, '25 total profile-aligned schemes verified')

  // 5) Two-way Profile <-> Scheme contract (untouched adopts signature; custom keeps hue)
  const freshProf = window.dmStyle.applyProfile(window.dmStyle.initVals(), 'editorial')
  assert.strictEqual(freshProf.scheme, 'ochre-press', 'switching profile without custom seed adopts signature scheme')
  const customHue = window.dmStyle.patchMeta(freshProf, { seed: 'oklch(55% 0.17 205)', seedSource: 'custom' })
  const reProf = window.dmStyle.applyProfile(customHue, 'calm')
  assert(Math.abs(window.dmStyle.parseOklch(reProf.toneAccent).H - 205) <= 2, 'switching profile with custom seed preserves hue')
  assert(window.dmStyle.parseOklch(reProf.toneAccent).C <= 0.116, 're-projected custom seed obeys Calm chroma cap')

  // 6) Coupled Mood-Spectrum Levers (warmth, crispness + dark anti-halation, energy, comfort, softness)
  const darkCrisp = window.dmStyle.patchMeta(window.dmStyle.deriveTheme({ mode: 'dark', profile: 'balanced' }), { crispness: 0.80 })
  assert(window.dmStyle.contrastInfo(darkCrisp.toneInk, darkCrisp.toneBg).absLc <= 92, 'dark crispness < 0.85 stays below halation threshold')
  const airy = window.dmStyle.patchMeta(window.dmStyle.initVals(), { comfort: 0.95 })
  assert.strictEqual(airy.density, 'spacious', 'comfort lever couples density')
  assert(airy.textScale >= 1.10, 'comfort lever couples textScale')
  const vibrant = window.dmStyle.patchMeta(window.dmStyle.deriveTheme({ profile: 'calm', mode: 'light' }), { energy: 0.95 })
  assert.strictEqual(vibrant.motion, 'snappy', 'energy lever couples motion temperament')
  assert(window.dmStyle.diagnose(vibrant).drift.some((d) => d.id === 'mood-chroma'), 'pushing Energy past Calm ceiling reports non-blocking mood drift')
  const refit = window.dmStyle.fitToProfile(vibrant)
  assert.strictEqual(window.dmStyle.diagnose(refit).drift.length, 0, 'fitToProfile clears mood drift cleanly')

  // 7) Semantic Recipe DNA Presets: extractRecipe, applyPreset (cross-polarity), CSS recipe comment round-trip, & Panel CRUD + Undo
  const tuned = window.dmStyle.setToken(window.dmStyle.patchMeta(window.dmStyle.applyScheme(window.dmStyle.deriveTheme({ profile: 'calm', mode: 'light' }), 'terracotta-linen'), { softness: 0.25 }), 'radius2', 0.375)
  const rec = window.dmStyle.extractRecipe(tuned)
  assert(rec.dna.profile === 'calm' && rec.dna.scheme === 'terracotta-linen' && rec.overrides.radius2 === 0.375, 'extractRecipe captures semantic DNA + sparse pinned overrides')
  const darkRecall = window.dmStyle.applyPreset(window.dmStyle.deriveTheme({ mode: 'dark' }), rec, { keepMode: true })
  assert.strictEqual(darkRecall.mode, 'dark', 'applyPreset(keepMode:true) adapts recipe to active polarity')
  assert.strictEqual(darkRecall.radius2, 0.375, 'applyPreset restores pinned layout overrides')
  assert.strictEqual(window.dmStyle.diagnose(darkRecall).ok, true, 'dark-adapted saved preset passes APCA/CVD diagnostics')
  const recipeCss = window.dmStyle.exportCss(tuned, window.dmStyle.defs, { dual: true, recipe: true })
  assert(recipeCss.includes('/* dm-style:{'), 'exportCss({ recipe: true }) appends semantic recipe comment')
  const rehydrated = window.dmStyle.importVals(window.dmStyle.initVals(), recipeCss, window.dmStyle.defs)
  assert.strictEqual(rehydrated.scheme, 'terracotta-linen', 'importVals hydrates trailing /* dm-style:... */ recipe comment')
  assert.strictEqual(rehydrated.radius2, 0.375, 'importVals restores pinned overrides from recipe comment')

  // Panel UI: always-visible header + Save button, focus-safe scheme dots, Escape cancels inline form without closing drawer, Reset clears Update, double-click lever snap, Delete + Undo
  window.dmSet('style', window.dmStyle.applyProfile(window.dmStyle.initVals(), 'calm'))
  await waitFor(() => findAllInPanel('[data-scheme]').length === 5)
  const saveHdr = findInPanel('[data-save-preset]')
  assert(saveHdr && !saveHdr.hidden && saveHdr.textContent === '+ Save', 'header + Save button is always discoverable even with 0 presets & 0 drift')
  const drPanel = findInPanel('details.drawer')
  drPanel.open = true
  saveHdr.click()
  const preForm = findInPanel('[data-pre-form]')
  const preInp = preForm.querySelector('input')
  assert.strictEqual(preForm.hidden, false, 'clicking + Save reveals inline preset form')
  assert(preInp.value.length > 0, 'inline save form pre-fills evocative suggested preset name')
  // Pressing Escape while inline form is open cancels the form WITHOUT closing the drawer!
  document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  assert.strictEqual(preForm.hidden, true, 'Escape cancels inline preset form')
  assert.strictEqual(drPanel.open, true, 'Escape canceling inline form keeps Style Studio drawer open')
  // Save tuned preset -> tweak Level-3 decoupled motion -> header switches to Update -> Reset clears Update back to + Save
  window.dmSet('style', tuned)
  saveHdr.click()
  preInp.value = 'My Terracotta'
  preForm.dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
  await waitFor(() => findAllInPanel('[data-user-preset]').length === 1)
  assert.strictEqual(findInPanel('[data-user-preset]').textContent, 'My Terracotta', 'saved preset chip renders in Level 1')
  window.dmSet('style', window.dmStyle.setToken(window.dmStyle.patchMeta(window.dm.style, { motion: 'still' }), 'motion', 'still'))
  await waitFor(() => saveHdr.textContent === 'Update')
  findInPanel('[data-reset]').click()
  await waitFor(() => saveHdr.textContent === '+ Save')
  // Double-clicking a Level-2 lever snaps back to active profile default
  window.dmSet('style', window.dmStyle.patchMeta(window.dmStyle.applyProfile(window.dmStyle.initVals(), 'calm'), { warmth: -0.9 }))
  await waitFor(() => window.dm.style.warmth === -0.9)
  findInPanel('input[data-lever="warmth"]').dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true }))
  await waitFor(() => window.dm.style.warmth === 0.85)
  // Delete saved preset -> Undo restores it
  const delUserPre = findInPanel('[data-user-presets] .pre-del')
  delUserPre.click()
  await waitFor(() => findAllInPanel('[data-user-preset]').length === 0)
  assert.strictEqual(undoBtn.hidden, false, 'deleting saved preset arms 1-step Undo')
  undoBtn.click()
  await waitFor(() => findAllInPanel('[data-user-preset]').length === 1)

  // 8) Code-syntax palette (--syn-*) APCA compliance across all 5 profiles x light/dark + @layer CSS export
  for (const prof of ['balanced', 'focused', 'calm', 'editorial', 'clarity']) {
    const minSyn = prof === 'clarity' ? 75 : 62
    for (const mode of ['light', 'dark']) {
      const sv = window.dmStyle.valsToVars(window.dmStyle.deriveTheme({ profile: prof, mode }))
      for (const k of ['--syn-cmt', '--syn-kw', '--syn-str', '--syn-num', '--syn-fn', '--syn-op']) {
        assert(sv[k], `${prof}/${mode} emits ${k}`)
        const lc = window.dmStyle.contrastInfo(sv[k], sv['--surface-1']).absLc
        assert(lc >= minSyn, `${prof}/${mode} ${k} clears APCA >= ${minSyn} on --surface-1 (got ${lc})`)
      }
    }
  }
  const layeredCss = window.dmStyle.exportCss(tuned, window.dmStyle.defs, { dual: true, layer: 'dm.tokens', scope: '.app', recipe: true })
  assert(layeredCss.startsWith('@layer dm.tokens {\n  @scope (.app) {'), 'exportCss wraps @layer around @scope cleanly')
  assert(layeredCss.includes('--syn-kw: light-dark(') && layeredCss.includes('--syn-str: light-dark('), 'dual export emits light-dark() pairs for --syn-* tokens')
  assert(layeredCss.trim().endsWith('*/'), 'layered dual export preserves trailing semantic recipe comment')

  // 9) diagnose() memoization returns cached object on identical inputs and invalidates on harmony/crispness/tone changes
  const baseDiagIn = window.dmStyle.applyProfile(window.dmStyle.initVals(), 'calm')
  const d1 = window.dmStyle.diagnose(baseDiagIn)
  const d2 = window.dmStyle.diagnose(baseDiagIn)
  assert.strictEqual(d1, d2, 'diagnose() returns cached result on repeated identical input')
  const d3 = window.dmStyle.diagnose({ ...baseDiagIn, harmony: 'triadic' })
  assert.notStrictEqual(d3, d1, 'diagnose() invalidates cache when harmony changes')
  assert(d3.drift.some((x) => x.id === 'mood-harmony'), 'invalidated diagnose() reports mood-harmony drift')

  // 10) Display P3 chroma gamut, --corner-shape token, and @property / @media (color-gamut: p3) CSS export
  const srgbC = window.dmStyle.clampChroma(0.62, 0.30, 150)
  const p3C = window.dmStyle.clampChromaP3(0.62, 0.30, 150)
  assert(p3C > srgbC + 0.02, `Display P3 gamut allows noticeably richer chroma than sRGB at H=150 (p3=${p3C.toFixed(3)}, srgb=${srgbC.toFixed(3)})`)
  const sharpVars = window.dmStyle.valsToVars(window.dmStyle.deriveTheme({ radiusPreset: 'sharp' }))
  const pillVars = window.dmStyle.valsToVars(window.dmStyle.deriveTheme({ radiusPreset: 'pill' }))
  assert.strictEqual(sharpVars['--corner-shape'], 'bevel', 'sharp preset emits --corner-shape: bevel')
  assert.strictEqual(pillVars['--corner-shape'], 'squircle', 'pill preset emits --corner-shape: squircle')
  const p3TransCss = window.dmStyle.exportCss(window.dmStyle.deriveTheme({ seed: 'oklch(62% 0.24 150)' }), window.dmStyle.defs, { p3: true, transitions: true })
  assert(p3TransCss.includes('@property --accent {') && p3TransCss.includes("syntax: '<color>';"), 'exportCss({ transitions: true }) emits typed @property rules')
  assert(p3TransCss.includes('@property --surface-1 {') && p3TransCss.includes('@property --surface-2 {'), 'TRANSITION_PROPS registers real --surface-1/--surface-2 tokens')
  assert(p3TransCss.includes('@media (color-gamut: p3)'), 'exportCss({ p3: true }) emits Display P3 wide-gamut media override')

  // 11) Parametric CSS linear() spring solver, spatial vs effects motion tokens, vestibular-safe reduced-motion & @layer motion pack
  const spBal = window.dmStyle.springLinear(0.80)
  const spCrit = window.dmStyle.springLinear(1.0)
  const spOver = window.dmStyle.springLinear(1.15)
  assert(spBal.startsWith('linear(0,') && spBal.endsWith(',1)'), 'springLinear emits valid CSS linear() curve')
  assert.strictEqual(window.dmStyle.springLinear(0.80), spBal, 'springLinear memoizes repeated zeta/steps queries')
  assert.strictEqual(window.dmStyle.springLinear('balanced'), window.dmStyle.springLinear(0.82), 'springLinear accepts named temperament presets')
  const balPts = spBal.slice(7, -1).split(',').map(Number)
  const critPts = spCrit.slice(7, -1).split(',').map(Number)
  const overPts = spOver.slice(7, -1).split(',').map(Number)
  assert(Math.max(...balPts) > 1.005, 'underdamped spatial spring (zeta=0.80) produces subtle tactile overshoot')
  assert(Math.max(...critPts) <= 1.001, 'critically damped spring (zeta=1.0) has zero overshoot')
  assert(Math.max(...overPts) <= 1.001, 'overdamped spring (zeta=1.15) has zero overshoot')
  const balVars = window.dmStyle.valsToVars(window.dmStyle.deriveTheme({ profile: 'balanced' }))
  const focVars = window.dmStyle.valsToVars(window.dmStyle.deriveTheme({ profile: 'focused' }))
  const stillVars = window.dmStyle.valsToVars(window.dmStyle.deriveTheme({ profile: 'clarity' }))
  assert(balVars['--ease-spatial'].startsWith('linear(') && balVars['--ease-effects'].startsWith('cubic-bezier('), 'balanced splits spatial linear() spring from effects cubic-bezier')
  assert.strictEqual(balVars['--dur-exit'], '130ms', 'balanced emits faster asymmetric exit duration (--dur-exit)')
  assert.strictEqual(balVars['--dur-stagger'], '24ms', 'balanced emits capped stagger token (--dur-stagger)')
  assert.strictEqual(balVars['--motion-dist'], '8px', 'balanced emits 8px --motion-dist')
  assert.strictEqual(balVars['--press-scale'], '0.97', 'balanced emits tactile 0.97 --press-scale')
  assert(focVars['--ease-spatial'].startsWith('linear(') && Math.max(...focVars['--ease-spatial'].slice(7, -1).split(',').map(Number)) <= 1.001, 'focused profile stays crisp with zero overshoot')
  assert.strictEqual(stillVars['--ease-spatial'], 'linear', 'clarity/still collapses spatial spring to linear')
  assert.strictEqual(stillVars['--dur-fade'], '0ms', 'explicit still profile collapses --dur-fade to 0ms')
  assert.strictEqual(stillVars['--dur-exit'], '0ms', 'clarity/still collapses --dur-exit to 0ms')
  assert.strictEqual(stillVars['--dur-stagger'], '0ms', 'clarity/still collapses --dur-stagger to 0ms')
  assert.strictEqual(stillVars['--motion-dist'], '0px', 'clarity/still collapses --motion-dist to 0px')
  assert.strictEqual(stillVars['--press-scale'], '1', 'clarity/still disables press scale')
  const motCss = window.dmStyle.exportCss(window.dmStyle.initVals(), window.dmStyle.defs, { dual: true, motion: true })
  assert(motCss.includes('@layer motion {') && motCss.includes('interpolate-size: allow-keywords;'), 'exportCss({ motion: true }) emits @layer motion with interpolate-size')
  assert(motCss.includes('@starting-style') && motCss.includes('allow-discrete') && motCss.includes('data-m-sh\\^hidden'), 'motion pack wires @starting-style + allow-discrete for dialog/popover/details/data-m-sh^hidden')
  assert(motCss.includes('[data-dm-stagger] > *') && motCss.includes('min(var(--i, 0), 8)'), 'motion pack includes capped stagger rule')
  assert(motCss.includes('[data-dm-vt] { view-transition-class: dm-vt; }'), 'motion pack includes view-transition-class: dm-vt helper')
  assert(motCss.includes(':active-view-transition-type(slide)') && motCss.includes('::view-transition-group(*)'), 'motion pack wires dmax ^vt.<type> View Transitions choreography')
  assert(motCss.includes('animation-timeline: view()') && motCss.includes('[data-m-reveal]'), 'motion pack includes progressive scroll-driven [data-m-reveal]')
  assert(motCss.includes('--dur-exit: 0ms; --dur-stagger: 0ms; --dur-fade: 100ms; --motion-dist: 0px; --enter-scale: 1; --press-scale: 1; --ease-spatial: linear;'), 'prefers-reduced-motion keeps vestibular-safe fade while zeroing spatial amplitude')
  const scopedMotCss = window.dmStyle.exportCss(window.dmStyle.initVals(), window.dmStyle.defs, { scope: '.app', motion: true })
  assert(scopedMotCss.includes('.app { interpolate-size: allow-keywords; }') && !scopedMotCss.includes('@layer motion {\n  :scope'), 'scoped exportCss({ scope, motion: true }) targets scope selector instead of stray :scope')

  // Guide-don't-block: textScale spans full 50%..200% WCAG range and vividness spans 0..2 (including true monochrome at 0)
  const bigTxt = window.dmStyle.deriveTheme({ textScale: 1.8, vividness: 0 })
  assert.strictEqual(bigTxt.textScale, 1.8, 'textScale allows 180% without paternalistic 130% cap')
  assert.strictEqual(bigTxt.vividness, 0, 'vividness allows 0 (monochrome) without artificial floor')
  assert.strictEqual(window.dmStyle.parseOklch(bigTxt.toneAccent).C, 0, 'vividness 0 produces zero-chroma monochrome accent')
  const tsInp = findInPanel('input[aria-label="Text size"]')
  assert(tsInp && tsInp.min === '0.5' && tsInp.max === '2' && tsInp.getAttribute('list'), 'panel Text size slider spans 0.5..2 with datalist guide marks')

  console.log('dmStyle smoke test passed')
})().catch((err) => {
  console.error(err && err.stack ? err.stack : err)
  process.exit(1)
})
