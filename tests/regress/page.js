// Fresh jsdom page with dmax.js loaded; `errors` collects console.error lines.
const fs = require('fs'), path = require('path'), { JSDOM, VirtualConsole } = require('jsdom')
const src = fs.readFileSync(path.join(__dirname, '..', '..', 'dmax.js'), 'utf8')

exports.page = (body = '', opts = {}) => new Promise((resolve) => {
  const errors = [], vc = new VirtualConsole()
  vc.on('error', (...a) => errors.push(a.map(String).join(' ')))
  vc.on('jsdomError', (e) => errors.push(String(e && e.message || e)))
  const nonceAttr = opts.nonce ? ` nonce="${opts.nonce}"` : ''
  const dom = new JSDOM(`<!doctype html><body>${body}<script${nonceAttr}>${src}</script></body>`, { url: opts.url || 'http://localhost/', runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc })
  dom.window.addEventListener('load', () => resolve({ window: dom.window, document: dom.window.document, errors }))
})
exports.tick = (ms = 0) => new Promise((r) => setTimeout(r, ms))
