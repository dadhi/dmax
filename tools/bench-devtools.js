#!/usr/bin/env node
'use strict'

// Real headless-Chrome saturating benchmark for dm-tools.js (zero npm dependencies).
// Measures Blink/V8 main-thread CPU, frame times, LoAFs, layout/recalc counts, and heap
// on a 10,000-DOM-element dmax app receiving a 30 Hz SSE stream (dm-element + dm-signals).

const fs = require('fs')
const os = require('os')
const path = require('path')
const http = require('http')
const zlib = require('zlib')
const cp = require('child_process')

const ROOT = path.resolve(__dirname, '..')
const ARGS = new Map()
for (const arg of process.argv.slice(2)) {
  if (arg.startsWith('--')) {
    const [k, v = '1'] = arg.slice(2).split('=')
    ARGS.set(k, v)
  }
}

const TOOLS_FILE = path.resolve(ROOT, ARGS.get('tools') || 'dm-tools.js')
const SW_FILE = ARGS.get('sw') ? path.resolve(ROOT, ARGS.get('sw')) : null
const IFRAME_FILE = ARGS.get('iframe') ? path.resolve(ROOT, ARGS.get('iframe')) : null
const HZ = Math.max(5, Number(ARGS.get('hz') || 30))
const FRAMES = Math.max(30, Number(ARGS.get('frames') || 180)) // 180 frames @ 30 Hz = 6s burst
const CPU_RATE = Math.max(1, Number(ARGS.get('cpu') || 1))
const ONLY = ARGS.get('only') ? new Set(ARGS.get('only').split(',')) : null
const JSON_OUT = ARGS.has('json')
const LABEL = ARGS.get('label') || path.basename(TOOLS_FILE)

function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH
  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
      ]
    : ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'google-chrome', 'chromium']
  for (const c of candidates) {
    if ((c.includes(path.sep) || c.includes('/')) && fs.existsSync(c)) return c
  }
  throw new Error('Chrome/Edge not found. Set CHROME_PATH.')
}

function measureBytes(file) {
  if (!fs.existsSync(file)) return null
  const buf = fs.readFileSync(file)
  return {
    raw: buf.length,
    gz: zlib.gzipSync(buf, { level: 9 }).length,
    br: zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length
  }
}

