#!/usr/bin/env node
'use strict'

// Real headless-Chrome benchmark over loopback HTTP + SSE (zero npm dependencies).
// Measures deterministic bundle sizes (raw/gzip/brotli) and Blink/V8 end-to-end
// SSE patch + reactive signal latency (with Blink style/layout flush), using
// interleaved multi-round fresh tabs to cancel CPU boost/scheduling drift.

const fs = require('fs')
const os = require('os')
const path = require('path')
const http = require('http')
const zlib = require('zlib')
const cp = require('child_process')

const ROOT = path.resolve(__dirname, '..')
const DMAX_MIN = path.join(ROOT, 'dist', 'dmax.min.js')
const DMAX_SRC = path.join(ROOT, 'dmax.js')
const DATASTAR_FILE = path.join(ROOT, 'tools', 'vendor', 'datastar.js')
const FIXI_FILE = path.join(ROOT, 'tools', 'vendor', 'fixi.js')
const PAXI_FILE = path.join(ROOT, 'tools', 'vendor', 'paxi.js')
const SSEXI_FILE = path.join(ROOT, 'tools', 'vendor', 'ssexi.js')
const HTMX_FILE = path.join(ROOT, 'tools', 'vendor', 'htmx.min.js')
const IDIOMORPH_FILE = path.join(ROOT, 'tools', 'vendor', 'idiomorph-ext.min.js')
const HTMX_SSE_FILE = path.join(ROOT, 'tools', 'vendor', 'htmx-ext-sse.js')
const HTMX4_FILE = path.join(ROOT, 'tools', 'vendor', 'htmx4.min.js')
const HTMX4_SSE_FILE = path.join(ROOT, 'tools', 'vendor', 'htmx4-sse.min.js')
const ALPINE_FILE = path.join(ROOT, 'tools', 'vendor', 'alpine.min.js')
const MANIFEST_FILE = path.join(ROOT, 'tools', 'vendor', 'manifest.json')

const ARGS = new Map()
for (const arg of process.argv.slice(2)) {
  if (arg === '--json') ARGS.set('json', '1')
  else if (arg.startsWith('--')) {
    const [k, v = '1'] = arg.slice(2).split('=')
    ARGS.set(k, v)
  }
}

const ROUNDS = Math.max(1, Number(ARGS.get('rounds') || 3))
const WARMUP = Math.max(2, Number(ARGS.get('warmup') || 8))
const ITERS = Math.max(10, Number(ARGS.get('iters') || 30))
const CPU_RATE = Math.max(1, Number(ARGS.get('cpu') || 1))
const ONLY_FW = ARGS.get('fw') ? new Set(ARGS.get('fw').split(',')) : null
const ONLY_SC = ARGS.get('scenario') ? new Set(ARGS.get('scenario').split(',')) : null
const OUTPUT_JSON = ARGS.has('json')
const BOOT_COUNT = 1000

const FOCUS_ROW = 11
const FOCUS_COL = 17
const SIGNAL_FANOUT = 200
const USER_FORM = Object.freeze({
  inputValue: 'user typed 42',
  textareaValue: 'draft note',
  checkboxChecked: true,
  selectValue: 'b'
})

// ---- Deterministic dataset (32x32 grid + 100-row keyed feed + 200-binding signal fanout) ----

function makeRng(seed) {
  let state = seed >>> 0
  return () => ((state = (state * 1664525 + 1013904223) >>> 0) / 0x100000000)
}

function buildGrid(rows, cols, seed) {
  const rand = makeRng(seed)
  const cells = Array.from({ length: rows }, () => Array(cols).fill(null))
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
    cells[r][c] = rand() < 0.66 ? Math.floor(rand() * 100) : null
  return cells
}

function mutateGrid(cells, seed, changes) {
  const rand = makeRng(seed)
  const next = cells.map(row => row.slice())
  for (let i = 0; i < changes; i++) {
    const r = Math.floor(rand() * next.length)
    const c = Math.floor(rand() * next[0].length)
    next[r][c] = rand() < 0.12 ? null : Math.floor(rand() * 100)
  }
  return next
}

function gridSums(cells) {
  const rows = cells.length, cols = cells[0].length
  const rowSums = Array(rows).fill(0)
  const colSums = Array(cols).fill(0)
  let total = 0
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const v = cells[r][c] || 0
    rowSums[r] += v
    colSums[c] += v
    total += v
  }
  return { rowSums, colSums, total }
}

function renderGridHtml(cells, seq, variant, vMode = null, baseCells = null, prevCells = null) {
  const { rowSums, colSums, total } = gridSums(cells)
  const rows = cells.length, cols = cells[0].length
  const parts = []
  parts.push(`<div id="bench-app" data-seq="${seq}" class="bench-app">`)
  parts.push(`<form id="bench-form" class="bench-form">`)
  parts.push(`<input id="bench-input" name="note" type="text" value="server ${variant}" placeholder="${variant} hint">`)
  parts.push(`<textarea id="bench-textarea" name="memo" rows="${variant === 'small' ? 4 : 2}">server ${variant} note</textarea>`)
  parts.push(`<input id="bench-checkbox" name="flag" type="checkbox" class="bench-toggle ${variant}">`)
  parts.push(`<select id="bench-select" name="mode" class="bench-select ${variant}">`)
  parts.push(`<option value="a"${variant === 'base' ? ' selected' : ''}>Alpha ${variant}</option>`)
  parts.push(`<option value="b">Beta ${variant}</option>`)
  parts.push(`<option value="c"${variant === 'small' ? ' selected' : ''}>Gamma ${variant}</option>`)
  parts.push(`</select></form>`)
  parts.push(`<table id="bench-grid"><thead><tr><th>#</th>`)
  for (let c = 0; c < cols; c++) parts.push(`<th>C${c}</th>`)
  parts.push(`<th>Row</th></tr></thead><tbody>`)
  for (let r = 0; r < rows; r++) {
    const rev = !baseCells || cells[r].every((v, c) => v === baseCells[r][c]) ? 0 : 1
    const ver = vMode ? ` data-m-v="${r}-${rev}"` : ''
    if (vMode === 'stub' && prevCells && cells[r].every((v, c) => v === prevCells[r][c])) {
      parts.push(`<tr id="row-${r}"${ver}></tr>`)
      continue
    }
    parts.push(`<tr id="row-${r}"${ver}><th>R${r}</th>`)
    for (let c = 0; c < cols; c++) {
      const v = cells[r][c]
      parts.push(`<td id="cell-${r}-${c}" class="${v == null ? 'empty' : 'num'}">${v == null ? '' : v}</td>`)
    }
    parts.push(`<th id="row-sum-${r}" class="sum">${rowSums[r]}</th></tr>`)
  }
  parts.push(`</tbody><tfoot><tr><th>Col</th>`)
  for (let c = 0; c < cols; c++) parts.push(`<th id="col-sum-${c}" class="sum">${colSums[c]}</th>`)
  parts.push(`<th id="grand-total" class="sum">${total}</th></tr></tfoot></table></div>`)
  return {
    html: parts.join(''),
    expect: {
      seq: String(seq),
      cell: cells[FOCUS_ROW][FOCUS_COL] == null ? '' : String(cells[FOCUS_ROW][FOCUS_COL]),
      rowSum: String(rowSums[FOCUS_ROW]),
      colSum: String(colSums[FOCUS_COL]),
      total: String(total)
    }
  }
}

