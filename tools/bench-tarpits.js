#!/usr/bin/env node
'use strict'

// Real headless-Chrome reconnect & worst-case tarpit benchmark for dmax (zero npm dependencies).
// Measures p50/p95/max latency, Last-Event-ID integrity, and post-GC DOM node / JS listener retention across:
//   1. sse-reconnect-drop        : 15 consecutive server-forced SSE drops -> reconnect -> Last-Event-ID echo -> patched DOM
//   2. sse-online-wake           : 503 backoff (10s retry) -> instant window `online` recovery latency
//   3. morph-keyed-reverse-500   : 500 keyed rows reversed & shuffled (worst-case LIS / DOM move stress)
//   4. morph-keyed-reverse-2000  : 2,000 keyed rows reversed (O(N log N) vs O(N^2) scaling gate)
//   5. morph-unkeyed-prepend-500 : 500 unkeyed rows with 1 prepended at index 0 (unkeyed diff tarpit)
//   6. morph-bound-rebind-200    : 200 bound rows (data-m-ex + data-m-cl + _wc scope) churned & rebound
//   7. dmit-key-reverse-500      : 500 keyed client dmIt^key.id rows reversed & filtered (O(N log N) LIS + sub hygiene)
//   8. signals-diamond-10x40     : 10-layer reactive DAG (400 derived bindings, glitch-free topological flush)
//   9. sse-burst-200-coalesce    : 200 dm-element frames slammed in a single SSE chunk (drainSseQ coalescing)
//  10. svg-morph-500             : 500-node live SVG scene morph (namespaced SVG creation/diffing worst case)
// Usage: node tools/bench-tarpits.js [--only=sse-reconnect-drop,svg-morph-500] [--iters=20] [--json]

const cp = require('child_process')
const fs = require('fs')
const http = require('http')
const os = require('os')
const path = require('path')

const ROOT = path.resolve(__dirname, '..')
const DMAX_FILE = fs.existsSync(path.join(ROOT, 'dist', 'dmax.min.js'))
  ? path.join(ROOT, 'dist', 'dmax.min.js')
  : path.join(ROOT, 'dmax.js')

const ARGS = new Map()
for (const a of process.argv.slice(2)) {
  if (a === '--json') ARGS.set('json', '1')
  else if (a.startsWith('--')) { const [k, v = '1'] = a.slice(2).split('='); ARGS.set(k, v) }
}
const ONLY = ARGS.get('only') ? new Set(ARGS.get('only').split(',')) : null
const ITERS = Math.max(5, Number(ARGS.get('iters') || 20))
const JSON_OUT = ARGS.has('json')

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
    : ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'google-chrome', 'chromium', 'chromium-browser']
  for (const c of cands) {
    if (c.includes(path.sep) || c.includes('/')) { if (fs.existsSync(c)) return c }
    else { try { const f = cp.execFileSync('which', [c], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); if (f) return f } catch {} }
  }
  throw new Error('Chrome/Edge not found. Set CHROME_PATH.')
}

function summarize(xs) {
  const s = xs.slice().sort((a, b) => a - b), n = s.length
  const pct = (p) => s[Math.min(n - 1, Math.floor((n - 1) * p))]
  return { n, p50: +pct(0.5).toFixed(2), p95: +pct(0.95).toFixed(2), max: +s[n - 1].toFixed(2) }
}

