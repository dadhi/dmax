// Runs each examples/*.html pattern sample in jsdom against its own in-page fake server.
// `node tests/examples.e2e.js [page-name]` runs one page.
const assert = require('assert')
const fs = require('fs')
const path = require('path')
const { pathToFileURL } = require('url')
const { JSDOM, VirtualConsole } = require('jsdom')

let current = null // the page being tested, for the failure report
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const until = async (fn, ms = 4000) => {
  for (const t0 = Date.now(); ; await sleep(10)) {
    try { const v = fn(); if (v) return v } catch (_) {}
    if (Date.now() - t0 > ms) throw new Error('timeout waiting for: ' + fn)
  }
}

// Loads one page. jsdom 27 lacks IntersectionObserver, dialog methods, invoker commands and a usable localStorage on file: URLs: stubbed here.
async function load(name, query = '', { scaleInterval = 1, shared = { store: {}, bus: new Set() } } = {}) {
  const file = path.join(__dirname, '..', 'examples', name + '.html')
  const calls = [], ios = [], errors = [], { store, bus } = shared
  const vc = new VirtualConsole()
  for (const k of ['error', 'warn']) vc.on(k, (...a) => errors.push(a.join(' ')))
  vc.on('jsdomError', (e) => errors.push(String(e.stack || e)))
  const dom = new JSDOM(fs.readFileSync(file, 'utf8'), {
    url: pathToFileURL(file).href + query, runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, virtualConsole: vc,
    beforeParse(win) {
      Object.assign(win, { ReadableStream, TextEncoder, TextDecoder })
      win.IntersectionObserver = class {
        constructor(cb) { this.cb = cb; this.els = new Set(); ios.push(this) }
        observe(el) { this.els.add(el) }
        unobserve(el) { this.els.delete(el) }
        disconnect() { this.els.clear() }
        fire(el) { this.cb([{ target: el, isIntersecting: true, intersectionRatio: 1 }]) }
      }
      // as in browsers, an element inside a hidden ancestor cannot take focus
      const focus = win.HTMLElement.prototype.focus
      win.HTMLElement.prototype.focus = function (...a) { if (!this.closest('[hidden]')) focus.apply(this, a) }
      const dlg = win.HTMLDialogElement.prototype
      dlg.showModal = dlg.show = function () { this.setAttribute('open', '') }
      dlg.close = function () { this.removeAttribute('open') }
      // invoker commands: <button commandfor=id command=show-modal|close|--custom>
      Object.defineProperty(win.HTMLButtonElement.prototype, 'commandForElement', { configurable: true, get() { return win.document.getElementById(this.getAttribute('commandfor') || '') } })
      win.document.addEventListener('click', (e) => {
        const b = e.target.closest && e.target.closest('[commandfor]'), t = b && win.document.getElementById(b.getAttribute('commandfor'))
        if (!t) return
        const cmd = b.getAttribute('command') || ''
        t.dispatchEvent(Object.assign(new win.Event('command'), { command: cmd, source: b }))
        if (cmd === 'show-modal' && t.showModal) t.showModal()
        else if (cmd === 'close' && t.close) t.close()
      })
      // two tabs of one browser share storage and a channel
      win.BroadcastChannel = class { constructor() { bus.add(this) } postMessage(data) { for (const c of bus) if (c !== this) setTimeout(() => c.onmessage && c.onmessage({ data }), 0) } }
      const sess = {}
      Object.defineProperty(win, 'localStorage', { value: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] } })
      Object.defineProperty(win, 'sessionStorage', { value: { getItem: (k) => (k in sess ? sess[k] : null), setItem: (k, v) => (sess[k] = String(v)), removeItem: (k) => delete sess[k] } })
      // record every request the page's fake server answers
      let impl
      Object.defineProperty(win, 'fetch', { configurable: true, get: () => impl, set: (f) => { impl = (u, i = {}) => (calls.push([i.method || 'GET', String(u), i.body ?? null]), f(u, i)) } })
      // a poll of 5 s would make the test slow: intervals of a second or more run scaleInterval times faster
      if (scaleInterval !== 1) { const si = win.setInterval; win.setInterval = (fn, ms, ...a) => si.call(win, fn, ms >= 1000 ? ms / scaleInterval : ms, ...a) }
    }
  })
  const { window } = dom, { document } = window
  current = { errors, calls, document }
  await until(() => (name === 'index' || window.dm) && document.readyState === 'complete')
  await sleep(20)
  const fire = (el, type, init = {}) => el.dispatchEvent(new window.Event(type, { bubbles: true, cancelable: true, ...init }))
  const key = (el, k) => { const e = new window.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }); el.dispatchEvent(e); return e }
  const finish = () => { assert.deepStrictEqual(errors, [], 'no console errors:\n' + errors.join('\n')); window.close() }
  return { window, document, calls, ios, fire, key, finish, shared, dm: window.dm, $: (s, r = document) => r.querySelector(s), $$: (s, r = document) => [...r.querySelectorAll(s)] }
}