function renderPointedParts(cells, seq) {
  const { rowSums, colSums, total } = gridSums(cells)
  const v = cells[FOCUS_ROW][FOCUS_COL]
  const cellText = v == null ? '' : String(v)
  const frags = [
    { id: `cell-${FOCUS_ROW}-${FOCUS_COL}`, html: `<td id="cell-${FOCUS_ROW}-${FOCUS_COL}" data-seq="${seq}" class="${v == null ? 'empty' : 'num'}">${cellText}</td>` },
    { id: `row-sum-${FOCUS_ROW}`, html: `<th id="row-sum-${FOCUS_ROW}" class="sum">${rowSums[FOCUS_ROW]}</th>` },
    { id: `col-sum-${FOCUS_COL}`, html: `<th id="col-sum-${FOCUS_COL}" class="sum">${colSums[FOCUS_COL]}</th>` },
    { id: 'grand-total', html: `<th id="grand-total" data-seq="${seq}" class="sum">${total}</th>` }
  ]
  return {
    frags,
    expect: {
      seq: String(seq),
      cell: cellText,
      rowSum: String(rowSums[FOCUS_ROW]),
      colSum: String(colSums[FOCUS_COL]),
      total: String(total)
    }
  }
}

function renderFeedTbody(startId, count, seq, filterEven = false) {
  const parts = [`<tbody id="feed-body" data-seq="${seq}">`]
  const ids = []
  for (let i = 0; i < count; i++) {
    const id = startId - i
    if (filterEven && (id & 1)) continue
    ids.push(id)
    parts.push(`<tr id="feed-row-${id}"><td class="id">#${id}</td><td class="label">Event ${id}</td><td class="val">${(id * 37) % 1000}</td></tr>`)
  }
  parts.push(`</tbody>`)
  return {
    html: parts.join(''),
    expect: {
      seq: String(seq),
      firstId: `feed-row-${ids[0]}`,
      lastId: `feed-row-${ids[ids.length - 1]}`,
      rows: ids.length
    }
  }
}

function renderSignalsApp(fw) {
  if (fw === 'dmax') {
    const items = []
    for (let i = 0; i < SIGNAL_FANOUT; i++) items.push(`<span id="sig-${i}" class="sig-cell" data-m-ex:.@n="val + ${i}"></span>`)
    return `<div id="bench-app" data-m-si='{"n":0}'><button id="sig-bump" data-m-ex:n^inc@.click>+1</button><div class="sig-grid">${items.join('')}</div></div>`
  }
  if (fw === 'datastar') {
    const items = []
    for (let i = 0; i < SIGNAL_FANOUT; i++) items.push(`<span id="sig-${i}" class="sig-cell" data-text="$n + ${i}"></span>`)
    return `<div id="bench-app" data-signals="{n: 0}"><button id="sig-bump" data-on:click="$n++">+1</button><div class="sig-grid">${items.join('')}</div></div>`
  }
  if (fw === 'alpine') {
    const items = []
    for (let i = 0; i < SIGNAL_FANOUT; i++) items.push(`<span id="sig-${i}" class="sig-cell" x-text="n + ${i}"></span>`)
    return `<div id="bench-app" x-data="{ n: 0 }"><button id="sig-bump" @click="n++">+1</button><div class="sig-grid">${items.join('')}</div></div>`
  }
  return ''
}

function renderBootApp(fw) {
  // 1,000 bound elements (500 text + 250 class/show + 250 click) + 500 static nodes
  const parts = []
  for (let i = 0; i < 500; i++) parts.push(`<i class="st">s${i}</i>`)
  if (fw === 'dmax') {
    for (let i = 0; i < 500; i++) parts.push(`<span id="b-t-${i}" data-m-ex:.@n="val + ${i}"></span>`)
    for (let i = 0; i < 250; i++) parts.push(`<div data-m-cl+on@flag="val">r${i}</div>`)
    for (let i = 0; i < 250; i++) parts.push(`<button type="button" data-m-ex:n^inc@.click>b${i}</button>`)
    return `<div id="bench-app" data-m-si='{"n":1,"flag":true}'>${parts.join('')}</div>`
  }
  if (fw === 'datastar') {
    for (let i = 0; i < 500; i++) parts.push(`<span id="b-t-${i}" data-text="$n + ${i}"></span>`)
    for (let i = 0; i < 250; i++) parts.push(`<div data-class:on="$flag">r${i}</div>`)
    for (let i = 0; i < 250; i++) parts.push(`<button type="button" data-on:click="$n++">b${i}</button>`)
    return `<div id="bench-app" data-signals="{n: 1, flag: true}">${parts.join('')}</div>`
  }
  if (fw === 'alpine') {
    for (let i = 0; i < 500; i++) parts.push(`<span id="b-t-${i}" x-text="n + ${i}"></span>`)
    for (let i = 0; i < 250; i++) parts.push(`<div :class="{ on: flag }">r${i}</div>`)
    for (let i = 0; i < 250; i++) parts.push(`<button type="button" @click="n++">b${i}</button>`)
    return `<div id="bench-app" x-data="{ n: 1, flag: true }">${parts.join('')}</div>`
  }
  return ''
}

