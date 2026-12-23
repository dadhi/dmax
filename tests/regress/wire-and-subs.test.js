const test = require('node:test');
const assert = require('node:assert/strict');
const { page } = require('./page');

test('O(1) swap-pop removeSiSub keeps remaining subscribers intact across first/middle/last removals', async () => {
  const { window } = await page(`<div data-m-si='{"n":0}'></div>`);
  const hits = [];
  const off1 = window.dmSub('n^not-immediate', (v) => hits.push('a:' + v));
  const off2 = window.dmSub('n^not-immediate', (v) => hits.push('b:' + v));
  const off3 = window.dmSub('n^not-immediate', (v) => hits.push('c:' + v));
  const off4 = window.dmSub('n^not-immediate', (v) => hits.push('d:' + v));

  // Remove first (swaps last 'd' into slot 0) and middle ('b')
  off1();
  off1(); // idempotent double-unsubscribe
  off2();
  window.dmSet('n', 1);
  assert.deepEqual(hits.slice().sort(), ['c:1', 'd:1']);

  // Remove swapped element ('d') and last ('c')
  hits.length = 0;
  off4();
  window.dmSet('n', 2);
  assert.deepEqual(hits, ['c:2']);

  hits.length = 0;
  off3();
  window.dmSet('n', 3);
  assert.deepEqual(hits, []);
});

test('rewire unbinds only changed/removed attributes while keeping sibling bindings live', async () => {
  const { window, document } = await page(`
    <div data-m-si='{"a":1,"b":10,"on":true}'></div>
    <div id="box" data-m-ex:.="dm.a + 1" data-m-cl+active="dm.on"></div>
  `);
  const box = document.getElementById('box');
  assert.equal(box.textContent, '2');
  assert.equal(box.classList.contains('active'), true);

  // Morph changes data-m-ex:. to read dm.b while keeping data-m-cl+active intact
  window.applyDmaxPatchElements({ html: '<div id="box" data-m-ex:.="dm.b + 5" data-m-cl+active="dm.on"></div>' });
  assert.equal(box.textContent, '15');
  assert.equal(box.classList.contains('active'), true);

  // Old dm.a binding must be unbound; new dm.b and untouched dm.on must stay live
  window.dmSet('a', 99);
  assert.equal(box.textContent, '15');
  window.dmSet('b', 20);
  assert.equal(box.textContent, '25');
  window.dmSet('on', false);
  assert.equal(box.classList.contains('active'), false);
});

test('interned single-root inferred triggers stay isolated from multi-signal expressions', async () => {
  const { window, document } = await page(`
    <div data-m-si='{"a":1,"b":10}'></div>
    <span id="s1" data-m-ex:.="window.__s1Calls = (window.__s1Calls || 0) + 1; return dm.a + 1"></span>
    <span id="s2" data-m-ex:.="dm.a + dm.b"></span>
    <span id="s3" data-m-ex:.="dm.a + 2"></span>
  `);
  const s1 = document.getElementById('s1'), s2 = document.getElementById('s2'), s3 = document.getElementById('s3');
  assert.equal(s1.textContent, '2');
  assert.equal(s2.textContent, '11');
  assert.equal(s3.textContent, '3');
  assert.equal(window.__s1Calls, 1);

  // Changing dm.b must update s2 ONLY and must NOT fire s1 (interned dm.a trigger stays single-root)
  window.dmSet('b', 20);
  assert.equal(s2.textContent, '21');
  assert.equal(window.__s1Calls, 1);

  window.dmSet('a', 5);
  assert.equal(s1.textContent, '6');
  assert.equal(s2.textContent, '25');
  assert.equal(s3.textContent, '7');
  assert.equal(window.__s1Calls, 2);
});

test('tryFastFn handles trig.*, el.*, unary, binary, and ternary expressions (incl. minified bundle)', async () => {
  const { window, document } = await page(`
    <div data-m-si='{"count":4,"flag":false}'></div>
    <span id="tr" data-m-ex:.@count="trig.root"></span>
    <span id="el" data-m-ex:.@count="el.id"></span>
    <span id="un" data-m-ex:.@flag="!dm.flag"></span>
    <span id="te" data-m-ex:.@count="dm.count > 5 ? 'hi' : 'lo'"></span>
  `);
  assert.equal(document.getElementById('tr').textContent, 'count');
  assert.equal(document.getElementById('el').textContent, 'el');
  assert.equal(document.getElementById('un').textContent, 'true');
  assert.equal(document.getElementById('te').textContent, 'lo');
  window.dmSet({ count: 9, flag: true });
  assert.equal(document.getElementById('tr').textContent, 'count');
  assert.equal(document.getElementById('un').textContent, 'false');
  assert.equal(document.getElementById('te').textContent, 'hi');
});
