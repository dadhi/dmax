#!/usr/bin/env node
'use strict'

const fs = require('fs')
const path = require('path')
const zlib = require('zlib')
const { minify } = require('terser')
const { minifySync: oxcMinify } = require('oxc-minify')

const ROOT = path.join(__dirname, '..')
const SRC = path.join(ROOT, 'dmax.js')
const OUT = path.join(ROOT, 'dist', 'dmax.min.js')
const OUT_GZ = path.join(ROOT, 'dist', 'dmax.min.js.gz')
const OUT_BR = path.join(ROOT, 'dist', 'dmax.min.js.br')

// Internal-only dmax AST/subscription fields (never DOM/Web API or user-visible trig.{kind,root,path})
const INTERNAL_PROPS_RE = /^(?:isImmediate|siChangeM|clearId|taEl|readEl|evName|prPath|readPath|wch|view|own|off|_m|_j|_el|isSi|isEv|isSp|mods|trig|sp)$/

;(async () => {
  const raw = fs.readFileSync(SRC, 'utf8')
  const wrapped = `(() => {\n${raw}\n})();`
  // Stage 1: Terser performs aggressive multi-pass unsafe transforms + internal property mangling inside the IIFE.
  const tOut = await minify(wrapped, {
    compress: {
      passes: 5,
      ecma: 2022,
      unsafe: true,
      unsafe_arrows: true,
      unsafe_comps: true,
      unsafe_math: true,
      unsafe_methods: true,
      unsafe_proto: true,
      unsafe_undefined: true,
      pure_getters: true,
      hoist_funs: true,
      keep_fargs: false
    },
    mangle: { properties: { regex: INTERNAL_PROPS_RE } },
    format: { comments: false, ecma: 2022 }
  })
  if (!tOut.code) throw new Error('Terser returned empty output')
  // Stage 2: oxc-minify converts const -> let and merges adjacent declarations (Terser leaves ~350 consts unmerged).
  const oOut = oxcMinify('dmax.js', tOut.code, { compress: { target: 'es2022' }, mangle: { toplevel: true } })
  if (!oOut.code) throw new Error('oxc-minify returned empty output')

  fs.mkdirSync(path.dirname(OUT), { recursive: true })
  const minBuf = Buffer.from(oOut.code + '\n')
  const gzBuf = zlib.gzipSync(minBuf, { level: 9 })
  const brBuf = zlib.brotliCompressSync(minBuf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } })
  fs.writeFileSync(OUT, minBuf)
  fs.writeFileSync(OUT_GZ, gzBuf)
  fs.writeFileSync(OUT_BR, brBuf)
  console.log(`dmax.js: ${Buffer.byteLength(raw)} bytes`)
  console.log(`dist/dmax.min.js: ${minBuf.length} bytes`)
  console.log(`dist/dmax.min.js.gz: ${gzBuf.length} bytes`)
  console.log(`dist/dmax.min.js.br: ${brBuf.length} bytes`)
})().catch(err => {
  console.error(err && err.stack ? err.stack : err)
  process.exit(1)
})
