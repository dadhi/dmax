#!/usr/bin/env node
'use strict'

const fs = require('fs')
const path = require('path')
const zlib = require('zlib')
const { minify } = require('terser')
const { minifySync: oxcMinify } = require('oxc-minify')

const ROOT = path.join(__dirname, '..')
const DIST = path.join(ROOT, 'dist')

// Internal-only dmax AST/subscription fields (never DOM/Web API or user-visible trig.{kind,root,path})
const INTERNAL_PROPS_RE = /^(?:isImmediate|siChangeM|clearId|taEl|readEl|evName|prPath|readPath|wch|view|own|off|_m|_j|_tm|_w|_cl|_tr|_i|_e|_g|_q|_d|an|av|isSi|isEv|isSp|mods|trig|sp|rm|dead|ta|_f|spread|io|mq|_fv|_k|kb)$/

async function buildOne(srcName, outBase, { wrap = false, mangleProps = null } = {}) {
  const raw = fs.readFileSync(path.join(ROOT, srcName), 'utf8')
  const input = wrap ? `(() => {\n${raw}\n})();` : raw
  const oPre = oxcMinify(srcName, input, { compress: { target: 'es2022' }, mangle: { toplevel: true } })
  if (!oPre.code) throw new Error(`oxc-minify pre-pass returned empty output for ${srcName}`)
  const tOut = await minify(oPre.code, {
    compress: {
      passes: 7,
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
    mangle: mangleProps ? { properties: { regex: mangleProps } } : true,
    format: { comments: false, ecma: 2022 }
  })
  if (!tOut.code) throw new Error(`Terser returned empty output for ${srcName}`)
  const oOut = oxcMinify(srcName, tOut.code, { compress: { target: 'es2022' }, mangle: { toplevel: true } })
  if (!oOut.code) throw new Error(`oxc-minify returned empty output for ${srcName}`)

  fs.mkdirSync(DIST, { recursive: true })
  const out = path.join(DIST, outBase)
  const minBuf = Buffer.from(oOut.code + '\n')
  const gzBuf = zlib.gzipSync(minBuf, { level: 9 })
  const brBuf = zlib.brotliCompressSync(minBuf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } })
  fs.writeFileSync(out, minBuf)
  fs.writeFileSync(out + '.gz', gzBuf)
  fs.writeFileSync(out + '.br', brBuf)
  console.log(`${srcName}: ${Buffer.byteLength(raw)} bytes`)
  console.log(`dist/${outBase}: ${minBuf.length} bytes`)
  console.log(`dist/${outBase}.gz: ${gzBuf.length} bytes`)
  console.log(`dist/${outBase}.br: ${brBuf.length} bytes`)
}

;(async () => {
  await buildOne('dmax.js', 'dmax.min.js', { wrap: true, mangleProps: INTERNAL_PROPS_RE })
  await buildOne('dm-style.js', 'dm-style.min.js')
  await buildOne('dm-tools.js', 'dm-tools.min.js')
})().catch(err => {
  console.error(err && err.stack ? err.stack : err)
  process.exit(1)
})
