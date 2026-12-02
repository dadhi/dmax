const test = require('node:test'), assert = require('node:assert')
const { page, tick } = require('./page')

test('^send-all on a GET sends the signals in the query string, not a body', async () => {
  const { window, errors } = await page(`<script>window.calls = []; window.fetch = (url, init) => { window.calls.push([url, init])
    if (init.body != null) return Promise.reject(new TypeError('Request with GET/HEAD method cannot have body'))
    return Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/plain' }, text: async () => 'ok' }) }</script>
    <div data-m-si='{"page":2}'></div><div data-m-get^send-all:out@_init="'/x'"></div>`)
  await tick(20)
  const [url, init] = window.calls[0]
  assert.strictEqual(init.body, undefined)
  assert.ok(url.includes('page=2'), url)
  assert.strictEqual(window.dm.out, 'ok')
  assert.deepStrictEqual(errors, [])
})