// Build a deterministic ~10,000-element dmax application page
function buildStressHtml(opts) {
  const initSigs = { m: { tick: 0 } }
  for (let i = 0; i < 20; i++) initSigs.m['k' + i] = i * 10
  const sigSpans = []
  for (let i = 0; i < 200; i++) {
    const k = 'k' + (i % 20)
    sigSpans.push(`<span class="sig" data-m-ex:.="dm.m.${k} + ${i}">0</span>`)
  }
  const wcs = []
  for (let i = 0; i < 30; i++) {
    wcs.push(`<dm-kpi-chip id="wc-${i}" label="Node ${i}" val="${100 + i}" ok="true"></dm-kpi-chip>`)
  }
  const rows = []
  for (let r = 0; r < 250; r++) {
    const cols = []
    for (let c = 0; c < 10; c++) {
      const dmAttr = (r * 10 + c) % 3 === 0 ? ` data-m-ex:.title="'R${r}C${c}:' + dm.m.tick"` : ''
      cols.push(`<td id="c-${r}-${c}"${dmAttr}><span>${r * 10 + c}</span></td>`)
    }
    rows.push(`<tr id="row-${r}" data-m-v="v0-${r}"><th>R${r}</th>${cols.join('')}</tr>`)
  }
  // Extra realistic DOM bulk (~3,500 nested divs/spans) to reach ~10,000 elements
  const bulk = []
  for (let i = 0; i < 700; i++) {
    bulk.push(`<div class="card"><b>Item ${i}</b><span>status</span><i>ok</i><em>#${i}</em></div>`)
  }
  const toolsTag = opts.withTools ? `<script src="/dm-tools.js"></script>` : ''
  const swBoot = opts.withSw ? `<script>window.__dmtSwBoot = async () => {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) { location.reload(); return false; }
    return true;
  };</script>` : ''

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>dmax 10k DOM Stress Fixture</title>
<style>
  body { font: 12px/1.3 system-ui, sans-serif; margin: 12px; color: #111; background: #fff; }
  .sigs { display: flex; flex-wrap: wrap; gap: 4px; margin: 6px 0; }
  .sig { padding: 2px 4px; background: #f1f5f9; border-radius: 3px; }
  .wcs { display: flex; flex-wrap: wrap; gap: 4px; margin: 6px 0; }
  table { border-collapse: collapse; width: 100%; font-size: 11px; }
  td, th { border: 1px solid #e2e8f0; padding: 2px 4px; }
  .bulk { display: grid; grid-template-columns: repeat(7, 1fr); gap: 3px; margin-top: 8px; }
  .card { border: 1px solid #e2e8f0; padding: 2px 4px; font-size: 10px; }
</style>
</head>
<body>
<main id="app" data-m-si='${JSON.stringify(initSigs)}'>
  <header>
    <h1>dmax 10k-DOM / 30Hz SSE Stress App</h1>
    <div id="kpi-banner">Idle · tick 0</div>
    <button id="start-stream" type="button" data-m-get^sse@.click="/api/stream?frames=${FRAMES}&hz=${HZ}">Start Stream</button>
    <button id="ping-btn" type="button" data-m-post@.click="/api/ping">Ping</button>
  </header>
  <template data-m-wc="dm-kpi-chip" data-m-wc-props="label val:num ok:bool">
    <span style="padding:2px 5px;border:1px solid #cbd5e1;border-radius:4px;font-size:11px"><b data-m-ex:.="wc.label"></b> <i data-m-ex:.="wc.val"></i></span>
  </template>
  <section class="wcs">${wcs.join('')}</section>
  <section class="sigs">${sigSpans.join('')}</section>
  <table><tbody>${rows.join('')}</tbody></table>
  <section class="bulk">${bulk.join('')}</section>
</main>
${swBoot}
<script src="/dmax.js"></script>
<script>
  window.__bench = {
    elCount: document.querySelectorAll('*').length,
    morphDurs: [], sigDurs: [], rAFs: [], loafs: [], streamDone: false,
    _rafId: 0, _lastT: 0, _po: null,
    start() {
      this.morphDurs = []; this.sigDurs = []; this.rAFs = []; this.loafs = []; this.streamDone = false;
      const origEls = window.applyDmaxPatchElements, origSigs = window.applyDmaxPatchSigs;
      if (!this._hooked && typeof origEls === 'function') {
        this._hooked = true;
        window.applyDmaxPatchElements = function(...args) {
          const t0 = performance.now();
          const r = origEls.apply(this, args);
          window.__bench.morphDurs.push(performance.now() - t0);
          return r;
        };
        window.applyDmaxPatchSigs = function(...args) {
          const t0 = performance.now();
          const r = origSigs.apply(this, args);
          window.__bench.sigDurs.push(performance.now() - t0);
          return r;
        };
      }
      if ('PerformanceObserver' in window) {
        try {
          this._po = new PerformanceObserver((list) => {
            for (const e of list.getEntries()) this.loafs.push({ dur: e.duration, block: e.blockingDuration || 0 });
          });
          this._po.observe({ type: 'long-animation-frame', buffered: false });
        } catch (_) {}
      }
      this._lastT = performance.now();
      const step = (t) => {
        this.rAFs.push(t - this._lastT);
        this._lastT = t;
        this._rafId = requestAnimationFrame(step);
      };
      this._rafId = requestAnimationFrame(step);
    },
    stop() {
      if (this._rafId) cancelAnimationFrame(this._rafId);
      this._rafId = 0;
      try { this._po?.disconnect(); } catch (_) {}
      return {
        elCount: this.elCount,
        morphDurs: this.morphDurs,
        sigDurs: this.sigDurs,
        rAFs: this.rAFs,
        loafs: this.loafs
      };
    }
  };
</script>
${toolsTag}
</body>
</html>`
}

function buildSseFrame(seq) {
  if (seq % 2 === 1) {
    const m = { tick: seq }
    for (let i = 0; i < 20; i++) m['k' + i] = ((seq * 17 + i * 31) % 997)
    return `event: dm-signals\ndata: ${JSON.stringify({ m })}\n\n`
  }
  const baseRow = (seq * 3) % 240
  const chunks = [`<div id="kpi-banner">Tick #${seq} · active rows ${baseRow}..${baseRow + 5}</div>`]
  for (let off = 0; off < 6; off++) {
    const r = baseRow + off
    const cols = []
    for (let c = 0; c < 10; c++) {
      const dmAttr = (r * 10 + c) % 3 === 0 ? ` data-m-ex:.title="'R${r}C${c}:' + dm.m.tick"` : ''
      cols.push(`<td id="c-${r}-${c}"${dmAttr}><span>${seq * 100 + r * 10 + c}</span></td>`)
    }
    chunks.push(`<tr id="row-${r}" data-m-v="v${seq}-${r}"><th>R${r}</th>${cols.join('')}</tr>`)
  }
  return `event: dm-element\ndata: ${chunks.join('')}\n\n`
}

function startServer() {
  const dmaxJs = fs.readFileSync(path.join(ROOT, 'dmax.js'), 'utf8')
  const toolsJs = fs.existsSync(TOOLS_FILE) ? fs.readFileSync(TOOLS_FILE, 'utf8') : ''
  const swJs = SW_FILE && fs.existsSync(SW_FILE) ? fs.readFileSync(SW_FILE, 'utf8') : ''
  const iframeHtml = IFRAME_FILE && fs.existsSync(IFRAME_FILE) ? fs.readFileSync(IFRAME_FILE, 'utf8') : ''

  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1')
    if (u.pathname === '/dmax.js') {
      res.writeHead(200, { 'content-type': 'text/javascript;charset=utf-8', 'cache-control': 'no-store' })
      return res.end(dmaxJs)
    }
    if (u.pathname === '/dm-tools.js') {
      res.writeHead(200, { 'content-type': 'text/javascript;charset=utf-8', 'cache-control': 'no-store' })
      return res.end(toolsJs)
    }
    if (u.pathname === '/sw.js') {
      res.writeHead(200, { 'content-type': 'text/javascript;charset=utf-8', 'service-worker-allowed': '/', 'cache-control': 'no-store' })
      return res.end(swJs)
    }
    if (u.pathname === '/dmt-frame.html') {
      res.writeHead(200, { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store' })
      return res.end(iframeHtml)
    }
    if (u.pathname === '/stress.html') {
      const withTools = u.searchParams.get('tools') === '1'
      const withSw = u.searchParams.get('sw') === '1'
      res.writeHead(200, { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store' })
      return res.end(buildStressHtml({ withTools, withSw }))
    }
    if (u.pathname === '/api/stream') {
      const n = Math.max(10, Number(u.searchParams.get('frames') || FRAMES))
      const hz = Math.max(5, Number(u.searchParams.get('hz') || HZ))
      const stepMs = Math.max(10, Math.round(1000 / hz))
      res.writeHead(200, {
        'content-type': 'text/event-stream;charset=utf-8',
        'cache-control': 'no-cache',
        'connection': 'keep-alive'
      })
      let i = 0
      const iv = setInterval(() => {
        i++
        res.write(buildSseFrame(i))
        if (i >= n) {
          clearInterval(iv)
          res.write(`event: dm-element\ndata: <div id="kpi-banner" data-done="1">DONE ${i}</div>\n\n`)
          res.write(`event: dm-close\ndata: done\n\n`)
          res.end()
        }
      }, stepMs)
      req.on('close', () => clearInterval(iv))
      return
    }
    if (u.pathname === '/api/ping') {
      res.writeHead(200, { 'content-type': 'text/event-stream;charset=utf-8' })
      return res.end(`event: dm-element\ndata: <div id="kpi-banner">Pong</div>\n\n`)
    }
    res.writeHead(404); res.end('404')
  })

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }))
  })
}

async function launchBrowser() {
  const bin = findChrome()
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dmax-dmt-bench-'))
  const proc = cp.spawn(bin, [
    '--headless=new',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling',
    '--disable-ipc-flooding-protection',
    '--window-size=1440,900',
    '--remote-debugging-port=0',
    `--user-data-dir=${userDataDir}`,
    'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] })

  const wsUrl = await new Promise((resolve, reject) => {
    let stderr = ''
    const timer = setTimeout(() => reject(new Error(`Chrome startup timeout:\n${stderr}`)), 15000)
    proc.stderr.on('data', chunk => {
      stderr += chunk.toString('utf8')
      const m = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/)
      if (m) { clearTimeout(timer); resolve(m[1]) }
    })
    proc.once('exit', code => { clearTimeout(timer); reject(new Error(`Chrome exited (${code}):\n${stderr}`)) })
  })

  const port = new URL(wsUrl).port
  async function openTab(url) {
    const target = await new Promise((resolve, reject) => {
      const req = http.request(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' }, res => {
        let body = ''
        res.on('data', c => body += c)
        res.on('end', () => resolve(JSON.parse(body)))
      })
      req.on('error', reject); req.end()
    })
    const ws = new WebSocket(target.webSocketDebuggerUrl)
    await new Promise((resolve, reject) => {
      ws.addEventListener('open', resolve, { once: true })
      ws.addEventListener('error', reject, { once: true })
    })
    let nextId = 1
    const pending = new Map()
    ws.addEventListener('message', ev => {
      const msg = JSON.parse(String(ev.data))
      if (!msg.id) return
      const p = pending.get(msg.id)
      if (!p) return
      pending.delete(msg.id)
      if (msg.error) p.reject(new Error(msg.error.message))
      else p.resolve(msg.result)
    })
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = nextId++
      pending.set(id, { resolve, reject })
      ws.send(JSON.stringify({ id, method, params }))
    })
    const evalJs = async (expr) => {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ': ' + (r.exceptionDetails.exception?.description || ''))
      return r.result?.value
    }
    const close = async () => {
      try { ws.close() } catch {}
      await new Promise((resolve) => {
        const req = http.request(`http://127.0.0.1:${port}/json/close/${target.id}`, { method: 'GET' }, () => resolve())
        req.on('error', () => resolve()); req.end()
      })
    }
    return { send, evalJs, close }
  }
  const close = () => {
    try { proc.kill() } catch {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }) } catch {}
  }
  return { openTab, close }
}

