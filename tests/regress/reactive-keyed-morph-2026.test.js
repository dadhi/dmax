const test = require('node:test'), assert = require('node:assert')
const { page } = require('./page')

test('idempotent dmScan and multi-sub rewire do not double-wire or throw', async () => {
  const { window, document, errors } = await page(`
    <div data-m-si='{"n":1,"a":2,"b":3,"flag":true}'></div>
    <span id="txt" data-m-ex:.@n="val + 5"></span>
    <span id="txt-mod" data-m-ex:.@n^num="val + 1"></span>
    <div id="cls" data-m-cl+on@flag="val"></div>
    <button id="inc" data-m-ex:n^inc@.click>+1</button>
    <div id="multi" data-m-ex:.@a@b="dm.a + dm.b"></div>
  `)
  window.dmScan()
  window.dmScan()
  assert.equal(document.getElementById('txt').textContent, '6')
  assert.equal(document.getElementById('txt-mod').textContent, '2')
  assert.equal(document.getElementById('cls').classList.contains('on'), true)
  document.getElementById('inc').click()
  assert.equal(window.dm.n, 2)
  assert.equal(document.getElementById('txt').textContent, '7')
  // Morph multi-sub element's data-m attr to verify linear rewire compaction
  window.applyDmaxPatchElements({ html: '<div id="multi" data-m-ex:.@a="dm.a * 10"></div>' })
  assert.equal(document.getElementById('multi').textContent, '20')
  window.dmSet('b', 99)
  assert.equal(document.getElementById('multi').textContent, '20')
  window.dmSet('a', 4)
  assert.equal(document.getElementById('multi').textContent, '40')
  assert.deepEqual(errors, [])
})

test('keyed dmIt^key.id preserves DOM identity, focus, reactive $ix, and handles nested/primitive/duplicate keys', async () => {
  const { window, document, errors } = await page(`
    <div data-m-si:items='[]' data-m-si:nested='[]' data-m-si:tags='[]'></div>
    <ul id="list" data-m-it^key.id@items>
      <template><li><input data-m-ex:.value="$it.label"><span class="ix" data-m-ex:.="$ix + 1"></span>:<span class="lbl" data-m-ex:.="$it.label"></span></li></template>
    </ul>
    <ul id="nlist" data-m-it^key.meta.id@nested>
      <template><li data-m-ex:.="$it.name"></li></template>
    </ul>
    <ul id="tlist" data-m-it^key@tags>
      <template><li data-m-ex:.="$it"></li></template>
    </ul>
  `)
  const a = { id: 1, label: 'Alpha' }, b = { id: 2, label: 'Beta' }, c = { id: 3, label: 'Gamma' }
  window.dmSet('items', [a, b])
  const liA = document.querySelectorAll('#list li')[0]
  const liB = document.querySelectorAll('#list li')[1]
  liA.querySelector('input').focus()
  assert.equal(document.activeElement, liA.querySelector('input'))

  // Prepend c: DOM identity of A & B preserved, focus stays on A's input, $ix updates
  window.dmSet('items', [c, a, b])
  const afterPrep = [...document.querySelectorAll('#list li')]
  assert.equal(afterPrep.length, 3)
  assert.equal(afterPrep[1], liA)
  assert.equal(afterPrep[2], liB)
  assert.equal(document.activeElement, liA.querySelector('input'))
  assert.deepEqual(afterPrep.map((n) => n.textContent), ['1:Gamma', '2:Alpha', '3:Beta'])

  // Filter + in-place edit of A
  window.dmSet('items', [{ id: 1, label: 'Alpha-edited' }])
  const afterFilt = [...document.querySelectorAll('#list li')]
  assert.equal(afterFilt.length, 1)
  assert.equal(afterFilt[0], liA)
  assert.equal(liA.querySelector('.lbl').textContent, 'Alpha-edited')
  assert.equal(liA.querySelector('.ix').textContent, '1')

  // Duplicate keys do not drop or clobber rows
  window.dmSet('items', [{ id: 1, label: 'One' }, { id: 1, label: 'DupOne' }])
  assert.equal(document.querySelectorAll('#list li').length, 2)

  // Nested key path ^key.meta.id
  window.dmSet('nested', [{ meta: { id: 'x' }, name: 'X1' }, { meta: { id: 'y' }, name: 'Y1' }])
  const nx = document.querySelectorAll('#nlist li')[0]
  window.dmSet('nested', [{ meta: { id: 'y' }, name: 'Y1' }, { meta: { id: 'x' }, name: 'X2' }])
  assert.equal(document.querySelectorAll('#nlist li')[1], nx)
  assert.equal(nx.textContent, 'X2')

  // Primitive ^key
  window.dmSet('tags', ['red', 'blue'])
  const tRed = document.querySelectorAll('#tlist li')[0]
  window.dmSet('tags', ['green', 'red'])
  assert.equal(document.querySelectorAll('#tlist li')[1], tRed)
  assert.deepEqual(errors, [])
})

