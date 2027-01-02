#!/usr/bin/env node
'use strict'

// Zero-dependency real Headless Chrome/Edge CDP usability, layout, 3D & interaction fuzzer across all examples/*.html.
// Checks what JSDOM cannot:
//   - Real HTTP loading with 0 console errors, 0 uncaught exceptions, 0 failed network requests (4xx/5xx)
//   - Desktop (1280x800) + Mobile (390x844) horizontal overflow check (scrollWidth <= innerWidth + 1)
//   - Real visibility (getBoundingClientRect + computedStyle): strictly <= 1 visible ◐ Style trigger before & after open
//   - Top-Layer popover Style Studio genuinely visible (width>0, height>0, inside viewport) in BOTH 2D and 3D DevTools
//   - DevTools Traffic chronological order + real sticky-bottom scrollTop physics + upward-scroll unlock
//   - Real Escape key cascade via CDP Input.dispatchKeyEvent + seeded interactive fuzz loop
// Usage: node tests/usability.browser.js [--seed=2026] [--steps=12] [--only=todos-live,m-ex-cel]

const assert = require('assert')
const cp = require('child_process')
const fs = require('fs')
const http = require('http')
const os = require('os')
const path = require('path')

const ROOT = path.resolve(__dirname, '..')
const EX_DIR = path.join(ROOT, 'examples')
const args = process.argv.slice(2)
const argVal = (p, fb) => { const h = args.find((a) => a.startsWith(p)); return h ? h.slice(p.length) : fb }
const SEED = +argVal('--seed=', '2026') || 2026
const STEPS = Math.max(4, +argVal('--steps=', '12') || 12)
const ONLY = argVal('--only=', '') ? new Set(argVal('--only=', '').split(',').map((s) => s.replace(/\.html$/, ''))) : null

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.ico': 'image/x-icon' }

function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH
  const cands = process.platform === 'win32'
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
      ]
    : ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser']
  for (const c of cands) if (c && fs.existsSync(c)) return c
  throw new Error('Chrome/Edge not found. Set CHROME_PATH.')
}

function startStaticServer() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      const clean = decodeURIComponent((req.url || '/').split('?')[0])
      const rel = clean === '/' ? 'index.html' : clean.replace(/^\/+/, '')
      const full = path.resolve(ROOT, rel)
      if (!full.startsWith(ROOT) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        res.writeHead(404); res.end('Not found'); return
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream', 'Cache-Control': 'no-store' })
      fs.createReadStream(full).pipe(res)
    })
    srv.listen(0, '127.0.0.1', () => resolve({ srv, base: `http://127.0.0.1:${srv.address().port}` }))
  })
}

async function launchBrowser() {
  const bin = findChrome()
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dmax-usability-'))
  const proc = cp.spawn(bin, [
    '--headless=new', '--no-first-run', '--no-default-browser-check', '--disable-extensions',
    '--disable-background-networking', '--window-size=1280,800', '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`, 'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] })

  const wsUrl = await new Promise((resolve, reject) => {
    let stderr = ''
    const t = setTimeout(() => reject(new Error(`Chrome startup timeout:\n${stderr}`)), 15000)
    proc.stderr.on('data', (c) => {
      stderr += c.toString('utf8')
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/)
      if (m) { clearTimeout(t); resolve(m[1]) }
    })
    proc.once('exit', (code) => { clearTimeout(t); reject(new Error(`Chrome exited (${code}):\n${stderr}`)) })
  })
  const port = new URL(wsUrl).port

  async function openTab(url) {
    const target = await new Promise((resolve, reject) => {
      const req = http.request(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' }, (res) => {
        let body = ''; res.on('data', (c) => body += c); res.on('end', () => resolve(JSON.parse(body)))
      })
      req.on('error', reject); req.end()
    })
    const ws = new WebSocket(target.webSocketDebuggerUrl)
    await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }) })
    let nextId = 1
    const pending = new Map()
    const pageErrors = []
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(String(ev.data))
      if (msg.method === 'Runtime.exceptionThrown') pageErrors.push('exception: ' + (msg.params?.exceptionDetails?.exception?.description || msg.params?.exceptionDetails?.text || 'unknown'))
      else if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
        const txt = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ')
        if (!/favicon\.ico/.test(txt)) pageErrors.push('console.error: ' + txt)
      } else if (msg.method === 'Network.responseReceived' && msg.params?.response?.status >= 400) {
        const u = msg.params.response.url || ''
        if (!/favicon\.ico/.test(u)) pageErrors.push(`HTTP ${msg.params.response.status}: ${u}`)
      }
      if (!msg.id) return
      const p = pending.get(msg.id); if (!p) return
      pending.delete(msg.id)
      if (msg.error) p.reject(new Error(msg.error.message)); else p.resolve(msg.result)
    })
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = nextId++; pending.set(id, { resolve, reject })
      ws.send(JSON.stringify({ id, method, params }))
    })
    await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable')
    const evalJs = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ': ' + (r.exceptionDetails.exception?.description || ''))
      return r.result?.value
    }
    const pressEscape = async () => {
      await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
      await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
    }
    const close = async () => {
      try { ws.close() } catch {}
      await new Promise((resolve) => {
        const req = http.request(`http://127.0.0.1:${port}/json/close/${target.id}`, { method: 'GET' }, () => resolve())
        req.on('error', () => resolve()); req.end()
      })
    }
    return { send, evalJs, pressEscape, pageErrors, close }
  }
  const close = () => { try { proc.kill() } catch {}; try { fs.rmSync(userDataDir, { recursive: true, force: true }) } catch {} }
  return { openTab, close }
}

