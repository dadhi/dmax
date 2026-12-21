const test = require('node:test');
const assert = require('node:assert/strict');
const { page } = require('./page');

test('dmBatch and dmSet({...}) deduplicate multi-signal bindings with zero torn reads', async () => {
  const { window, document } = await page(`
    <div data-m-si='{"first":"Ada","last":"Lovelace"}'></div>
    <span id="full" data-m-ex:.="(window.__seen ||= []).push(dm.first + ' ' + dm.last); return dm.first + ' ' + dm.last"></span>
  `);
  const full = document.getElementById('full');
  assert.equal(full.textContent, 'Ada Lovelace');
  window.__seen.length = 0;

  window.dmSet({ first: 'Grace', last: 'Hopper' });
  assert.equal(full.textContent, 'Grace Hopper');
  assert.deepEqual(Array.from(window.__seen), ['Grace Hopper']);

  // Also verify dm-signals JSON patch batches cleanly
  window.__seen.length = 0;
  window.applyDmaxPatchSigs('sse', { dmSignals: '{"first":"Alan","last":"Turing"}' });
  assert.equal(full.textContent, 'Alan Turing');
  assert.deepEqual(Array.from(window.__seen), ['Alan Turing']);
});

test('CoW subscriber dispatch safely handles add/remove mid-emit without skipping subscribers', async () => {
  const { window } = await page(`<div data-m-si='{"n":0}'></div>`);
  const log = [];
  let off2 = null;
  window.dmSub('n^not-immediate', (v) => {
    log.push('s1:' + v);
    if (v === 1 && off2) { off2(); off2 = null; }
  });
  off2 = window.dmSub('n^not-immediate', (v) => log.push('s2:' + v));
  window.dmSub('n^not-immediate', (v) => log.push('s3:' + v));

  window.dmSet('n', 1);
  assert.deepEqual(log, ['s1:1', 's2:1', 's3:1']);
  log.length = 0;
  window.dmSet('n', 2);
  assert.deepEqual(log, ['s1:2', 's3:2']);
});

test('morphChildren suffix trim + LIS performs minimal moves on end-swap and multi-prepend', async () => {
  const mk = (ids) => '<ul id="u">' + ids.map((i) => `<li id="r-${i}">${i}</li>`).join('') + '</ul>';
  const init = Array.from({ length: 20 }, (_, i) => i);
  const { window, document } = await page(mk(init));
  const ul = document.getElementById('u');
  let moves = 0;
  const origI = ul.insertBefore.bind(ul);
  const origM = ul.moveBefore?.bind(ul);
  if (origM) ul.moveBefore = (n, r) => { moves++; return origM(n, r); };
  ul.insertBefore = (n, r) => { moves++; return origI(n, r); };

  // Swap first and last: LIS is length 18 -> exactly 2 DOM moves (not 19!)
  const swapped = [19, ...init.slice(1, 19), 0];
  window.applyDmaxPatchElements({ html: mk(swapped) });
  assert.equal(moves, 2, 'end-swap should take 2 DOM moves via LIS');
  assert.deepEqual(Array.from(ul.children, (el) => el.id), swapped.map((i) => `r-${i}`));

  // Prepend 3 items before the swapped list: suffix trim keeps all 20 nodes untouched -> 3 inserts only
  moves = 0;
  const prepended = [100, 101, 102, ...swapped];
  window.applyDmaxPatchElements({ html: mk(prepended) });
  assert.equal(moves, 3, 'multi-prepend should insert only the 3 new items via suffix trim');
  assert.deepEqual(Array.from(ul.children, (el) => el.id), prepended.map((i) => `r-${i}`));
});

test('Scoped View Transitions prefer target.startViewTransition when present and fall back to document', async () => {
  const { window, document } = await page(`<div id="panel">old</div>`);
  const panel = document.getElementById('panel');
  let elVt = 0, docVt = 0;
  document.startViewTransition = (arg) => { docVt++; (typeof arg === 'function' ? arg : arg.update)(); };
  panel.startViewTransition = (arg) => { elVt++; (typeof arg === 'function' ? arg : arg.update)(); };

  window.applyDmaxPatchElements({ html: '<div id="panel">scoped</div>', vt: 'slide' });
  assert.equal(panel.textContent, 'scoped');
  assert.equal(elVt, 1);
  assert.equal(docVt, 0);

  delete panel.startViewTransition;
  window.applyDmaxPatchElements({ html: '<div id="panel">doc-fallback</div>', vt: 'slide' });
  assert.equal(panel.textContent, 'doc-fallback');
  assert.equal(docVt, 1);
});

test('consumeDmaxSseStream coalesces duplicate outer dm-element frames within a chunk but respects dm-signals barriers', async () => {
  const { window, document } = await page(`<div id="g">v0</div>`);
  let morphCalls = 0;
  const orig = window.applyDmaxPatchElements;
  window.applyDmaxPatchElements = (a) => { morphCalls++; return orig(a); };

  const chunk = [
    'event: dm-element\ndata: <div id="g">v1</div>\n\n',
    'event: dm-element\ndata: <div id="g">v2</div>\n\n',
    'event: dm-element\ndata: <div id="g">v3</div>\n\n',
    'event: dm-signals\ndata: {"seq":1}\n\n',
    'event: dm-element\ndata: <div id="g">v4</div>\n\n',
    'event: dm-element\ndata: <div id="g">v5</div>\n\n'
  ].join('');
  const bytes = new TextEncoder().encode(chunk);
  let sent = false;
  const body = { getReader: () => ({ read: async () => sent ? { done: true } : (sent = true, { done: false, value: bytes }) }) };
  const count = await window.consumeDmaxSseStream(body, 'test');

  assert.equal(count, 6, 'applied SSE count tracks all 6 events');
  assert.equal(morphCalls, 2, 'coalesced to 1 morph before dm-signals barrier + 1 after');
  assert.equal(document.getElementById('g').textContent, 'v5');
  assert.equal(window.dm.seq, 1);
});
