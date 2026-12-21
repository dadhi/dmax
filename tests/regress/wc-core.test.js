const test = require('node:test'), assert = require('node:assert')
const { page } = require('./page')

const flush = () => new Promise((r) => setTimeout(r, 10))

test('declarative data-m-wc^dom, ^dom.open and ^dom.closed attach the right shadow roots', async () => {
  const { document } = await page(
    '<template data-m-wc^dom="x-s-def"><span class="in">def</span></template>' +
    '<template data-m-wc^dom.open="x-s-open"><span class="in">open</span></template>' +
    '<template data-m-wc^dom.closed="x-s-closed"><span class="in" data-m-ex:.="wc.msg"></span></template>' +
    '<x-s-def id="a"></x-s-def>' +
    '<x-s-open id="b"></x-s-open>' +
    '<x-s-closed id="c" data-m-si:_wc=\'{"msg":"secret"}\'></x-s-closed>'
  )
  assert.ok(document.getElementById('a').shadowRoot, '^dom attaches open shadowRoot')
  assert.strictEqual(document.getElementById('a').shadowRoot.querySelector('.in').textContent, 'def')
  assert.ok(document.getElementById('b').shadowRoot, '^dom.open attaches open shadowRoot')
  assert.strictEqual(document.getElementById('b').shadowRoot.querySelector('.in').textContent, 'open')
  assert.strictEqual(document.getElementById('c').shadowRoot, null, '^dom.closed hides shadowRoot')
})

test('wc.* expression scope and automatic @_wc.* trigger inference work on WCs and plain data-m-si:_wc scopes', async () => {
  const { window, document } = await page(
    '<template data-m-wc="x-calc" data-m-wc-props="price:num qty:num label">' +
    '  <span class="lbl" data-m-ex:.="wc.label + \': \' + (wc.price * wc.qty)"></span>' +
    '  <button class="inc" data-m-ex:_wc.qty@.click="wc.qty + 1">+</button>' +
    '</template>' +
    '<x-calc id="c1" price="12" qty="2" label="A"></x-calc>' +
    '<x-calc id="c2" price="5" qty="4" label="B"></x-calc>' +
    '<div id="plain" data-m-si:_wc=\'{"open":false}\'>' +
    '  <button id="ptog" data-m-ex:_wc.open@.click="!wc.open">tog</button>' +
    '  <span id="pout" data-m-ex:.="wc.open ? \'ON\' : \'OFF\'"></span>' +
    '</div>'
  )
  assert.strictEqual(document.querySelector('#c1 .lbl').textContent, 'A: 24')
  assert.strictEqual(document.querySelector('#c2 .lbl').textContent, 'B: 20')
  assert.strictEqual(document.getElementById('pout').textContent, 'OFF')

  document.querySelector('#c1 .inc').click()
  assert.strictEqual(document.querySelector('#c1 .lbl').textContent, 'A: 36')
  assert.strictEqual(document.querySelector('#c2 .lbl').textContent, 'B: 20')

  document.getElementById('ptog').click()
  assert.strictEqual(document.getElementById('pout').textContent, 'ON')
  assert.strictEqual(window.dmGetHost(document.getElementById('c1'), 'qty'), 3)
})

test('typed data-m-wc-props (:num, :bool, :json, kebab-to-camel) coerce initial and mutated attributes into _wc', async () => {
  const { document } = await page(
    '<template data-m-wc="x-typed" data-m-wc-props="max-items:num is-open:bool cfg:json title">' +
    '  <span class="out" data-m-ex:.="[typeof wc.maxItems, wc.maxItems, typeof wc.isOpen, wc.isOpen, wc.cfg && wc.cfg.k, wc.title].join(\'|\')"></span>' +
    '</template>' +
    '<x-typed id="t" max-items="7" is-open="" cfg=\'{"k":"ok"}\' title="hi"></x-typed>'
  )
  const el = document.getElementById('t')
  assert.strictEqual(el.querySelector('.out').textContent, 'number|7|boolean|true|ok|hi')
  assert.strictEqual(el.maxItems, 7)
  assert.strictEqual(el.isOpen, true)

  el.setAttribute('max-items', '42')
  el.setAttribute('is-open', 'false')
  el.setAttribute('cfg', '{"k":"v2"}')
  el.setAttribute('title', 'next')
  assert.strictEqual(el.querySelector('.out').textContent, 'number|42|boolean|false|v2|next')

  el.maxItems = 99
  assert.strictEqual(el.querySelector('.out').textContent, 'number|99|boolean|false|v2|next')
})