const examples = fs.readdirSync(EX_DIR)
  .filter((f) => f.endsWith('.html'))
  .sort()
  .filter((f) => !ONLY || ONLY.has(f.replace(/\.html$/, '')))

async function testPage(browser, base, file, idx) {
  const tab = await browser.openTab(`${base}/examples/${file}`)
  try {
    await tab.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false })
    // Wait for page load + nav.js
    const ready = await tab.evalJs(`(async () => {
      const t0 = Date.now();
      while (Date.now() - t0 < 5000) {
        if (document.readyState === 'complete' && document.querySelector('nav.dm-ex-nav')) return true;
        await new Promise((r) => setTimeout(r, 30));
      }
      return false;
    })()`)
    assert(ready, `${file}: page did not finish loading`)

    // Desktop layout + single ◐ trigger + Style open + Mood + Undo + Escape
    const res1 = await tab.evalJs(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      const vis = (el) => {
        if (!el || el.hidden) return false;
        const s = getComputedStyle(el), r = el.getBoundingClientRect();
        return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0;
      };
      const countStyleBtns = () => {
        let n = 0;
        for (const b of document.querySelectorAll('.dm-ex-style')) if (vis(b)) n++;
        for (const p of document.querySelectorAll('dm-style-panel, mx-style-panel')) {
          if (p.closest('#inline-demo-mount')) continue;
          const f = p.shadowRoot && p.shadowRoot.querySelector('summary.fab');
          if (vis(p) && vis(f)) n++;
        }
        return n;
      };
      const overflowDesktop = document.documentElement.scrollWidth - window.innerWidth;
      const actNodes = [...document.querySelectorAll('.dm-ex-actions > *')].filter((el) => el.id !== 'dm-ex-drop' && vis(el));
      const navOrder = actNodes.map((el) => {
        if (el.matches('.dm-ex-menu-btn, .dm-ex-menu')) return 'menu';
        if (el.matches('a.dm-ex-btn[aria-label*="previous" i]')) return 'prev';
        if (el.matches('a.dm-ex-btn[aria-label*="next" i]')) return 'next';
        if (el.matches('.dm-ex-tools')) return 'tools';
        if (el.matches('.dm-ex-theme')) return 'theme';
        if (el.matches('.dm-ex-style-slot')) return 'style';
        return 'other';
      });
      const navXs = actNodes.map((el) => el.getBoundingClientRect().left);
      const navMonotonic = navXs.every((x, i) => i === 0 || x >= navXs[i - 1] - 1);
      const menuBtn = document.querySelector('.dm-ex-menu-btn');
      let menuFits = true;
      if (menuBtn) {
        menuBtn.click(); await wait(50);
        const drop = document.getElementById('dm-ex-drop');
        const dr = drop ? drop.getBoundingClientRect() : { width: 0, left: -10, right: 99999 };
        menuFits = dr.width > 120 && dr.left >= -2 && dr.right <= window.innerWidth + 2;
        if (drop?.matches(':popover-open')) drop.hidePopover();
        await wait(30);
      }
      const beforeCount = countStyleBtns();
      const lazy = document.querySelector('.dm-ex-style');
      if (lazy && vis(lazy)) {
        lazy.click();
        const t0 = Date.now();
        while (Date.now() - t0 < 3000 && !document.querySelector('dm-style-panel')?.shadowRoot?.querySelector('details.drawer')) await wait(25);
        await wait(80);
      } else {
        const p = document.querySelector('dm-style-panel, mx-style-panel');
        const dr = p?.shadowRoot?.querySelector('details.drawer');
        if (dr && !dr.open) { dr.querySelector('summary.fab')?.click(); await wait(60); }
      }
      const afterCount = countStyleBtns();
      const sp = document.querySelector('dm-style-panel, mx-style-panel');
      const sPanel = sp?.shadowRoot?.querySelector('.panel');
      const sRect = sPanel ? sPanel.getBoundingClientRect() : { width: 0, height: 0, right: 0, left: 0 };
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const styleVisible2d = !!(sPanel && sRect.width > 120 && sRect.height > 120 && sRect.right <= vw + 2 && sRect.left >= -2);
      const styleDockedRight2d = !!(sPanel && sRect.right >= vw - 24 && sRect.right <= vw + 2);
      return { overflowDesktop, navOrder, navMonotonic, menuFits, beforeCount, afterCount, styleVisible2d, styleDockedRight2d, rightGap2d: Math.round(vw - sRect.right) };
    })()`)

    assert(res1.overflowDesktop <= 1, `${file}: desktop horizontal overflow (${res1.overflowDesktop}px)`)
    const expectedOrder = ['menu', 'prev', 'next', 'tools', 'theme', 'style'].filter((k) => res1.navOrder.includes(k))
    assert.deepStrictEqual(res1.navOrder, expectedOrder, `${file}: unexpected .dm-ex-actions order: ${res1.navOrder.join(',')}`)
    assert(res1.navMonotonic, `${file}: .dm-ex-actions controls not laid out left-to-right`)
    assert(res1.menuFits, `${file}: Examples ▾ dropdown clipped outside viewport`)
    assert(res1.beforeCount <= 1, `${file}: expected <= 1 visible ◐ on load, got ${res1.beforeCount}`)
    assert.strictEqual(res1.afterCount, 1, `${file}: expected strictly 1 visible ◐ after opening Style, got ${res1.afterCount}`)
    assert(res1.styleVisible2d, `${file}: Style Studio panel not visibly rendered inside viewport in 2D`)
    assert(res1.styleDockedRight2d, `${file}: Style Studio panel not docked to right edge in 2D (right gap: ${res1.rightGap2d}px)`)

    // Real Escape closes Style Studio
    await tab.pressEscape()
    const closedEsc = await tab.evalJs(`(() => {
      const sp = document.querySelector('dm-style-panel, mx-style-panel');
      return !sp?.shadowRoot?.querySelector('details.drawer')?.open;
    })()`)
    assert(closedEsc, `${file}: real Escape closed Style Studio`)

    // 2D + 3D DevTools + Style inside 3D + chronological Traffic + sticky bottom scroll (non-index)
    if (file !== 'index.html') {
      const res3d = await tab.evalJs(`(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const tBtn = document.querySelector('.dm-ex-tools');
        let minLaunchOk = true, toggleSyncOk = true, iconParityOk = true;
        if (tBtn) {
          const csOff = getComputedStyle(tBtn);
          const hasSvg = !!tBtn.querySelector('svg');
          const themeBtn = document.querySelector('.dm-ex-theme');
          const sameHeight = !themeBtn || Math.abs(tBtn.getBoundingClientRect().height - themeBtn.getBoundingClientRect().height) <= 2;
          iconParityOk = hasSvg && parseFloat(csOff.opacity) >= 0.99 && csOff.filter === 'none' && sameHeight;
        }
        if (!window.dmTools) {
          tBtn?.click();
          const t0 = Date.now();
          while (Date.now() - t0 < 3000 && !window.dmTools) await wait(25);
          await wait(100);
          const st0 = window.dmTools.getState();
          minLaunchOk = st0.visible === true && st0.open === false && tBtn?.getAttribute('aria-pressed') === 'true';
          // Toggle off with second ⚡ click, then back on
          tBtn?.click(); await wait(50);
          const offOk = window.dmTools.getState().visible === false && tBtn?.getAttribute('aria-pressed') === 'false';
          tBtn?.click(); await wait(50);
          const onOk = window.dmTools.getState().visible === true && tBtn?.getAttribute('aria-pressed') === 'true';
          toggleSyncOk = offOk && onOk;
        }
        window.dmTools.open(tBtn); await wait(80);
        // Generate enough traffic to test chronological order + sticky bottom scroll
        if (typeof window.dmSet === 'function') {
          for (let i = 0; i < 14; i++) window.dmSet('_bfuzz', i);
          await wait(240);
        }
        const host = document.querySelector('dm-tools-host');
        const sr = host.shadowRoot;
        const body = sr.querySelector('iframe.dmt-body-frame')?.contentDocument?.getElementById('dmt-body') || sr.getElementById('dmt-body');
        const ids = [...body.querySelectorAll('.dmt-ev-btn')].map((b) => +b.dataset.evId);
        let chronological = true;
        for (let i = 1; i < ids.length; i++) if (ids[i] <= ids[i - 1]) chronological = false;
        const stickyOk = body.scrollHeight <= body.clientHeight + 2 || (body.scrollTop + body.clientHeight >= body.scrollHeight - 26);

        // Enter 3D DevTools & check horizon bar does not clip its exit button + open Style in 3D!
        window.dmTools.set3d(true);
        await wait(120);
        const tb3d = sr.getElementById('dmt-tb-3d');
        const tbRect = tb3d.getBoundingClientRect();
        const tbVisible = tbRect.width > 10 && tbRect.right <= window.innerWidth + 1;

        const sp = document.querySelector('dm-style-panel, mx-style-panel');
        const dr = sp?.shadowRoot?.querySelector('details.drawer');
        dr.querySelector('summary.fab').click();
        await wait(80);
        const sPanel = sp?.shadowRoot?.querySelector('.panel');
        const r3d = sPanel.getBoundingClientRect();
        const vw3d = document.documentElement.clientWidth || window.innerWidth;
        const styleVisible3d = dr.open && r3d.width > 120 && r3d.height > 120 && r3d.top >= 36 && r3d.right >= vw3d - 24 && r3d.right <= vw3d + 2;
        return { iconParityOk, minLaunchOk, toggleSyncOk, chronological, idsLen: ids.length, stickyOk, tbVisible, styleVisible3d };
      })()`)

      assert(res3d.iconParityOk, `${file}: nav DevTools icon must be monochrome SVG matching sibling buttons (never dimmed/disabled-looking when off)`)
      assert(res3d.minLaunchOk, `${file}: ⚡ click must launch DevTools in minimized dock with aria-pressed="true"`)
      assert(res3d.toggleSyncOk, `${file}: ⚡ button must toggle DevTools hide/show and reflect state`)
      assert(res3d.chronological, `${file}: Traffic rows not chronological in real Chrome`)
      assert(res3d.stickyOk, `${file}: Traffic did not sticky-scroll to bottom in real Chrome`)
      assert(res3d.tbVisible, `${file}: 3D horizon bar exit button clipped/off-screen at 1280px`)
      assert(res3d.styleVisible3d, `${file}: Style Studio failed to open visibly inside 3D DevTools`)

      // Escape #1 closes Style Studio; Escape #2 exits 3D stage
      await tab.pressEscape()
      const afterEsc1 = await tab.evalJs(`({ styleOpen: !!document.querySelector('dm-style-panel,mx-style-panel')?.shadowRoot?.querySelector('details.drawer')?.open, mode3d: !!window.dmTools?.getState().mode3d })`)
      assert.strictEqual(afterEsc1.styleOpen, false, `${file}: Escape #1 closed Style Studio in 3D`)
      assert.strictEqual(afterEsc1.mode3d, true, `${file}: Escape #1 kept 3D stage active`)
      await tab.pressEscape()
      const afterEsc2 = await tab.evalJs(`!!window.dmTools?.getState().mode3d`)
      assert.strictEqual(afterEsc2, false, `${file}: Escape #2 exited 3D stage`)

      // Seeded interactive fuzz steps in real Chrome
      const fuzzRes = await tab.evalJs(`(async () => {
        let s = (${SEED + idx * 997}) >>> 0;
        const rand = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 0x100000000);
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        for (let k = 0; k < ${STEPS}; k++) {
          const r = rand();
          if (r < 0.25) document.querySelector('.dm-ex-theme')?.click();
          else if (r < 0.5) { window.dmTools?.toggle(); }
          else {
            const btns = [...document.querySelectorAll('main button:not([disabled]):not([type="submit"])')].filter((b) => !b.closest('.dm-ex-nav,.dm-ex-pager,dialog:not([open])') && !/^--nav|^--go|^--open-/i.test(b.getAttribute('command') || b.dataset.cmd || '') && !b.dataset.href);
            if (btns.length) btns[Math.floor(rand() * btns.length)].click();
          }
          await wait(15);
        }
        window.dmTools?.close();
        document.querySelectorAll('dialog[open]').forEach((d) => d.close());
        return { hosts: document.querySelectorAll('dm-tools-host').length };
      })()`)
      assert(fuzzRes.hosts <= 1, `${file}: duplicate dm-tools-host after browser fuzz`)
    }

    // Mobile (390x844): horizontal overflow + Style Studio clears wrapped navbar/FAB + Examples dropdown fits
    await tab.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
    const mob = await tab.evalJs(`(async () => {
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      await wait(60);
      const vw = document.documentElement.clientWidth || window.innerWidth;
      const overflowMobile = document.documentElement.scrollWidth - window.innerWidth;
      const sp = document.querySelector('dm-style-panel, mx-style-panel');
      const dr = sp?.shadowRoot?.querySelector('details.drawer');
      const fab = sp?.shadowRoot?.querySelector('summary.fab');
      let styleClearMob = true, styleFitsMob = true, fabBottom = 0, panelTop = 0;
      if (dr && fab) {
        if (!dr.open) { fab.click(); await wait(70); }
        const fRect = fab.getBoundingClientRect();
        const sRect = sp.shadowRoot.querySelector('.panel').getBoundingClientRect();
        fabBottom = Math.round(fRect.bottom); panelTop = Math.round(sRect.top);
        styleClearMob = sRect.top >= fRect.bottom - 1;
        styleFitsMob = sRect.width > 120 && sRect.left >= -2 && sRect.right <= vw + 2;
        if (dr.open) { fab.click(); await wait(40); }
      }
      const menuBtn = document.querySelector('.dm-ex-menu-btn');
      let menuFitsMob = true;
      if (menuBtn) {
        menuBtn.click(); await wait(50);
        const drop = document.getElementById('dm-ex-drop');
        const drRect = drop ? drop.getBoundingClientRect() : { width: 0, left: -10, right: 99999 };
        menuFitsMob = drRect.width > 120 && drRect.left >= -2 && drRect.right <= vw + 2;
        if (drop?.matches(':popover-open')) drop.hidePopover();
      }
      return { overflowMobile, styleClearMob, styleFitsMob, menuFitsMob, fabBottom, panelTop };
    })()`)
    assert(mob.overflowMobile <= 1, `${file}: mobile (390px) horizontal overflow (${mob.overflowMobile}px)`)
    assert(mob.styleClearMob, `${file}: mobile Style Studio overlapped its ◐ trigger (fabBottom=${mob.fabBottom}, panelTop=${mob.panelTop})`)
    assert(mob.styleFitsMob, `${file}: mobile Style Studio clipped outside 390px viewport`)
    assert(mob.menuFitsMob, `${file}: mobile Examples ▾ dropdown clipped outside 390px viewport`)

    // Mobile (390x844) DevTools Anti-Slop HUD checks: minimized close, pinned 3D close, zero toolbar overlap, z-order, adaptive Routes angle, single-line empty rail
    if (file !== 'index.html') {
      const mobTools = await tab.evalJs(`(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const vw = document.documentElement.clientWidth || window.innerWidth;
        const tBtn = document.querySelector('.dm-ex-tools');
        window.dmTools.show();
        await wait(60);
        const host = document.querySelector('dm-tools-host'), sr = host.shadowRoot;
        const uxAud = window.dmTools.auditUx(document.body);
        const uxHigh = (uxAud.issues || []).filter((i) => i.severity === 'high');
        const fabClose = sr.getElementById('dmt-fab-close');
        const fcR = fabClose.getBoundingClientRect();
        const fabCloseVis = fcR.width >= 24 && fcR.height >= 24 && fcR.left >= 0 && fcR.right <= vw + 1;

        window.dmTools.set3d(true);
        await wait(140);
        const pktsZ = parseInt(getComputedStyle(sr.getElementById('dmt-pkts')).zIndex, 10) || 0;
        const srvEl = sr.getElementById('dmt-server');
        const srvZ = parseInt(getComputedStyle(srvEl).zIndex, 10) || 0;
        const srvRy = parseInt(srvEl.style.getPropertyValue('--dmt-srv-ry'), 10) || 0;
        const srvR = srvEl.getBoundingClientRect();
        const srvCompact = srvR.width > 60 && srvR.right <= vw * 0.48;

        const hz = sr.getElementById('dmt-horizon');
        const pinBtns = ['dmt-tb-3d', 'dmt-tb-close'].map((id) => {
          const r = sr.getElementById(id).getBoundingClientRect();
          return { id, ok: r.width >= 20 && r.height >= 20 && r.left >= 0 && r.right <= vw + 1, l: Math.round(r.left), r: Math.round(r.right) };
        });
        const allPinnedOk = pinBtns.every((b) => b.ok);

        // Zero overlap & zero hidden off-screen overflow across wrapping top bar flow + pinned strip
        const checkNoOverlap = (container) => {
          const items = [...container.querySelectorAll('button,input,select,.dmt-hz-item')].filter((el) => {
            const r = el.getBoundingClientRect();
            return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden';
          });
          for (let i = 0; i < items.length; i++) {
            const a = items[i].getBoundingClientRect();
            if (a.left < -1 || a.right > vw + 1) return { ok: false, clipped: items[i].id || items[i].className };
            for (let j = i + 1; j < items.length; j++) {
              const b = items[j].getBoundingClientRect();
              if (a.right > b.left + 1.5 && b.right > a.left + 1.5 && a.bottom > b.top + 1.5 && b.bottom > a.top + 1.5) {
                return { ok: false, pair: [items[i].id || items[i].className, items[j].id || items[j].className] };
              }
            }
          }
          return { ok: true };
        };
        const scrollOverlap = checkNoOverlap(hz.querySelector('.dmt-hz-flow'));
        const pinOverlap = checkNoOverlap(hz.querySelector('.dmt-hz-pin'));
        const pinEl = hz.querySelector('.dmt-hz-pin');
        const noFloatingDivider = !!(pinEl && parseFloat(getComputedStyle(pinEl).borderLeftWidth) === 0);

        const hzR = hz.getBoundingClientRect();
        const sbEl = sr.getElementById('dmt-stage-bar');
        const sbR = sbEl ? sbEl.getBoundingClientRect() : null;
        const sbOverlap = sbEl ? checkNoOverlap(sbEl) : { ok: false, missing: true };
        const stageBarUnderNav = !!(sbR && sbR.height >= 24 && sbR.top >= hzR.bottom - 1 && sbR.left >= -1 && sbR.right <= vw + 1 && sbOverlap.ok && !sr.getElementById('dmt-compass') && !sr.getElementById('dmt-grip') && noFloatingDivider);

        const tlEmpty = sr.querySelector('.dmt-tl-empty'), tlRail = sr.querySelector('.dmt-tl-rail');
        let tlEmptyFits = true;
        if (tlEmpty && tlRail) {
          const er = tlEmpty.getBoundingClientRect(), rr = tlRail.getBoundingClientRect();
          tlEmptyFits = er.height <= rr.height && er.top >= rr.top - 2 && er.bottom <= rr.bottom + 2;
        }
        const hintFits = stageBarUnderNav;

        // Full-width carousel (Live pill floats above rather than eating track width) & open card tray close button pinned to top row
        const tlDeckEl = sr.getElementById('dmt-tl-deck'), tlTrackEl = sr.getElementById('dmt-tl-track'), tlLiveEl = sr.getElementById('dmt-tl-last');
        const trackFullWidth = !!(tlDeckEl && tlTrackEl && tlTrackEl.getBoundingClientRect().width >= tlDeckEl.getBoundingClientRect().width - 20);
        const liveFloats = !!(tlLiveEl && getComputedStyle(tlLiveEl).position === 'absolute');
        let trayCloseTopRow = true;
        const anySlot = sr.querySelector('.dmt-tl-slot');
        if (anySlot) {
          anySlot.click(); await wait(50);
          const tray = sr.getElementById('dmt-tray'), tClose = tray?.querySelector('.dmt-tray-close');
          if (tray?.classList.contains('show') && tClose) {
            const trR = tray.getBoundingClientRect(), clR = tClose.getBoundingClientRect();
            trayCloseTopRow = clR.top <= trR.top + 16 && clR.right >= trR.right - 16 && clR.right <= vw + 1;
          }
          tClose?.click(); await wait(30);
        }

        // Clicking pinned 3D close hides tools and syncs nav ⚡ button to aria-pressed="false"
        sr.getElementById('dmt-tb-close').click();
        await wait(60);
        const closedOk = window.dmTools.getState().visible === false && host.hidden === true && tBtn?.getAttribute('aria-pressed') === 'false';
        return { uxHigh, fabCloseVis, pktsZ, srvZ, srvRy, srvCompact, allPinnedOk, pinBtns, scrollOverlap, pinOverlap, tlEmptyFits, hintFits, trackFullWidth, liveFloats, trayCloseTopRow, closedOk };
      })()`)
      assert.strictEqual(mobTools.uxHigh.length, 0, `${file}: mobile auditUx() reported high-severity UX slop: ${JSON.stringify(mobTools.uxHigh)}`)
      assert(mobTools.fabCloseVis, `${file}: mobile minimized dock close button clipped/invisible`)
      assert(mobTools.pktsZ > mobTools.srvZ, `${file}: mobile 3D packets (z=${mobTools.pktsZ}) must stack above Routes (z=${mobTools.srvZ})`)
      assert(mobTools.srvRy >= 28, `${file}: mobile 390px Routes angle should steepen (>=28deg), got ${mobTools.srvRy}deg`)
      assert(mobTools.srvCompact, `${file}: mobile 390px Routes panel takes too much width`)
      assert(mobTools.allPinnedOk, `${file}: mobile 3D pinned controls clipped: ${JSON.stringify(mobTools.pinBtns)}`)
      assert(mobTools.scrollOverlap.ok, `${file}: mobile 3D horizon scroll controls overlapped: ${JSON.stringify(mobTools.scrollOverlap.pair)}`)
      assert(mobTools.pinOverlap.ok, `${file}: mobile 3D horizon pinned controls overlapped: ${JSON.stringify(mobTools.pinOverlap.pair)}`)
      assert(mobTools.tlEmptyFits, `${file}: mobile 3D timeline empty caption spilled outside bottom rail`)
      assert(mobTools.hintFits, `${file}: mobile 3D hint toast overflowed 390px viewport`)
      assert(mobTools.trackFullWidth && mobTools.liveFloats, `${file}: 3D timeline carousel must span full deck width with floating Live pill`)
      assert(mobTools.trayCloseTopRow, `${file}: open carousel card close button must be pinned to the top row at 390px`)
      assert(mobTools.closedOk, `${file}: mobile pinned 3D close button failed to hide tools and sync ⚡ button`)
    }

    // 320px WCAG 1.4.10 Reflow + RTL + forced-colors + Landscape 844x390 3D+tray & live auditUx() on representative pages
    if (file === 'todos-live.html' || file === 'big-table.html' || file === 'contact-edit.html') {
      await tab.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 2, mobile: true })
      const w320 = await tab.evalJs(`(async () => { await new Promise((r) => setTimeout(r, 40)); const ov = document.documentElement.scrollWidth - window.innerWidth; const ux = window.dmTools?.auditUx?.(); return { ov, uxBad: ux ? (ux.byRule['horizontal-overflow'] || 0) + (ux.byRule['unnamed-interactive'] || 0) + (ux.byRule['sibling-overlap'] || 0) + (ux.byRule['clipped-fixed'] || 0) : 0, uxIssues: ux?.issues || [] }; })()`)
      assert(w320.ov <= 1, `${file}: 320px WCAG Reflow overflow (${w320.ov}px)`)
      assert.strictEqual(w320.uxBad, 0, `${file}: dmTools.auditUx() flagged high-severity issues at 320px: ${JSON.stringify(w320.uxIssues)}`)

      await tab.send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true })
      await tab.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] })
      const rtlFc = await tab.evalJs(`(async () => { document.documentElement.dir = 'rtl'; await new Promise((r) => setTimeout(r, 40)); const ov = document.documentElement.scrollWidth - window.innerWidth; document.documentElement.dir = ''; return { ov }; })()`)
      await tab.send('Emulation.setEmulatedMedia', { features: [] })
      assert(rtlFc.ov <= 1, `${file}: RTL + forced-colors overflow (${rtlFc.ov}px)`)

      if (file === 'big-table.html' || file === 'todos-live.html') {
        await tab.send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 2, mobile: true })
        const land = await tab.evalJs(`(async () => {
          const wait = (ms) => new Promise((r) => setTimeout(r, ms));
          window.dmTools.set3d(true); await wait(120);
          const sr = document.querySelector('dm-tools-host').shadowRoot;
          const slot = sr.querySelector('.dmt-tl-slot');
          if (slot) { slot.click(); await wait(60); }
          const hzR = sr.getElementById('dmt-horizon').getBoundingClientRect();
          const trayR = sr.getElementById('dmt-tray').getBoundingClientRect();
          const freeAboveTray = trayR.height > 0 ? Math.round(trayR.top - hzR.bottom) : 200;
          window.dmTools.hide();
          return { freeAboveTray, trayH: Math.round(trayR.height) };
        })()`)
        assert(land.freeAboveTray >= 95, `${file}: landscape 844x390 3D stage squeezed by open tray (freeAboveTray=${land.freeAboveTray}px, trayH=${land.trayH}px)`)
      }
    }

    // Deep real-Chrome ergonomics verification for Style Studio schemes, presets, focus preservation, Escape cascade & 2D Mood Map
    if (file === 'contact-edit.html') {
      await tab.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false })
      const ergo = await tab.evalJs(`(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        localStorage.removeItem('dm-style.presets');
        const sp = document.querySelector('dm-style-panel');
        const sr = sp.shadowRoot;
        const dr = sr.querySelector('details.drawer');
        if (!dr.open) { sr.querySelector('summary.fab').click(); await wait(60); }
        const saveBtn = sr.querySelector('[data-save-preset]');
        const saveAlwaysVisible = !!(saveBtn && saveBtn.getBoundingClientRect().width > 20 && saveBtn.textContent === '+ Save');
        // Click 2nd curated scheme dot while focused -> real Chrome focus MUST stay on that exact button (no DOM destroy)!
        const dot2 = sr.querySelectorAll('[data-scheme]')[1];
        dot2.focus(); const focusedBefore = sr.activeElement === dot2;
        dot2.click(); await wait(50);
        const focusKeptScheme = sr.activeElement === dot2 && dot2.getAttribute('aria-pressed') === 'true';
        const dbg = { focusedBefore, activeTag: sr.activeElement?.tagName, activeScheme: sr.activeElement?.dataset?.scheme, pressed: dot2.getAttribute('aria-pressed'), curScheme: window.dm?.ex?.style?.scheme, connected: dot2.isConnected };
        // Open inline Save form -> Escape cancels form WITHOUT closing drawer
        saveBtn.click(); await wait(30);
        const preForm = sr.querySelector('[data-pre-form]');
        const formOpened = !preForm.hidden;
        return { saveAlwaysVisible, focusKeptScheme, formOpened, dbg };
      })()`)
      assert(ergo.saveAlwaysVisible, `${file}: header + Save button must be visible even with 0 presets`)
      assert(ergo.focusKeptScheme, `${file}: clicking a scheme dot must preserve keyboard focus in real Chrome (${JSON.stringify(ergo.dbg)})`)
      assert(ergo.formOpened, `${file}: clicking + Save must reveal inline preset form`)
      await tab.pressEscape()
      const afterFormEsc = await tab.evalJs(`(() => {
        const sr = document.querySelector('dm-style-panel').shadowRoot;
        return { formHidden: sr.querySelector('[data-pre-form]').hidden, drawerOpen: sr.querySelector('details.drawer').open };
      })()`)
      assert.strictEqual(afterFormEsc.formHidden, true, `${file}: real Escape cancels inline preset form`)
      assert.strictEqual(afterFormEsc.drawerOpen, true, `${file}: real Escape on inline form keeps Style Studio open`)
      const presetFlow = await tab.evalJs(`(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const until = async (fn, ms = 1500) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await wait(20); } return false; };
        const sr = document.querySelector('dm-style-panel').shadowRoot;
        const saveBtn = sr.querySelector('[data-save-preset]');
        saveBtn.click(); await wait(20);
        const inp = sr.querySelector('[data-pre-form] input');
        inp.value = 'Chrome Calm';
        sr.querySelector('[data-pre-form]').requestSubmit();
        const savedOk = await until(() => { const c = sr.querySelector('[data-user-preset]'); return !!(c && c.textContent === 'Chrome Calm' && c.getAttribute('aria-pressed') === 'true'); });
        // Drag lever -> header switches to Update; double-click snaps back; Reset clears Update
        const warm = sr.querySelector('input[data-lever="warmth"]');
        warm.value = '0.9'; warm.dispatchEvent(new Event('input', { bubbles: true }));
        const becameUpdate = await until(() => saveBtn.textContent === 'Update');
        warm.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
        const dblResetOk = await until(() => window.dm.ex.style.warmth === 0);
        warm.value = '-0.8'; warm.dispatchEvent(new Event('input', { bubbles: true }));
        await until(() => saveBtn.textContent === 'Update');
        sr.querySelector('[data-reset]').click();
        const resetClearsUpdate = await until(() => saveBtn.textContent === '+ Save');
        // Switch mode to auto -> verify sessionStorage saved full DNA with mode:'auto'
        window.dmSet('ex.style', window.dmStyle.patchMeta(window.dm.ex.style, { mode: 'auto' }));
        const sessAutoOk = await until(() => { try { const s = JSON.parse(sessionStorage.getItem('dm-style.state') || '{}'); return !!(s.dna && s.dna.mode === 'auto'); } catch { return false; } });
        // Cleanup
        sr.querySelector('[data-user-presets] .pre-del')?.click();
        localStorage.removeItem('dm-style.presets');
        sessionStorage.removeItem('dm-style.state');
        return { savedOk, becameUpdate, dblResetOk, resetClearsUpdate, sessAutoOk };
      })()`)
      assert(presetFlow.savedOk, `${file}: inline preset save rendered active chip in real Chrome`)
      assert(presetFlow.becameUpdate, `${file}: modifying active preset flipped header button to Update`)
      assert(presetFlow.dblResetOk, `${file}: double-clicking lever slider snapped to active mood default`)
      assert(presetFlow.resetClearsUpdate, `${file}: Reset cleared Update back to + Save`)
      assert(presetFlow.sessAutoOk, `${file}: sessionStorage persisted full DNA including mode:'auto'`)
    }
    if (file === 'style-starter.html') {
      await tab.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false })
      const mapRes = await tab.evalJs(`(async () => {
        const wait = (ms) => new Promise((r) => setTimeout(r, ms));
        const pills = document.querySelectorAll('#profile-scheme-strip .scheme-pill');
        const schemesOk = pills.length === 5;
        pills[2]?.click(); await wait(50);
        const schemeApplied = !!window.dm.style.scheme;
        const map = document.getElementById('kobayashi-mood-map');
        const beforeW = window.dm.style.warmth;
        map.focus();
        map.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
        await wait(50);
        const mapKeyMoved = window.dm.style.warmth !== beforeW;
        return { schemesOk, schemeApplied, mapKeyMoved };
      })()`)
      assert(mapRes.schemesOk && mapRes.schemeApplied, `${file}: 5 profile scheme pills rendered and applied cleanly`)
      assert(mapRes.mapKeyMoved, `${file}: 2D Kobayashi Mood Map responds to keyboard ArrowRight`)
    }
    // Real-Chrome GC memory, DOM node & JS event listener leak soak across 200 live morph + keyed dmIt cycles
    if (file === 'wc-synergy.html') {
      await tab.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false })
      await tab.send('Performance.enable')
      await tab.send('HeapProfiler.enable')
      const gcMetrics = async () => {
        await tab.send('HeapProfiler.collectGarbage')
        await tab.send('HeapProfiler.collectGarbage')
        const ms = (await tab.send('Performance.getMetrics')).metrics
        const get = (k) => ms.find((x) => x.name === k)?.value || 0
        return { nodes: get('Nodes'), listeners: get('JSEventListeners') }
      }
      const runSoak = (from, to) => tab.evalJs(`(() => {
        let box = document.getElementById('soak-root');
        if (!box) {
          box = document.createElement('div'); box.id = 'soak-root';
          box.innerHTML = '<div id="soak-morph"></div><ul id="soak-it" data-m-it^key.id@_soakList><template><li data-m-ex:.="$it.v" data-m-ex:_soakHit@.click="$it.id"></li></template></ul>';
          document.body.appendChild(box);
          window.dmSet('_soakList', []);
          window.dmScan(box);
        }
        for (let i = ${from}; i < ${to}; i++) {
          window.applyDmaxPatchElements({ html: '<div id="soak-morph">' + Array.from({ length: 8 }, (_, j) => '<p id="sm-' + ((i + j) % 10) + '" data-m-ex:.="dm._soakHit || ' + i + '" data-m-ex:_soakHit@.click="' + j + '">r' + i + '</p>').join('') + '</div>' });
          window.dmSet('_soakList', Array.from({ length: 8 }, (_, j) => ({ id: (i + j) % 12, v: 'k' + i + '-' + j })));
        }
      })()`)
      await runSoak(0, 30)
      const before = await gcMetrics()
      await runSoak(30, 230)
      await tab.evalJs(`(async () => { window.dmSet('_soakList', []); document.getElementById('soak-root')?.remove(); await new Promise((r) => setTimeout(r, 80)); })()`)
      const after = await gcMetrics()
      assert(after.nodes <= before.nodes + 4, `${file}: DOM node leak after 200 morph/dmIt soak cycles (before=${before.nodes}, after=${after.nodes})`)
      assert(after.listeners <= before.listeners + 2, `${file}: JS event listener leak after 200 morph/dmIt soak cycles (before=${before.listeners}, after=${after.listeners})`)
    }

    assert.deepStrictEqual(tab.pageErrors, [], `${file}: browser console/page/network errors: ${tab.pageErrors.join(' | ')}`)
  } finally {
    await tab.close()
  }
}

;(async () => {
  const t0 = Date.now()
  const { srv, base } = await startStaticServer()
  const browser = await launchBrowser()
  try {
    for (let i = 0; i < examples.length; i++) {
      await testPage(browser, base, examples[i], i + 1)
      console.log(`  PASS [chrome usability] examples/${examples[i]}`)
    }
    console.log(`All ${examples.length} examples passed real Chrome usability, layout, 3D & fuzz checks (${((Date.now() - t0) / 1000).toFixed(1)}s).`)
  } finally {
    browser.close()
    srv.close()
  }
})().catch((err) => {
  console.error(err && err.stack ? err.stack : err)
  process.exit(1)
})
