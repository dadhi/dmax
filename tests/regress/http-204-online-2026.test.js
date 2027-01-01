const test = require('node:test'), assert = require('node:assert')
const { page } = require('./page')

const wait = (ms = 25) => new Promise((r) => setTimeout(r, ms))

test('HTTP 204 and 205 responses do not throw JSON parse errors or overwrite target signals', async () => {
  const { window, document, errors } = await page(`
    <div data-m-si='{"keep":"stay"}'></div>
    <button id="b204" data-m-post^stat._s1:keep@.click="/api/cmd204">204</button>
    <button id="b205" data-m-post^stat._s2:keep@.click="/api/cmd205">205</button>
  `)
  let jsonCalled = 0, textCalled = 0
  window.fetch = async (url) => ({
    ok: true,
    status: String(url).includes('205') ? 205 : 204,
    headers: { get: (k) => /content-type/i.test(k) ? 'application/json' : null },
    json: async () => { jsonCalled++; throw new SyntaxError('Unexpected end of JSON input') },
    text: async () => { textCalled++; return '' }
  })

  document.getElementById('b204').click()
  await wait(30)
  assert.equal(jsonCalled, 0, '204 No Content must not invoke res.json()')
  assert.equal(textCalled, 0, '204 No Content must not invoke res.text()')
  assert.equal(window.dm.keep, 'stay', '204 No Content must not wipe target signal')
  assert.equal(window.dm._s1.code, 204)
  assert.equal(window.dm._s1.err, null)
  assert.equal(window.dm._s1.complete, true)

  document.getElementById('b205').click()
  await wait(30)
  assert.equal(window.dm.keep, 'stay', '205 Reset Content preserves target signal')
  assert.equal(window.dm._s2.code, 205)
  assert.equal(window.dm._s2.err, null)

  const fRes = await window.dmFetch('/api/cmd204', { method: 'DELETE' })
  assert.equal(fRes.ok, true)
  assert.equal(fRes.status, 204)
  assert.equal(fRes.payload, undefined)
  assert.deepEqual(errors, [])
})

test('network online event immediately wakes backed-off SSE stream and detaches on element removal', async () => {
  const { window, document } = await page(`<div data-m-si='{"v":0}'></div>`)
  let calls = 0
  window.fetch = async () => {
    calls++
    if (calls === 1) throw new TypeError('offline')
    return {
      ok: true,
      status: 200,
      headers: { get: (k) => /content-type/i.test(k) ? 'text/event-stream' : null },
      text: async () => 'event: dm-signals\ndata: {"v":42}\n\n'
    }
  }
  const wrap = document.createElement('div')
  wrap.innerHTML = '<div id="live" data-m-get^sse^retry.30000@_init="/api/stream"></div>'
  const el = wrap.firstElementChild
  document.body.appendChild(el)
  window.dmScan(el)
  await wait(40)
  assert.equal(calls, 1, 'initial offline fetch fails and enters 30s retry backoff')
  assert.equal(window.dm.v, 0)

  window.dispatchEvent(new window.Event('online'))
  await wait(50)
  assert.equal(calls, 2, 'online event immediately retries backed-off SSE stream')
  assert.equal(window.dm.v, 42)

  el.remove()
  await wait(30)
  const callsAfterRemove = calls
  window.dispatchEvent(new window.Event('online'))
  await wait(30)
  assert.equal(calls, callsAfterRemove, 'removed element cleans up online listener')
})
