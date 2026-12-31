#!/usr/bin/env node
'use strict'

// Multi-engine Playwright cross-browser & mobile verification across all examples/*.html.
// Profiles: chromium, firefox (non-anchor fallback), webkit (Safari), iphone (iPhone 15 touch), android (Pixel 7 touch).
// Usage: node tests/usability.crossbrowser.js [--engines=...] [--only=...] [--screenshots=dir] [--capture-all] [--concurrency=3]

const assert = require('assert')
const fs = require('fs')
const http = require('http')
const path = require('path')

let pw
try { pw = require('playwright-core') } catch (_) {
  console.error('Missing "playwright-core". Run: npm install -D playwright-core && npm run test:crossbrowser:install')
  process.exit(1)
}

const ROOT = path.resolve(__dirname, '..')
const EX_DIR = path.join(ROOT, 'examples')
const args = process.argv.slice(2)
const argVal = (p, fb) => { const h = args.find((a) => a.startsWith(p)); return h ? h.slice(p.length) : fb }

const PROFILES = {
  chromium: { engine: 'chromium', mobile: false, ctx: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } },
  firefox:  { engine: 'firefox',  mobile: false, ctx: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } },
  webkit:   { engine: 'webkit',   mobile: false, ctx: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } },
  iphone:   { engine: 'webkit',   mobile: true,  ctx: pw.devices?.['iPhone 15'] || { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } },
  android:  { engine: 'chromium', mobile: true,  ctx: pw.devices?.['Pixel 7'] || { viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true } }
}

const reqEngines = argVal('--engines=', Object.keys(PROFILES).join(',')).split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
for (const name of reqEngines) if (!PROFILES[name]) { console.error(`Unknown profile "${name}". Valid: ${Object.keys(PROFILES).join(', ')}`); process.exit(1) }

const ONLY = argVal('--only=', '') ? new Set(argVal('--only=', '').split(',').map((s) => s.replace(/\.html$/, '').trim())) : null
const SHOT_DIR = argVal('--screenshots=', '') ? path.resolve(ROOT, argVal('--screenshots=', '')) : ''
const CAPTURE_ALL = args.includes('--capture-all')
const CAPTURE_FILES = new Set(['style-starter.html', 'contact-edit.html', 'todos-live.html'])
const CONCURRENCY = Math.max(1, Math.min(6, +argVal('--concurrency=', '3') || 3))
if (SHOT_DIR && CAPTURE_ALL) fs.mkdirSync(SHOT_DIR, { recursive: true })

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon'
}

const startStaticServer = () => new Promise((resolve) => {
  const srv = http.createServer((req, res) => {
    const rel = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '') || 'index.html'
    const full = path.resolve(ROOT, rel)
    if ((full !== ROOT && !full.startsWith(ROOT + path.sep)) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
      res.writeHead(404); res.end('Not found'); return
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream', 'Cache-Control': 'no-store' })
    fs.createReadStream(full).pipe(res)
  })
  srv.listen(0, '127.0.0.1', () => resolve({ srv, base: `http://127.0.0.1:${srv.address().port}` }))
})

const saveShot = async (page, name, fullPage = false) => {
  if (!SHOT_DIR) return
  try { fs.mkdirSync(SHOT_DIR, { recursive: true }); await page.screenshot({ path: path.join(SHOT_DIR, name), fullPage }) } catch (_) {}
}

const examples = fs.readdirSync(EX_DIR).filter((f) => f.endsWith('.html')).sort().filter((f) => !ONLY || ONLY.has(f.replace(/\.html$/, '')))