const pct = (arr, p) => {
  if (!arr.length) return 0
  const s = arr.toSorted((a, b) => a - b)
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))]
}
const toMetricMap = (res) => Object.fromEntries((res.metrics || []).map((m) => [m.name, m.value]))

async function runScenario(browser, baseUrl, name) {
  const withTools = name !== 'baseline'
  const withSw = name === 'sw-iframe'
  const url = `${baseUrl}/stress.html?tools=${withTools && !withSw ? 1 : 0}&sw=${withSw ? 1 : 0}`
  const tab = await browser.openTab(url)
  try {
    await tab.send('Page.enable')
    await tab.send('Performance.enable')
    if (CPU_RATE > 1) await tab.send('Emulation.setCPUThrottlingRate', { rate: CPU_RATE })

    // Wait for page + dmax (+ dmTools if enabled) ready
    await tab.evalJs(`new Promise((res) => {
      const check = () => {
        if (document.readyState === 'complete' && typeof window.applyDmaxPatchElements === 'function'
            && (${withTools && !withSw ? '!!window.dmTools' : 'true'})) return res(true);
        setTimeout(check, 25);
      };
      check();
    })`)

    if (withSw) {
      const ready = await tab.evalJs(`window.__dmtSwBoot()`)
      if (!ready) {
        await new Promise((r) => setTimeout(r, 600))
        await tab.evalJs(`new Promise((res) => { const c = () => document.readyState === 'complete' && navigator.serviceWorker.controller ? res(true) : setTimeout(c, 30); c(); })`)
      }
      // Mount isolated dmax iframe connected to SW virtual /__dmt__/stream
      await tab.evalJs(`new Promise((res) => {
        const f = document.createElement('iframe');
        f.src = '/dmt-frame.html';
        f.style.cssText = 'position:fixed;right:14px;bottom:14px;width:368px;height:440px;border:1px solid #334155;border-radius:10px;z-index:99999;background:#0b1020';
        f.onload = () => setTimeout(() => res(true), 200);
        document.body.appendChild(f);
      })`)
    }

    if (name === 'open-2d') {
      await tab.evalJs(`window.dmTools.open(); new Promise(r => setTimeout(r, 150))`)
    } else if (name === 'active-3d') {
      await tab.evalJs(`window.dmTools.set3d(true); new Promise(r => setTimeout(r, 250))`)
    }

    // Settle before measuring
    await new Promise((r) => setTimeout(r, 200))
    const m0 = toMetricMap(await tab.send('Performance.getMetrics'))
    await tab.evalJs(`window.__bench.start(); document.getElementById('start-stream').click();`)

    // Mid-burst interaction for open-2d: toggle search/tab once
    if (name === 'open-2d') {
      await new Promise((r) => setTimeout(r, Math.round((FRAMES / HZ) * 450)))
      await tab.evalJs(`window.dmTools.setFilter({ query: 'row' })`)
    }

    // Wait for stream completion (with generous timeout)
    await tab.evalJs(`new Promise((res, rej) => {
      const t0 = performance.now();
      const poll = () => {
        if (document.getElementById('kpi-banner')?.dataset.done === '1') return setTimeout(() => res(true), 250);
        if (performance.now() - t0 > 45000) return rej(new Error('stream timeout'));
        setTimeout(poll, 50);
      };
      poll();
    })`)

    const m1 = toMetricMap(await tab.send('Performance.getMetrics'))
    const data = await tab.evalJs(`window.__bench.stop()`)
    const captured = await tab.evalJs(`(() => {
      if (window.dmTools) return window.dmTools.getState().events.length;
      const f = document.querySelector('iframe');
      if (f?.contentDocument) return Number(f.contentDocument.querySelector('b')?.textContent || 0);
      return 0;
    })()`)

    const rafs = data.rAFs.slice(2) // drop first 2 startup frames
    const loaf50 = data.loafs.filter((l) => l.dur >= 50)
    const maxLoaf = data.loafs.reduce((m, l) => Math.max(m, l.dur), 0)
    const totalLoafBlock = data.loafs.reduce((s, l) => s + l.block, 0)
    const medFrame = pct(rafs, 50)
    const p95Frame = pct(rafs, 95)

    return {
      scenario: name,
      captured,
      elCount: data.elCount,
      morphCount: data.morphDurs.length,
      sigCount: data.sigDurs.length,
      morphP50: +pct(data.morphDurs, 50).toFixed(2),
      morphP95: +pct(data.morphDurs, 95).toFixed(2),
      sigP50: +pct(data.sigDurs, 50).toFixed(2),
      sigP95: +pct(data.sigDurs, 95).toFixed(2),
      fpsMed: medFrame > 0 ? +(1000 / medFrame).toFixed(1) : 0,
      fpsP5: p95Frame > 0 ? +(1000 / p95Frame).toFixed(1) : 0,
      frameP50: +medFrame.toFixed(1),
      frameP95: +p95Frame.toFixed(1),
      loaf50Count: loaf50.length,
      maxLoafMs: +maxLoaf.toFixed(1),
      loafBlockMs: +totalLoafBlock.toFixed(1),
      scriptMs: +((m1.ScriptDuration - m0.ScriptDuration) * 1000).toFixed(0),
      layoutMs: +((m1.LayoutDuration - m0.LayoutDuration) * 1000).toFixed(0),
      recalcMs: +((m1.RecalcStyleDuration - m0.RecalcStyleDuration) * 1000).toFixed(0),
      taskMs: +((m1.TaskDuration - m0.TaskDuration) * 1000).toFixed(0),
      layouts: Math.round(m1.LayoutCount - m0.LayoutCount),
      recalcs: Math.round(m1.RecalcStyleCount - m0.RecalcStyleCount),
      heapDeltaMb: +((m1.JSHeapUsedSize - m0.JSHeapUsedSize) / (1024 * 1024)).toFixed(2),
      nodesEnd: Math.round(m1.Nodes || 0)
    }
  } finally {
    await tab.close()
  }
}