test('shrinking index-based dmIt synchronously cleans up removed rows with zero eval errors', async () => {
  const { window, document, errors } = await page(`
    <div data-m-si:items='[]'></div>
    <ul id="idx" data-m-it@items><template><li data-m-ex:.="$it.label"></li></template></ul>
  `)
  window.dmSet('items', Array.from({ length: 12 }, (_, i) => ({ label: 'R' + i })))
  assert.equal(document.querySelectorAll('#idx li').length, 12)
  window.dmSet('items', [{ label: 'Only0' }, { label: 'Only1' }])
  assert.deepEqual([...document.querySelectorAll('#idx li')].map((n) => n.textContent), ['Only0', 'Only1'])
  assert.deepEqual(errors, [])
})

test('automatic topological-rank propagation eliminates diamond glitches in all orders and cascaded depths', async () => {
  const { window, document, errors } = await page(`
    <div data-m-si:a="1"></div>
    <div data-m-ex:g@e@c="(globalThis.__gLog ??= []).push([dm.e, dm.c]), dm.e + dm.c"></div>
    <div data-m-ex:e@b="dm.b + 1"></div>
    <div data-m-ex:c@a="dm.a + 10"></div>
    <div data-m-ex:b@a="dm.a * 2"></div>
    <span id="out" data-m-ex:.@a@b="(globalThis.__oLog ??= []).push([dm.a, dm.b]), dm.a + ':' + dm.b"></span>
  `)
  window.__gLog = []
  window.__oLog = []
  window.dmSet('a', 5)
  assert.deepEqual(window.__gLog, [[11, 15]])
  assert.deepEqual(window.__oLog, [[5, 10]])
  assert.equal(window.dm.g, 26)
  assert.equal(document.getElementById('out').textContent, '5:10')
  assert.deepEqual(errors, [])

  // 10-layer cascaded diamond evaluates sink once (1 instead of 2^10 = 1024)
  let d10 = '<div data-m-si:s0="1"></div>'
  for (let i = 0; i < 10; i++) {
    d10 += `<div data-m-ex:l${i}@s${i}="dm.s${i} + 1"></div>`
    d10 += `<div data-m-ex:r${i}@s${i}="dm.s${i} + 2"></div>`
    d10 += `<div data-m-ex:s${i + 1}@l${i}@r${i}="${i === 9 ? '(globalThis.__sink = (globalThis.__sink || 0) + 1), ' : ''}dm.l${i} + dm.r${i}"></div>`
  }
  const p2 = await page(d10)
  p2.window.__sink = 0
  p2.window.dmSet('s0', 2)
  assert.equal(p2.window.__sink, 1)
  assert.equal(p2.window.dm.s10, 5117)
  assert.deepEqual(p2.errors, [])
})

