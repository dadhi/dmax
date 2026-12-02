const test = require('node:test'), assert = require('node:assert')
const { page, tick } = require('./page')

test('a command whose answer is an SSE body stays busy until the answer ends', async (t) => {
  const { window, document } = await page(`<script>window.fetch = () => Promise.resolve({ ok: true, status: 200, headers: { get: () => 'text/event-stream' },
    body: { getReader: () => { let n = 0; return { read: () => n++ ? new Promise((r) => setTimeout(() => r({ done: true }), 40)) : Promise.resolve({ done: false, value: new TextEncoder().encode(': answer' + String.fromCharCode(10)) }) } } } })</script>
    <button id="b" data-m-post^stat.cmd@.click="'/cmd'"></button>`)
  t.after(() => window.close())
  document.getElementById('b').click()
  await tick(15)
  assert.strictEqual(window.dm.cmd.busy, true)
  await tick(60)
  assert.deepStrictEqual([window.dm.cmd.busy, window.dm.cmd.code], [false, 200])
})
