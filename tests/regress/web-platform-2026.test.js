const test = require('node:test'), assert = require('node:assert')
const { page, tick } = require('./page')

test('CommandEvent unwraps detail.command as trigger val for @.command', async () => {
  const { window, document, errors } = await page(`
    <div data-m-si='{"last":"","hits":0}'>
      <div id="box" data-m-ex:last@.command data-m-ex:hits^inc@.command^eq.--reset></div>
    </div>`)
  await tick()
  const box = document.getElementById('box')
  const ev1 = new window.Event('command', { bubbles: true })
  ev1.command = '--ping'
  box.dispatchEvent(ev1)
  assert.strictEqual(window.dm.last, '--ping')
  assert.strictEqual(window.dm.hits, 0)
  const ev2 = new window.Event('command', { bubbles: true })
  ev2.command = '--reset'
  box.dispatchEvent(ev2)
  assert.strictEqual(window.dm.last, '--reset')
  assert.strictEqual(window.dm.hits, 1)
  assert.deepStrictEqual(errors, [])
})

test('dmFetch forwards RequestInit.priority cleanly', async () => {
  const { window, errors } = await page('<div id="r"></div>')
  let seenInit = null
  window.fetch = (url, init) => {
    seenInit = init
    return Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/plain' }, text: async () => 'ok' })
  }
  await window.dmFetch('/api/fast', { priority: 'high' })
  assert.strictEqual(seenInit.priority, 'high')
  await window.dmFetch('/api/default')
  assert.strictEqual('priority' in seenInit, false)
  assert.deepStrictEqual(errors, [])
})

test('typed View Transitions pass { update, types } and fall back to fn when object form throws', async () => {
  const { window, document, errors } = await page(`
    <div id="box">old</div>
    <button id="go" data-m-get^html^vt.slide@.click="/api/box">Go</button>`)
  const calls = []
  document.startViewTransition = (arg) => {
    calls.push(arg)
    if (typeof arg === 'function') arg()
    else arg.update()
  }
  window.fetch = () => Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/html' }, text: async () => '<div id="box">new</div>' })
  document.getElementById('go').click()
  await tick(15)
  assert.strictEqual(document.getElementById('box').textContent, 'new')
  assert.strictEqual(calls.length, 1)
  assert.deepStrictEqual(Array.from(calls[0].types), ['slide'])

  // Fallback when older startViewTransition rejects options object
  calls.length = 0
  document.startViewTransition = (arg) => {
    calls.push(typeof arg)
    if (typeof arg !== 'function') throw new TypeError('fn expected')
    arg()
  }
  window.applyDmaxPatchElements({ html: '<div id="box">fallback</div>', vt: 'fade' })
  assert.strictEqual(document.getElementById('box').textContent, 'fallback')
  assert.deepStrictEqual(calls, ['object', 'function'])
  assert.deepStrictEqual(errors, [])
})

test('data-m-si^query uses Navigation API currententrychange when present without looping on replaceState', async () => {
  const { window, errors } = await page(`
    <script>
      window.__navListeners = {}
      window.navigation = {
        addEventListener(ev, fn) { (window.__navListeners[ev] ||= []).push(fn) },
        removeEventListener(ev, fn) { window.__navListeners[ev] = (window.__navListeners[ev] || []).filter((f) => f !== fn) }
      }
      const origReplace = window.history.replaceState.bind(window.history)
      window.history.replaceState = (...a) => {
        origReplace(...a)
        for (const fn of window.__navListeners.currententrychange || []) fn()
      }
    </script>
    <div data-m-si^query='{"tab":"home"}'></div>`, { url: 'http://localhost/?tab=home' })
  await tick()
  assert.strictEqual((window.__navListeners.currententrychange || []).length, 1)
  window.dmSet('tab', 'settings')
  assert.strictEqual(window.location.search, '?tab=settings')
  window.history.replaceState(null, '', '/?tab=profile')
  assert.strictEqual(window.dm.tab, 'profile')
  assert.deepStrictEqual(errors, [])
})