test('data-m-no^children and WC ignoreChildren update host attrs on morph without wiping client children', async () => {
  const { window, document } = await page(
    '<template data-m-wc^no-children="x-island" data-m-wc-props="focus">' +
    '  <span class="lbl" data-m-ex:.="wc.focus"></span>' +
    '</template>' +
    '<div id="wrap">' +
    '  <x-island id="isl" focus="auth"></x-island>' +
    '  <div id="raw" data-m-no^children data-focus="auth"><canvas id="cv"></canvas></div>' +
    '  <span id="side">v1</span>' +
    '</div>'
  )
  const isl = document.getElementById('isl')
  const marker = document.createElement('i')
  marker.id = 'client-svg-state'
  isl.appendChild(marker)
  const cv = document.getElementById('cv')

  window.applyDmaxPatchElements({
    elements: '<div id="wrap"><x-island id="isl" focus="store"></x-island><div id="raw" data-m-no^children data-focus="store"></div><span id="side">v2</span></div>'
  })
  assert.strictEqual(document.getElementById('side').textContent, 'v2')
  assert.strictEqual(isl.getAttribute('focus'), 'store')
  assert.strictEqual(isl.querySelector('.lbl').textContent, 'store')
  assert.strictEqual(isl.querySelector('#client-svg-state'), marker, 'WC ignoreChildren kept client child across morph')
  assert.strictEqual(document.getElementById('raw').getAttribute('data-focus'), 'store')
  assert.strictEqual(document.getElementById('cv'), cv, 'data-m-no^children kept raw island child across morph')
})

test('Declarative Shadow DOM pre-existing shadowRoot hydrates without cloning template twice', async () => {
  const { window, document } = await page(
    '<template data-m-wc^dom.open="x-dsd" data-m-wc-props="count:num"><div class="fallback">CLIENT</div></template>' +
    '<div id="host-wrap"></div>'
  )
  // Simulate pre-existing DSD shadowRoot before host connects
  const host = document.createElement('x-dsd')
  host.setAttribute('count', '5')
  const sr = host.attachShadow({ mode: 'open' })
  sr.innerHTML = '<div class="ssr"><span class="v" data-m-ex:.="wc.count">5</span><button class="b" data-m-ex:_wc.count^inc@.click>+</button></div>'
  document.getElementById('host-wrap').appendChild(host)
  assert.strictEqual(sr.querySelector('.fallback'), null, 'did not clone client template over DSD')
  assert.strictEqual(sr.querySelector('.v').textContent, '5')
  sr.querySelector('.b').click()
  assert.strictEqual(sr.querySelector('.v').textContent, '6')
  assert.strictEqual(window.dmGetHost(host, 'count'), 6)
})

