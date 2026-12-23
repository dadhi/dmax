#!/usr/bin/env node
'use strict'

// Verifies compiled dist/*.min.js bundles (built with Terser unsafe + INTERNAL_PROPS_RE mangling + oxc-minify)
// by redirecting reads of dmax.js / dm-style.js / dm-tools.js inside child Node test processes.
const cp = require('child_process')
const fs = require('fs')
const os = require('os')
const path = require('path')

const ROOT = path.resolve(__dirname, '..')
const norm = (p) => (process.platform === 'win32' ? path.resolve(p).toLowerCase() : path.resolve(p))
const pairs = [
  ['dmax.js', path.join('dist', 'dmax.min.js')],
  ['dm-style.js', path.join('dist', 'dm-style.min.js')],
  ['dm-tools.js', path.join('dist', 'dm-tools.min.js')]
]

const redirects = {}
for (const [src, min] of pairs) {
  const minAbs = path.join(ROOT, min)
  if (!fs.existsSync(minAbs)) {
    console.error(`Missing ${min}. Run "npm run build:min" first.`)
    process.exit(1)
  }
  redirects[norm(path.join(ROOT, src))] = minAbs
}

const preload = path.join(os.tmpdir(), `dmax-min-preload-${process.pid}.js`)
fs.writeFileSync(preload, `'use strict'
const fs = require('fs'), path = require('path')
const MAP = ${JSON.stringify(redirects)}
const isWin = process.platform === 'win32'
const mapPath = (p) => {
  if (typeof p !== 'string') return p
  const key = isWin ? path.resolve(p).toLowerCase() : path.resolve(p)
  return MAP[key] || p
}
const origSync = fs.readFileSync
fs.readFileSync = function (p, ...a) { return origSync.call(fs, mapPath(p), ...a) }
const origAsync = fs.readFile
fs.readFile = function (p, ...a) { return origAsync.call(fs, mapPath(p), ...a) }
`)

const run = (label, args) => {
  const r = cp.spawnSync(process.execPath, ['-r', preload, ...args], { cwd: ROOT, encoding: 'utf8' })
  if (r.status !== 0) {
    console.error(`FAIL [minified ${label}]:\n${r.stdout}\n${r.stderr}`)
    process.exitCode = 1
    return false
  }
  console.log(`PASS [minified ${label}]`)
  return true
}

try {
  // Skip morph-review.test.js which white-box evals unmangled internal _compiledFnCache
  const regressFiles = fs.readdirSync(path.join(ROOT, 'tests', 'regress'))
    .filter((f) => f.endsWith('.test.js') && f !== 'morph-review.test.js')
    .sort()
    .map((f) => path.join('tests', 'regress', f))

  const ok =
    run(`regress (${regressFiles.length} files)`, ['--test', ...regressFiles]) &&
    run('examples.e2e', ['tests/examples.e2e.js']) &&
    run('dmWc.e2e', ['tests/dmWc.e2e.js']) &&
    run('dmHostScope.e2e', ['tests/dmHostScope.e2e.js']) &&
    run('dmStyle.e2e', ['tests/dmStyle.e2e.js']) &&
    run('dmTools.e2e', ['tests/dmTools.e2e.js']) &&
    run('usability.fuzz.e2e', ['tests/usability.fuzz.e2e.js'])

  if (ok) console.log('All minified bundle suites passed.')
} finally {
  try { fs.unlinkSync(preload) } catch (_) {}
}
