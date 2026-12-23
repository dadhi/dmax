#!/usr/bin/env node
'use strict'

// Multi-engine Playwright cross-browser & mobile verification across all examples/*.html.
// Engines & device profiles:
//   - chromium : Desktop Chromium (1280x800)
//   - firefox  : Desktop Firefox / Gecko (1280x800) — exercises non-anchor positioning fallbacks
//   - webkit   : Desktop WebKit / Safari engine (1280x800) — exercises Safari closedby/popover/backdrop fallbacks
//   - iphone   : Mobile WebKit / iPhone 15 (390x844, DPR 3, hasTouch: true, pointer: coarse)
//   - android  : Mobile Chromium / Pixel 7 (412x915, DPR 2.625, hasTouch: true, pointer: coarse)
//
// Usage:
//   npm run test:crossbrowser:install
//   node tests/usability.crossbrowser.js [--engines=chromium,firefox,webkit,iphone,android] [--only=style-starter,contact-edit] [--screenshots=test-screenshots] [--capture-all]

const assert = require('assert')
const fs = require('fs')
const http = require('http')
const path = require('path')

let pw
try {
  pw = require('playwright-core')
} catch (_) {
  console.error('Missing devDependency "playwright-core". Run: npm install -D playwright-core && npm run test:crossbrowser:install')
  process.exit(1)
}

const ROOT = path.resolve(__dirname, '..')
const EX_DIR = path.join(ROOT, 'examples')
const args = process.argv.slice(2)
const argVal = (p, fb) => { const h = args.find((a) => a.startsWith(p)); return h ? h.slice(p.length) : fb }
const hasFlag = (f) => args.includes(f)

const ALL_PROFILES = {
  chromium: { engine: 'chromium', mobile: false, ctx: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } },
  firefox:  { engine: 'firefox',  mobile: false, ctx: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } },
  webkit:   { engine: 'webkit',   mobile: false, ctx: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 } },
  iphone:   { engine: 'webkit',   mobile: true,  ctx: { ...(pw.devices?.['iPhone 15'] || {}), viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true } },
  android:  { engine: 'chromium', mobile: true,  ctx: { ...(pw.devices?.['Pixel 7'] || {}), viewport: { width: 412, height: 915 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true } }
}

const reqEngines = argVal('--engines=', 'chromium,firefox,webkit,iphone,android').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)
for (const name of reqEngines) {
  if (!ALL_PROFILES[name]) {
    console.error(`Unknown profile "${name}". Valid: ${Object.keys(ALL_PROFILES).join(', ')}`)
    process.exit(1)
  }
}
const ONLY = argVal('--only=', '') ? new Set(argVal('--only=', '').split(',').map((s) => s.replace(/\.html$/, '').trim())) : null
const SHOT_DIR = argVal('--screenshots=', '') ? path.resolve(ROOT, argVal('--screenshots=', '')) : ''
const CAPTURE_ALL = hasFlag('--capture-all')
const CONCURRENCY = Math.max(1, Math.min(6, +argVal('--concurrency=', '3') || 3))

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json',
  '.png': 'image/png', '.ico': 'image/x-icon'
}

function startStaticServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0])
      const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '')
      const full = path.resolve(ROOT, rel)
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404); res.end('Not found'); return
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' })
      fs.createReadStream(full).pipe(res)
    })
    srv.listen(0, '127.0.0.1', () => resolve({ srv, base: `http://127.0.0.1:${srv.address().port}` }))
  })
}

const examples = fs.readdirSync(EX_DIR)
  .filter((f) => f.endsWith('.html'))
  .sort()
  .filter((f) => !ONLY || ONLY.has(f.replace(/\.html$/, '')))