test('setup(host, ctx) runs on connect, survives DOM move, cleans up on disconnect, and re-wires on re-attach', async () => {
  const { window, document } = await page('<div id="box-a"></div><div id="box-b"></div>')
  window.log = []
  window.dmWc('x-life', '<span class="v" data-m-ex:.="wc.n"></span>', {
    props: 'n:num',
    setup(host, ctx) {
      window.log.push('up:' + ctx.get('n'))
      return () => window.log.push('down')
    }
  })
  const el = document.createElement('x-life')
  el.setAttribute('n', '1')
  document.getElementById('box-a').appendChild(el)
  assert.deepStrictEqual(window.log, ['up:1'])
  assert.strictEqual(el.querySelector('.v').textContent, '1')

  // Synchronous move to box-b: microtask disconnect must see isConnected === true and skip teardown
  document.getElementById('box-b').appendChild(el)
  await flush()
  assert.deepStrictEqual(window.log, ['up:1'])
  el.n = 2
  assert.strictEqual(el.querySelector('.v').textContent, '2')

  // True removal: cleanup runs and bindings unbind
  el.remove()
  await flush()
  assert.deepStrictEqual(window.log, ['up:1', 'down'])

  // Re-attach: re-wires cleanly without duplicating DOM children
  document.getElementById('box-a').appendChild(el)
  assert.deepStrictEqual(window.log, ['up:1', 'down', 'up:2'])
  assert.strictEqual(el.querySelectorAll('.v').length, 1)
  el.n = 3
  assert.strictEqual(el.querySelector('.v').textContent, '3')
})

test('closed shadow root subscriptions are cleaned up on disconnect (no signal leak)', async () => {
  const { window, document } = await page(
    '<div data-m-si=\'{"tick":0}\'></div>' +
    '<script>window.closedHits = 0;</script>' +
    '<template data-m-wc^dom.closed="x-closed-leak"><span data-m-ex:.@tick="(window.closedHits++, dm.tick)"></span></template>' +
    '<x-closed-leak id="cl"></x-closed-leak>'
  )
  assert.strictEqual(window.closedHits, 1)
  window.dmSet('tick', 1)
  assert.strictEqual(window.closedHits, 2)
  document.getElementById('cl').remove()
  await flush()
  window.dmSet('tick', 2)
  assert.strictEqual(window.closedHits, 2, 'closed shadow root binding stopped firing after disconnect')
})

test('per-instance async WC action isolates ^stat._wc.req and _wc.hits across siblings', async () => {
  const { document } = await page(
    '<script>' +
    'window.fetch = async (url) => ({ ok: true, status: 200, headers: new Headers({ "content-type": "application/json" }), json: async () => ({ q: String(url) }) });' +
    '</script>' +
    '<template data-m-wc="x-fetch" data-m-wc-props="scope">' +
    '  <button class="go" data-m-get^stat._wc.req:_wc.res@.click="\'/api/\' + wc.scope">go</button>' +
    '  <span class="out" data-m-ex:.="wc.res ? wc.res.q : \'-\'"></span>' +
    '  <span class="done" data-m-ex:.="wc.req && wc.req.complete ? \'done\' : \'wait\'"></span>' +
    '</template>' +
    '<x-fetch id="f1" scope="alpha"></x-fetch>' +
    '<x-fetch id="f2" scope="beta"></x-fetch>'
  )
  document.querySelector('#f1 .go').click()
  await flush()
  assert.strictEqual(document.querySelector('#f1 .out').textContent, '/api/alpha')
  assert.strictEqual(document.querySelector('#f1 .done').textContent, 'done')
  assert.strictEqual(document.querySelector('#f2 .out').textContent, '-')
  assert.strictEqual(document.querySelector('#f2 .done').textContent, 'wait')
})

test('formAssociated option wires ElementInternals setFormValue and form callbacks', async () => {
  const { window, document } = await page('<div id="wrap"></div>')
  window.formEvents = []
  window.HTMLElement.prototype.attachInternals = function () { return { vals: [], setFormValue(v) { this.vals.push(v) } } }
  window.dmWc('x-field', '<input>', {
    props: 'value',
    mode: 'open',
    delegatesFocus: true,
    formAssociated: true,
    onFormReset(h) { window.formEvents.push('reset'); h.value = 'init' },
    onFormDisabled(h, d) { window.formEvents.push('disabled:' + d) }
  })
  const fld = document.createElement('x-field')
  fld.setAttribute('value', 'hello')
  document.getElementById('wrap').appendChild(fld)
  assert.strictEqual(window.customElements.get('x-field').formAssociated, true)
  assert.deepStrictEqual(fld._internals.vals, ['hello'])
  fld.value = 'world'
  assert.deepStrictEqual(fld._internals.vals, ['hello', 'world'])
  fld.formResetCallback()
  fld.formDisabledCallback(true)
  assert.deepStrictEqual(window.formEvents, ['reset', 'disabled:true'])
  assert.strictEqual(fld.value, 'init')
})