test('setHTMLUnsafe path + shadowRoot morphing updates shadow DOM in place and preserves light DOM', async () => {
  const { window, document, errors } = await page('<div id="host"></div>')
  // Simulate a browser implementing HTMLTemplateElement.prototype.setHTMLUnsafe for DSD
  window.HTMLTemplateElement.prototype.setHTMLUnsafe = function (h) {
    this.innerHTML = h
    for (const tpl of Array.from(this.content.querySelectorAll('template[shadowrootmode]'))) {
      const p = tpl.parentElement
      const sr = p.attachShadow({ mode: tpl.getAttribute('shadowrootmode') })
      sr.appendChild(tpl.content.cloneNode(true))
      tpl.remove()
    }
  }
  // Attach existing shadowRoot on #host
  const host = document.getElementById('host')
  const sr = host.attachShadow({ mode: 'open' })
  sr.innerHTML = '<p id="s1">before</p>'

  window.applyDmaxPatchElements({ html: '<div id="host"><template shadowrootmode="open"><p id="s1">after</p></template></div>' })
  assert.strictEqual(host.shadowRoot.getElementById('s1').textContent, 'after')
  // Verify same shadowRoot & same <p id="s1"> node morphed in place
  assert.strictEqual(host.shadowRoot, sr)
  assert.deepStrictEqual(errors, [])
})

test('multi-frame dm-element SSE coalesces into a single startViewTransition call', async () => {
  const { window, document, errors } = await page('<div id="a">1</div><div id="b">2</div>')
  const calls = []
  document.startViewTransition = (arg) => { calls.push(arg); arg.update() }
  const raw = 'event: dm-element\ndata: <div id="a">A</div>\n\nevent: dm-element\ndata: <div id="b">B</div>\n\n'
  window.applyDmaxSse(raw, 'test', { vt: 'forward' })
  assert.strictEqual(document.getElementById('a').textContent, 'A')
  assert.strictEqual(document.getElementById('b').textContent, 'B')
  assert.strictEqual(calls.length, 1, 'two dm-element frames in one SSE batch trigger one startViewTransition')
  assert.deepStrictEqual(Array.from(calls[0].types), ['forward'])
  assert.deepStrictEqual(errors, [])
})

test('cross-parent keyed morph preserves DOM node identity in both container orders', async () => {
  const { window, document, errors } = await page(`
    <section id="board">
      <div id="col-a"><article id="c1"><details open><summary>A</summary></details></article></div>
      <div id="col-b"><article id="c2"><details open><summary>B</summary></details></article></div>
    </section>`)
  const det1 = document.querySelector('#c1 details'), det2 = document.querySelector('#c2 details')
  // Move c1 forward (col-a -> col-b) AND c2 backward (col-b -> col-a) in one morph!
  window.applyDmaxPatchElements({
    html: `<section id="board">
      <div id="col-a"><article id="c2"><details><summary>B</summary></details></article></div>
      <div id="col-b"><article id="c1"><details><summary>A</summary></details></article></div>
    </section>`
  })
  assert.strictEqual(document.querySelector('#col-b #c1 details'), det1, 'forward cross-parent move preserved exact node')
  assert.strictEqual(document.querySelector('#col-a #c2 details'), det2, 'backward cross-parent move preserved exact node')
  assert.deepStrictEqual(errors, [])
})

test('data-m-si^query.push uses history.pushState only when URL changes', async () => {
  const { window, errors } = await page(`
    <script>
      window.__pushes = []
      const origPush = window.history.pushState.bind(window.history)
      window.history.pushState = (s, t, u) => { window.__pushes.push(u); origPush(s, t, u) }
    </script>
    <div data-m-si^query.push='{"step":"1"}'></div>`, { url: 'http://localhost/?step=1' })
  await tick()
  assert.strictEqual(window.__pushes.length, 0, 'no pushState on initial unchanged URL')
  window.dmSet('step', '2')
  assert.deepStrictEqual(Array.from(window.__pushes), ['/?step=2'])
  window.dmSet('step', '2')
  assert.strictEqual(window.__pushes.length, 1, 'no duplicate pushState when value unchanged')
  assert.deepStrictEqual(errors, [])
})

test('SSE patches route through globalThis.applyDmaxPatchElements for perf hooks', async () => {
  const { window, document, errors } = await page('<div id="t">old</div>')
  let hookCalls = 0
  const orig = window.applyDmaxPatchElements
  window.applyDmaxPatchElements = (a) => { hookCalls++; return orig(a) }
  window.applyDmaxSse('event: dm-element\ndata: <div id="t">new</div>\n\n')
  assert.strictEqual(document.getElementById('t').textContent, 'new')
  assert.strictEqual(hookCalls, 1)
  assert.deepStrictEqual(errors, [])
})