const pages = {
  async 'contacts-list'() {
    const p = await load('contacts-list')
    const { window, document, calls, ios, fire, $, $$, dm } = p
    const rows = () => $$('#rows tr[id^=c]'), names = () => rows().map((r) => r.children[1].textContent)
    // 1. first page: 20 rows and the sentinel for page 2
    await until(() => rows().length === 20)
    assert.strictEqual($('#more').getAttribute('data-m-get@_viewed+q'), '/api/contacts?page=2')
    assert.deepStrictEqual(calls[0].slice(0, 2), ['GET', '/api/contacts?q='])

    // 2. three quick keystrokes make one request that carries q and nothing else
    const input = $('input[type=search]'), before = calls.length
    for (const v of ['a', 'ad', 'ada']) { input.value = v; fire(input, 'input') }
    await until(() => dm.count === 5)
    assert.deepStrictEqual(calls.slice(before).map((c) => c[1]), ['/api/contacts?q=ada'])
    // 3. results match and the count agrees
    assert(names().every((n) => /ada/i.test(n)))
    assert.strictEqual(rows().length, dm.count)
    assert.strictEqual($('output').textContent, '5 matches')
    assert.strictEqual($('#more'), null, 'all hits fit on one page: no sentinel')

    // 4. scrolling: the sentinel loads rows 21-40 and is replaced; the last page removes it
    input.value = ''; fire(input, 'input')
    await until(() => dm.count === 60 && rows().length === 20)
    const sentinel = $('#more'), io = ios.find((i) => i.els.has(sentinel))
    assert(io, 'sentinel is observed')
    io.fire(sentinel)
    await until(() => rows().length === 40)
    assert.deepStrictEqual(calls.at(-1).slice(0, 2), ['GET', '/api/contacts?page=2&q='])
    assert.strictEqual($('#more').getAttribute('data-m-get@_viewed+q'), '/api/contacts?page=3')
    assert.notStrictEqual($('#more'), sentinel, 'old sentinel is gone')
    assert.strictEqual(rows()[20].id, 'c21')
    const io3 = ios.find((i) => i.els.has($('#more')))
    io3.fire($('#more'))
    await until(() => rows().length === 60 && !$('#more'))

    // 5. bulk update with a plain form: ticks 1 and 3, choose inactive, submit
    for (const id of [1, 3]) { const b = $(`#c${id} input`); b.checked = true }
    $('select[name=status]').value = 'inactive'
    fire($('#bulk'), 'submit')
    assert.strictEqual(dm._bulk.busy, true)
    await until(() => dm._bulk.complete === true)
    const put = calls.find((c) => c[0] === 'PUT')
    assert.strictEqual(put[1], '/api/contacts/status')
    assert.strictEqual(put[2], 'status=inactive&ids=1&ids=3')
    assert.strictEqual($('#c1').lastElementChild.textContent, 'inactive')
    assert.strictEqual($('#c3').lastElementChild.textContent, 'inactive')
    assert.strictEqual($('#c2').lastElementChild.textContent, 'active')
    assert.strictEqual($$('input[name=ids]:checked').length, 0, 'boxes clear when the server answers')
    assert.strictEqual(dm._bulk.busy, false)
    assert.strictEqual($('fieldset').disabled, false)
    p.finish()
  },

  async 'contact-edit'() {
    const p = await load('contact-edit')
    const { window, calls, fire, $, $$, dm } = p
    const edit = (id) => $(`#c${id} button`), form = () => $('#edit-form'), field = (n) => $(`#edit-form [name=${n}]`), dialog = $('#edit')
    await until(() => $$('#rows tr').length === 5)
    assert.strictEqual(dialog.hasAttribute('open'), false)

    // 1. Edit opens the dialog at once with "Loading…", then the server fills the form
    edit(2).click()
    assert.strictEqual(dialog.hasAttribute('open'), true, 'the platform opens the dialog, dmax does not')
    assert.strictEqual($('dialog > p').hidden, false)
    assert.strictEqual(form().parentElement.hidden, true)
    await until(() => field('email'))
    assert.deepStrictEqual(calls.at(-1).slice(0, 2), ['GET', '/api/contacts/2/form'])
    assert.strictEqual(field('email').value, 'ben.ito@example.test')
    await until(() => $('dialog > p').hidden === true)
    assert.strictEqual(form().parentElement.hidden, false)
    assert.strictEqual(window.document.activeElement, field('name'), 'the form arrives after showModal, so it focuses its first field')

    // 2. a taken email: one request after the pause; the message reaches the input and blocks the form
    field('email').value = 'ada.park@example.test'
    fire(field('email'), 'input')
    await until(() => dm.err.email)
    assert.strictEqual(dm.err.email, 'Already used by Ada Park')
    assert.strictEqual(field('email').validationMessage, 'Already used by Ada Park')
    assert.strictEqual($('#edit-form output').textContent, 'Already used by Ada Park')
    assert.strictEqual(form().checkValidity(), false)
    assert.strictEqual(calls.filter((c) => c[1].endsWith('/check')).length, 1)

    // 3. a free email clears it
    field('email').value = 'ben.new@example.test'
    fire(field('email'), 'input')
    await until(() => dm.err.email == null)
    assert.strictEqual(field('email').validationMessage, '')
    assert.strictEqual(form().checkValidity(), true)
    field('name').value = ''
    assert.strictEqual(form().checkValidity(), false, 'required is a client rule: no request')
    field('name').value = 'Ben Ito-Ng'

    // 4. save sends the form; 6. the row waits for the answer
    fire(form(), 'submit')
    const put = calls.at(-1)
    assert.deepStrictEqual(put, ['PUT', '/api/contacts/2', 'name=Ben+Ito-Ng&email=ben.new%40example.test'])
    assert.strictEqual($('#c2').textContent.includes('Ben Ito-Ng'), false, 'no optimistic update')
    await until(() => $('#toast').textContent === 'Saved')
    assert(/Ben Ito-Ng/.test($('#c2').textContent) && /ben\.new@example\.test/.test($('#c2').textContent))

    // Cancel closes; the next Edit shows the next contact, not what was typed before
    $('[command=close]').click()
    assert.strictEqual(dialog.hasAttribute('open'), false)
    field('name').value = 'typed and abandoned'
    edit(3).click()
    await until(() => field('name') && field('name').value === 'Cleo Rossi')
    assert.strictEqual(field('email').value, 'cleo.rossi@example.test')
    assert.strictEqual(dialog.hasAttribute('open'), true, 'form patches leave the dialog alone')

    // 5. the race: the server still refuses a taken email
    const row2 = $('#c2').textContent
    await window.dmFetch('/api/contacts/2', { method: 'PUT', body: 'name=Ben+Ito-Ng&email=ada.park%40example.test' })
    assert.strictEqual($('#c2').textContent, row2)
    assert.strictEqual($('#toast').textContent, 'Not saved: email already used')
    p.finish()
  },

  async 'todos-live'() {
    const p = await load('todos-live')
    const { window, calls, fire, $, $$, dm } = p
    const lis = () => $$('#todos li'), pressed = (id) => $(`#t${id} button`).getAttribute('aria-pressed')
    // 1. one stream, seeded list
    await until(() => lis().length === 3)
    assert.strictEqual(calls.filter((c) => c[1] === '/api/todos/stream').length, 1)
    assert.match($('#todos p').textContent, /2 left · 1 viewer$/)

    // 2. add: the command answer clears the input through the signal; the new row comes from the stream
    const input = $('input[name=title]')
    input.value = 'Write tests'; fire(input, 'input')
    fire($('form'), 'submit')
    assert.deepStrictEqual(calls.at(-1), ['POST', '/api/todos', 'title=Write+tests'])
    assert.strictEqual(lis().length, 3, 'nothing is rendered by the command itself')
    await until(() => lis().length === 4)
    assert.strictEqual(dm.title, '')
    assert.strictEqual(input.value, '')
    assert.strictEqual($$('#todos li span').pop().textContent, 'Write tests')

    // 3. toggle: the button flips only when the server's render arrives
    assert.strictEqual(pressed(1), 'false')
    $('#t1 button').click()
    assert.strictEqual(pressed(1), 'false')
    await until(() => pressed(1) === 'true')
    assert.strictEqual($('#t1').hasAttribute('data-done'), true)
    assert.deepStrictEqual(calls.at(-1), ['POST', '/api/todos/1/toggle', null])

    // 4. the filter is one signal bound to main[data-filter]
    window.location.hash = '#/active'; fire(window, 'hashchange')
    await until(() => $('main').dataset.filter === 'active')
    window.location.hash = ''; fire(window, 'hashchange')
    await until(() => $('main').dataset.filter === 'all')

    // 5. another viewer's change shows up with no action in this page
    window.fakeServer.command({ op: 'add', title: 'From another tab' })
    await until(() => lis().length === 5 && /From another tab/.test($('#todos').textContent))

    // 6. unchanged rows are skipped by data-m-v: a local edit of t1's text survives the next render, a changed row is updated
    const t1 = $('#t1'); t1.marker = 1; t1.querySelector('span').textContent = 'LOCAL'
    $('#t3 button').click()
    await until(() => pressed(3) === 'true')
    assert.strictEqual($('#t1'), t1)
    assert.strictEqual(t1.marker, 1)
    assert.strictEqual(t1.querySelector('span').textContent, 'LOCAL', 'same data-m-v: subtree not diffed')

    // 7. viewers count open streams; delete and clear done go through the same stream
    window.dmFetch('/api/todos/stream', { sse: true, key: 'second-viewer' })
    await until(() => /2 viewers$/.test($('#todos p').textContent))
    window.dmFetch.abort('second-viewer')
    await until(() => /1 viewer$/.test($('#todos p').textContent))
    $('#t3 button[aria-label^=Delete]').click()
    await until(() => lis().length === 4)
    $('#todos > button').click()
    await until(() => lis().every((li) => !li.hasAttribute('data-done')))
    assert.deepStrictEqual(calls.at(-1), ['DELETE', '/api/todos/done', null])

    // 8. a second tab: same list, both count two viewers, a change in one reaches the other, closing it drops the count
    const tab2 = await load('todos-live', '', { shared: p.shared })
    await until(() => tab2.$$('#todos li').length === 2 && /2 viewers$/.test(tab2.$('#todos p').textContent))
    await until(() => /2 viewers$/.test($('#todos p').textContent))
    tab2.$('#t4 button[aria-label^=Delete]').click()
    await until(() => lis().length === 1)
    tab2.fire(tab2.window, 'pagehide')
    await until(() => /1 viewer$/.test($('#todos p').textContent))
    tab2.finish()
    p.finish()
  },

  async 'job-progress'() {
    const p = await load('job-progress', '?ms=40')
    const { window, calls, fire, $, $$, dm } = p
    const [importBtn, cancelBtn] = $$('form button'), bar = $('progress'), stage = () => $('output').textContent
    assert.strictEqual(importBtn.disabled, false)
    assert.strictEqual(cancelBtn.disabled, true)

    // 1. submit: the form is posted, the button is busy while the answer streams
    fire($('form'), 'submit')
    assert.deepStrictEqual(calls.at(-1), ['POST', '/api/import', 'rows=40'])
    assert.strictEqual(dm._job.busy, true)
    assert.strictEqual(importBtn.disabled, true)
    assert.strictEqual(cancelBtn.disabled, false)

    // 4. pct arrives as signals; #log grows by append, its nodes are never re-rendered
    await until(() => $('#log li'))
    const log = $('#log'), first = $('#log li')
    assert.match(stage(), /^(Validating|Saving)$/)
    await until(() => $('#log li.err'))
    assert.strictEqual($('#log'), log)
    assert.strictEqual($('#log li'), first)

    // 2. the end: Done, one rejected row, the button is back
    await until(() => dm._job.busy === false)
    assert.strictEqual(dm.job.pct, 100)
    assert.strictEqual(bar.value, 100)
    assert.match(stage(), /^Done: 39 saved, 1 rejected$/)
    assert.strictEqual($$('#log li.err').length, 1)
    assert.strictEqual(importBtn.disabled, false)
    assert.strictEqual(window.fakeServer.live, 0)

    // 3. cancel after the first tick: busy ends, the bar freezes, nothing more arrives
    fire($('form'), 'submit')
    await until(() => dm.job.stage === 'Saving')
    cancelBtn.click()
    assert.strictEqual(dm._job.busy, false)
    assert.strictEqual(stage(), 'Cancelled')
    const frozen = bar.value, lines = $$('#log li').length
    assert(frozen < 100)
    await sleep(250)
    assert.strictEqual(window.fakeServer.live, 0, 'the server stopped its timer')
    assert.strictEqual(bar.value, frozen)
    assert.strictEqual($$('#log li').length, lines)
    assert.strictEqual(stage(), 'Cancelled')
    assert.strictEqual(importBtn.disabled, false)
    p.finish()
  },

  async 'metrics-live'() {
    const p = await load('metrics-live', '?ms=60', { scaleInterval: 100 })
    const { window, calls, fire, $, $$, dm } = p
    const hosts = $$('dm-spark'), pts = (h) => h._wc.pts, row = (id) => $(`#ep-${id}`), order = () => $$('#top-rows tr').map((r) => r.id.slice(3))
    // 1. the component is declared by the template
    assert(window.customElements.get('dm-spark'))
    assert.strictEqual(hosts.length, 3)

    // 3. the table renders; mark one row and edit its text, then watch a render that changes another row
    await until(() => $$('#top-rows tr').length === 5)
    const orders = row('orders'); orders.marker = 1; orders.querySelector('td').textContent = 'LOCAL'
    const items = row('items').children[1].textContent

    // 2. after 3 ticks every host has 3 points and its own series
    await until(() => hosts.every((h) => pts(h) && pts(h).length >= 3))
    assert.strictEqual(typeof dm.m.cpu, 'number')
    hosts.forEach((h) => assert.strictEqual(h.querySelector('polyline').getAttribute('points').split(' ').length, pts(h).length))
    assert.notDeepStrictEqual(pts(hosts[0]).slice(0, 3), pts(hosts[1]).slice(0, 3))
    assert.strictEqual(hosts[0].querySelector('svg').getAttribute('aria-label'), 'CPU % trend')
    assert.match(hosts[0].querySelector('figcaption').textContent, new RegExp('^CPU %: ' + pts(hosts[0]).at(-1) + '$'))
    await until(() => row('items').children[1].textContent !== items)
    assert.strictEqual(row('orders'), orders)
    assert.strictEqual(orders.marker, 1)
    assert.strictEqual(orders.querySelector('td').textContent, 'LOCAL', 'unchanged data-m-v: subtree not diffed')

    // 4. the sort intent is posted; the answer re-sorts; later stream renders keep the pick (the select is outside the morph)
    assert.deepStrictEqual(order().slice(0, 2), ['orders', 'items'])
    const select = $('select')
    select.value = 'err'; fire(select, 'change')
    assert.deepStrictEqual(calls.at(-1), ['POST', '/api/metrics/view', 'sort=err'])
    await until(() => order()[0] === 'login')
    const v = window.fakeServer.eps[3].v
    await until(() => window.fakeServer.eps[3].v > v)
    assert.strictEqual(select.value, 'err')
    assert.strictEqual(order()[0], 'login')

    // 5. the health tile is polled
    await until(() => calls.filter((c) => c[1] === '/api/health').length >= 3)
    assert.strictEqual(dm.health.status, 'ok')
    assert.strictEqual($('output').textContent, 'ok')

    // 6. the stream drops: the banner shows and the server stops ticking
    assert.strictEqual($('[role=status]').hidden, true)
    dm._live.abort()
    assert.strictEqual($('[role=status]').hidden, false)
    await sleep(60)
    assert.strictEqual(window.fakeServer.live, 0)
    const n = pts(hosts[0]).length
    await sleep(200)
    assert.strictEqual(pts(hosts[0]).length, n)
    p.finish()
  },

  async 'wc-inline-edit'() {
    const p = await load('wc-inline-edit', '?ms=120')
    const { window, document, calls, fire, key, $, $$ } = p
    await until(() => $$('dm-inline-edit').length === 4)
    const host = (id) => $(`#item-${id} dm-inline-edit`), trigger = (id) => host(id).querySelector('button'), input = (id) => host(id).querySelector('input'), form = (id) => $(`#item-${id} form`)
    const edit = async (id, text) => { trigger(id).dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true })); await sleep(0); assert.strictEqual(document.activeElement, input(id), 'focus moves to the input'); if (text != null) input(id).value = text }
    const patches = () => calls.filter((c) => c[0] === 'PATCH')

    // 1. declared by the template; each host shows its value
    assert(window.customElements.get('dm-inline-edit'))
    assert.deepStrictEqual($$('dm-inline-edit button').map((s) => s.textContent), ['Blue mug', 'Wool scarf', 'Desk lamp', 'Notebook'])

    // 2. double-click starts editing
    await edit(7)
    assert.strictEqual(input(7).hidden, false)
    assert.strictEqual(input(7).value, 'Blue mug')
    assert.strictEqual(trigger(7).hidden, true)

    // 3. a change is posted; the shown name waits for the server
    const [s7, i7] = [trigger(7), input(7)]
    input(7).value = 'Blue mug XL'
    fire(input(7), 'change'); fire(input(7), 'blur') // the browser fires both when focus leaves
    assert.deepStrictEqual(patches().map((c) => c.slice(0, 3)), [['PATCH', '/api/items/7', 'title=Blue+mug+XL']])
    assert.strictEqual(s7.textContent, 'Blue mug', 'no optimistic update')
    assert.strictEqual(s7.hidden, false)
    assert.strictEqual(form(7).getAttribute('aria-busy'), 'true')
    // 4. the answer morphs the host attribute only: same nodes, new value, not busy
    await until(() => host(7).getAttribute('value') === 'Blue mug XL')
    assert.strictEqual(s7.textContent, 'Blue mug XL')
    assert.strictEqual(trigger(7), s7)
    assert.strictEqual(input(7), i7)
    assert.strictEqual(form(7).hasAttribute('aria-busy'), false)
    assert.strictEqual($('#toast').textContent, 'Saved')

    // 5. Escape cancels: no request, the input hides, focus returns to the name
    const n = calls.length
    await edit(8, 'typed')
    const esc = key(input(8), 'Escape')
    assert.strictEqual(esc.defaultPrevented, true)
    assert.strictEqual(calls.length, n)
    assert.strictEqual(input(8).hidden, true)
    assert.strictEqual(trigger(8).textContent, 'Wool scarf')
    assert.strictEqual(document.activeElement, trigger(8))
    // Enter and Space on the native button start editing too
    assert.strictEqual(key(trigger(8), 'Enter').defaultPrevented, true)
    await sleep(0)
    assert.strictEqual(input(8).hidden, false)
    assert.strictEqual(document.activeElement, input(8))
    key(input(8), 'Enter')
    assert.strictEqual(input(8).hidden, true)
    assert.strictEqual(key(trigger(8), ' ').defaultPrevented, true)
    await sleep(0)
    assert.strictEqual(input(8).hidden, false)
    key(input(8), 'Escape')
    assert.strictEqual(input(8).hidden, true)

    // 6. the server refuses an empty name: toast only, name unchanged
    await edit(9, '  ')
    fire(input(9), 'change'); fire(input(9), 'blur')
    await until(() => $('#toast').textContent === "Name can't be empty")
    assert.strictEqual(trigger(9).textContent, 'Desk lamp')

    // 7. two rows save at the same time
    await edit(8, 'Wool scarf L'); fire(input(8), 'change'); fire(input(8), 'blur')
    await edit(10, 'Notebook A5'); fire(input(10), 'change'); fire(input(10), 'blur')
    assert.strictEqual(form(8).getAttribute('aria-busy'), 'true')
    assert.strictEqual(form(10).getAttribute('aria-busy'), 'true')
    await until(() => trigger(8).textContent === 'Wool scarf L' && trigger(10).textContent === 'Notebook A5')
    assert.strictEqual(patches().length, 4)
    p.finish()
  },

  async index() {
    const p = await load('index')
    const { $, $$, window, document } = p
    assert($('nav.dm-ex-nav'), 'gallery injects shared nav bar')
    assert.strictEqual($('.dm-ex-tools'), null, 'gallery index omits DevTools button')
    assert($('.dm-ex-style'), 'gallery index renders lazy dm-style studio toggle')
    const cards = $$('#ex-gallery .ex-card')
    const onDisk = fs.readdirSync(path.join(__dirname, '..', 'examples')).filter((f) => f.endsWith('.html') && f !== 'index.html').sort()
    const inManifest = Array.from(window.dmExamples.items, (it) => it.file).sort()
    assert.strictEqual(cards.length, window.dmExamples.items.length, 'gallery renders every manifest example')
    assert.deepStrictEqual(inManifest, onDisk, 'nav.js manifest has exact 1:1 parity with examples/*.html on disk')
    // Theme toggle flips data-theme and persists
    const thBtn = $('.dm-ex-theme')
    assert(thBtn, 'shared nav renders theme toggle button')
    thBtn.click()
    assert.strictEqual(document.documentElement.dataset.theme, 'dark')
    assert.strictEqual(window.localStorage.getItem('dmax.ex.theme'), 'dark')
    thBtn.click()
    assert.strictEqual(document.documentElement.dataset.theme, 'light')
    p.finish()
  },

  async 'style-starter'() {
    const p = await load('style-starter')
    const { $, $$, document, window } = p
    assert($('nav.dm-ex-nav.has-fab'), 'style-starter nav reserves space for floating inspector FAB')
    assert.strictEqual($('.dm-ex-style'), null, 'style-starter omits duplicate lazy style button when panel is present')
    assert($('nav.dm-ex-pager'), 'style-starter renders bottom prev/next pager')
    assert.strictEqual($$('#sample-gallery .sample-btn').length, 4, 'studio renders 4 inline SVG sample scenes')
    assert.strictEqual(document.documentElement.style.getPropertyValue('color-scheme'), 'light', 'theme tokens apply to documentElement')
    $('#mode-dark').click()
    await until(() => document.documentElement.style.getPropertyValue('color-scheme') === 'dark')
    $('#mode-auto').click()
    await until(() => window.dm.style.mode === 'auto')
    assert($('#inline-demo-mount demo-viz-panel'), 'Recipe B mounts live inline toolbar demo')
    $('#export-dual-btn').click()
    await until(() => $('#export-preview').textContent.includes('light-dark('))
    $('#prof-calm').click()
    await until(() => window.dm.style.profile === 'calm' && document.documentElement.style.getPropertyValue('--hit-min') === '44px')
    $('#prof-focused').click()
    await until(() => window.dm.style.profile === 'focused' && document.documentElement.style.getPropertyValue('--motion-scale') === '0.65')
    p.finish()
  },

  async 'form-upload'() {
    const p = await load('form-upload', '?ms=5')
    const { $, $$, window } = p
    assert($('nav.dm-ex-nav'), 'form-upload injects shared nav')
    // Test Save Draft submitter with default form-associated Shadow WC tag
    const draftBtn = $('button[value="draft"]'), pubBtn = $('button[value="publish"]')
    const form = $('#composer')
    form.dispatchEvent(Object.assign(new window.Event('submit', { bubbles: true, cancelable: true }), { submitter: draftBtn }))
    await until(() => $('#wire-log').textContent.includes('"intent": "draft"'))
    const log1 = JSON.parse($('#wire-log').textContent)
    assert.strictEqual(log1.bodyType, 'FormData (multipart)')
    assert.strictEqual(log1.manualContentType, null)
    assert.strictEqual(log1.intent, 'draft')
    // Update title & submit via Publish button
    $('input[name="title"]').value = 'Shipped 1.2'
    form.dispatchEvent(Object.assign(new window.Event('submit', { bubbles: true, cancelable: true }), { submitter: pubBtn }))
    await until(() => $('#wire-log').textContent.includes('"intent": "publish"'))
    assert.strictEqual($$('#posts li').length, 2)
    p.finish()
  },

  async 'table-query-vt'() {
    const p = await load('table-query-vt', '?ms=5')
    const { $, $$, fire, window } = p
    await until(() => $$('#issues tr[id^=issue-]').length === 5)
    // Open <details> on issue-3 and upvote it above issue-1 (reorder via morph)
    const det = $('#issue-3 details')
    det.open = true; fire(det, 'toggle')
    for (let i = 0; i < 3; i++) $('#issue-3 button').click()
    await until(() => $$('#issues tr[id^=issue-]')[0].id === 'issue-3')
    assert.strictEqual($('#issue-3 details'), det, 'reordered row reused same <details> element')
    assert.strictEqual(det.open, true, 'expanded <details> stayed open across reorder')
    // Filter via ^query and verify popstate resets removed param back to default
    const inp = $('#q-inp')
    inp.value = 'popstate'; fire(inp, 'input')
    await until(() => $$('#issues tr[id^=issue-]').length === 1 && window.dm.q === 'popstate')
    window.dispatchEvent(new window.PopStateEvent('popstate'))
    await until(() => window.dm.q === '' && $$('#issues tr[id^=issue-]').length === 5)
    p.finish()
  },

  async 'devtools-xray'() {
    const p = await load('devtools-xray')
    const { $, window, document } = p
    assert(window.dmTools, 'devtools-xray loads dmTools')
    $('#cat-refresh').click()
    $('#deploy-btn').click()
    $('#ping-health').click()
    await until(() => window.dmTools.getState().events.length >= 6)
    const routes = window.dmTools.getState().routes.map((r) => r.endpoint)
    assert(routes.includes('/api/catalog') && routes.includes('/api/deploy') && routes.includes('/api/health'), 'dmTools captured all routes with zero fetch recursion')
    window.dmTools.set3d(true)
    await until(() => document.documentElement.classList.contains('dm-tools-3d'))
    window.dmTools.destroy()
    p.finish()
  },

  async 'kanban-dnd'() {
    const p = await load('kanban-dnd')
    const { $, $$, key, window } = p
    await until(() => $$('.kcard').length === 6)
    assert.strictEqual($$('[data-col="doing"] > .kcard').length, 3, 'In Progress starts at WIP limit 3/3')

    // 1. Server WIP rejection: keyboard grab Backlog card-101 and move right into full In Progress (3/3)
    const h101 = $('#card-101 .drag-handle')
    h101.focus()
    key(h101, ' ')
    assert.strictEqual(h101.getAttribute('aria-pressed'), 'true', 'Space grabs card for keyboard move')
    key(h101, 'ArrowRight')
    await until(() => /WIP limit/i.test($('#board-banner').textContent))
    assert.strictEqual($$('[data-col="doing"] > .kcard').length, 3, 'WIP limit blocks 4th card in In Progress')
    assert.strictEqual($('#card-101').closest('[data-col]').dataset.col, 'todo', 'rejected card stays in Backlog')
    key(h101, 'Escape')

    // 2. Same-column reorder preserves exact <details> DOM node via moveBefore; cross-column move preserves open checklist
    const det = $('#card-103 details')
    det.open = true; p.fire(det, 'toggle')
    const h103 = $('#card-103 .drag-handle')
    h103.focus()
    key(h103, ' ')
    key(h103, 'ArrowDown')
    await until(() => $$('[data-col="doing"] > .kcard')[1].id === 'card-103')
    assert.strictEqual($('#card-103 details'), det, 'same-column reorder preserved exact <details> DOM node')
    assert.strictEqual(det.open, true, 'open <details> survived same-column reorder')
    key(h103, 'ArrowRight')
    await until(() => $('#card-103').closest('[data-col]').dataset.col === 'done')
    assert.strictEqual($('#card-103 details'), det, 'cross-column move preserved exact <details> DOM node')
    assert.strictEqual(det.open, true, 'open <details> checklist survived cross-column move')
    key($('#card-103 .drag-handle'), ' ')

    // 3. Now In Progress has room (2/3): add a new card to Backlog, verify input clears and Reset restores 6 cards
    $('input[name="title"]').value = 'Ship Kanban DnD'
    p.fire($('.add-form'), 'submit')
    await until(() => $$('.kcard').length === 7 && /Ship Kanban DnD/.test($('#board').textContent))
    await until(() => $('input[name="title"]').value === '')
    $('#reset-board').click()
    await until(() => $$('.kcard').length === 6)
    p.finish()
  },

  async 'ai-chat-stream'() {
    const p = await load('ai-chat-stream', '?ms=5')
    const { $, $$, window } = p
    // 1. Click starter prompt -> tool card resolves, tokens append, code block appears
    $('[data-pick*="morphing"]').click()
    await until(() => $('#asst-1-foot') && /Done · \d+ tokens/.test($('#asst-1-foot').textContent))
    assert(/✓ lookup_docs/.test($('#tool-1 summary').textContent), 'tool call resolved in place')
    assert($('#asst-1-out').textContent.includes('moveBefore'), 'streamed token deltas assembled answer')
    assert($('#asst-1-extra.code-card'), 'fenced code block rendered')
    assert.strictEqual(window.fakeServer.live, 0, 'stream closed cleanly')

    // 2. Start a slower stream & abort mid-flight via Stop button
    const p2 = await load('ai-chat-stream', '?ms=40')
    p2.$('[data-pick*="wire bytes"]').click()
    await until(() => p2.$('#asst-1-out') && p2.$('#asst-1-out').textContent.length > 0)
    p2.$('#stop-btn').click()
    assert.strictEqual(p2.dm._gen.busy, false, 'Stop immediately ends busy state')
    assert.strictEqual(p2.dm.chat.status, 'Stopped', 'status reflects user abort')
    const snap = p2.$('#asst-1-out').textContent
    await sleep(120)
    assert.strictEqual(p2.window.fakeServer.live, 0, 'server stopped generator timer on abort')
    assert.strictEqual(p2.$('#asst-1-out').textContent, snap, 'no further tokens arrived after Stop')
    assert(/Stopped/.test(p2.$('#asst-1-foot').textContent), 'aborted turn footer shows Stopped')
    p2.finish()
    p.finish()
  },

  async 'command-palette'() {
    const p = await load('command-palette')
    const { $, $$, fire, key, window } = p
    const hlMap = new Map()
    window.CSS = { ...(window.CSS || {}), highlights: hlMap }
    window.Highlight = function (...ranges) { this.ranges = ranges }
    window.StaticRange = function (init) { Object.assign(this, init) }
    await until(() => $$('.cmdk-opt').length >= 7)

    // 1. Open palette via Ctrl+K and filter to "density"
    window.document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'k', ctrlKey: true, bubbles: true, cancelable: true }))
    assert.strictEqual($('#cmdk').hasAttribute('open'), true, 'Ctrl+K opens native modal dialog')
    const inp = $('#cmdk-q')
    inp.value = 'density'; fire(inp, 'input')
    await until(() => $$('.cmdk-opt').length === 1 && $('.cmdk-opt').dataset.cmd === '--density-toggle')
    assert(hlMap.has('cmdk-match') && hlMap.get('cmdk-match').ranges.length >= 1, 'CSS.highlights highlights matching text without <mark> nodes')
    assert.strictEqual($('#cmdk-list mark'), null, 'no <mark> elements injected into listbox')

    // 2. Press Enter to execute command -> CommandEvent updates dm.lastCmd, closes dialog & logs on server
    key(inp, 'Enter')
    await until(() => p.dm.lastCmd === '--density-toggle' && p.dm.density === 'compact')
    assert.strictEqual($('#cmdk').hasAttribute('open'), false, 'running command closes dialog')
    assert.strictEqual(hlMap.has('cmdk-match'), false, 'closing dialog clears CSS.highlights')
    await until(() => /Toggle layout density/.test($('#cmd-log').textContent))
    // 3. Opening via button works and --theme-toggle delegates to shared theme state
    $('#open-cmdk').click()
    assert.strictEqual($('#cmdk').hasAttribute('open'), true)
    inp.value = 'theme'; fire(inp, 'input')
    await until(() => $$('.cmdk-opt').length === 1 && $('.cmdk-opt').dataset.cmd === '--theme-toggle')
    key(inp, 'Enter')
    await until(() => p.document.documentElement.dataset.theme === 'dark')
    p.finish()
  },

  async 'wizard-flow'() {
    const p = await load('wizard-flow')
    const { $, fire, dm } = p
    await until(() => $('#w-name'))

    // 1. Server collision rejection on "prod-api" keeps Step 1 with error
    $('#w-name').value = 'prod-api'
    fire($('#wiz-form'), 'submit')
    await until(() => /already deployed/i.test($('#wiz-err').textContent))
    assert.strictEqual(dm.step, '1', 'rejected slug stays on Step 1')

    // 2. Branch to Edge Worker -> Step 2 renders Worker-specific fields (#w-kv, #w-cpu)
    $('#w-name').value = 'edge-router'
    $('input[name="kind"][value="worker"]').checked = true
    fire($('#wiz-form'), 'submit')
    await until(() => dm.step === '2' && $('#w-kv'))
    assert.strictEqual($('#w-reg'), null, 'container fields omitted for worker branch')

    // 3. Edit KV namespace, test browser Back (popstate) restores Step 1, then Forward to Step 2 and Step 3 Review
    $('#w-kv').value = 'tokens-kv'
    p.window.dispatchEvent(new p.window.PopStateEvent('popstate'))
    await until(() => dm.step === '1' && $('#w-name'))
    fire($('#wiz-form'), 'submit')
    await until(() => dm.step === '2' && $('#w-kv'))
    $('#w-kv').value = 'tokens-kv'
    $('#back-btn').click()
    await until(() => dm.step === '1' && $('#w-name'))
    fire($('#wiz-form'), 'submit')
    await until(() => dm.step === '2' && $('#w-kv').value === 'tokens-kv')
    fire($('#wiz-form'), 'submit')
    await until(() => dm.step === '3' && /tokens-kv/.test($('#wizard-card').textContent))

    // 4. Deploy -> Step 4 confirmation, then Reset -> Step 1
    fire($('#wiz-form'), 'submit')
    await until(() => dm.step === '4' && /Deployed edge-router/.test($('#wizard-card').textContent))
    $('#reset-wiz').click()
    await until(() => dm.step === '1' && $('#w-name'))
    p.finish()
  },

  async 'big-table'() {
    const p = await load('big-table', '?ms=20')
    const { $, $$, fire, dm, window } = p
    await until(() => $$('#mkt-rows tr').length === 50)
    assert.strictEqual(dm.perf.total, 10000, 'server indexes 10,000 instruments')
    assert.strictEqual(dm.perf.domRows, 50, 'DOM stays capped at 50 rows')
    assert.strictEqual($$('#mkt-rows svg.spark').length, 50, 'every visible row renders an inline 16-tick SVG sparkline')

    // 1. Live sparse SSE ticks update visible rows without rebuilding all 50 rows, and HUD DOM renders real numbers
    const beforeTicks = dm.perf.ticks
    await until(() => dm.perf.ticks >= beforeTicks + 2)
    assert(dm.perf.wireB > 0 && dm.perf.wireB < 8000, 'sparse SSE tick streams only changed visible rows')
    const hudNums = $$('.hud strong').map((el) => el.textContent)
    assert.strictEqual(hudNums[1], '50', 'HUD renders domRows (not blank from camelCase attr)')
    assert(/^\d+(\.\d+)? ms$/.test(hudNums[2]), 'HUD renders morphMs')
    assert(/^[1-9]\d* B$/.test(hudNums[3]), 'HUD renders live wireB')

    // 2. Pause stops server stream cleanly
    $('#pause-btn').click()
    await until(() => dm.paused === true && window.fakeServer.live === 0)

    // 3. Sort by price via invoker command button -> aria-sort updates declaratively and top row is highest price (BTCUSD)
    $('button[command="--sort-price"]').click()
    await until(() => dm.sort === 'price' && $('#mkt-rows tr .sym').textContent === 'BTCUSD')
    assert.strictEqual($('button[command="--sort-price"]').closest('th').getAttribute('aria-sort'), 'descending')

    // 4. Search narrows 10,000 rows to NVDA; star toggle updates row via single-<tr> POST; Reset restores all 50 rows
    const q = $('#q-inp')
    q.value = 'NVDA'; fire(q, 'input')
    await until(() => $$('#mkt-rows tr').length === 1 && $('#mkt-rows tr .sym').textContent === 'NVDA')
    const star = $('#mkt-rows .star-btn'), was = star.getAttribute('aria-pressed')
    star.click()
    await until(() => $('#mkt-rows .star-btn').getAttribute('aria-pressed') !== was)
    $('#reset-filters').click()
    await until(() => $$('#mkt-rows tr').length === 50 && dm.q === '')
    p.finish()
  },

  async 'gpu-hud-island'() {
    const p = await load('gpu-hud-island')
    const { $, $$, dm, fire } = p
    await until(() => $$('#radar-beacons circle').length === 6)
    assert($('#arena canvas'), 'dm-gpu-arena mounts inner canvas')
    assert(dm.activeBackend && dm.hudTier, 'reports active render backend and HUD tier')
    $('#btn-pause').click()
    await until(() => dm.paused === true && $('#btn-pause').textContent === 'Resume')
    $('#btn-tilt').click()
    await until(() => dm.tilt === false && !$('#tactical-hud').classList.contains('tilted'))
    $('#btn-burst').click()
    await until(() => dm.alert.startsWith('Burst #') && $('#sector-log').textContent.includes('burst #'))
    const sel = $('#sel-mode')
    sel.value = 'wave'; fire(sel, 'change')
    await until(() => dm.mode === 'wave')
    p.finish()
  },

  async 'ipfs-local-first'() {
    const p = await load('ipfs-local-first')
    const { $, $$, dm, fire } = p
    await until(() => $$('#cid-index .cid-item').length >= 2 && dm.headCid.startsWith('bafy'))
    assert($('#cid-viewer').getAttribute('data-m-v') === dm.headCid, 'verified preview carries immutable CID data-m-v')
    const beforePins = dm.pins
    $('#note-title').value = 'Field Audit Note'
    $('#note-body').value = 'SHA-256 verified immutable block'
    fire($('form.note-form'), 'submit')
    await until(() => dm.pins === beforePins + 1 && $('#cid-viewer').textContent.includes('Field Audit Note'))
    const oldPinBtn = $$('#cid-index button')[1]
    const vBefore = dm.verified
    oldPinBtn.click()
    await until(() => dm.verified > vBefore && $('#verify-status').textContent.includes('SHA-256 exact'))
    $('#btn-tamper').click()
    await until(() => dm.tampered === 1 && $('#verify-status').classList.contains('bad') && $('#verify-status').textContent.includes('Integrity mismatch'))
    // Offline mutation queue + automatic replay on reconnect
    const pinsBeforeOff = dm.pins
    $('#btn-offline').click()
    await until(() => dm.offline === true)
    $('#note-title').value = 'Queued Offline Note'
    $('#note-body').value = 'Persisted offline and replayed on online'
    fire($('form.note-form'), 'submit')
    await until(() => dm.queued === 1 && dm.pins === pinsBeforeOff)
    $('#btn-offline').click()
    await until(() => dm.offline === false && dm.queued === 0 && dm.pins === pinsBeforeOff + 1 && $('#cid-viewer').textContent.includes('Queued Offline Note'))
    p.finish()
  }
}

;(async () => {
  const only = process.argv[2]
  for (const [name, run] of Object.entries(pages)) {
    if (only && only !== name) continue
    await run()
    console.log('examples/' + name + '.html passed')
  }
  console.log('examples e2e passed')
  process.exit(0)
})().catch((err) => {
  console.error(err && err.stack ? err.stack : err)
  if (current) console.error('--- page console errors:', current.errors, '--- requests:', current.calls)
  process.exit(1)
})
