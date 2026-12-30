const test = require('node:test'), assert = require('node:assert')
const { page, tick } = require('./page')

test('form with <input name="id"> does not clobber morph targeting or keyed moves', async () => {
  const { window, document } = await page(
    '<div id="wrap"><form id="f1"><input name="id" value="1"><span class="lbl">old</span></form><form id="f2"><input name="id" value="2"></form></div>'
  )
  const f1 = document.getElementById('f1'), f2 = document.getElementById('f2')
  // Swap order of two forms that each contain <input name="id"> (where form.id is HTMLInputElement)
  window.applyDmaxPatchElements({
    html: '<div id="wrap"><form id="f2"><input name="id" value="2"></form><form id="f1"><input name="id" value="1"><span class="lbl">new</span></form></div>'
  })
  const wrap = document.getElementById('wrap')
  assert.strictEqual(wrap.children[0], f2)
  assert.strictEqual(wrap.children[1], f1)
  assert.strictEqual(f1.querySelector('.lbl').textContent, 'new')
  // Outer patch directly targeting #f1 by id when <input name="id"> is inside it
  window.applyDmaxPatchElements({
    html: '<form id="f1"><input name="id" value="9"><span class="lbl">direct</span></form>'
  })
  assert.strictEqual(f1.querySelector('.lbl').textContent, 'direct')
})

test('reentrant morph preserves outer morph state and recovers after subscriber throw', async () => {
  const { window, document } = await page(
    '<div id="outer"><div id="a">A1</div><div id="b">B1</div></div><div id="side">S1</div>'
  )
  const aEl = document.getElementById('a'), bEl = document.getElementById('b')
  let reentered = false
  window.dmWc('x-reent', '<span>ok</span>', {
    setup() {
      if (!reentered) {
        reentered = true
        window.applyDmaxPatchElements({ html: '<div id="side">S2</div>' })
      }
    }
  })
  // Trigger outer morph that inserts <x-reent> (reentering morph on #side) while reordering #b before #a
  window.applyDmaxPatchElements({
    html: '<div id="outer"><x-reent></x-reent><div id="b">B2</div><div id="a">A2</div></div>'
  })
  assert.strictEqual(reentered, true)
  assert.strictEqual(document.getElementById('side').textContent, 'S2')
  assert.strictEqual(document.getElementById('outer').children[1], bEl)
  assert.strictEqual(document.getElementById('outer').children[2], aEl)
  assert.strictEqual(aEl.textContent, 'A2')
})

test('dmBatch drains remaining subscribers and stays unwedged if one throws', async () => {
  const { window, errors } = await page()
  window.dmSet({ a: 0, b: 0 })
  const seen = []
  window.dmSub('a', (v) => { if (v === 1) throw new Error('boom') })
  window.dmSub('b', (v) => seen.push(v))
  window.dmBatch(() => { window.dmSet('a', 1); window.dmSet('b', 10) })
  assert.deepStrictEqual(seen, [0, 10])
  assert.ok(errors.some((e) => e.includes('batch sub')))
  // Subsequent batch must still notify b (not wedged by stale _q)
  window.dmBatch(() => { window.dmSet('b', 20) })
  assert.deepStrictEqual(seen, [0, 10, 20])
})

test('shadow-root focused input preserves value across shadow morph (deepActiveEl)', async () => {
  const { window, document } = await page('<div id="host"></div>')
  const host = document.getElementById('host')
  const sr = host.attachShadow({ mode: 'open' })
  sr.innerHTML = '<input id="si" value="srv1">'
  const inp = sr.getElementById('si')
  inp.focus()
  inp.value = 'typing...'
  window.applyDmaxPatchElements({
    html: '<div id="host"><template shadowrootmode="open"><input id="si" value="srv2"></template></div>'
  })
  assert.strictEqual(sr.getElementById('si'), inp)
  assert.strictEqual(inp.value, 'typing...')
})

test('focused number/date input with incomplete buffer is not clobbered by zero echo', async () => {
  const { window, document } = await page('<input id="n" type="number" data-m-ex:.@num>')
  const inp = document.getElementById('n')
  inp.focus()
  inp.value = ''
  window.dmSet('num', 0)
  assert.strictEqual(inp.value, '')
  // Unfocused control still updates normally
  inp.blur()
  window.dmSet('num', 7)
  assert.strictEqual(inp.value, '7')
})

test('safe HTML patch strips scripts, inline handlers, and javascript: URLs', async () => {
  const { window, document } = await page('<div id="box">init</div>')
  window.applyDmaxPatchElements({
    html: '<div id="box" onclick="evil()"><script>window.__xss=1</script><a id="lnk" href="javascript:alert(1)">ok</a><b>bold</b></div>',
    safe: true
  })
  const box = document.getElementById('box')
  assert.strictEqual(box.getAttribute('onclick'), null)
  assert.strictEqual(box.querySelector('script'), null)
  assert.strictEqual(document.getElementById('lnk').getAttribute('href'), null)
  assert.strictEqual(box.querySelector('b').textContent, 'bold')
  assert.strictEqual(window.__xss, undefined)
})

test('dmFetch retryMax caps retries on failing endpoint', async (t) => {
  const p = await page()
  t.after(() => p.window.close())
  const { window } = p
  let attempts = 0
  window.fetch = () => { attempts++; return Promise.reject(new Error('net down')) }
  await window.dmFetch('/fail', { retry: 10, retryMax: 2, onErr: () => {} }).catch(() => {})
  await tick(120)
  assert.strictEqual(attempts, 3) // 1 initial + 2 retries
})

test('dmWc supports scoped custom element registry option and interest events', async () => {
  const { window, document } = await page('<button id="b" data-m-ex:tip@.interest="\'hovered\'" data-m-ex:tip@.loseinterest="\'idle\'"></button>')
  const regMap = new Map()
  const mockReg = { get: (k) => regMap.get(k), define: (k, v) => regMap.set(k, v) }
  window.dmWc('x-scoped', '<span>s</span>', { registry: mockReg })
  assert.ok(regMap.has('x-scoped'))
  assert.strictEqual(window.customElements.get('x-scoped'), undefined)
  const b = document.getElementById('b')
  b.dispatchEvent(new window.Event('interest'))
  assert.strictEqual(window.dm.tip, 'hovered')
  b.dispatchEvent(new window.Event('loseinterest'))
  assert.strictEqual(window.dm.tip, 'idle')
})