test('examples/wc-standalone.html and examples/wc-synergy.html boot and run cleanly with zero errors', async () => {
  const fs = require('fs'), path = require('path'), { JSDOM, VirtualConsole } = require('jsdom')
  const dmaxSrc = fs.readFileSync(path.join(__dirname, '..', '..', 'dmax.js'), 'utf8')
  const loadExample = (rel) => new Promise((resolve) => {
    const raw = fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8')
      .replace('<script src="../dmax.js"></script>', () => `<script>${dmaxSrc}</script>`)
    const errors = [], vc = new VirtualConsole()
    vc.on('error', (...a) => errors.push(a.map(String).join(' ')))
    vc.on('jsdomError', (e) => errors.push(String(e && e.message || e)))
    const dom = new JSDOM(raw, { url: 'http://localhost/' + rel, runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc })
    dom.window.addEventListener('load', () => resolve({ window: dom.window, document: dom.window.document, errors }))
  })

  // 1. wc-standalone.html
  const s1 = await loadExample('examples/wc-standalone.html')
  assert.deepStrictEqual(s1.errors, [], 'wc-standalone errors: ' + s1.errors.join('; '))
  assert.strictEqual(s1.document.querySelector('#c1 .counter-val').textContent, '3')
  s1.document.querySelectorAll('#c1 button')[1].click()
  assert.strictEqual(s1.document.querySelector('#c1 .counter-val').textContent, '4')
  assert.strictEqual(s1.document.querySelector('#c2 .counter-val').textContent, '20')
  assert.ok(s1.document.querySelector('dm-copy-btn').shadowRoot, 'dm-copy-btn has open shadow root')

  // 2. wc-synergy.html
  const s2 = await loadExample('examples/wc-synergy.html')
  assert.deepStrictEqual(s2.errors, [], 'wc-synergy errors: ' + s2.errors.join('; '))
  const isl = s2.document.getElementById('code-map')
  const svgBefore = isl.querySelector('svg.graph')
  s2.window.dmSetHost(isl, 'panX', 45)
  s2.window.pushServerMorph()
  assert.strictEqual(s2.document.getElementById('kpi-tick').textContent, '1')
  assert.strictEqual(isl.querySelector('svg.graph'), svgBefore, 'SVG island survived server morph')
  assert.strictEqual(s2.window.dmGetHost(isl, 'panX'), 45, 'panX state survived server morph')
  assert.strictEqual(isl.getAttribute('active-node'), 'api')

  // Server fragment patched into <dm-inspector> reacts to wc.filter
  s2.window.injectServerFragment()
  assert.strictEqual(s2.document.querySelector('#insp-body strong').textContent, 'API')
  s2.window.dmSetHost(s2.document.getElementById('insp'), 'filter', 'graph')
  assert.strictEqual(s2.document.querySelector('#insp-body strong').textContent, 'GRAPH')

  // Floating note survives DOM move and increments cleanup count on real removal
  s2.window.moveFloatNote()
  await flush()
  assert.strictEqual(s2.window.dm.noteCleanups, 0)
  s2.window.toggleFloatNote()
  await flush()
  assert.strictEqual(s2.window.dm.noteCleanups, 1)
})

