const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');
const { JSDOM } = require('jsdom');

const ROOT = path.resolve(__dirname, '..', '..');

test('package.json main/module/types/exports all resolve to existing files', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  for (const field of ['main', 'module', 'types']) {
    assert.ok(pkg[field], `package.json missing ${field}`);
    assert.ok(fs.existsSync(path.join(ROOT, pkg[field])), `${field} target missing: ${pkg[field]}`);
  }
  assert.ok(pkg.exports && typeof pkg.exports === 'object', 'package.json exports map present');
  for (const [sub, target] of Object.entries(pkg.exports)) {
    const paths = typeof target === 'string' ? [target] : Object.values(target);
    for (const rel of paths) {
      assert.ok(fs.existsSync(path.join(ROOT, rel)), `exports["${sub}"] target missing: ${rel}`);
    }
  }
});

test('dmax.js, dm-style.js, and dm-tools.js execute cleanly in strict mode (browser ESM requirement)', () => {
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', runScripts: 'outside-only' });
  const ctx = dom.getInternalVMContext();
  try {
    for (const f of ['dmax.js', 'dm-style.js', 'dm-tools.js']) {
      const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
      new vm.Script(`"use strict";\n${src}`, { filename: f }).runInContext(ctx);
    }
    assert.equal(typeof dom.window.dmSet, 'function');
    assert.equal(typeof dom.window.dmStyle.exportCss, 'function');
    assert.equal(typeof dom.window.dmTools.auditUx, 'function');
    dom.window.dmTools.destroy();
  } finally {
    dom.window.close();
  }
});

test('zero-build .d.ts files declare every runtime symbol exported by dmax.js, dm-style.js, and dm-tools.js', () => {
  const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', runScripts: 'outside-only' });
  const ctx = dom.getInternalVMContext();
  const beforeKeys = new Set(Object.getOwnPropertyNames(dom.window));
  try {
    new vm.Script(fs.readFileSync(path.join(ROOT, 'dmax.js'), 'utf8'), { filename: 'dmax.js' }).runInContext(ctx);
    const dmaxGlobals = Object.getOwnPropertyNames(dom.window).filter((k) => !beforeKeys.has(k));
    const dmaxDts = fs.readFileSync(path.join(ROOT, 'dmax.d.ts'), 'utf8');
    const dmaxMjs = fs.readFileSync(path.join(ROOT, 'dmax.mjs'), 'utf8');
    for (const k of dmaxGlobals) {
      assert.ok(new RegExp(`\\b${k}\\b`).test(dmaxDts), `dmax.d.ts missing global symbol: ${k}`);
      assert.ok(new RegExp(`\\b${k}\\b`).test(dmaxMjs), `dmax.mjs missing ESM export: ${k}`);
    }

    new vm.Script(fs.readFileSync(path.join(ROOT, 'dm-style.js'), 'utf8'), { filename: 'dm-style.js' }).runInContext(ctx);
    const styleDts = fs.readFileSync(path.join(ROOT, 'dm-style.d.ts'), 'utf8');
    for (const k of Object.keys(dom.window.dmStyle)) {
      assert.ok(new RegExp(`\\b${k}\\b`).test(styleDts), `dm-style.d.ts missing dmStyle.${k}`);
    }

    new vm.Script(fs.readFileSync(path.join(ROOT, 'dm-tools.js'), 'utf8'), { filename: 'dm-tools.js' }).runInContext(ctx);
    const toolsDts = fs.readFileSync(path.join(ROOT, 'dm-tools.d.ts'), 'utf8');
    for (const k of Object.keys(dom.window.dmTools)) {
      assert.ok(new RegExp(`\\b${k}\\b`).test(toolsDts), `dm-tools.d.ts missing dmTools.${k}`);
    }
    dom.window.dmTools.destroy();
  } finally {
    dom.window.close();
  }
});

test('native ESM shims (dmax.mjs, dm-style.mjs, dm-tools.mjs) import and re-export live globals', async () => {
  const dom = new JSDOM('<!doctype html><body><div id="ok"></div></body>', { url: 'http://localhost/' });
  const saved = {};
  const keys = ['window', 'document', 'HTMLElement', 'Element', 'Node', 'CustomEvent', 'Event', 'MutationObserver', 'customElements', 'navigator', 'location', 'history', 'getComputedStyle', 'CSSStyleSheet', 'ShadowRoot'];
  for (const k of keys) {
    saved[k] = Object.getOwnPropertyDescriptor(globalThis, k);
    Object.defineProperty(globalThis, k, { value: dom.window[k], configurable: true, writable: true });
  }
  try {
    const dmaxMod = await import(pathToFileURL(path.join(ROOT, 'dmax.mjs')).href);
    assert.equal(typeof dmaxMod.dmSet, 'function');
    assert.equal(typeof dmaxMod.dmWc, 'function');
    assert.equal(dmaxMod.default, dmaxMod.dm);
    dmaxMod.dmSet('esmCheck', 42);
    assert.equal(dmaxMod.dm.esmCheck, 42);

    const styleMod = await import(pathToFileURL(path.join(ROOT, 'dm-style.mjs')).href);
    assert.equal(typeof styleMod.dmStyle.exportCss, 'function');
    assert.equal(styleMod.default, styleMod.dmStyle);

    const toolsMod = await import(pathToFileURL(path.join(ROOT, 'dm-tools.mjs')).href);
    assert.equal(typeof toolsMod.dmTools.auditUx, 'function');
    assert.equal(toolsMod.default, toolsMod.dmTools);
    toolsMod.dmTools.destroy();
  } finally {
    for (const k of keys) {
      if (saved[k]) Object.defineProperty(globalThis, k, saved[k]);
      else delete globalThis[k];
    }
    for (const k of ['dm', 'dmJsos', 'wireNode', 'dmScan', 'dmSet', 'dmBatch', 'dmSub', 'dmSel', 'dmSelAll', 'dmEl', 'dmGetHost', 'dmSetHost', 'dmAct', 'dmFetch', 'dmWc', 'applyDmaxPatchElements', 'applyDmaxPatchSigs', 'applyDmaxSse', 'consumeDmaxSseStream', 'dmStyle', 'dmTools']) {
      delete globalThis[k];
    }
    dom.window.close();
  }
});