function startServer() {
  const dmaxJs = fs.readFileSync(DMAX_FILE, 'utf8')
  const state = { dropCount: 0, lastSeenIds: [], onlineFail: true, onlineCalls: 0, burstFrames: 200 }
  const sockets = new Set()

  const srv = http.createServer((req, res) => {
    const u = new URL(req.url || '/', 'http://127.0.0.1')
    if (u.pathname === '/dmax.js') {
      res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(dmaxJs); return
    }
    if (u.pathname === '/page') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
      res.end(`<!doctype html><html><head><meta charset="utf-8"><title>dmax tarpit bench</title><script src="/dmax.js"></script></head><body><main id="root"></main></body></html>`)
      return
    }
    // 1) Controlled SSE server-drop stream: sends 1 patch with sequential id, then immediately closes connection
    if (u.pathname === '/sse/drop') {
      const lastId = req.headers['last-event-id'] || ''
      state.lastSeenIds.push(lastId)
      const seq = ++state.dropCount
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache', Connection: 'close' })
      res.write(`retry: 10\nid: ev-${seq}\nevent: dm-element\ndata: <div id="rec-box" data-seq="${seq}" data-prev="${lastId}">seq ${seq}</div>\n\n`)
      res.end()
      return
    }
    // 2) Online-wake SSE stream: returns 503 while state.onlineFail=true, then 200 SSE immediately on flip
    if (u.pathname === '/sse/online') {
      state.onlineCalls++
      if (state.onlineFail) {
        res.writeHead(503, { 'Content-Type': 'text/plain', 'Cache-Control': 'no-store' })
        res.end('offline'); return
      }
      const seq = state.onlineCalls
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' })
      res.write(`event: dm-element\ndata: <div id="online-box" data-seq="${seq}">recovered ${seq}</div>\n\n`)
      res.end()
      return
    }
    if (u.pathname === '/ctl/online') {
      state.onlineFail = u.searchParams.get('fail') === '1'
      res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ ok: true })); return
    }
    // 6) Single-chunk 200-frame SSE burst targeting 10 shared IDs (tests intra-chunk drainSseQ coalescing)
    if (u.pathname === '/sse/burst') {
      const frames = Math.max(10, Number(u.searchParams.get('n') || 200))
      const seq = Number(u.searchParams.get('seq') || 1)
      let body = ''
      for (let i = 0; i < frames; i++) {
        const slot = i % 10
        body += `event: dm-element\ndata: <div id="b-slot-${slot}" data-f="${i}" data-seq="${seq}">slot ${slot} frame ${i} seq ${seq}</div>\n\n`
      }
      res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache' })
      res.end(body)
      return
    }
    res.writeHead(404); res.end('not found')
  })
  srv.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)) })

  return new Promise((resolve) => {
    srv.listen(0, '127.0.0.1', () => resolve({
      srv, state, base: `http://127.0.0.1:${srv.address().port}`,
      close: () => new Promise((r) => { for (const s of sockets) s.destroy(); srv.close(r) })
    }))
  })
}

async function launchBrowser() {
  const bin = findChrome()
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'dmax-tarpit-'))
  const proc = cp.spawn(bin, [
    '--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--disable-renderer-backgrounding',
    '--disable-background-timer-throttling', '--remote-debugging-port=0', `--user-data-dir=${ud}`, 'about:blank'
  ], { stdio: ['ignore', 'pipe', 'pipe'] })
  const wsUrl = await new Promise((resolve, reject) => {
    let s = ''; const t = setTimeout(() => reject(new Error('Chrome startup timeout')), 15000)
    proc.stderr.on('data', (c) => { s += c.toString('utf8'); const m = s.match(/DevTools listening on (ws:\/\/[^\s]+)/); if (m) { clearTimeout(t); resolve(m[1]) } })
    proc.once('exit', (c) => { clearTimeout(t); reject(new Error('Chrome exited ' + c)) })
  })
  const port = new URL(wsUrl).port

  async function openTab(url) {
    const tgt = await new Promise((resolve, reject) => {
      const req = http.request(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }, (r) => { let b = ''; r.on('data', (c) => b += c); r.on('end', () => resolve(JSON.parse(b))) })
      req.on('error', reject); req.end()
    })
    const ws = new WebSocket(tgt.webSocketDebuggerUrl)
    await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }) })
    let id = 1; const pend = new Map(); let onLoad = null
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data)
      if (m.method === 'Page.loadEventFired' && onLoad) { const f = onLoad; onLoad = null; f() }
      if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result) }
    })
    const send = (method, params = {}) => new Promise((res, rej) => { const i = id++; pend.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })) })
    await send('Page.enable'); await send('Performance.enable'); await send('HeapProfiler.enable')
    const loaded = new Promise((r) => { onLoad = r })
    await send('Page.navigate', { url })
    await loaded
    const evalJs = async (expression) => {
      const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
      return r.result?.value
    }
    const gcMetrics = async () => {
      await send('HeapProfiler.collectGarbage'); await send('HeapProfiler.collectGarbage')
      const m = (await send('Performance.getMetrics')).metrics
      const g = (k) => m.find((x) => x.name === k)?.value || 0
      return { heapKB: Math.round(g('JSHeapUsedSize') / 1024), nodes: g('Nodes'), listeners: g('JSEventListeners') }
    }
    const close = async () => { ws.close(); await new Promise((r) => { const req = http.request(`http://127.0.0.1:${port}/json/close/${tgt.id}`, () => r()); req.on('error', r); req.end() }) }
    return { evalJs, gcMetrics, close }
  }
  return { openTab, close: () => { proc.kill(); try { fs.rmSync(ud, { recursive: true, force: true }) } catch {} } }
}