// ---- Bundle size measurement ----

function measureBytes(buf) {
  return {
    raw: buf.length,
    gz: zlib.gzipSync(buf, { level: 9 }).length,
    br: zlib.brotliCompressSync(buf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }).length
  }
}

function readBundleSizes() {
  const manifest = fs.existsSync(MANIFEST_FILE) ? JSON.parse(fs.readFileSync(MANIFEST_FILE, 'utf8')) : {}
  const fixiStack = Buffer.concat([FIXI_FILE, PAXI_FILE, SSEXI_FILE].map(f => fs.readFileSync(f)))
  const bundles = [
    { name: 'dmax (minified)', file: 'dist/dmax.min.js', ...measureBytes(fs.readFileSync(DMAX_MIN)) },
    { name: 'dmax (source)', file: 'dmax.js', ...measureBytes(fs.readFileSync(DMAX_SRC)) },
    { name: `Datastar ${manifest.datastar?.version || ''}`.trim(), file: 'tools/vendor/datastar.js', ...measureBytes(fs.readFileSync(DATASTAR_FILE)) },
    { name: 'fixi + paxi + ssexi', file: 'tools/vendor/{fixi,paxi,ssexi}.js', ...measureBytes(fixiStack) }
  ]
  if (fs.existsSync(HTMX_FILE) && fs.existsSync(IDIOMORPH_FILE) && fs.existsSync(HTMX_SSE_FILE)) {
    const htmxStack = Buffer.concat([HTMX_FILE, IDIOMORPH_FILE, HTMX_SSE_FILE].map(f => fs.readFileSync(f)))
    bundles.push({ name: `htmx ${manifest.htmx?.version || '2'} + idio + sse`, file: 'tools/vendor/{htmx,idiomorph,sse}.js', ...measureBytes(htmxStack) })
  }
  if (fs.existsSync(HTMX4_FILE) && fs.existsSync(HTMX4_SSE_FILE)) {
    const htmx4Stack = Buffer.concat([HTMX4_FILE, HTMX4_SSE_FILE].map(f => fs.readFileSync(f)))
    bundles.push({ name: `htmx ${manifest.htmx4?.version || '4'} + hx-sse`, file: 'tools/vendor/{htmx4,htmx4-sse}.min.js', ...measureBytes(htmx4Stack) })
  }
  if (fs.existsSync(ALPINE_FILE)) {
    bundles.push({ name: `Alpine ${manifest.alpine?.version || ''}`.trim(), file: 'tools/vendor/alpine.min.js', ...measureBytes(fs.readFileSync(ALPINE_FILE)) })
  }
  return {
    versions: {
      datastar: manifest.datastar?.version || 'unknown',
      fixi: manifest.fixi?.version || 'unknown',
      paxi: manifest.paxi?.version || 'unknown',
      ssexi: manifest.ssexi?.version || 'unknown',
      htmx: manifest.htmx?.version || 'unknown',
      htmx4: manifest.htmx4?.version || 'unknown',
      idiomorph: manifest.idiomorph?.version || 'unknown',
      alpine: manifest.alpine?.version || 'unknown'
    },
    bundles
  }
}

// ---- Browser discovery & minimal CDP client (native WebSocket) ----

function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH
  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe'
      ]
    : process.platform === 'darwin'
      ? ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium']
      : ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser']
  for (const c of candidates) {
    if (c.includes(path.sep) || c.includes('/')) {
      if (fs.existsSync(c)) return c
    } else {
      try {
        const found = cp.execFileSync('which', [c], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim()
        if (found) return found
      } catch {}
    }
  }
  throw new Error('Could not find Chrome/Chromium/Edge. Set CHROME_PATH=/path/to/chrome.')
}

async function launchBrowser() {
  const bin = findChrome()
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dmax-bench-chrome-'))
  const proc = cp.spawn(bin, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--disable-background-networking',
    '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling',
    '--disable-ipc-flooding-protection',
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
  const versionInfo = await new Promise((resolve, reject) => {
    http.get(`http://127.0.0.1:${port}/json/version`, res => {
      let body = ''
      res.on('data', c => body += c)
      res.on('end', () => resolve(JSON.parse(body)))
    }).on('error', reject)
  })

  async function openTab(url) {
    const target = await new Promise((resolve, reject) => {
      const req = http.request(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' }, res => {
        let body = ''
        res.on('data', c => body += c)
        res.on('end', () => resolve(JSON.parse(body)))
      })
      req.on('error', reject)
      req.end()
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
      if (msg.error) p.reject(new Error(`${msg.error.message}`))
      else p.resolve(msg.result)
    })
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = nextId++
      pending.set(id, { resolve, reject })
      ws.send(JSON.stringify({ id, method, params }))
    })
    const evalJs = async (expression) => {
      const res = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (res.exceptionDetails) {
        const text = res.exceptionDetails.exception?.description || res.exceptionDetails.text || 'JS exception'
        throw new Error(text)
      }
      return res.result?.value
    }
    const close = async () => {
      try { ws.close() } catch {}
      await new Promise(resolve => {
        http.get(`http://127.0.0.1:${port}/json/close/${target.id}`, res => { res.resume(); res.on('end', resolve) }).on('error', resolve)
      })
    }
    return { send, evalJs, close }
  }

  const closeBrowser = async () => {
    try { proc.kill() } catch {}
    await new Promise(r => setTimeout(r, 150))
    try { fs.rmSync(userDataDir, { recursive: true, force: true }) } catch {}
  }

  return { version: versionInfo.Browser || 'Chrome', openTab, close: closeBrowser }
}

// ---- Loopback HTTP + SSE benchmark server ----