async function main() {
  const { server, port } = await startServer()
  const browser = await launchBrowser()
  const baseUrl = `http://127.0.0.1:${port}`
  const scenarios = (SW_FILE ? ['baseline', 'sw-iframe'] : ['baseline', 'closed', 'open-2d', 'active-3d'])
    .filter((s) => !ONLY || ONLY.has(s))
  const results = []
  try {
    for (const s of scenarios) {
      if (!JSON_OUT) process.stderr.write(`  running ${s}... `)
      const r = await runScenario(browser, baseUrl, s)
      if (!JSON_OUT) process.stderr.write(`done (morph p95=${r.morphP95}ms, JS=${r.scriptMs}ms, FPS=${r.fpsMed})\n`)
      results.push(r)
    }
  } finally {
    browser.close()
    server.close()
  }

  const out = {
    label: LABEL,
    cpu: CPU_RATE,
    hz: HZ,
    frames: FRAMES,
    bundle: measureBytes(TOOLS_FILE),
    results
  }
  if (JSON_OUT) {
    console.log(JSON.stringify(out, null, 2))
    return
  }
  console.log(`\n=== dm-tools Saturating Benchmark: ${LABEL} (10k DOM · ${FRAMES} SSE frames @ ${HZ} Hz · CPU ${CPU_RATE}x) ===`)
  if (out.bundle) console.log(`Bundle: ${(out.bundle.raw / 1024).toFixed(1)} KB raw · ${(out.bundle.gz / 1024).toFixed(1)} KB gz · ${(out.bundle.br / 1024).toFixed(1)} KB br`)
  console.table(results.map((r) => ({
    scenario: r.scenario,
    captured: r.captured,
    'FPS med/p5': `${r.fpsMed}/${r.fpsP5}`,
    'frame p95': `${r.frameP95}ms`,
    'LoAF>=50 (max)': `${r.loaf50Count} (${r.maxLoafMs}ms)`,
    'Task ms': r.taskMs,
    'JS ms': r.scriptMs,
    'Layout ms (#)': `${r.layoutMs} (${r.layouts})`,
    'Recalc ms (#)': `${r.recalcMs} (${r.recalcs})`,
    'Heap +MB': r.heapDeltaMb
  })))
}

main().catch((e) => { console.error(e); process.exit(1) })