const SCENARIOS = [
  {
    name: 'sse-reconnect-drop',
    desc: '15 consecutive server-forced SSE drops -> reconnect + Last-Event-ID echo -> patched DOM',
    async run(tab, srv) {
      srv.state.dropCount = 0; srv.state.lastSeenIds = []
      const before = await tab.gcMetrics()
      const res = await tab.evalJs(`(async () => {
        const root = document.getElementById('root');
        root.innerHTML = '<div id="rec-host" data-m-get^sse^retry.10@_init="/sse/drop"><div id="rec-box" data-seq="0">init</div></div>';
        const times = []; let lastT = performance.now(), lastSeq = 0;
        const done = new Promise((resolve, reject) => {
          const to = setTimeout(() => reject(new Error('timeout at seq ' + lastSeq)), 12000);
          const mo = new MutationObserver(() => {
            const box = document.getElementById('rec-box');
            const seq = +(box?.dataset.seq || 0);
            if (seq > lastSeq) {
              const now = performance.now();
              if (lastSeq > 0) times.push(now - lastT);
              lastT = now; lastSeq = seq;
              if (seq >= 16) { clearTimeout(to); mo.disconnect(); resolve(); }
            }
          });
          mo.observe(root, { subtree: true, childList: true, attributes: true });
        });
        window.dmScan(root);
        await done;
        root.innerHTML = '';
        await new Promise((r) => setTimeout(r, 50));
        return { times };
      })()`)
      const after = await tab.gcMetrics()
      const idChainOk = srv.state.lastSeenIds.slice(1, 16).every((id, i) => id === `ev-${i + 1}`)
      return { ...summarize(res.times), note: `Last-Event-ID=${idChainOk ? 'exact' : 'MISMATCH'} dNodes=${after.nodes - before.nodes} dLst=${after.listeners - before.listeners}` }
    }
  },
  {
    name: 'sse-online-wake',
    desc: '503 backoff (10s retry) -> instant window online recovery',
    async run(tab, srv) {
      const times = []
      for (let i = 0; i < 8; i++) {
        srv.state.onlineFail = true
        const ms = await tab.evalJs(`(async () => {
          const root = document.getElementById('root');
          root.innerHTML = '<div id="on-host" data-m-get^sse^retry.10000@_init="/sse/online"><div id="online-box" data-seq="0">wait</div></div>';
          window.dmScan(root);
          await new Promise((r) => setTimeout(r, 45));
          await fetch('/ctl/online?fail=0');
          const t0 = performance.now();
          const done = new Promise((resolve, reject) => {
            const to = setTimeout(() => reject(new Error('online wake timeout')), 3000);
            const mo = new MutationObserver(() => {
              if (+(document.getElementById('online-box')?.dataset.seq || 0) > 0) { clearTimeout(to); mo.disconnect(); resolve(performance.now() - t0); }
            });
            mo.observe(root, { subtree: true, childList: true, attributes: true });
          });
          window.dispatchEvent(new Event('online'));
          const dt = await done;
          root.innerHTML = '';
          return dt;
        })()`)
        times.push(ms)
      }
      return { ...summarize(times), note: 'vs 10,000ms timer wait' }
    }
  },
  {
    name: 'morph-keyed-reverse-500',
    desc: '500 keyed rows reversed & shuffled (worst-case LIS + DOM moves + Blink layout)',
    async run(tab) {
      const before = await tab.gcMetrics()
      const res = await tab.evalJs(`(() => {
        const root = document.getElementById('root');
        const mk = (ids, rev) => '<table id="rev-t"><tbody id="rev-b">' + ids.map((id) => '<tr id="r-' + id + '"><td>#' + id + '</td><td>row ' + id + ' v' + rev + '</td><td>' + ((id * 17 + rev) % 997) + '</td></tr>').join('') + '</tbody></table>';
        const fwd = Array.from({ length: 500 }, (_, i) => i + 1);
        const rev = fwd.slice().reverse();
        const shuf = fwd.slice(); let s = 2027;
        for (let i = shuf.length - 1; i > 0; i--) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const j = s % (i + 1); [shuf[i], shuf[j]] = [shuf[j], shuf[i]]; }
        root.innerHTML = mk(fwd, 0);
        const orders = [rev, shuf, fwd];
        for (let w = 0; w < 4; w++) window.applyDmaxPatchElements({ html: mk(orders[w % 3], w + 1) });
        const times = [];
        for (let i = 0; i < ${ITERS}; i++) {
          const html = mk(orders[i % 3], i + 10);
          const t0 = performance.now();
          window.applyDmaxPatchElements({ html });
          void root.offsetHeight;
          times.push(performance.now() - t0);
        }
        root.innerHTML = '';
        return { times };
      })()`)
      const after = await tab.gcMetrics()
      return { ...summarize(res.times), note: `dNodes=${after.nodes - before.nodes} dLst=${after.listeners - before.listeners}` }
    }
  },
  {
    name: 'morph-keyed-reverse-2000',
    desc: '2,000 keyed rows reversed (verifies O(N log N) scaling vs 500-row baseline)',
    async run(tab) {
      const res = await tab.evalJs(`(() => {
        const root = document.getElementById('root');
        const mk = (ids, rev) => '<table id="rev2-t"><tbody id="rev2-b">' + ids.map((id) => '<tr id="q-' + id + '"><td>#' + id + '</td><td>' + ((id + rev) % 997) + '</td></tr>').join('') + '</tbody></table>';
        const fwd = Array.from({ length: 2000 }, (_, i) => i + 1), rev = fwd.slice().reverse();
        root.innerHTML = mk(fwd, 0);
        for (let w = 0; w < 2; w++) window.applyDmaxPatchElements({ html: mk(w & 1 ? fwd : rev, w + 1) });
        const times = [], n = Math.min(${ITERS}, 10);
        for (let i = 0; i < n; i++) {
          const html = mk(i & 1 ? fwd : rev, i + 10);
          const t0 = performance.now();
          window.applyDmaxPatchElements({ html });
          void root.offsetHeight;
          times.push(performance.now() - t0);
        }
        root.innerHTML = '';
        return { times };
      })()`)
      return { ...summarize(res.times), note: '4x rows vs 500-row reverse' }
    }
  },
  {
    name: 'morph-unkeyed-prepend-500',
    desc: '500 UNKEYED rows with 1 prepended at top (worst-case shift tarpit without id)',
    async run(tab) {
      const res = await tab.evalJs(`(() => {
        const root = document.getElementById('root');
        const mk = (start) => '<table id="uk-t"><tbody id="uk-b">' + Array.from({ length: 500 }, (_, i) => '<tr><td>#' + (start - i) + '</td><td>msg ' + (start - i) + '</td></tr>').join('') + '</tbody></table>';
        root.innerHTML = mk(1000);
        for (let w = 1; w <= 3; w++) window.applyDmaxPatchElements({ html: mk(1000 + w) });
        const times = [];
        for (let i = 0; i < ${ITERS}; i++) {
          const html = mk(1010 + i);
          const t0 = performance.now();
          window.applyDmaxPatchElements({ html });
          void root.offsetHeight;
          times.push(performance.now() - t0);
        }
        root.innerHTML = '';
        return { times };
      })()`)
      return { ...summarize(res.times), note: 'no id attrs (full in-place shift)' }
    }
  },
  {
    name: 'morph-bound-rebind-200',
    desc: '200 bound rows (data-m-ex + data-m-cl + _wc scope) churned & rebound',
    async run(tab) {
      const before = await tab.gcMetrics()
      const res = await tab.evalJs(`(async () => {
        const root = document.getElementById('root');
        window.dmSet('_bTick', 0);
        const mk = (off) => '<div id="bnd-list">' + Array.from({ length: 200 }, (_, i) => {
          const id = off + i;
          return '<div id="bi-' + id + '" data-m-si:_wc=\\'{"on":false}\\' data-m-cl+on="wc.on"><span data-m-ex:.="dm._bTick + ' + id + '">0</span><button data-m-ex:_wc.on@.click="!wc.on">t</button></div>';
        }).join('') + '</div>';
        root.innerHTML = mk(0); window.dmScan(root);
        for (let w = 1; w <= 3; w++) window.applyDmaxPatchElements({ html: mk(w * 50) });
        const times = [];
        for (let i = 0; i < ${ITERS}; i++) {
          const html = mk((i + 4) * 50);
          const t0 = performance.now();
          window.applyDmaxPatchElements({ html });
          void root.offsetHeight;
          times.push(performance.now() - t0);
        }
        root.innerHTML = '';
        await new Promise((r) => setTimeout(r, 60));
        return { times };
      })()`)
      const after = await tab.gcMetrics()
      return { ...summarize(res.times), note: `dNodes=${after.nodes - before.nodes} dLst=${after.listeners - before.listeners}` }
    }
  },
  {
    name: 'dmit-key-reverse-500',
    desc: '500 keyed client dmIt^key.id rows reversed & shuffled with live bindings',
    async run(tab) {
      const before = await tab.gcMetrics()
      const res = await tab.evalJs(`(async () => {
        const root = document.getElementById('root');
        root.innerHTML = '<ul id="kit" data-m-it^key.id@_klist><template><li><span data-m-ex:.="$it.lbl"></span><b data-m-ex:.="$it.n"></b></li></template></ul>';
        const fwd = Array.from({ length: 500 }, (_, i) => ({ id: i + 1, lbl: 'item-' + i, n: i }));
        const rev = fwd.slice().reverse();
        const half = fwd.filter((_, i) => (i & 1) === 0);
        window.dmSet('_klist', fwd); window.dmScan(root);
        const seqs = [rev, half, fwd];
        for (let w = 0; w < 3; w++) window.dmSet('_klist', seqs[w % 3]);
        const times = [];
        for (let i = 0; i < ${ITERS}; i++) {
          const arr = seqs[i % 3];
          const t0 = performance.now();
          window.dmSet('_klist', arr);
          void root.offsetHeight;
          times.push(performance.now() - t0);
        }
        window.dmSet('_klist', []); root.innerHTML = '';
        await new Promise((r) => setTimeout(r, 60));
        return { times };
      })()`)
      const after = await tab.gcMetrics()
      return { ...summarize(res.times), note: `dNodes=${after.nodes - before.nodes} dLst=${after.listeners - before.listeners}` }
    }
  },
  {
    name: 'signals-diamond-10x40',
    desc: '10-layer reactive diamond (400 derived bindings, glitch-free topological rank flush)',
    async run(tab) {
      const res = await tab.evalJs(`(() => {
        const root = document.getElementById('root');
        const init = { d0: 1 };
        const html = ['<div id="dag-box">'];
        for (let l = 1; l <= 10; l++) {
          init['d' + l + 'a'] = 0; init['d' + l + 'b'] = 0;
          const prevA = l === 1 ? 'dm.d0' : 'dm.d' + (l - 1) + 'a', prevB = l === 1 ? 'dm.d0' : 'dm.d' + (l - 1) + 'b';
          html.push('<i data-m-ex:d' + l + 'a="' + prevA + ' + ' + prevB + ' + 1"></i>');
          html.push('<i data-m-ex:d' + l + 'b="' + prevA + ' + ' + prevB + ' + 2"></i>');
          for (let k = 0; k < 38; k++) html.push('<span data-m-ex:.="dm.d' + l + 'a + dm.d' + l + 'b + ' + k + '">0</span>');
        }
        html.push('<b id="dag-sink" data-m-ex:.="dm.d10a + dm.d10b">0</b></div>');
        root.innerHTML = html.join('');
        window.dmSet(init); window.dmScan(root);
        let evals = 0;
        const off = window.dmSub(document.getElementById('dag-sink'), 'd10a', () => { evals++; });
        for (let w = 2; w <= 6; w++) window.dmSet('d0', w);
        evals = 0;
        const times = [];
        for (let i = 0; i < ${ITERS}; i++) {
          const t0 = performance.now();
          window.dmSet('d0', 10 + i);
          void root.offsetHeight;
          times.push(performance.now() - t0);
        }
        off?.(); root.innerHTML = '';
        return { times, glitches: evals - ${ITERS} };
      })()`)
      return { ...summarize(res.times), note: `glitches=${res.glitches}` }
    }
  },
  {
    name: 'sse-burst-200-coalesce',
    desc: '200 dm-element frames in 1 SSE chunk -> drainSseQ coalesces to 10 final DOM patches',
    async run(tab) {
      const res = await tab.evalJs(`(async () => {
        const root = document.getElementById('root');
        root.innerHTML = '<div id="burst-box">' + Array.from({ length: 10 }, (_, i) => '<div id="b-slot-' + i + '">init</div>').join('') + '</div>';
        const times = [];
        for (let i = 1; i <= ${ITERS}; i++) {
          const t0 = performance.now();
          const r = await fetch('/sse/burst?n=200&seq=' + i);
          await window.consumeDmaxSseStream(r.body, 'burst');
          void root.offsetHeight;
          times.push(performance.now() - t0);
        }
        const ok = document.getElementById('b-slot-9')?.dataset.f === '199';
        root.innerHTML = '';
        return { times, ok };
      })()`)
      return { ...summarize(res.times), note: `coalesced-final=${res.ok ? 'ok' : 'FAIL'}` }
    }
  },
  {
    name: 'svg-morph-500',
    desc: '500-node live namespaced <svg> scene morph (30% animated nodes updated per tick)',
    async run(tab) {
      const res = await tab.evalJs(`(() => {
        const root = document.getElementById('root');
        const mkSvg = (tick) => {
          const parts = ['<svg id="scene" viewBox="0 0 800 400" width="800" height="400">'];
          for (let i = 0; i < 500; i++) {
            const x = (i * 19 + (i % 3 === 0 ? tick * 7 : 0)) % 780 + 10;
            const y = (i * 31 + (i % 3 === 0 ? tick * 5 : 0)) % 380 + 10;
            const r = 4 + ((i + (i % 3 === 0 ? tick : 0)) % 7);
            parts.push('<circle id="c-' + i + '" cx="' + x + '" cy="' + y + '" r="' + r + '" fill="hsl(' + ((i * 7) % 360) + ',70%,55%)"/>');
          }
          parts.push('</svg>');
          return parts.join('');
        };
        root.innerHTML = mkSvg(0);
        for (let w = 1; w <= 4; w++) window.applyDmaxPatchElements({ html: mkSvg(w) });
        const times = [];
        for (let i = 0; i < ${ITERS}; i++) {
          const html = mkSvg(i + 10);
          const t0 = performance.now();
          window.applyDmaxPatchElements({ html });
          void root.offsetHeight;
          times.push(performance.now() - t0);
        }
        const nsOk = document.getElementById('c-0')?.namespaceURI === 'http://www.w3.org/2000/svg';
        root.innerHTML = '';
        return { times, nsOk };
      })()`)
      return { ...summarize(res.times), note: `svgNS=${res.nsOk ? 'ok' : 'FAIL'}` }
    }
  }
]

