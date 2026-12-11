const test = require('node:test'), assert = require('node:assert')
const { page, tick } = require('./page')

test('^send-all on a GET sends the signals in the query string, not a body', async () => {
  const { window, errors } = await page(`<script>window.calls = []; window.fetch = (url, init) => { window.calls.push([url, init])
    if (init.body != null) return Promise.reject(new TypeError('Request with GET/HEAD method cannot have body'))
    return Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/plain' }, text: async () => 'ok' }) }</script>
    <div data-m-si='{"page":2,"_secret":"local"}'></div><div data-m-get^send-all:out@_init="/x"></div>`)
  await tick(20)
  const [url, init] = window.calls[0]
  assert.strictEqual(init.body, undefined)
  assert.ok(url.includes('page=2'), url)
  assert.ok(!url.includes('_secret'), url)
  assert.strictEqual(window.dm.out, 'ok')
  assert.deepStrictEqual(errors, [])
})

test('^form serializes enclosing form fields via FormData when no explicit fields are added', async () => {
  const { window, document, errors } = await page(`<script>window.calls = []; window.fetch = (url, init) => { window.calls.push([url, init])
    return Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/plain' }, text: async () => 'saved' }) }</script>
    <form id="f" data-m-post^form:out@.submit^prevent="/save"><input name="user" value="ada"><input name="role" value="admin"></form>`)
  document.getElementById('f').dispatchEvent(new window.Event('submit', { bubbles: true, cancelable: true }))
  await tick(20)
  assert.strictEqual(window.calls.length, 1)
  assert.strictEqual(window.calls[0][1].body, 'user=ada&role=admin')
  assert.strictEqual(window.dm.out, 'saved')
  assert.deepStrictEqual(errors, [])
})

test('^form includes the clicked submitter button and sends raw FormData for multipart forms', async () => {
  const { window, document, errors } = await page(`<script>window.calls = []; window.fetch = (url, init) => { window.calls.push([url, init])
    return Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/plain' }, text: async () => 'ok' }) }</script>
    <form id="f1" data-m-post^form@.submit^prevent="/save"><input name="title" value="hi"><button id="pub" name="op" value="publish">Pub</button></form>
    <form id="f2" enctype="multipart/form-data" data-m-post^form@.submit^prevent="/up"><input name="note" value="v1"><button id="up" name="go" value="1">Up</button></form>`)
  const f1 = document.getElementById('f1'), pub = document.getElementById('pub')
  const ev1 = new window.Event('submit', { bubbles: true, cancelable: true })
  Object.defineProperty(ev1, 'submitter', { value: pub })
  f1.dispatchEvent(ev1)
  const f2 = document.getElementById('f2'), up = document.getElementById('up')
  const ev2 = new window.Event('submit', { bubbles: true, cancelable: true })
  Object.defineProperty(ev2, 'submitter', { value: up })
  f2.dispatchEvent(ev2)
  await tick(20)
  assert.strictEqual(window.calls[0][1].body, 'title=hi&op=publish')
  assert.strictEqual(window.calls[1][1].headers['content-type'], undefined)
  assert.ok(window.calls[1][1].body instanceof window.FormData)
  assert.strictEqual(window.calls[1][1].body.get('note'), 'v1')
  assert.strictEqual(window.calls[1][1].body.get('go'), '1')
  assert.deepStrictEqual(errors, [])
})