test('duplicate-ID siblings in morphChildren keep order and findMoved never steals matched siblings', async () => {
  const { window, document } = await page(
    '<div id="box"><span id="dup">first</span><span id="dup">second</span><span id="keep">ok</span></div>'
  )
  const [first, second] = document.querySelectorAll('#dup')
  window.applyDmaxPatchElements({
    html: '<div id="box"><span id="keep">ok</span><span id="dup">first-u</span><span id="dup">second-u</span></div>'
  })
  const after = [...document.querySelectorAll('#dup')]
  assert.equal(after[0], first)
  assert.equal(after[1], second)
  assert.deepEqual(after.map((n) => n.textContent), ['first-u', 'second-u'])

  // Adding a 3rd #dup must not steal existing first/second siblings
  window.applyDmaxPatchElements({
    html: '<div id="box"><span id="keep">ok</span><span id="dup">first-u</span><span id="dup">second-u</span><span id="dup">third-u</span></div>'
  })
  const after3 = [...document.querySelectorAll('#dup')]
  assert.equal(after3.length, 3)
  assert.equal(after3[0], first)
  assert.equal(after3[1], second)
  assert.equal(after3[2].textContent, 'third-u')
})

test('bare SVG patches auto-infer SVG namespace and body/head patches morph cleanly without destroying body', async () => {
  const { window, document, errors } = await page(
    '<div id="wrap"><svg id="ic" viewBox="0 0 10 10"><rect id="s1" width="8" height="8"></rect></svg></div>'
  )
  // Bare <circle id="s1"> without explicit namespace: 'svg'
  window.applyDmaxPatchElements({ html: '<circle id="s1" r="9"></circle>' })
  const c = document.getElementById('s1')
  assert.equal(c.namespaceURI, 'http://www.w3.org/2000/svg')
  assert.equal(c.tagName, 'circle')

  // Append into SVG via selector without explicit namespace
  window.applyDmaxPatchElements({ selector: '#ic', mode: 'append', html: '<rect id="s2" width="4" height="4"></rect>' })
  const s2 = document.getElementById('s2')
  assert.equal(s2.namespaceURI, 'http://www.w3.org/2000/svg')

  // Bare <body> patch without id or selector
  const origBody = document.body
  window.applyDmaxPatchElements({ html: '<body><div id="from-body">hello</div></body>' })
  assert.equal(document.body, origBody)
  assert.equal(document.getElementById('from-body').textContent, 'hello')

  // <body> patch with selector:'body' must preserve <body> (not replace it with <div>)
  window.applyDmaxPatchElements({ selector: 'body', html: '<body><div id="from-body2">hello2</div></body>' })
  assert.equal(document.body, origBody)
  assert.equal(document.body.tagName, 'BODY')
  assert.equal(document.getElementById('from-body2').textContent, 'hello2')

  // Safe <body> patch strips scripts
  window.applyDmaxPatchElements({ html: '<body><script>window.__xss=1</script><div id="ok">clean</div></body>', safe: true })
  assert.equal(window.__xss, undefined)
  assert.equal(document.getElementById('ok').textContent, 'clean')

  // Bare <head> patch updates title
  window.applyDmaxPatchElements({ html: '<head><title>Updated</title></head>' })
  assert.equal(document.title, 'Updated')
  assert.deepEqual(errors, [])
})

test('keyed dmIt^key unmount and replacement cycles clean up subscriptions with zero leaks or stale callbacks', async () => {
  const { window, document, errors } = await page(`
    <div data-m-si:items='[]' data-m-si:tick='0'></div>
    <ul id="klist" data-m-it^key.id@items>
      <template><li data-m-ex:.@tick="(globalThis.__calls = (globalThis.__calls || 0) + 1), wc.it.label + ':' + dm.tick"></li></template>
    </ul>
  `)
  for (let round = 0; round < 10; round++) {
    const base = round * 10
    window.dmSet('items', Array.from({ length: 10 }, (_, i) => ({ id: base + i, label: 'R' + (base + i) })))
  }
  window.__calls = 0
  window.dmSet('tick', 1)
  // Exactly 10 live rows (0 leaked subscriptions from the 90 previously removed rows)
  assert.equal(window.__calls, 10)
  window.dmSet('items', [])
  window.__calls = 0
  window.dmSet('tick', 2)
  assert.equal(window.__calls, 0)
  assert.equal(document.querySelectorAll('#klist li').length, 0)
  assert.deepEqual(errors, [])
})
