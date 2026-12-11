const test = require('node:test'), assert = require('node:assert')
const { page } = require('./page')

test('triggerless data-m-ex/sh/cl auto-infer dm.* signals, ignore strings and strip methods', async () => {
  const { window, document } = await page(
    '<div data-m-si=\'{"a":2,"b":3,"user":{"name":"  ada "},"items":[{"x":7}],"k":"hi","flag":true}\'></div>' +
    '<span id="sum" data-m-ex:.="dm.a + dm.b"></span>' +
    '<span id="trim" data-m-ex:.="dm.user?.name.trim() + \' dm.fake\'"></span>' +
    '<span id="br" data-m-ex:.="dm.items[0].x + \':\' + dm[\'k\']"></span>' +
    '<span id="once" data-m-ex^once:.="dm.a * 10"></span>' +
    '<span id="expl" data-m-ex:.@a="dm.a + dm.b"></span>' +
    '<div id="vis" data-m-sh="dm.flag && dm.a > 1"></div>' +
    '<div id="cls" data-m-cl+hot="dm.a >= 5"></div>'
  )
  assert.strictEqual(document.getElementById('sum').textContent, '5')
  assert.strictEqual(document.getElementById('trim').textContent, 'ada dm.fake')
  assert.strictEqual(document.getElementById('br').textContent, '7:hi')
  assert.strictEqual(document.getElementById('once').textContent, '20')
  assert.strictEqual(document.getElementById('expl').textContent, '5')
  assert.strictEqual(document.getElementById('vis').style.display, '')
  assert.strictEqual(document.getElementById('cls').classList.contains('hot'), false)

  window.dmSet('b', 10)
  assert.strictEqual(document.getElementById('sum').textContent, '12')
  assert.strictEqual(document.getElementById('expl').textContent, '5') // explicit @a ignores b

  window.dmSet('a', 5)
  assert.strictEqual(document.getElementById('sum').textContent, '15')
  assert.strictEqual(document.getElementById('once').textContent, '20') // ^once stayed static
  assert.strictEqual(document.getElementById('expl').textContent, '15')
  assert.strictEqual(document.getElementById('cls').classList.contains('hot'), true)

  window.dmSet('user.name', '  grace  ')
  assert.strictEqual(document.getElementById('trim').textContent, 'grace dm.fake')

  window.dmSet('items.0.x', 9)
  window.dmSet('k', 'yo')
  assert.strictEqual(document.getElementById('br').textContent, '9:yo')

  window.dmSet('flag', false)
  assert.strictEqual(document.getElementById('vis').style.display, 'none')
})

test('multi-signal auto-inferred expression evaluates once on initial bind', async () => {
  const { window, document } = await page(
    '<script>window.runs = 0</script>' +
    '<div data-m-si=\'{"a":1,"b":2,"c":3}\'></div>' +
    '<span id="out" data-m-ex:.="(window.runs++, dm.a + dm.b + dm.c)"></span>'
  )
  assert.strictEqual(document.getElementById('out').textContent, '6')
  assert.strictEqual(window.runs, 1)
  window.dmSet('c', 4)
  assert.strictEqual(document.getElementById('out').textContent, '7')
  assert.strictEqual(window.runs, 2)
})

test('data-m-si^persist and ^session hydrate from storage and persist updates', async () => {
  const { window } = await page(
    '<script>localStorage.setItem("prefs", JSON.stringify({ sound: false })); sessionStorage.setItem("dmax", JSON.stringify({ tab: "mine" }))</script>' +
    '<div data-m-si^persist.prefs=\'{"sound":true,"vol":50}\'></div>' +
    '<div data-m-si^session=\'{"tab":"all"}\'></div>'
  )
  assert.deepStrictEqual([window.dm.sound, window.dm.vol, window.dm.tab], [false, 50, 'mine'])
  window.dmSet('vol', 80)
  window.dmSet('tab', 'top')
  assert.deepStrictEqual(JSON.parse(window.localStorage.getItem('prefs')), { sound: false, vol: 80 })
  assert.deepStrictEqual(JSON.parse(window.sessionStorage.getItem('dmax')), { tab: 'top' })
})

test('data-m-si^query hydrates with type coercion, updates URL, and syncs on popstate', async () => {
  const { window } = await page(
    '<script>history.replaceState(null, "", "/?page=3&active=false&keep=1#sec")</script>' +
    '<div data-m-si^query=\'{"page":1,"active":true,"q":""}\'></div>'
  )
  assert.deepStrictEqual([window.dm.page, window.dm.active, window.dm.q], [3, false, ''])
  window.dmSet('page', 4)
  window.dmSet('q', 'hello')
  assert.strictEqual(window.location.search, '?page=4&active=false&keep=1&q=hello')
  assert.strictEqual(window.location.hash, '#sec')
  window.history.replaceState(null, '', '/?page=2&active=true&keep=1#sec')
  window.dispatchEvent(new window.PopStateEvent('popstate'))
  assert.deepStrictEqual([window.dm.page, window.dm.active, window.dm.q], [2, true, ''])
})

test('@_media subscribes to matchMedia, updates on change, and cleans up on removal', async () => {
  const { window, document } = await page(
    '<script>window.mqs = {}; window.matchMedia = (q) => { const listeners = new Set(); const m = { media: q, matches: q.includes("640px"), listeners, addEventListener: (_, f) => listeners.add(f), removeEventListener: (_, f) => listeners.delete(f), fire(v) { m.matches = v; for (const f of listeners) f({ matches: v, media: q }) } }; window.mqs[q] = m; return m }</script>' +
    '<span id="narrow" data-m-ex:is-narrow@_media.max-width.640px="val"></span>' +
    '<div id="box" data-m-sh@_media.prefers-reduced-motion></div>'
  )
  assert.strictEqual(window.dm.isNarrow, true)
  assert.strictEqual(document.getElementById('box').style.display, 'none')
  window.mqs['(max-width:640px)'].fire(false)
  window.mqs['(prefers-reduced-motion)'].fire(true)
  assert.strictEqual(window.dm.isNarrow, false)
  assert.strictEqual(document.getElementById('box').style.display, '')
  document.getElementById('narrow').remove()
  await new Promise((r) => setTimeout(r, 15))
  assert.strictEqual(window.mqs['(max-width:640px)'].listeners.size, 0)
})