test('data-m-sh^hidden and ^until-found toggle native hidden attribute without inline styles and survive morph', async () => {
  const { window, document } = await page(`
    <div id="app" data-m-si='{"open":false,"found":false}'>
      <p id="p1" data-m-sh^hidden="dm.open">Hidden panel</p>
      <p id="p2" data-m-sh^until-found="dm.found">Searchable panel</p>
    </div>
  `)
  const p1 = document.getElementById('p1')
  const p2 = document.getElementById('p2')
  assert.strictEqual(p1.getAttribute('hidden'), '')
  assert.strictEqual(p1.getAttribute('style'), null)
  assert.strictEqual(p2.getAttribute('hidden'), 'until-found')
  assert.strictEqual(p2.getAttribute('style'), null)

  // Morphing server HTML without hidden attribute preserves binding-owned hidden state
  window.applyDmaxPatchElements({
    elements: `<div id="app" data-m-si='{"open":false,"found":false}'><p id="p1" data-m-sh^hidden="dm.open">Hidden panel v2</p><p id="p2" data-m-sh^until-found="dm.found">Searchable panel v2</p></div>`
  })
  assert.strictEqual(p1.textContent, 'Hidden panel v2')
  assert.strictEqual(p1.getAttribute('hidden'), '')
  assert.strictEqual(p2.getAttribute('hidden'), 'until-found')

  window.dmSet('open', true)
  window.dmSet('found', true)
  assert.strictEqual(p1.hasAttribute('hidden'), false)
  assert.strictEqual(p2.hasAttribute('hidden'), false)
  assert.strictEqual(p1.getAttribute('style'), null)
})

test('dmWc setup ctx.state() toggles ElementInternals.states and opts.onMove wires connectedMoveCallback', async () => {
  const { window, document } = await page('<div id="host-wrap"></div>')
  window.HTMLElement.prototype.attachInternals = function () {
    return { states: new Set() }
  }
  const moved = []
  let setBusy = null
  window.dmWc('x-stateful', '<span>ok</span>', {
    setup(host, { state }) {
      state('ready', true)
      setBusy = (on) => state('busy', on)
    },
    onMove(host) { moved.push(host.id) }
  })
  const el = document.createElement('x-stateful')
  el.id = 's1'
  document.getElementById('host-wrap').appendChild(el)
  assert.strictEqual(el._internals.states.has('ready'), true)
  setBusy(true)
  assert.strictEqual(el._internals.states.has('busy'), true)
  setBusy(false)
  assert.strictEqual(el._internals.states.has('busy'), false)
  assert.strictEqual(typeof el.connectedMoveCallback, 'function')
  el.connectedMoveCallback()
  assert.deepStrictEqual(moved, ['s1'])
})

test('morphChildren non-moveBefore fallback preserves open modal dialog and open popover', async () => {
  const { window, document } = await page(`
    <div id="box">
      <div id="a">A</div>
      <div id="b">B</div>
      <div id="c">C</div>
      <dialog id="dlg" open>Modal</dialog>
      <div id="pop" popover>Popover</div>
    </div>
  `)
  const box = document.getElementById('box')
  const dlg = document.getElementById('dlg')
  const pop = document.getElementById('pop')
  // Force non-moveBefore fallback path and simulate native close-on-remove + reopen hooks
  delete box.moveBefore
  let modalReopened = 0, popReopened = 0
  dlg.open = true
  dlg.matches = (sel) => sel === ':modal'
  dlg.showModal = () => { modalReopened++; dlg.open = true }
  pop.matches = (sel) => sel === ':popover-open'
  pop.showPopover = () => { popReopened++ }
  const origInsert = box.insertBefore.bind(box)
  box.insertBefore = (node, ref) => {
    if (node === dlg) dlg.open = false // mimic browser closing modal dialog on remove/insertBefore
    return origInsert(node, ref)
  }

  // Keep a,b,c as the LIS (len 3) and reverse pop,dlg ahead of them so both pop and dlg genuinely move
  window.applyDmaxPatchElements({
    elements: '<div id="box"><div id="pop" popover>Popover</div><dialog id="dlg" open>Modal</dialog><div id="a">A</div><div id="b">B</div><div id="c">C</div></div>'
  })
  assert.strictEqual(modalReopened, 1, 'modal dialog reopened after non-moveBefore insertBefore')
  assert.strictEqual(dlg.open, true)
  assert.strictEqual(popReopened, 1, 'popover reopened after non-moveBefore insertBefore')
})