async function verifyPage(context, profileName, spec, base, file) {
  const page = await context.newPage()
  const errors = []
  const ignoreFav = (s) => /favicon\.ico/i.test(s)
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
  page.on('console', (m) => { if (m.type() === 'error' && !ignoreFav(m.text())) errors.push(`console.error: ${m.text()}`) })
  page.on('response', (r) => { if (r.status() >= 400 && !ignoreFav(r.url())) errors.push(`http ${r.status()} ${r.url()}`) })

  const tag = `[${profileName}] examples/${file}`
  const stem = file.replace(/\.html$/, '')
  try {
    await page.goto(`${base}/examples/${file}`, { waitUntil: 'load', timeout: 15000 })
    await page.waitForSelector('nav.dm-ex-nav', { timeout: 6000 })

    // 1. Overflow + single ◐ trigger + Examples ▾ dropdown + Style Studio open & viewport fit
    const check1 = await page.evaluate(async () => {
      const until = async (fn, ms = 2500) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await new Promise((r) => setTimeout(r, 20)) } return fn() }
      const vis = (el) => { if (!el || el.hidden) return false; const s = getComputedStyle(el), r = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0 }
      const getStyle = () => document.querySelector('dm-style-panel, mx-style-panel')
      const countStyleBtns = () => {
        let n = 0
        for (const b of document.querySelectorAll('.dm-ex-style')) if (vis(b)) n++
        for (const p of document.querySelectorAll('dm-style-panel, mx-style-panel')) {
          if (!p.closest('#inline-demo-mount') && vis(p) && vis(p.shadowRoot?.querySelector('summary.fab'))) n++
        }
        return n
      }
      const vw = document.documentElement.clientWidth || window.innerWidth
      const overflow = document.documentElement.scrollWidth - window.innerWidth

      let menuFits = true
      const menuBtn = document.querySelector('.dm-ex-menu-btn')
      if (menuBtn && vis(menuBtn)) {
        menuBtn.click()
        const drop = document.getElementById('dm-ex-drop')
        await until(() => drop && drop.getBoundingClientRect().width > 120, 1200)
        const dr = drop ? drop.getBoundingClientRect() : { width: 0, left: -10, right: 99999 }
        menuFits = dr.width > 120 && dr.left >= -2 && dr.right <= vw + 2
        if (drop?.matches?.(':popover-open')) try { drop.hidePopover() } catch (_) {}
      }

      const beforeCount = countStyleBtns()
      const lazy = document.querySelector('.dm-ex-style')
      if (lazy && vis(lazy)) {
        lazy.click()
        await until(() => getStyle()?.shadowRoot?.querySelector('details.drawer[open] .panel')?.getBoundingClientRect().width > 120, 4000)
      } else {
        const dr = getStyle()?.shadowRoot?.querySelector('details.drawer')
        if (dr && !dr.open) { dr.querySelector('summary.fab')?.click(); await until(() => dr.open && dr.querySelector('.panel')?.getBoundingClientRect().width > 120, 1500) }
      }

      const sPanel = getStyle()?.shadowRoot?.querySelector('.panel')
      const r = sPanel ? sPanel.getBoundingClientRect() : { width: 0, height: 0, left: -10, right: 99999 }
      const styleVisible = !!(sPanel && r.width > 120 && r.height > 120 && r.left >= -2 && r.right <= vw + 2)
      return { overflow, menuFits, beforeCount, afterCount: countStyleBtns(), styleVisible, vw, rect: { l: Math.round(r.left), r: Math.round(r.right), w: Math.round(r.width), h: Math.round(r.height) } }
    })

    assert(check1.overflow <= 1, `${tag}: horizontal overflow (${check1.overflow}px)`)
    assert(check1.menuFits, `${tag}: Examples ▾ dropdown clipped outside viewport`)
    assert(check1.beforeCount <= 1, `${tag}: expected <= 1 visible ◐ on load, got ${check1.beforeCount}`)
    assert.strictEqual(check1.afterCount, 1, `${tag}: expected 1 visible ◐ after open, got ${check1.afterCount}`)
    assert(check1.styleVisible, `${tag}: Style Studio panel clipped/invisible (${JSON.stringify(check1.rect)}, vw=${check1.vw})`)

    if (CAPTURE_ALL && CAPTURE_FILES.has(file)) await saveShot(page, `${profileName}-${stem}-style.png`)

    // 2. Real Escape closes Style Studio
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => !document.querySelector('dm-style-panel, mx-style-panel')?.shadowRoot?.querySelector('details.drawer')?.open, null, { timeout: 2000 })

    // 3. Desktop: DevTools 2D chronological traffic + 3D stage + Style inside 3D + layered Escape cascade
    if (!spec.mobile && file !== 'index.html') {
      const res3d = await page.evaluate(async () => {
        const until = async (fn, ms = 2500) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await new Promise((r) => setTimeout(r, 20)) } return fn() }
        const tBtn = document.querySelector('.dm-ex-tools')
        let minLaunchOk = true
        if (!window.dmTools) {
          tBtn?.click()
          await until(() => window.dmTools && document.querySelector('dm-tools-host')?.shadowRoot?.getElementById('dmt-fab-close'), 4000)
          const st0 = window.dmTools.getState()
          minLaunchOk = st0.visible === true && st0.open === false && tBtn?.getAttribute('aria-pressed') === 'true'
        }
        window.dmTools.open(tBtn)
        await until(() => window.dmTools && document.querySelector('dm-tools-host')?.shadowRoot?.getElementById('dmt-tb-3d') && document.querySelector('dm-tools-host').shadowRoot.getElementById('dmt-drawer')?.classList.contains('open'), 4000)

        const sr = document.querySelector('dm-tools-host').shadowRoot
        const getIds = () => {
          const body = sr.querySelector('iframe.dmt-body-frame')?.contentDocument?.getElementById('dmt-body') || sr.getElementById('dmt-body')
          return body ? [...body.querySelectorAll('.dmt-ev-btn')].map((b) => +b.dataset.evId) : []
        }
        if (typeof window.dmSet === 'function') {
          const baseLen = getIds().length
          for (let i = 0; i < 10; i++) window.dmSet('_xbfuzz', i)
          await until(() => getIds().length > baseLen, 1500)
        }
        const ids = getIds()
        const chronological = ids.every((id, i) => i === 0 || id > ids[i - 1])

        window.dmTools.set3d(true)
        const vw = document.documentElement.clientWidth || window.innerWidth
        const tbVisible = !!(await until(() => { const r = sr.getElementById('dmt-tb-3d').getBoundingClientRect(); return r.width > 10 && r.right <= vw + 2 }, 1500))

        const sp = document.querySelector('dm-style-panel, mx-style-panel')
        const dr = sp?.shadowRoot?.querySelector('details.drawer')
        dr.querySelector('summary.fab').click()
        const styleVisible3d = !!(await until(() => {
          if (!dr.open) return false
          const r = sp.shadowRoot.querySelector('.panel').getBoundingClientRect()
          return r.width > 120 && r.height > 120 && r.top >= 36 && r.right <= vw + 2
        }, 1500))
        return { minLaunchOk, chronological, tbVisible, styleVisible3d }
      })

      assert(res3d.minLaunchOk, `${tag}: ⚡ click must launch DevTools minimized with aria-pressed="true"`)
      assert(res3d.chronological, `${tag}: DevTools Traffic not chronological`)
      assert(res3d.tbVisible, `${tag}: 3D horizon bar exit button clipped`)
      assert(res3d.styleVisible3d, `${tag}: Style Studio failed to open visibly inside 3D DevTools`)

      await page.keyboard.press('Escape')
      await page.waitForFunction(() => !document.querySelector('dm-style-panel, mx-style-panel')?.shadowRoot?.querySelector('details.drawer')?.open && !!window.dmTools?.getState().mode3d, null, { timeout: 2000 })

      await page.keyboard.press('Escape')
      await page.waitForFunction(() => !window.dmTools?.getState().mode3d, null, { timeout: 2000 })
      await page.evaluate(() => window.dmTools?.close())
    }

    // 3b. Mobile (iPhone/Android): minimized ⚡ toggle + dock close + 3D HUD anti-slop invariants
    if (spec.mobile && (file === 'todos-live.html' || file === 'job-progress.html')) {
      const mobHud = await page.evaluate(async () => {
        const until = async (fn, ms = 3000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = fn(); if (v) return v; await new Promise((r) => setTimeout(r, 25)) } return fn() }
        const vw = document.documentElement.clientWidth || window.innerWidth
        const tBtn = document.querySelector('.dm-ex-tools')
        tBtn?.click()
        await until(() => window.dmTools && document.querySelector('dm-tools-host')?.shadowRoot?.getElementById('dmt-fab-close'), 4000)
        const host = document.querySelector('dm-tools-host'), sr = host.shadowRoot
        const st0 = window.dmTools.getState()
        const minOk = st0.visible === true && st0.open === false && tBtn?.getAttribute('aria-pressed') === 'true'
        const fcR = sr.getElementById('dmt-fab-close').getBoundingClientRect()
        const fabCloseVis = fcR.width >= 24 && fcR.left >= 0 && fcR.right <= vw + 2

        window.dmTools.set3d(true)
        await until(() => sr.getElementById('dmt-tb-close').getBoundingClientRect().width >= 20, 1500)
        const pktsZ = parseInt(getComputedStyle(sr.getElementById('dmt-pkts')).zIndex, 10) || 0
        const srvEl = sr.getElementById('dmt-server')
        const srvZ = parseInt(getComputedStyle(srvEl).zIndex, 10) || 0
        const srvRy = parseInt(srvEl.style.getPropertyValue('--dmt-srv-ry'), 10) || 0
        const tbCloseR = sr.getElementById('dmt-tb-close').getBoundingClientRect()
        const tb3dR = sr.getElementById('dmt-tb-3d').getBoundingClientRect()
        const pinnedOk = tbCloseR.width >= 20 && tbCloseR.right <= vw + 2 && tb3dR.width >= 20 && tb3dR.right <= vw + 2

        sr.getElementById('dmt-tb-close').click()
        await until(() => window.dmTools.getState().visible === false && host.hidden === true, 1500)
        const closedSync = tBtn?.getAttribute('aria-pressed') === 'false' && host.hidden === true
        return { minOk, fabCloseVis, pktsZ, srvZ, srvRy, pinnedOk, closedSync }
      })
      assert(mobHud.minOk, `${tag}: mobile ⚡ click must launch minimized DevTools with aria-pressed="true"`)
      assert(mobHud.fabCloseVis, `${tag}: mobile minimized dock close button clipped`)
      assert(mobHud.pktsZ > mobHud.srvZ, `${tag}: mobile 3D packets (z=${mobHud.pktsZ}) must stack above Routes (z=${mobHud.srvZ})`)
      assert(mobHud.srvRy >= 28, `${tag}: mobile Routes angle should steepen (>=28deg), got ${mobHud.srvRy}deg`)
      assert(mobHud.pinnedOk, `${tag}: mobile pinned 3D close/exit controls clipped`)
      assert(mobHud.closedSync, `${tag}: mobile pinned 3D close failed to hide tools and sync ⚡ button`)
    }

    // 4. Native <dialog> open & Escape dismiss on contact-edit.html
    if (file === 'contact-edit.html') {
      await page.locator('main button', { hasText: 'Edit' }).first().click()
      await page.waitForSelector('dialog[open]', { timeout: 2000 })
      await page.keyboard.press('Escape')
      await page.waitForFunction(() => !document.querySelector('dialog[open]'), null, { timeout: 2000 })
    }

    // 5. Touch & pointer interaction on style-starter.html
    if (file === 'style-starter.html') {
      await page.locator('#prof-calm').click()
      await page.waitForFunction(() => window.dm?.style?.profile === 'calm', null, { timeout: 2000 })
    }

    // 6. High-frequency 30 Hz live stream usability (2D hover-hold + click & 3D timeline single-card click) on big-table.html
    if (!spec.mobile && file === 'big-table.html') {
      await page.locator('#rate-btn').click() // crank live SSE ticks to 30 Hz
      await page.evaluate(() => window.dmTools?.open())
      await page.waitForFunction(() => (window.dmTools?.getState()?.events?.length || 0) >= 65, null, { timeout: 6000 })
      await page.waitForFunction(() => {
        const sr = document.querySelector('dm-tools-host')?.shadowRoot
        const drw = sr?.getElementById('dmt-drawer')
        const body = sr?.querySelector('iframe.dmt-body-frame')?.contentDocument?.getElementById('dmt-body') || sr?.getElementById('dmt-body')
        return drw && drw.getBoundingClientRect().width > 280 && (body?.querySelectorAll('.dmt-ev-btn').length || 0) >= 30
      }, null, { timeout: 3000 })

      // Move real mouse into visible 2D Traffic list -> must freeze rows & open exact clicked event
      const getVisRow = () => page.evaluate(() => {
        const sr = document.querySelector('dm-tools-host').shadowRoot
        const ifr = sr.querySelector('iframe.dmt-body-frame')
        const body = ifr?.contentDocument?.getElementById('dmt-body') || sr.getElementById('dmt-body')
        const ox = ifr ? ifr.getBoundingClientRect().left : 0, oy = ifr ? ifr.getBoundingClientRect().top : 0
        const br = body.getBoundingClientRect()
        const visBtn = [...body.querySelectorAll('.dmt-ev-btn')].reverse().find((b) => {
          const r = b.getBoundingClientRect()
          return r.top >= br.top + 8 && r.bottom <= br.bottom - 8 && r.width > 40
        })
        if (!visBtn) return null
        const r = visBtn.getBoundingClientRect()
        return { id: +visBtn.dataset.evId, x: ox + r.left + r.width * 0.5, y: oy + r.top + r.height * 0.5 }
      })
      const rowTarget = await getVisRow()
      assert(rowTarget, `${tag}: no visible 2D traffic row to hover/click on big-table`)
      await page.mouse.move(rowTarget.x, rowTarget.y, { steps: 3 })
      const beforeHold = await page.evaluate(() => {
        const sr = document.querySelector('dm-tools-host').shadowRoot
        const body = sr.querySelector('iframe.dmt-body-frame')?.contentDocument?.getElementById('dmt-body') || sr.getElementById('dmt-body')
        return [...body.querySelectorAll('.dmt-ev-btn')].map((b) => +b.dataset.evId)
      })
      await page.waitForTimeout(450)
      const afterHold = await page.evaluate(() => {
        const sr = document.querySelector('dm-tools-host').shadowRoot
        const body = sr.querySelector('iframe.dmt-body-frame')?.contentDocument?.getElementById('dmt-body') || sr.getElementById('dmt-body')
        return {
          ids: [...body.querySelectorAll('.dmt-ev-btn')].map((b) => +b.dataset.evId),
          pill: sr.getElementById('dmt-live-pill')?.textContent || ''
        }
      })
      assert.deepStrictEqual(afterHold.ids, beforeHold, `${tag}: 2D traffic rows shifted while hovered at 30 Hz`)
      assert(/\+\d+/.test(afterHold.pill), `${tag}: 2D hold pill missing pending count ("${afterHold.pill}")`)

      // Click exact visible row under cursor -> must expand THAT event and stay open under 30 Hz load
      const clickTarget = await getVisRow()
      await page.mouse.click(clickTarget.x, clickTarget.y)
      await page.waitForFunction((id) => {
        const sr = document.querySelector('dm-tools-host')?.shadowRoot
        const body = sr?.querySelector('iframe.dmt-body-frame')?.contentDocument?.getElementById('dmt-body') || sr?.getElementById('dmt-body')
        return !!body?.querySelector(`.dmt-ev.sel .dmt-ev-btn[data-ev-id="${id}"]`) && !!body?.querySelector('.dmt-ev.sel .dmt-ev-detail')
      }, clickTarget.id, { timeout: 2000 })

      // 3D view at 30 Hz: hover timeline -> freezes cards; real mouse click activates strictly 1 card & tray stays open
      await page.evaluate(() => { window.dmTools.set3d(true) })
      await page.waitForFunction(() => (document.querySelector('dm-tools-host')?.shadowRoot?.querySelectorAll('.dmt-tl-slot').length || 0) >= 10, null, { timeout: 3000 })
      const tlPt = await page.evaluate(() => {
        const sr = document.querySelector('dm-tools-host').shadowRoot
        const tr = sr.getElementById('dmt-tl-track'), trR = tr.getBoundingClientRect()
        const slots = [...tr.querySelectorAll('.dmt-tl-slot')].filter((b) => {
          const r = b.getBoundingClientRect()
          return r.left >= trR.left + 20 && r.right <= trR.right - 20 && r.width > 10
        })
        const pick = slots[Math.max(0, slots.length - 4)]
        if (!pick) return null
        const r = pick.getBoundingClientRect()
        return { id: +pick.dataset.tlId, x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 }
      })
      assert(tlPt, `${tag}: no visible 3D timeline card on big-table`)
      await page.mouse.move(tlPt.x, tlPt.y)
      const tlBefore = await page.evaluate(() => [...document.querySelector('dm-tools-host').shadowRoot.querySelectorAll('.dmt-tl-slot')].map((b) => +b.dataset.tlId))
      await page.waitForTimeout(450)
      const tlAfter = await page.evaluate(() => {
        const sr = document.querySelector('dm-tools-host').shadowRoot
        return {
          ids: [...sr.querySelectorAll('.dmt-tl-slot')].map((b) => +b.dataset.tlId),
          live: sr.getElementById('dmt-tl-last')?.textContent || ''
        }
      })
      assert.deepStrictEqual(tlAfter.ids, tlBefore, `${tag}: 3D timeline cards shifted while hovered at 30 Hz`)
      assert(/\+\d+/.test(tlAfter.live), `${tag}: 3D Live pill missing pending count ("${tlAfter.live}")`)

      await page.mouse.click(tlPt.x, tlPt.y)
      await page.waitForFunction(() => {
        const sr = document.querySelector('dm-tools-host')?.shadowRoot
        return sr?.querySelectorAll('.dmt-tl-slot.active').length === 1 && sr?.getElementById('dmt-tray')?.classList.contains('show')
      }, null, { timeout: 2000 })
      await page.waitForTimeout(400)
      const tlRes = await page.evaluate(() => {
        const sr = document.querySelector('dm-tools-host').shadowRoot
        const act = [...sr.querySelectorAll('.dmt-tl-slot.active')]
        const tray = sr.getElementById('dmt-tray')
        return { cnt: act.length, id: act[0]?.dataset.tlId || '', trayOk: tray?.classList.contains('show') && tray.textContent.includes('#' + (act[0]?.dataset.tlId || '')) }
      })
      assert.strictEqual(tlRes.cnt, 1, `${tag}: clicking 3D timeline card must activate strictly 1 card, got ${tlRes.cnt}`)
      assert(tlRes.trayOk, `${tag}: 3D inspector tray did not stay open for active card #${tlRes.id}`)
      await page.evaluate(() => { window.dmTools.set3d(false); window.dmTools.close() })
    }

    assert.deepStrictEqual(errors, [], `${tag}: browser errors: ${errors.join(' | ')}`)
  } catch (err) {
    await saveShot(page, `FAIL-${profileName}-${stem}.png`, true)
    throw err
  } finally {
    await page.close()
  }
}