function formatSseFrame(fw, kind, payload) {
  if (fw === 'dmax') {
    if (kind === 'pointed') return `event: dm-element\ndata: ${payload.frags.map(f => f.html).join('')}\n\n`
    return `event: dm-element\ndata: ${payload.html}\n\n`
  }
  if (fw === 'datastar') {
    if (kind === 'pointed') return `event: datastar-patch-elements\n${payload.frags.map(f => `data: elements ${f.html}`).join('\n')}\n\n`
    return `event: datastar-patch-elements\ndata: elements ${payload.html}\n\n`
  }
  if (fw === 'fixi') {
    if (kind === 'pointed') return payload.frags.map(f => `event: ${JSON.stringify({ target: `#${f.id}` })}\ndata: ${f.html}\n\n`).join('')
    if (kind === 'feed') return `event: ${JSON.stringify({ target: '#feed-body' })}\ndata: ${payload.html}\n\n`
    return `event: ${JSON.stringify({ target: '#bench-app' })}\ndata: ${payload.html}\n\n`
  }
  if (fw === 'htmx') {
    if (kind === 'pointed') {
      const oob = payload.frags.map(f => `<template>${f.html.replace(/^<(\w+)/, '<$1 hx-swap-oob="outerHTML"')}</template>`).join('')
      return `event: patch\ndata: ${oob}\n\n`
    }
    return `event: patch\ndata: ${payload.html}\n\n`
  }
  if (fw === 'htmx4') {
    if (kind === 'pointed') {
      const oob = payload.frags.map(f => `<hx-partial hx-target="#${f.id}" hx-swap="outerMorph">${f.html}</hx-partial>`).join('')
      return `data: ${oob}\n\n`
    }
    return `data: ${payload.html}\n\n`
  }
  throw new Error(`Unknown framework: ${fw}`)
}

function renderBenchPage(fw, mode, initialHtml, streamId, kind = 'grid') {
  const usesSse = mode !== 'signals' && mode !== 'boot'
  const isBoot = mode === 'boot'
  const commonHead = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<title>dmax bench: ${fw} (${mode})</title>
<style>
  body { font: 12px/1.3 system-ui, sans-serif; margin: 8px; }
  table { border-collapse: collapse; }
  td, th { border: 1px solid #ddd; padding: 2px 4px; text-align: right; }
  .sum { font-weight: 600; background: #f6f6f6; }
  .bench-form { display: flex; gap: 8px; margin-bottom: 8px; }
  .sig-grid { display: grid; grid-template-columns: repeat(20, 44px); gap: 2px; margin-top: 6px; }
  .sig-cell { border: 1px solid #ddd; padding: 2px; text-align: right; }
  .on { color: #059669; }
</style>
<script>
(() => {
  window.__benchErrors = [];
  window.__bootLoafs = [];
  window.__tBootStart = performance.now();
  try {
    new PerformanceObserver(l => { for (const e of l.getEntries()) window.__bootLoafs.push(e.duration); }).observe({ type: 'long-animation-frame', buffered: true });
  } catch {}
  window.addEventListener('error', e => window.__benchErrors.push(String(e.message || e.error)));
  window.addEventListener('unhandledrejection', e => window.__benchErrors.push(String(e.reason)));
  window.__tRecv = 0;
  window.__frameArmed = false;
  const proto = ReadableStreamDefaultReader.prototype;
  const origRead = proto.read;
  proto.read = function(...args) {
    return origRead.apply(this, args).then(res => {
      if (!res.done && res.value && res.value.byteLength && window.__frameArmed) {
        window.__tRecv = performance.now();
        window.__frameArmed = false;
      }
      return res;
    });
  };
  if (typeof EventSource !== 'undefined') {
    const esAdd = EventSource.prototype.addEventListener;
    EventSource.prototype.addEventListener = function(type, listener, opts) {
      if (typeof listener === 'function' && type !== 'open' && type !== 'error') {
        const wrapped = function(ev) {
          if (window.__frameArmed) {
            window.__tRecv = performance.now();
            window.__frameArmed = false;
          }
          return listener.call(this, ev);
        };
        return esAdd.call(this, type, wrapped, opts);
      }
      return esAdd.call(this, type, listener, opts);
    };
  }
  window.__seedForm = () => {
    const inp = document.getElementById('bench-input');
    if (!inp) return;
    inp.value = ${JSON.stringify(USER_FORM.inputValue)};
    document.getElementById('bench-textarea').value = ${JSON.stringify(USER_FORM.textareaValue)};
    document.getElementById('bench-checkbox').checked = ${JSON.stringify(USER_FORM.checkboxChecked)};
    document.getElementById('bench-select').value = ${JSON.stringify(USER_FORM.selectValue)};
  };
  window.__readForm = () => {
    const inp = document.getElementById('bench-input');
    if (!inp) return null;
    // true where the control shows what the server's latest markup states (a drop-down with no selected attribute shows its first option)
    const ta = document.getElementById('bench-textarea'), cb = document.getElementById('bench-checkbox'), sel = document.getElementById('bench-select');
    return {
      input: inp.value === inp.defaultValue,
      textarea: ta.value === ta.defaultValue,
      checkbox: cb.checked === cb.defaultChecked,
      select: sel.selectedIndex === Math.max(0, [...sel.options].findLastIndex((o) => o.defaultSelected))
    };
  };
  window.__armSeq = (selector, expectedSeq, kind) => {
    const host = document.getElementById('bench-host');
    window.__tRecv = 0;
    window.__frameArmed = true;
    window.__armedPromise = new Promise((resolve, reject) => {
      const timer = setTimeout(() => { obs.disconnect(); reject(new Error('Timeout waiting for seq ' + expectedSeq + ' on ' + selector)); }, 10000);
      const check = () => {
        const target = document.querySelector(selector);
        if (!target || target.getAttribute('data-seq') !== String(expectedSeq)) return false;
        if (kind === 'pointed') {
          const gt = document.getElementById('grand-total');
          if (!gt || gt.getAttribute('data-seq') !== String(expectedSeq)) return false;
        }
        const tDom = performance.now();
        void host.getBoundingClientRect().height;
        const tLayout = performance.now();
        obs.disconnect();
        clearTimeout(timer);
        if (!window.__tRecv) { reject(new Error('Missing SSE __tRecv timestamp for ' + selector)); return true; }
        const t0 = window.__tRecv;
        const snap = kind === 'feed'
          ? {
              firstId: document.querySelector('#feed-body > tr:first-child')?.id || '',
              lastId: document.querySelector('#feed-body > tr:last-child')?.id || '',
              rows: document.querySelectorAll('#feed-body > tr').length
            }
          : {
              cell: document.getElementById('cell-${FOCUS_ROW}-${FOCUS_COL}')?.textContent || '',
              rowSum: document.getElementById('row-sum-${FOCUS_ROW}')?.textContent || '',
              colSum: document.getElementById('col-sum-${FOCUS_COL}')?.textContent || '',
              total: document.getElementById('grand-total')?.textContent || ''
            };
        requestAnimationFrame(() => resolve({
          domMs: Math.max(0, tDom - t0),
          totalMs: Math.max(0, tLayout - t0),
          snap
        }));
        return true;
      };
      const obs = new MutationObserver(() => { check(); });
      obs.observe(host, { subtree: true, childList: true, attributes: true, characterData: true });
    });
    return true;
  };
  window.__waitArmed = () => window.__armedPromise;
  window.__stepSignal = (expectedN) => new Promise((resolve, reject) => {
    const host = document.getElementById('bench-host');
    const first = document.getElementById('sig-0');
    const last = document.getElementById('sig-${SIGNAL_FANOUT - 1}');
    const expectFirst = String(expectedN);
    const expectLast = String(expectedN + ${SIGNAL_FANOUT - 1});
    let t0 = 0;
    const timer = setTimeout(() => { obs.disconnect(); reject(new Error('Timeout waiting for signal n=' + expectedN)); }, 10000);
    const finish = () => {
      if (first.textContent !== expectFirst || last.textContent !== expectLast) return false;
      const tDom = performance.now();
      void host.getBoundingClientRect().height;
      const tLayout = performance.now();
      obs.disconnect();
      clearTimeout(timer);
      requestAnimationFrame(() => resolve({
        domMs: Math.max(0, tDom - t0),
        totalMs: Math.max(0, tLayout - t0),
        snap: { first: first.textContent, last: last.textContent }
      }));
      return true;
    };
    const obs = new MutationObserver(() => { finish(); });
    obs.observe(host, { subtree: true, childList: true, characterData: true });
    t0 = performance.now();
    document.getElementById('sig-bump').click();
    finish();
  });
})();
</script>`

  let fwHead = ''
  let trigger = ''
  const targetSel = mode === 'feed' ? '#feed-body' : '#bench-app'
  if (fw === 'dmax') {
    fwHead = isBoot ? `<script defer src="/lib/dmax.min.js"></script>` : `<script src="/lib/dmax.min.js"></script>`
    if (usesSse) trigger = `<div id="sse-hook" data-m-get^sse^open-hidden@_init="/sse/${streamId}"></div>`
  } else if (fw === 'datastar') {
    fwHead = `<script type="module" src="/lib/datastar.js"></script>`
    if (usesSse) trigger = `<div id="sse-hook" data-init="@get('/sse/${streamId}', {openWhenHidden: true})"></div>`
  } else if (fw === 'alpine') {
    fwHead = `<script defer src="/lib/alpine.min.js"></script>`
  } else if (fw === 'htmx') {
    fwHead = `<script src="/lib/htmx.min.js"></script><script src="/lib/idiomorph-ext.min.js"></script><script src="/lib/htmx-ext-sse.js"></script>`
    if (usesSse) {
      trigger = kind === 'pointed'
        ? `<div id="sse-hook" hx-ext="sse,morph" sse-connect="/sse/${streamId}" sse-swap="patch" hx-swap="none"></div>`
        : `<div id="sse-hook" hx-ext="sse,morph" sse-connect="/sse/${streamId}" sse-swap="patch" hx-target="${targetSel}" hx-swap="morph:outerHTML"></div>`
    }
  } else if (fw === 'htmx4') {
    fwHead = `<script src="/lib/htmx4.min.js"></script><script src="/lib/htmx4-sse.min.js"></script><script>htmx.config.sse = { pauseOnBackground: false };</script>`
    if (usesSse) {
      trigger = kind === 'pointed'
        ? `<div id="sse-hook" hx-sse:connect="/sse/${streamId}" hx-swap="none"></div>`
        : `<div id="sse-hook" hx-sse:connect="/sse/${streamId}" hx-target="${targetSel}" hx-swap="outerMorph"></div>`
    }
  } else if (fw === 'fixi') {
    fwHead = `<script src="/lib/fixi.js"></script><script src="/lib/paxi.js"></script><script src="/lib/ssexi.js"></script>
<script>
document.addEventListener('fx:config', e => {
  e.detail.cfg.sseSwap = (t, html) => window.morph(t, html);
});
window.addEventListener('load', () => {
  const hook = document.getElementById('sse-hook');
  if (hook) hook.dispatchEvent(new Event('bench-start'));
});
</script>`
    if (usesSse) trigger = `<div id="sse-hook" fx-action="/sse/${streamId}" fx-method="GET" fx-trigger="bench-start" fx-target="${targetSel}" fx-swap="morph"></div>`
  }

  return `${commonHead}
${fwHead}
</head>
<body>
${trigger}
<div id="bench-host">${initialHtml}</div>
</body>
</html>`
}

function startServer(initialPages) {
  const streams = new Map()
  const waiters = new Map()
  const libs = {
    '/lib/dmax.min.js': fs.readFileSync(DMAX_MIN),
    '/lib/datastar.js': fs.readFileSync(DATASTAR_FILE),
    '/lib/fixi.js': fs.readFileSync(FIXI_FILE),
    '/lib/paxi.js': fs.readFileSync(PAXI_FILE),
    '/lib/ssexi.js': fs.readFileSync(SSEXI_FILE)
  }
  if (fs.existsSync(HTMX_FILE)) libs['/lib/htmx.min.js'] = fs.readFileSync(HTMX_FILE)
  if (fs.existsSync(IDIOMORPH_FILE)) libs['/lib/idiomorph-ext.min.js'] = fs.readFileSync(IDIOMORPH_FILE)
  if (fs.existsSync(HTMX_SSE_FILE)) libs['/lib/htmx-ext-sse.js'] = fs.readFileSync(HTMX_SSE_FILE)
  if (fs.existsSync(HTMX4_FILE)) libs['/lib/htmx4.min.js'] = fs.readFileSync(HTMX4_FILE)
  if (fs.existsSync(HTMX4_SSE_FILE)) libs['/lib/htmx4-sse.min.js'] = fs.readFileSync(HTMX4_SSE_FILE)
  if (fs.existsSync(ALPINE_FILE)) libs['/lib/alpine.min.js'] = fs.readFileSync(ALPINE_FILE)

  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1')
    if (libs[url.pathname]) {
      res.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(libs[url.pathname])
      return
    }
    const pageMatch = url.pathname.match(/^\/page\/([a-z0-9]+)\/([a-z0-9-]+)\/([a-z0-9-]+)$/)
    if (pageMatch) {
      const [, fw, mode, streamId] = pageMatch
      const kind = url.searchParams.get('kind') || 'grid'
      const html = mode === 'signals' ? renderSignalsApp(fw) : mode === 'boot' ? renderBootApp(fw) : initialPages[mode]
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(renderBenchPage(fw, mode, html, streamId, kind))
      return
    }
    const sseMatch = url.pathname.match(/^\/sse\/([a-z0-9-]+)$/)
    if (sseMatch) {
      const key = sseMatch[1]
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive'
      })
      res.write(': connected\n\n')
      streams.set(key, res)
      const w = waiters.get(key)
      if (w) { waiters.delete(key); w(res) }
      req.on('close', () => { if (streams.get(key) === res) streams.delete(key) })
      return
    }
    res.writeHead(404)
    res.end('not found')
  })

  return new Promise(resolve => {
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address()
      const waitStream = (key) => new Promise((resFn, rejFn) => {
        if (streams.has(key)) return resFn(streams.get(key))
        const t = setTimeout(() => { waiters.delete(key); rejFn(new Error(`SSE stream timeout: ${key}`)) }, 10000)
        waiters.set(key, s => { clearTimeout(t); resFn(s) })
      })
      const closeAll = () => new Promise(done => {
        for (const s of streams.values()) { try { s.end() } catch {} }
        streams.clear()
        server.close(() => done())
      })
      resolve({ port, waitStream, closeAll })
    })
  })
}

// ---- Stats helpers ----

function percentile(sorted, p) {
  if (!sorted.length) return 0
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))
  return sorted[idx]
}

function summarize(samples) {
  const dom = samples.map(s => s.domMs).sort((a, b) => a - b)
  const tot = samples.map(s => s.totalMs).sort((a, b) => a - b)
  return {
    n: samples.length,
    domP50: percentile(dom, 50),
    domP95: percentile(dom, 95),
    p50: percentile(tot, 50),
    p95: percentile(tot, 95),
    min: tot[0],
    max: tot[tot.length - 1]
  }
}

function assertSnap(actual, expected, label) {
  for (const [k, v] of Object.entries(expected)) {
    if (k === 'seq') continue
    if (actual[k] !== v) {
      throw new Error(`${label} mismatch on ${k}: expected ${JSON.stringify(v)}, got ${JSON.stringify(actual[k])}`)
    }
  }
}

function checkFormParity(actual) {
  if (!actual) return 'n/a'
  // the server owns form state: an unfocused control the user edited must show the server's markup after the morph
  const stale = Object.keys(actual).filter((k) => !actual[k])
  return stale.length ? `${4 - stale.length}/4 (kept user: ${stale.join(',')})` : '4/4 ok'
}

// ---- Main runner ----

let streamSeq = 1

async function runOneRound(browser, server, fw, scenario) {
  const streamId = `s${streamSeq++}`
  const isSignals = scenario.kind === 'signals'
  const isBoot = scenario.kind === 'boot'
  const streamPromise = (isSignals || isBoot) ? null : server.waitStream(streamId)
  const pageUrl = `http://127.0.0.1:${server.port}/page/${fw}/${scenario.mode}/${streamId}?kind=${scenario.kind}`
  const tab = isBoot ? await browser.openTab('about:blank') : await browser.openTab(pageUrl)
  try {
    await tab.send('Page.enable')
    await tab.send('Runtime.enable')
    if (CPU_RATE > 1) await tab.send('Emulation.setCPUThrottlingRate', { rate: CPU_RATE })

    const samples = []
    if (isBoot) {
      await tab.send('Network.enable')
      await tab.send('Network.setCacheDisabled', { cacheDisabled: true })
      await tab.send('Performance.enable')
      const m0 = (await tab.send('Performance.getMetrics')).metrics
      const script0 = (m0.find(x => x.name === 'ScriptDuration')?.value || 0) * 1000
      await tab.send('Page.navigate', { url: pageUrl })
      const res = await tab.evalJs(`new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('Cold boot timeout for ${fw}')), 15000);
        const poll = () => {
          const first = document.getElementById('b-t-0'), last = document.getElementById('b-t-499');
          if (first && last && first.textContent === '1' && last.textContent === '500') {
            const tDom = performance.now();
            void document.getElementById('bench-host').getBoundingClientRect().height;
            const tLayout = performance.now();
            clearTimeout(t);
            const loafs = (window.__bootLoafs || []).filter(d => d >= 50);
            requestAnimationFrame(() => resolve({
              domMs: Math.max(0, tDom - window.__tBootStart),
              totalMs: Math.max(0, tLayout - window.__tBootStart),
              loafs: loafs.length,
              maxLoaf: loafs.length ? Math.max(...loafs) : 0
            }));
          } else setTimeout(poll, 4);
        };
        poll();
      })`)
      const m1 = (await tab.send('Performance.getMetrics')).metrics
      const scriptMs = Math.max(0, (m1.find(x => x.name === 'ScriptDuration')?.value || 0) * 1000 - script0)
      const pageErrors = await tab.evalJs('window.__benchErrors')
      if (pageErrors && pageErrors.length) throw new Error(`${fw}/${scenario.name} page errors: ${pageErrors.join(' | ')}`)
      samples.push({ domMs: scriptMs, totalMs: res.totalMs })
      return { samples, formState: `LoAFs:${res.loafs}${res.maxLoaf ? `(${Math.round(res.maxLoaf)}ms)` : ''}` }
    }

    if (isSignals) {
      // Wait for initial signal render (sig-0 === '0') so module/runtime is initialized.
      await tab.evalJs(`new Promise((resolve, reject) => {
        const t = setTimeout(() => reject(new Error('Signals init timeout')), 10000);
        const poll = () => {
          if (document.getElementById('sig-0')?.textContent === '0' && document.getElementById('sig-${SIGNAL_FANOUT - 1}')?.textContent === '${SIGNAL_FANOUT - 1}') {
            clearTimeout(t);
            requestAnimationFrame(() => requestAnimationFrame(resolve));
          } else setTimeout(poll, 10);
        };
        poll();
      })`)
      const totalSteps = WARMUP + ITERS
      for (let i = 0; i < totalSteps; i++) {
        const expectedN = i + 1
        const res = await tab.evalJs(`window.__stepSignal(${expectedN})`)
        if (res.snap.first !== String(expectedN) || res.snap.last !== String(expectedN + SIGNAL_FANOUT - 1)) {
          throw new Error(`${fw}/${scenario.name}#${i} mismatch: ${JSON.stringify(res.snap)}`)
        }
        if (i >= WARMUP) samples.push(res)
      }
      const pageErrors = await tab.evalJs('window.__benchErrors')
      if (pageErrors && pageErrors.length) throw new Error(`${fw}/${scenario.name} page errors: ${pageErrors.join(' | ')}`)
      return { samples, formState: 'n/a' }
    }

    const sseRes = await streamPromise
    await tab.evalJs('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
    if (scenario.checkForm) await tab.evalJs('window.__seedForm()')

    let seq = 1
    const totalSteps = WARMUP + ITERS
    for (let i = 0; i < totalSteps; i++) {
      const payload = scenario.stepPayload(i, seq)
      const frame = formatSseFrame(fw, scenario.kind, payload)
      await tab.evalJs(`window.__armSeq(${JSON.stringify(scenario.waitSelector)}, ${seq}, ${JSON.stringify(scenario.kind)})`)
      sseRes.write(Buffer.from(frame))
      const res = await tab.evalJs('window.__waitArmed()')
      assertSnap(res.snap, payload.expect, `${fw}/${scenario.name}#${i}`)
      if (i >= WARMUP) samples.push(res)
      seq++
    }

    const formState = scenario.checkForm ? checkFormParity(await tab.evalJs('window.__readForm()')) : 'n/a'
    const pageErrors = await tab.evalJs('window.__benchErrors')
    if (pageErrors && pageErrors.length) throw new Error(`${fw}/${scenario.name} page errors: ${pageErrors.join(' | ')}`)
    return { samples, formState }
  } finally {
    await tab.close()
  }
}

function fmtBytes(n) {
  return `${(n / 1024).toFixed(1)} KB`
}

function pad(s, w, right = false) {
  const str = String(s)
  return right ? str.padStart(w) : str.padEnd(w)
}

async function main() {
  const bundleInfo = readBundleSizes()
  const baseCells = buildGrid(32, 32, 7)
  const smallCells = mutateGrid(baseCells, 17, 1)
  const largeCells = mutateGrid(baseCells, 29, 220)

  const initialGrid = renderGridHtml(baseCells, 0, 'base').html
  const initialGridVer = renderGridHtml(baseCells, 0, 'base', 'short', baseCells).html
  const initialFeed = `<table id="feed-table"><thead><tr><th>ID</th><th>Label</th><th>Val</th></tr></thead>${renderFeedTbody(1000, 100, 0).html}</table>`

  const hasHtmx = fs.existsSync(HTMX_FILE) && fs.existsSync(IDIOMORPH_FILE) && fs.existsSync(HTMX_SSE_FILE)
  const hasHtmx4 = fs.existsSync(HTMX4_FILE) && fs.existsSync(HTMX4_SSE_FILE)
  const hasAlpine = fs.existsSync(ALPINE_FILE)
  const ssePeers = ['dmax', 'datastar', ...(hasHtmx ? ['htmx'] : []), ...(hasHtmx4 ? ['htmx4'] : []), 'fixi']
  const sigPeers = ['dmax', 'datastar', ...(hasAlpine ? ['alpine'] : [])]

  const scenarios = [
    {
      name: 'cold-boot-1000',
      mode: 'boot',
      kind: 'boot',
      checkForm: false,
      frameworks: sigPeers
    },
    {
      name: 'full-morph-small',
      mode: 'grid',
      kind: 'grid',
      waitSelector: '#bench-app',
      checkForm: true,
      frameworks: ssePeers,
      stepPayload: (i, seq) => renderGridHtml(i % 2 === 0 ? smallCells : baseCells, seq, i % 2 === 0 ? 'small' : 'base')
    },
    {
      name: 'full-morph-large',
      mode: 'grid',
      kind: 'grid',
      waitSelector: '#bench-app',
      checkForm: true,
      frameworks: ssePeers,
      stepPayload: (i, seq) => renderGridHtml(i % 2 === 0 ? largeCells : baseCells, seq, i % 2 === 0 ? 'large' : 'base')
    },
    {
      name: 'keyed-prepend-100',
      mode: 'feed',
      kind: 'feed',
      waitSelector: '#feed-body',
      checkForm: false,
      frameworks: ssePeers,
      stepPayload: (i, seq) => renderFeedTbody(1001 + i, 100, seq)
    },
    {
      name: 'keyed-delete-first-100',
      mode: 'feed',
      kind: 'feed',
      waitSelector: '#feed-body',
      checkForm: false,
      frameworks: ssePeers,
      stepPayload: (i, seq) => renderFeedTbody(999 - i, 100, seq)
    },
    {
      name: 'keyed-filter-100',
      mode: 'feed',
      kind: 'feed',
      waitSelector: '#feed-body',
      checkForm: false,
      frameworks: ssePeers,
      stepPayload: (i, seq) => renderFeedTbody(1000, 100, seq, i % 2 === 0)
    },
    {
      name: 'pointed-oob-4',
      mode: 'grid',
      kind: 'pointed',
      waitSelector: `#cell-${FOCUS_ROW}-${FOCUS_COL}`,
      checkForm: false,
      frameworks: ssePeers,
      stepPayload: (i, seq) => renderPointedParts(i % 2 === 0 ? smallCells : baseCells, seq)
    },
    {
      name: 'signals-fanout-200',
      mode: 'signals',
      kind: 'signals',
      checkForm: false,
      frameworks: sigPeers
    },
    {
      name: 'full-morph-small (data-m-v)',
      mode: 'grid-v',
      kind: 'grid',
      waitSelector: '#bench-app',
      checkForm: true,
      frameworks: ['dmax'],
      stepPayload: (i, seq) => renderGridHtml(i % 2 === 0 ? smallCells : baseCells, seq, i % 2 === 0 ? 'small' : 'base', 'short', baseCells)
    },
    {
      name: 'full-morph-small (data-m-v stubs)',
      mode: 'grid-v',
      kind: 'grid',
      waitSelector: '#bench-app',
      checkForm: true,
      frameworks: ['dmax'],
      stepPayload: (i, seq) => renderGridHtml(i % 2 === 0 ? smallCells : baseCells, seq, i % 2 === 0 ? 'small' : 'base', 'stub', baseCells, i % 2 === 0 ? baseCells : smallCells)
    }
  ]

  const server = await startServer({ grid: initialGrid, 'grid-v': initialGridVer, feed: initialFeed })
  const browser = await launchBrowser()
  try {
    const results = []
    for (const sc of scenarios) {
      if (ONLY_SC && !ONLY_SC.has(sc.name)) continue
      const fws = sc.frameworks.filter(fw => !ONLY_FW || ONLY_FW.has(fw))
      if (!fws.length) continue
      const byFw = new Map(fws.map(fw => [fw, { samples: [], formState: 'n/a' }]))
      const roundCount = sc.kind === 'boot' ? Math.max(ROUNDS, 5) : ROUNDS
      for (let round = 0; round < roundCount; round++) {
        // Rotate framework order every round (Latin-square style) to cancel thermal/boost bias.
        const order = fws.map((_, idx) => fws[(idx + round) % fws.length])
        for (const fw of order) {
          const out = await runOneRound(browser, server, fw, sc)
          const bucket = byFw.get(fw)
          bucket.samples.push(...out.samples)
          bucket.formState = out.formState
        }
      }
      for (const fw of fws) {
        const bucket = byFw.get(fw)
        results.push({ framework: fw, scenario: sc.name, ...summarize(bucket.samples), formState: bucket.formState })
      }
    }

    const env = {
      browser: browser.version,
      node: process.version,
      platform: `${os.platform()} ${os.arch()}`,
      cpu: os.cpus()[0]?.model?.trim() || 'unknown',
      cpuThrottle: `${CPU_RATE}x`,
      rounds: ROUNDS,
      warmup: WARMUP,
      itersPerRound: ITERS,
      totalSamples: ROUNDS * ITERS
    }

    if (OUTPUT_JSON) {
      console.log(JSON.stringify({ env, ...bundleInfo, results }, null, 2))
      return
    }

    console.log('dmax real-browser SSE + morph + signals + cold-boot benchmark')
    console.log(`env: ${env.browser} | Node ${env.node} | ${env.cpu} (${env.platform}) | CPU ${env.cpuThrottle}`)
    console.log(`run: ${ROUNDS} interleaved rounds x (${WARMUP} warmup + ${ITERS} measured) = ${env.totalSamples} samples/cell, fresh tab per round`)
    console.log('metric: event arrival -> DOM update + Blink style/layout flush (ms; lower is better; cold-boot dom p50 = CDP ScriptDuration)')
    console.log('')
    console.log('Bundle sizes:')
    console.log(`${pad('Library', 30)} ${pad('Raw', 10, true)} ${pad('Gzip -9', 10, true)} ${pad('Brotli -11', 11, true)}`)
    for (const b of bundleInfo.bundles) {
      console.log(`${pad(b.name, 30)} ${pad(fmtBytes(b.raw), 10, true)} ${pad(fmtBytes(b.gz), 10, true)} ${pad(fmtBytes(b.br), 11, true)}`)
    }
    console.log('')
    console.log('Latency (DOM + layout p50/p95, DOM-only / Script p50):')
    const dmaxBase = new Map(results.filter(r => r.framework === 'dmax').map(r => [r.scenario, r.p50]))
    const fwLabel = (fw) => fw === 'datastar' ? `datastar ${bundleInfo.versions.datastar}`
      : fw === 'fixi' ? 'fixi+paxi+ssexi'
      : fw === 'htmx' ? `htmx ${bundleInfo.versions.htmx}+idio`
      : fw === 'htmx4' ? `htmx ${bundleInfo.versions.htmx4}+sse`
      : fw === 'alpine' ? `alpine ${bundleInfo.versions.alpine}`
      : fw
    console.log(`${pad('Scenario', 34)} ${pad('Framework', 18)} ${pad('p50 ms', 8, true)} ${pad('p95 ms', 8, true)} ${pad('dom p50', 8, true)} ${pad('vs dmax', 8, true)}  Notes`)
    for (const r of results) {
      const base = dmaxBase.get(r.scenario)
      const rel = base ? `${(r.p50 / base).toFixed(2)}x` : '-'
      console.log(`${pad(r.scenario, 34)} ${pad(fwLabel(r.framework), 18)} ${pad(r.p50.toFixed(2), 8, true)} ${pad(r.p95.toFixed(2), 8, true)} ${pad(r.domP50.toFixed(2), 8, true)} ${pad(rel, 8, true)}  ${r.formState}`)
    }
  } finally {
    await browser.close()
    await server.closeAll()
  }
}

main().catch(err => {
  console.error(err && err.stack ? err.stack : err)
  process.exit(1)
})