test('Light-DOM projectSlots projects plain text nodes while preserving whitespace-only fallback', async () => {
  const { document } = await page(`
    <template data-m-wc="x-badge"><em class="b"><slot>Default</slot></em></template>
    <x-badge id="b1">New!</x-badge>
    <x-badge id="b2">   </x-badge>
  `)
  assert.strictEqual(document.querySelector('#b1 em.b').textContent, 'New!')
  assert.strictEqual(document.querySelector('#b2 em.b').textContent, 'Default')
})

test('formAssociated syncs FormValue on directive _wc.value writes and setup ctx.sub() reacts & cleans up', async () => {
  const { window, document } = await page('<div id="w"></div>')
  const synced = [], seen = []
  window.HTMLElement.prototype.attachInternals = function () {
    return { setFormValue: (v) => synced.push(v), states: new Set() }
  }
  window.dmWc('x-input-sub', '<input data-m-ex:.value="wc.value || \'\'" data-m-ex:_wc.value@.input="el.value">', {
    props: 'value', mode: 'open', formAssociated: true,
    setup(_host, { sub }) { sub('value', (v) => seen.push(v)) }
  })
  const el = document.createElement('x-input-sub')
  el.setAttribute('value', 'init')
  document.getElementById('w').appendChild(el)
  assert.deepStrictEqual(synced, ['init'])
  assert.deepStrictEqual(seen, ['init'])
  const inp = el.shadowRoot.querySelector('input')
  inp.value = 'typed'
  inp.dispatchEvent(new window.Event('input', { bubbles: true }))
  assert.deepStrictEqual(synced, ['init', 'typed'])
  assert.deepStrictEqual(seen, ['init', 'typed'])
  el.remove()
  await flush()
  window.dmSetHost(el, 'value', 'after-remove')
  assert.deepStrictEqual(seen, ['init', 'typed'], 'sub() cleaned up on disconnect')
})

test('setPr normalizes null/undefined to empty string on form control .value (enabling ^rw on empty _wc props)', async () => {
  const { window, document } = await page(`
    <template data-m-wc="x-empty-rw" data-m-wc-props="value">
      <input class="in" data-m-ex@.input^rw@_wc.value>
    </template>
    <x-empty-rw id="e1"></x-empty-rw>
  `)
  const host = document.getElementById('e1')
  const inp = host.querySelector('input.in')
  assert.strictEqual(inp.value, '', 'undefined _wc.value binds to empty string, not "undefined"')
  window.dmSetHost(host, 'value', null)
  assert.strictEqual(inp.value, '', 'null _wc.value binds to empty string, not "null"')
  inp.value = 'abc'
  inp.dispatchEvent(new window.Event('input', { bubbles: true }))
  assert.strictEqual(window.dmGetHost(host, 'value'), 'abc')
})

test('dmSetHost and ctx.set object form batch multiple host prop updates into one notification', async () => {
  const { window, document } = await page('<div id="w"></div>')
  let paints = 0, setBatch
  window.dmWc('x-batch-host', '<span class="xy" data-m-ex:.="(wc.x || 0) + \',\' + (wc.y || 0)"></span>', {
    setup(_host, { set, sub }) {
      setBatch = set
      sub('', () => { paints++ })
    }
  })
  const el = document.createElement('x-batch-host')
  document.getElementById('w').appendChild(el)
  paints = 0
  window.dmSetHost(el, { x: 10, y: 20 })
  assert.strictEqual(paints, 1, 'dmSetHost(host, obj) batches multiple keys into one subscriber flush')
  assert.strictEqual(el.querySelector('.xy').textContent, '10,20')
  setBatch({ x: 30, y: 40 })
  assert.strictEqual(paints, 2, 'ctx.set(obj) batches multiple keys into one subscriber flush')
  assert.strictEqual(el.querySelector('.xy').textContent, '30,40')
})