;(async () => {
  const t0 = Date.now()
  const { srv, base } = await startStaticServer()
  const browsers = {}
  const failures = []
  let passed = 0
  try {
    for (const eng of new Set(reqEngines.map((p) => PROFILES[p].engine))) {
      try { browsers[eng] = await pw[eng].launch({ headless: true }) } catch (err) {
        throw new Error(`Failed to launch Playwright "${eng}". Run: npm run test:crossbrowser:install`, { cause: err })
      }
    }
    for (const profileName of reqEngines) {
      const spec = PROFILES[profileName], pt0 = Date.now()
      const context = await browsers[spec.engine].newContext(spec.ctx)
      let idx = 0
      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, examples.length) }, async () => {
        while (idx < examples.length) {
          const file = examples[idx++]
          try { await verifyPage(context, profileName, spec, base, file); passed++ }
          catch (err) { failures.push(err.message || String(err)); console.error(`  FAIL [${profileName}] examples/${file}: ${err.message || err}`) }
        }
      }))
      await context.close()
      console.log(`  DONE [${profileName}] ${examples.length} examples (${((Date.now() - pt0) / 1000).toFixed(1)}s)`)
    }
    if (failures.length) { console.error(`\nCross-browser verification FAILED: ${failures.length} failure(s), ${passed} passed.`); process.exitCode = 1 }
    else console.log(`\nAll ${passed} cross-browser checks passed across [${reqEngines.join(', ')}] (${((Date.now() - t0) / 1000).toFixed(1)}s).`)
  } finally {
    for (const b of Object.values(browsers)) try { await b.close() } catch (_) {}
    srv.close()
  }
})().catch((err) => { console.error(err?.stack || err); process.exit(1) })