async function verifyPage(context, profileName, spec, base, file) {
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const txt = msg.text()
      if (!/favicon\.ico/i.test(txt)) errors.push(`console.error: ${txt}`)
    }
  })
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('favicon.ico')) {
      errors.push(`http ${res.status()} ${res.url()}`)
    }
  })

  const tag = `[${profileName}] examples/${file}`
  try {
    await page.goto(`${base}/examples/${file}`, { waitUntil: 'load', timeout: 15000 })
    await page.waitForSelector('nav.dm-ex-nav', { timeout: 6000 })
    await page.waitForTimeout(80)

    // 1. Overflow + single ◐ trigger + Examples dropdown + Style Studio open
    const check1 = await page.evaluate(async (isMobile) => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms))
      const vis = (el) => {
        if (!el || el.hidden) return false
        const s = getComputedStyle(el), r = el.getBoundingClientRect()
        return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0
      }
      const countStyleBtns = () => {
        let n = 0
        for (const b of document.querySelectorAll('.dm-ex-style')) if (vis(b)) n++
        for (const p of document.querySelectorAll('dm-style-panel, mx-style-panel')) {
          if (p.closest('#inline-demo-mount')) continue
          const f = p.shadowRoot && p.shadowRoot.querySelector('summary.fab')
          if (vis(p) && vis(f)) n++
        }
        return n
      }
      const vw = document.documentElement.clientWidth || window.innerWidth
      const overflow = document.documentElement.scrollWidth - window.innerWidth

      // Examples ▾ dropdown check
      let menuFits = true
      const menuBtn = document.querySelector('.dm-ex-menu-btn')
      if (menuBtn && vis(menuBtn)) {
        menuBtn.click()
        await wait(60)
        const drop = document.getElementById('dm-ex-drop')
        const dr = drop ? drop.getBoundingClientRect() : { width: 0, left: -10, right: 99999 }
        menuFits = dr.width > 120 && dr.left >= -2 && dr.right <= vw + 2
        if (drop?.matches?.(':popover-open')) try { drop.hidePopover() } catch (_) {}
        await wait(30)
      }

      const beforeCount = countStyleBtns()
      const lazy = document.querySelector('.dm-ex-style')
      if (lazy && vis(lazy)) {
        lazy.click()
        const t0 = Date.now()
        while (Date.now() - t0 < 4000 && !document.querySelector('dm-style-panel')?.shadowRoot?.querySelector('details.drawer')) await wait(25)
        await wait(90)
      } else {
        const p = document.querySelector('dm-style-panel, mx-style-panel')
        const dr = p?.shadowRoot?.querySelector('details.drawer')
        if (dr && !dr.open) { dr.querySelector('summary.fab')?.click(); await wait(80) }
      }

      const afterCount = countStyleBtns()
      const sp = document.querySelector('dm-style-panel, mx-style-panel')
      const sPanel = sp?.shadowRoot?.querySelector('.panel')
      const sRect = sPanel ? sPanel.getBoundingClientRect() : { width: 0, height: 0, left: -10, right: 99999, top: 0 }
      const styleVisible = !!(sPanel && sRect.width > 120 && sRect.height > 120 && sRect.left >= -2 && sRect.right <= vw + 2)
      return { overflow, menuFits, beforeCount, afterCount, styleVisible, isMobile, vw, sRect: { l: Math.round(sRect.left), r: Math.round(sRect.right), w: Math.round(sRect.width), h: Math.round(sRect.height) } }
    }, spec.mobile)

    assert(check1.overflow <= 1, `${tag}: horizontal overflow (${check1.overflow}px)`)
    assert(check1.menuFits, `${tag}: Examples ▾ dropdown clipped outside viewport`)
    assert(check1.beforeCount <= 1, `${tag}: expected <= 1 visible ◐ on load, got ${check1.beforeCount}`)
    assert.strictEqual(check1.afterCount, 1, `${tag}: expected strictly 1 visible ◐ after opening Style, got ${check1.afterCount}`)
    assert(check1.styleVisible, `${tag}: Style Studio panel clipped/invisible (${JSON.stringify(check1.sRect)}, vw=${check1.vw})`)

    if (SHOT_DIR && CAPTURE_ALL && (file === 'style-starter.html' || file === 'contact-edit.html' || file === 'todos-live.html')) {
      fs.mkdirSync(SHOT_DIR, { recursive: true })
      await page.screenshot({ path: path.join(SHOT_DIR, `${profileName}-${file.replace('.html', '')}-style.png`) })
    }

    // 2. Real Escape closes Style Studio
    await page.keyboard.press('Escape')
    await page.waitForTimeout(60)
    const closedEsc = await page.evaluate(() => {
      const sp = document.querySelector('dm-style-panel, mx-style-panel')
      return !sp?.shadowRoot?.querySelector('details.drawer')?.open
    })
    assert(closedEsc, `${tag}: Escape did not close Style Studio`)

    // 3. Desktop-only: DevTools 2D + 3D + Style inside 3D + Escape cascade + Safari dialog light-dismiss check
    if (!spec.mobile && file !== 'index.html') {
      const res3d = await page.evaluate(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms))
        if (!window.dmTools) {
          document.querySelector('.dm-ex-tools')?.click()
          const t0 = Date.now()
          while (Date.now() - t0 < 4000 && !window.dmTools) await wait(25)
          await wait(120)
        } else {
          window.dmTools.open(); await wait(80)
        }
        if (typeof window.dmSet === 'function') {
          for (let i = 0; i < 10; i++) window.dmSet('_xbfuzz', i)
          await wait(240)
        }
        const host = document.querySelector('dm-tools-host')
        const sr = host.shadowRoot
        const body = sr.querySelector('iframe.dmt-body-frame')?.contentDocument?.getElementById('dmt-body') || sr.getElementById('dmt-body')
        const ids = [...body.querySelectorAll('.dmt-ev-btn')].map((b) => +b.dataset.evId)
        let chronological = true
        for (let i = 1; i < ids.length; i++) if (ids[i] <= ids[i - 1]) chronological = false

        window.dmTools.set3d(true)
        await wait(140)
        const vw = document.documentElement.clientWidth || window.innerWidth
        const tbRect = sr.getElementById('dmt-tb-3d').getBoundingClientRect()
        const tbVisible = tbRect.width > 10 && tbRect.right <= vw + 2

        const sp = document.querySelector('dm-style-panel, mx-style-panel')
        const dr = sp?.shadowRoot?.querySelector('details.drawer')
        dr.querySelector('summary.fab').click()
        await wait(100)
        const r3d = sp.shadowRoot.querySelector('.panel').getBoundingClientRect()
        const styleVisible3d = dr.open && r3d.width > 120 && r3d.height > 120 && r3d.top >= 36 && r3d.right <= vw + 2
        return { chronological, tbVisible, styleVisible3d }
      })

      assert(res3d.chronological, `${tag}: DevTools Traffic not chronological`)
      assert(res3d.tbVisible, `${tag}: 3D horizon bar exit button clipped`)
      assert(res3d.styleVisible3d, `${tag}: Style Studio failed to open visibly inside 3D DevTools`)

      await page.keyboard.press('Escape')
      await page.waitForTimeout(60)
      const afterEsc1 = await page.evaluate(() => ({
        styleOpen: !!document.querySelector('dm-style-panel,mx-style-panel')?.shadowRoot?.querySelector('details.drawer')?.open,
        mode3d: !!window.dmTools?.getState().mode3d
      }))
      assert.strictEqual(afterEsc1.styleOpen, false, `${tag}: Escape #1 should close Style Studio in 3D`)
      assert.strictEqual(afterEsc1.mode3d, true, `${tag}: Escape #1 should keep 3D stage active`)

      await page.keyboard.press('Escape')
      await page.waitForTimeout(60)
      const afterEsc2 = await page.evaluate(() => !!window.dmTools?.getState().mode3d)
      assert.strictEqual(afterEsc2, false, `${tag}: Escape #2 should exit 3D stage`)
      await page.evaluate(() => window.dmTools?.close())
    }

    // 4. Native <dialog> + closedby / Safari fallback check on contact-edit.html
    if (file === 'contact-edit.html') {
      const editBtn = page.locator('main button', { hasText: 'Edit' }).first()
      await editBtn.click()
      await page.waitForTimeout(80)
      const dlgOpen = await page.evaluate(() => !!document.querySelector('dialog[open]'))
      assert(dlgOpen, `${tag}: Edit button did not open contact <dialog>`)
      await page.keyboard.press('Escape')
      await page.waitForTimeout(80)
      const dlgClosed = await page.evaluate(() => !document.querySelector('dialog[open]'))
      assert(dlgClosed, `${tag}: Escape did not close contact <dialog>`)
    }

    // 5. Touch & pointer:coarse sanity on style-starter.html
    if (file === 'style-starter.html') {
      await page.locator('#prof-calm').click()
      await page.waitForTimeout(80)
      const calmOk = await page.evaluate(() => window.dm?.style?.profile === 'calm')
      assert(calmOk, `${tag}: clicking Calm mood card did not apply Calm profile`)
    }

    assert.deepStrictEqual(errors, [], `${tag}: browser errors: ${errors.join(' | ')}`)
  } catch (err) {
    if (SHOT_DIR) {
      try {
        fs.mkdirSync(SHOT_DIR, { recursive: true })
        await page.screenshot({ path: path.join(SHOT_DIR, `FAIL-${profileName}-${file.replace('.html', '')}.png`), fullPage: true })
      } catch (_) {}
    }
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
    // Launch each needed engine once
    const neededEngines = [...new Set(reqEngines.map((p) => ALL_PROFILES[p].engine))]
    for (const eng of neededEngines) {
      try {
        browsers[eng] = await pw[eng].launch({ headless: true })
      } catch (err) {
        throw new Error(`Failed to launch Playwright "${eng}". Run: npm run test:crossbrowser:install`, { cause: err })
      }
    }

    for (const profileName of reqEngines) {
      const spec = ALL_PROFILES[profileName]
      const pt0 = Date.now()
      const context = await browsers[spec.engine].newContext(spec.ctx)
      let idx = 0
      const workers = Array.from({ length: Math.min(CONCURRENCY, examples.length) }, async () => {
        while (idx < examples.length) {
          const file = examples[idx++]
          try {
            await verifyPage(context, profileName, spec, base, file)
            passed++
          } catch (err) {
            failures.push(err.message || String(err))
            console.error(`  FAIL [${profileName}] examples/${file}: ${err.message || err}`)
          }
        }
      })
      await Promise.all(workers)
      await context.close()
      console.log(`  DONE [${profileName}] ${examples.length} examples (${((Date.now() - pt0) / 1000).toFixed(1)}s)`)
    }

    if (failures.length) {
      console.error(`\nCross-browser verification FAILED: ${failures.length} failure(s), ${passed} passed.`)
      process.exitCode = 1
    } else {
      console.log(`\nAll ${passed} cross-browser checks passed across [${reqEngines.join(', ')}] (${((Date.now() - t0) / 1000).toFixed(1)}s).`)
    }
  } finally {
    for (const b of Object.values(browsers)) try { await b.close() } catch (_) {}
    srv.close()
  }
})().catch((err) => {
  console.error(err && err.stack ? err.stack : err)
  process.exit(1)
})
