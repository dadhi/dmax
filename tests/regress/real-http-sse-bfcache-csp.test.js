const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { JSDOM } = require('jsdom');

const DMAX_SRC = fs.readFileSync(path.join(__dirname, '..', '..', 'dmax.js'), 'utf8');

function bootDom(html, beforeParse) {
  const dom = new JSDOM(`<!doctype html><html><body>${html}</body></html>`, {
    url: 'http://127.0.0.1/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(w) {
      w.TextEncoder = TextEncoder;
      w.TextDecoder = TextDecoder;
      w.ReadableStream = ReadableStream;
      w.Response = Response;
      w.Headers = Headers;
      w.AbortController = AbortController;
      if (beforeParse) beforeParse(w);
    },
  });
  const s = dom.window.document.createElement('script');
  s.textContent = DMAX_SRC;
  dom.window.document.head.appendChild(s);
  return dom;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('real HTTP/1.1 SSE: split multi-byte UTF-8, CRLF framing, clean EOF flush, and truncated-line discard', async () => {
  let reqN = 0;
  const srv = http.createServer((req, res) => {
    reqN++;
    res.writeHead(200, { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-cache' });
    if (reqN === 1) {
      const first = Buffer.from('id: ev-1\r\nevent: dm-signals\r\ndata: {"emoji":"🚀"}\r\n\r\n', 'utf8');
      const splitAt = first.indexOf(0xf0) + 2; // split 4-byte 🚀 right in the middle!
      res.write(first.subarray(0, splitAt));
      setTimeout(() => {
        res.write(first.subarray(splitAt));
        setTimeout(() => {
          // Clean line ending with \r\n (no trailing blank line) flushes on clean EOF
          res.end('event: dm-signals\r\ndata: {"tail":"eof-ok"}\r\n');
        }, 15);
      }, 15);
    } else {
      // Abrupt truncated frame mid-line (no \n) must be discarded safely
      res.end('event: dm-signals\r\ndata: {"corrupt":"drop-me"}');
    }
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const dom = bootDom('<div id="app"></div>', (w) => {
    w.fetch = (u, init) => globalThis.fetch(u, init);
  });
  try {
    const res1 = await dom.window.dmFetch(`http://127.0.0.1:${port}/sse`, { sse: true });
    assert.equal(res1.ok, true);
    assert.equal(dom.window.dm.emoji, '🚀', 'split multi-byte UTF-8 decoded cleanly');
    assert.equal(dom.window.dm.tail, 'eof-ok', 'clean newline-terminated final SSE event flushed on EOF');
    await dom.window.dmFetch(`http://127.0.0.1:${port}/sse`, { sse: true });
    assert.equal(dom.window.dm.corrupt, undefined, 'abrupt truncated mid-line frame discarded on EOF');
  } finally {
    dom.window.close();
    await new Promise((r) => srv.close(r));
  }
});

test('real HTTP/1.1 SSE: 429 Retry-After backoff + Last-Event-ID resume', async () => {
  let reqN = 0;
  const times = [];
  const lastIds = [];
  const srv = http.createServer((req, res) => {
    reqN++;
    times.push(Date.now());
    lastIds.push(req.headers['last-event-id'] || '');
    if (reqN === 1) {
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      res.end('id: seq-42\nevent: dm-signals\ndata: {"step":1}\n\n');
    } else if (reqN === 2) {
      res.writeHead(429, { 'retry-after': '0.12' });
      res.end('rate limited');
    } else {
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      res.end('event: dm-signals\ndata: {"step":3}\n\nevent: dm-close\ndata: done\n\n');
    }
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const port = srv.address().port;
  const dom = bootDom('<div id="app"></div>', (w) => {
    w.fetch = (u, init) => globalThis.fetch(u, init);
  });
  try {
    const p = dom.window.dmFetch(`http://127.0.0.1:${port}/sse`, { sse: true, retry: 15, retryMax: 5 });
    for (let i = 0; i < 40 && dom.window.dm.step !== 3; i++) await wait(20);
    p.abort();
    assert.equal(dom.window.dm.step, 3, 'recovered after 429 Retry-After');
    assert.equal(lastIds[1], 'seq-42', '2nd request sent Last-Event-ID from 1st stream');
    assert.equal(lastIds[2], 'seq-42', '3rd request preserved Last-Event-ID after 429');
    const gap = times[2] - times[1];
    assert.ok(gap >= 85, `expected Retry-After delay >= 85ms (0.12s header), got ${gap}ms`);
  } finally {
    dom.window.close();
    await new Promise((r) => srv.close(r));
  }
});

test('bfcache lifecycle: pagehide aborts SSE stream and pageshow(persisted) resumes with Last-Event-ID', async () => {
  const calls = [];
  const dom = bootDom('<div id="app"></div>', (w) => {
    w.fetch = (url, init) => new Promise((resolve, reject) => {
      const rec = { url, lastId: init?.headers?.['Last-Event-ID'] || '', aborted: false };
      calls.push(rec);
      const stream = new ReadableStream({
        start(ctrl) {
          ctrl.enqueue(new TextEncoder().encode(`id: bf-${calls.length}\nevent: dm-signals\ndata: {"conn":${calls.length}}\n\n`));
          init.signal.addEventListener('abort', () => {
            rec.aborted = true;
            try { ctrl.error(Object.assign(new Error('Aborted'), { name: 'AbortError' })); } catch (_) {}
          }, { once: true });
        },
      });
      resolve(new Response(stream, { status: 200, headers: { 'content-type': 'text/event-stream' } }));
    });
  });
  try {
    const p = dom.window.dmFetch('/api/live', { sse: true, retry: 1000, stat: '_live' });
    await wait(25);
    assert.equal(calls.length, 1);
    assert.equal(dom.window.dm._live.open, true);

    // Navigating away triggers pagehide -> SSE must abort cleanly for bfcache eligibility
    dom.window.dispatchEvent(new dom.window.Event('pagehide'));
    await wait(15);
    assert.equal(calls[0].aborted, true, 'pagehide aborted active SSE fetch');
    assert.equal(dom.window.dm._live.open, false, 'pagehide marked stream closed');

    // Non-persisted pageshow must NOT trigger duplicate connect
    const evFresh = new dom.window.Event('pageshow');
    Object.defineProperty(evFresh, 'persisted', { value: false });
    dom.window.dispatchEvent(evFresh);
    await wait(15);
    assert.equal(calls.length, 1, 'non-persisted pageshow does not reconnect');

    // Persisted bfcache restore resumes SSE with Last-Event-ID
    const evBack = new dom.window.Event('pageshow');
    Object.defineProperty(evBack, 'persisted', { value: true });
    dom.window.dispatchEvent(evBack);
    await wait(25);
    assert.equal(calls.length, 2, 'pageshow(persisted) resumed SSE stream');
    assert.equal(calls[1].lastId, 'bf-1', 'bfcache resume sent Last-Event-ID');
    p.abort();
  } finally {
    dom.window.close();
  }
});

test('Trusted Types: setTplHtml routes innerHTML through dmax or custom dmTrustedPolicy', () => {
  const createdPolicies = [];
  let htmlCreates = 0;
  const dom = bootDom('<div id="box">init</div>', (w) => {
    class FakeTrustedHTML { constructor(s) { this.v = String(s); } toString() { return this.v; } }
    w.trustedTypes = {
      createPolicy(name, rules) {
        createdPolicies.push(name);
        return {
          createHTML(s) { htmlCreates++; return new FakeTrustedHTML(rules.createHTML(s)); },
          createScript(s) { return rules.createScript(s); },
        };
      },
    };
    const desc = Object.getOwnPropertyDescriptor(w.Element.prototype, 'innerHTML');
    Object.defineProperty(w.HTMLTemplateElement.prototype, 'innerHTML', {
      configurable: true,
      get() { return desc.get.call(this); },
      set(val) {
        if (!(val instanceof FakeTrustedHTML)) throw new TypeError('TrustedHTML required');
        return desc.set.call(this, val.v);
      },
    });
  });
  try {
    dom.window.applyDmaxPatchElements({ dmElements: '<div id="box">trusted-ok</div>' });
    assert.equal(dom.window.document.getElementById('box').textContent, 'trusted-ok');
    assert.deepEqual(createdPolicies, ['dmax'], 'created dmax Trusted Types policy');
    assert.ok(htmlCreates >= 1, 'routed template innerHTML through TrustedHTML');
  } finally {
    dom.window.close();
  }
});

test('Zero-eval CSP: tryFastFn handles array indices, chained +, and ternary binary branches without Function()', () => {
  const dom = bootDom(`
    <div data-m-si='{"a":512,"b":60,"busy":false,"n":7,"rows":[{"cells":[{"v":"R0C0"},{"v":"R0C1"}]}]}'>
      <span id="idx" data-m-ex:.="dm.rows[0].cells[1].v"></span>
      <span id="cat" data-m-ex:.="dm.a + ' agents · ' + dm.b + ' fps'"></span>
      <span id="ter" data-m-ex:.="dm.busy ? 'Working…' : dm.n + ' matches'"></span>
    </div>
  `, (w) => {
    w.Function = function () { throw new Error('CSP unsafe-eval forbidden'); };
  });
  try {
    dom.window.dmScan();
    const d = dom.window.document;
    assert.equal(d.getElementById('idx').textContent, 'R0C1');
    assert.equal(d.getElementById('cat').textContent, '512 agents · 60 fps');
    assert.equal(d.getElementById('ter').textContent, '7 matches');
    dom.window.dmSet({ busy: true, n: 9, b: 120 });
    assert.equal(d.getElementById('cat').textContent, '512 agents · 120 fps');
    assert.equal(d.getElementById('ter').textContent, 'Working…');
  } finally {
    dom.window.close();
  }
});
