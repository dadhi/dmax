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