;(async () => {
  const srv = await startServer()
  const browser = await launchBrowser()
  const results = []
  try {
    for (const sc of SCENARIOS) {
      if (ONLY && !ONLY.has(sc.name)) continue
      const tab = await browser.openTab(`${srv.base}/page`)
      try {
        const r = await sc.run(tab, srv)
        results.push({ scenario: sc.name, ...r, desc: sc.desc })
      } finally {
        await tab.close()
      }
    }
    if (JSON_OUT) {
      console.log(JSON.stringify({ bundle: path.relative(ROOT, DMAX_FILE), iters: ITERS, results }, null, 2))
      return
    }
    const pad = (s, w, r = false) => r ? String(s).padStart(w) : String(s).padEnd(w)
    console.log(`dmax reconnect & worst-case tarpit benchmark (${path.relative(ROOT, DMAX_FILE)}, ${ITERS} iters/scenario)`)
    console.log(`${pad('Scenario', 26)} ${pad('p50 ms', 8, true)} ${pad('p95 ms', 8, true)} ${pad('max ms', 8, true)}  Notes`)
    for (const r of results) {
      console.log(`${pad(r.scenario, 26)} ${pad(r.p50.toFixed(2), 8, true)} ${pad(r.p95.toFixed(2), 8, true)} ${pad(r.max.toFixed(2), 8, true)}  ${r.note}`)
    }
  } finally {
    browser.close()
    await srv.close()
  }
})().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1) })
