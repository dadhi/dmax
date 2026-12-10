// @js-check
(() => {
  if (!globalThis.dmWc) return
  const kebab = (s) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())
  const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
  const pathCamel = (s) => String(s || '').split('.').map(camel).join('.')
  const pathJs = (s) => 'dm.' + pathCamel(s)
  const readSig = (s) => globalThis.dm && String(s || '').split('.').reduce((o, k) => o && o[camel(k)], globalThis.dm)
  const clamp = (n, lo, hi) => n < lo ? lo : n > hi ? hi : n
  const wrapHue = (h) => ((h % 360) + 360) % 360
  const styleProbe = () => globalThis.dmStyleProbe || (globalThis.dmStyleProbe = document.body.appendChild(Object.assign(document.createElement('span'), { hidden: true })))

  // ---- Pure OKLCH <-> sRGB math with perceptual chroma gamut mapping ----
  const srgbToLin = (c) => (c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  const linToSrgb = (x) => x <= 0.0031308 ? 12.92 * x : 1.055 * (x ** (1 / 2.4)) - 0.055

  const rgbToOklab = (r, g, b) => {
    const rl = srgbToLin(r), gl = srgbToLin(g), bl = srgbToLin(b)
    const l = Math.cbrt(0.4122214708 * rl + 0.5363325363 * gl + 0.0514459929 * bl)
    const m = Math.cbrt(0.2119034982 * rl + 0.6806995451 * gl + 0.1073969566 * bl)
    const s = Math.cbrt(0.0883024619 * rl + 0.2817188376 * gl + 0.6299787005 * bl)
    return {
      L: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      a: 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      b: 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    }
  }

  const rgbToOklch = (r, g, b) => {
    const { L, a, b: bb } = rgbToOklab(r, g, b), C = Math.hypot(a, bb)
    return { L: clamp(L, 0, 1), C, H: C < 1e-4 ? 0 : wrapHue(Math.atan2(bb, a) * 180 / Math.PI) }
  }

  const oklabToLinRgb = (L, a, b) => {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
    const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
    return [
      +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    ]
  }

  const inSrgbGamut = (lin) => lin.every((v) => v >= -1e-4 && v <= 1.0001)

  const oklchToRgb = (L, C, H) => {
    L = clamp(L, 0, 1); C = Math.max(0, C)
    const rad = H * Math.PI / 180, cos = Math.cos(rad), sin = Math.sin(rad)
    let lin = oklabToLinRgb(L, C * cos, C * sin)
    if (!inSrgbGamut(lin)) {
      let lo = 0, hi = C
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) * 0.5, test = oklabToLinRgb(L, mid * cos, mid * sin)
        if (inSrgbGamut(test)) { lo = mid; lin = test } else hi = mid
      }
      lin = oklabToLinRgb(L, lo * cos, lo * sin)
    }
    return lin.map((x) => Math.round(clamp(linToSrgb(clamp(x, 0, 1)), 0, 1) * 255))
  }

  const rgbToHex = (rgb) => '#' + rgb.map((n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0')).join('')

  const hexToRgb = (hex) => {
    const s = String(hex || '').trim().replace(/^#/, '')
    if (s.length === 3) return [0, 1, 2].map((i) => parseInt(s[i] + s[i], 16))
    if (s.length >= 6) return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16))
    return null
  }

  const parseOklch = (input) => {
    if (!input) return null
    if (typeof input === 'object' && typeof input.L === 'number') {
      return { L: clamp(input.L > 1 ? input.L / 100 : input.L, 0, 1), C: Math.max(0, +input.C || 0), H: wrapHue(+input.H || 0) }
    }
    const str = String(input).trim()
    if (str[0] === '#') { const rgb = hexToRgb(str); return rgb ? rgbToOklch(rgb[0], rgb[1], rgb[2]) : null }
    const m = str.match(/^oklch\(\s*([+-]?\d*\.?\d+)(%?)\s+([+-]?\d*\.?\d+)\s+([+-]?\d*\.?\d+)(?:deg)?/i)
    return m ? { L: clamp(m[2] === '%' ? parseFloat(m[1]) / 100 : parseFloat(m[1]), 0, 1), C: Math.max(0, parseFloat(m[3])), H: wrapHue(parseFloat(m[4])) } : null
  }

  const formatOklch = (L, C, H, alpha) => {
    const lPct = (clamp(L, 0, 1) * 100).toFixed(1).replace(/\.0$/, '')
    const cStr = Math.max(0, C).toFixed(3).replace(/0+$/, '').replace(/\.$/, '') || '0'
    const hInt = Math.round(wrapHue(H))
    return alpha != null && alpha < 1 ? `oklch(${lPct}% ${cStr} ${hInt} / ${alpha.toFixed(2)})` : `oklch(${lPct}% ${cStr} ${hInt})`
  }

  const oklchToHex = (oklch) => {
    const str = String(oklch || '').trim()
    if (/^#[0-9a-f]{6}$/i.test(str)) return str.toLowerCase()
    if (/^#[0-9a-f]{3}$/i.test(str)) return ('#' + str[1] + str[1] + str[2] + str[2] + str[3] + str[3]).toLowerCase()
    const p = parseOklch(str)
    if (p) return rgbToHex(oklchToRgb(p.L, p.C, p.H))
    try {
      const probe = styleProbe()
      probe.style.color = ''; probe.style.color = str
      const m = (getComputedStyle(probe).color || '').match(/\d+/g)
      return m && m.length >= 3 ? '#' + m.slice(0, 3).map((n) => (+n).toString(16).padStart(2, '0')).join('') : ''
    } catch (_) { return '' }
  }

  const hexToOklch = (hex) => {
    const rgb = hexToRgb(hex)
    if (!rgb) return hex
    const c = rgbToOklch(rgb[0], rgb[1], rgb[2])
    return formatOklch(c.L, c.C, c.H)
  }

  // ---- Real APCA-W3 (0.0.98G-4g) + WCAG 2.1 contrast calculation ----
  const apcaY = (rgb) => 0.2126729 * ((rgb[0] / 255) ** 2.4) + 0.7151522 * ((rgb[1] / 255) ** 2.4) + 0.0721750 * ((rgb[2] / 255) ** 2.4)
  const apcaSoftClamp = (y) => y > 0.022 ? y : y + (0.022 - y) ** 1.414

  const apcaLc = (fgRgb, bgRgb) => {
    const Ytxt = apcaSoftClamp(apcaY(fgRgb)), Ybg = apcaSoftClamp(apcaY(bgRgb))
    if (Math.abs(Ybg - Ytxt) < 0.0005) return 0
    if (Ybg > Ytxt) { const s = (Ybg ** 0.56 - Ytxt ** 0.57) * 1.14; return s < 0.1 ? 0 : (s - 0.027) * 100 }
    const s = (Ybg ** 0.65 - Ytxt ** 0.62) * 1.14
    return s > -0.1 ? 0 : (s + 0.027) * 100
  }

  const wcagLum = (rgb) => 0.2126 * srgbToLin(rgb[0]) + 0.7152 * srgbToLin(rgb[1]) + 0.0722 * srgbToLin(rgb[2])
  const wcagRatio = (a, b) => { const la = wcagLum(a), lb = wcagLum(b); return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05) }
  const toRgb = (v) => Array.isArray(v) ? v : ((p) => p ? oklchToRgb(p.L, p.C, p.H) : [0, 0, 0])(parseOklch(v))

  const contrastInfo = (fg, bg) => {
    const fgRgb = toRgb(fg), bgRgb = toRgb(bg)
    const lc = apcaLc(fgRgb, bgRgb), absLc = Math.abs(lc), ratio = wcagRatio(fgRgb, bgRgb)
    return { lc: Math.round(lc), absLc: Math.round(absLc), ratio: +ratio.toFixed(1), grade: ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA+' : 'Low' }
  }

  // Pick a subtly brand-tinted foreground color calibrated to an APCA target Lc
  const bestOn = (bgInput, targetLc = 86, tintH) => {
    const bg = parseOklch(bgInput) || { L: 0.98, C: 0.008, H: 250 }
    const bgRgb = oklchToRgb(bg.L, bg.C, bg.H), h = tintH != null ? wrapHue(tintH) : bg.H
    const darkMax = Math.abs(apcaLc(oklchToRgb(0.14, 0.014, h), bgRgb))
    const lightMax = Math.abs(apcaLc(oklchToRgb(0.985, 0.006, h), bgRgb))
    const useDark = darkMax >= lightMax, c = useDark ? 0.015 : 0.006
    if (useDark ? darkMax <= targetLc : lightMax <= targetLc) return formatOklch(useDark ? 0.14 : 0.985, c, h)
    let lo = useDark ? 0.14 : Math.max(bg.L, 0.35), hi = useDark ? Math.min(bg.L, 0.72) : 0.985
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) * 0.5, ok = Math.abs(apcaLc(oklchToRgb(mid, c, h), bgRgb)) >= targetLc
      if (useDark ? ok : !ok) lo = mid; else hi = mid
    }
    return formatOklch(useDark ? lo : hi, c, h)
  }

  // ---- Scales, font pairings, harmonies & sample images ----
  const SERIF_STACK = "'Iowan Old Style', 'Charter', 'Palatino Linotype', Georgia, serif"
  const SANS_STACK = "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
  const MONO_STACK = "ui-monospace, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace"

  const FONT_PAIRS = Object.freeze({
    studio: { label: 'Studio Sans', display: SANS_STACK, sans: SANS_STACK, serif: SERIF_STACK, mono: MONO_STACK, track: '-0.025em' },
    editorial: { label: 'Editorial Serif', display: SERIF_STACK, sans: SANS_STACK, serif: SERIF_STACK, mono: MONO_STACK, track: '-0.015em' },
    technical: { label: 'Technical Mono', display: "'Segoe UI', system-ui, -apple-system, sans-serif", sans: "'Segoe UI', system-ui, -apple-system, sans-serif", serif: SERIF_STACK, mono: "'Cascadia Code', 'JetBrains Mono', " + MONO_STACK, track: '-0.02em' },
    humanist: { label: 'Humanist', display: "Optima, Candara, 'Segoe UI', Ubuntu, system-ui, sans-serif", sans: "Optima, Candara, 'Segoe UI', Ubuntu, system-ui, sans-serif", serif: SERIF_STACK, mono: MONO_STACK, track: '-0.01em' }
  })

  const DENSITY_FACTORS = Object.freeze({ compact: 0.85, comfortable: 1, spacious: 1.18 })
  const RADIUS_FACTORS = Object.freeze({ sharp: 0, refined: 0.72, soft: 1, pill: 1.45 })
  const HARMONIES = Object.freeze(['auto', 'analogous', 'complementary', 'split', 'triadic', 'mono'])

  // 4 zero-dependency studio product scenes (SVG data URIs) for 1-click image-to-theme testing
  const svgScene = (body) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220">${body}</svg>`)
  const sampleImages = Object.freeze([
    {
      id: 'ceramic', name: 'Nordic Ceramic', caption: 'Warm terracotta, linen & sage',
      src: svgScene(`<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f6efe6"/><stop offset="100%" stop-color="#e5d7c5"/></linearGradient><linearGradient id="v" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#c96a4a"/><stop offset="55%" stop-color="#a84c31"/><stop offset="100%" stop-color="#7c3320"/></linearGradient></defs><rect width="320" height="220" fill="url(#b)"/><rect y="156" width="320" height="64" fill="#d9c6b0"/><ellipse cx="164" cy="178" rx="68" ry="12" fill="#8b6f56" opacity=".28"/><path d="M128 74C128 52 142 42 160 42s32 10 32 32l12 74c2 16-16 28-44 28s-46-12-44-28z" fill="url(#v)"/><ellipse cx="160" cy="44" rx="22" ry="6" fill="#632617"/><path d="M168 44q30-26 60-20-20 22-50 28z" fill="#5e7a62"/><path d="M156 44q-26-30-54-16 20 20 46 24z" fill="#739176"/><circle cx="242" cy="146" r="24" fill="#ede4d7" stroke="#c7b6a1" stroke-width="2"/><circle cx="80" cy="150" r="18" fill="#46372c"/>`)
    },
    {
      id: 'chrono', name: 'Alpine Chrono', caption: 'Deep sapphire, titanium & amber',
      src: svgScene(`<defs><linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#111827"/><stop offset="100%" stop-color="#1e293b"/></linearGradient><radialGradient id="d" cx="45%" cy="35%" r="65%"><stop offset="0%" stop-color="#2563eb"/><stop offset="55%" stop-color="#1d3f8a"/><stop offset="100%" stop-color="#0f1d3d"/></radialGradient></defs><rect width="320" height="220" fill="url(#b)"/><rect x="128" y="8" width="64" height="204" rx="14" fill="#334155"/><circle cx="160" cy="110" r="68" fill="#cbd5e1"/><circle cx="160" cy="110" r="60" fill="url(#d)"/><circle cx="160" cy="110" r="52" fill="none" stroke="#93c5fd" stroke-opacity=".35" stroke-width="1.5" stroke-dasharray="2 10"/><line x1="160" y1="110" x2="160" y2="72" stroke="#f8fafc" stroke-width="4" stroke-linecap="round"/><line x1="160" y1="110" x2="194" y2="122" stroke="#f8fafc" stroke-width="3" stroke-linecap="round"/><line x1="160" y1="110" x2="128" y2="132" stroke="#f59e0b" stroke-width="2" stroke-linecap="round"/><circle cx="160" cy="110" r="5" fill="#f59e0b"/>`)
    },
    {
      id: 'matcha', name: 'Botanical Matcha', caption: 'Ceremonial jade, cream & bamboo',
      src: svgScene(`<defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f4f6f0"/><stop offset="100%" stop-color="#e3eadb"/></linearGradient><radialGradient id="t" cx="45%" cy="40%" r="60%"><stop offset="0%" stop-color="#6fa85a"/><stop offset="100%" stop-color="#356634"/></radialGradient></defs><rect width="320" height="220" fill="url(#b)"/><rect y="150" width="320" height="70" fill="#d6cfb9"/><path d="M84 96c0 60 32 82 76 82s76-22 76-82z" fill="#2d332c"/><ellipse cx="160" cy="96" rx="76" ry="22" fill="#3e463c"/><ellipse cx="160" cy="98" rx="64" ry="16" fill="url(#t)"/><rect x="236" y="40" width="16" height="122" rx="8" fill="#c79e59" transform="rotate(14 244 100)"/><circle cx="72" cy="148" r="22" fill="#4f8347" opacity=".88"/><circle cx="96" cy="158" r="14" fill="#8bb873" opacity=".9"/>`)
    },
    {
      id: 'synth', name: 'Obsidian Synth', caption: 'Matte graphite, ochre & coral LED',
      src: svgScene(`<rect width="320" height="220" fill="#18181b"/><rect x="22" y="26" width="276" height="168" rx="14" fill="#27272a" stroke="#3f3f46" stroke-width="2"/><rect x="38" y="42" width="112" height="44" rx="6" fill="#09090b"/><path d="M48 68Q64 46 80 68t32 0 28-6" fill="none" stroke="#f59e0b" stroke-width="2.5"/><circle cx="192" cy="64" r="18" fill="#18181b" stroke="#f59e0b" stroke-width="3"/><line x1="192" y1="64" x2="202" y2="52" stroke="#fef3c7" stroke-width="2.5" stroke-linecap="round"/><circle cx="246" cy="64" r="18" fill="#18181b" stroke="#fb7185" stroke-width="3"/><line x1="246" y1="64" x2="236" y2="52" stroke="#ffe4e6" stroke-width="2.5" stroke-linecap="round"/><g fill="#f4f4f5">${[38, 70, 102, 134, 166, 198, 230].map((x) => `<rect x="${x}" y="106" width="28" height="72" rx="4"/>`).join('')}</g><g fill="#18181b">${[58, 90, 154, 186, 218].map((x) => `<rect x="${x}" y="106" width="16" height="42" rx="3"/>`).join('')}</g>`)
    }
  ])

  // ---- Core token definitions (backwards-compatible with dmStyle.defs) ----
  const R = (key, css, label, min, max, step, val, unit = 'rem') => ({ type: 'range', key, css, label, min: '' + min, max: '' + max, step: '' + step, val, unit })
  const T = (key, css, label, val) => ({ type: 'tone', key, css, label, val })
  const defs = [
    R('space1', '--space-1', 'Space 1', '.125', 1, '.125', 0.25),
    R('space2', '--space-2', 'Space 2', '.25', 1.5, '.125', 0.5),
    R('space3', '--space-3', 'Space 3', '.375', 2, '.125', 0.75),
    R('space4', '--space-4', 'Space 4', '.5', 2.5, '.125', 1),
    R('space5', '--space-5', 'Space 5', '.75', 3, '.125', 1.5),
    R('space6', '--space-6', 'Space 6', 1, 4, '.125', 2),
    R('radius1', '--radius-1', 'Radius 1', 0, 1.5, '.125', 0.5),
    R('radius2', '--radius-2', 'Radius 2', 0, 2, '.125', 0.875),
    R('radius3', '--radius-3', 'Radius 3', 0, 2.5, '.125', 1.25),
    R('line1', '--line-1', 'Line 1', 1, 3, 1, 1, 'px'),
    R('line2', '--line-2', 'Line 2', 1, 4, 1, 2, 'px'),
    R('sizeCell', '--size-cell', 'Cell size', 3, 7, '.125', 4.5),
    R('sizeWrap', '--size-wrap', 'Wrap size', 48, 96, 1, 72),
    T('toneBg', '--tone-bg', 'Tone bg', 'oklch(98% .008 250)'),
    T('toneInk', '--tone-ink', 'Tone ink', 'oklch(24% .025 255)'),
    T('toneAccent', '--tone-accent', 'Tone accent', 'oklch(56% .175 257)'),
    T('toneGood', '--tone-good', 'Tone good', 'oklch(58% .15 152)'),
    T('toneBad', '--tone-bad', 'Tone bad', 'oklch(58% .18 25)')
  ]

  const metaDefaults = Object.freeze({
    mode: 'light', harmony: 'auto', vividness: 1, tint: 0.009,
    density: 'comfortable', radiusPreset: 'soft', fontPair: 'studio',
    secondaryHue: null, tertiaryHue: null
  })

  const defKind = (d) => d.kind || d.type || 'range'
  const defVal = (d) => d.def !== undefined ? d.def : d.val
  const normDef = (d) => ({ ...d, kind: defKind(d), type: defKind(d), val: defVal(d), def: defVal(d) })
  const hasStd = (list) => list === defs || (Array.isArray(list) && (list._std ?? (list._std = defs.every((d) => list.some((x) => x && x.key === d.key)))))
  const byCss = (list) => list._css || (list._css = Object.fromEntries(list.map((d) => [d.css, d])))

  const partitionDefs = (list) => list._parts || (list._parts = (() => {
    const range = [], tone = []
    for (const d of list) { const k = defKind(d); (k === 'tone' || k === 'color' ? tone : range).push(d) }
    return { range, tone }
  })())

  const initVals = (list = dmStyle.defs) => {
    const out = hasStd(list) ? { ...metaDefaults } : {}
    for (const d of list) out[d.key] = defVal(d)
    return out
  }

  // ---- Harmony & full Stellar-inspired semantic token derivation ----
  const HARMONY_OFFSETS = Object.freeze({ analogous: [32, -32], complementary: [180, 34], split: [150, 210], triadic: [120, 240], mono: [0, 0] })
  const harmonyHues = (baseH, harmony, secHint, terHint) => {
    const h = wrapHue(baseH), off = HARMONY_OFFSETS[harmony]
    return off ? [wrapHue(h + off[0]), wrapHue(h + off[1])] : [secHint != null ? wrapHue(secHint) : wrapHue(h + 36), terHint != null ? wrapHue(terHint) : wrapHue(h - 38)]
  }

  const LIGHT_NEUTRAL_L = [0.992, 0.974, 0.952, 0.926, 0.892, 0.842, 0.772, 0.674, 0.548, 0.432, 0.304, 0.192]
  const DARK_NEUTRAL_L  = [0.145, 0.178, 0.214, 0.256, 0.306, 0.368, 0.452, 0.560, 0.678, 0.786, 0.882, 0.952]
  const LIGHT_BRAND_L   = [0.978, 0.946, 0.902, 0.842, 0.768, 0.684, 0.602, 0.532, 0.464, 0.396, 0.326, 0.248]
  const DARK_BRAND_L    = [0.185, 0.228, 0.278, 0.338, 0.408, 0.486, 0.568, 0.648, 0.728, 0.806, 0.878, 0.938]

  const deriveTheme = (opts = {}) => {
    const base = initVals(defs)
    const seed = parseOklch(opts.seed || opts.toneAccent || base.toneAccent) || { L: 0.56, C: 0.175, H: 257 }
    const mode = opts.mode === 'dark' ? 'dark' : 'light', dark = mode === 'dark'
    const harmony = HARMONIES.includes(opts.harmony) ? opts.harmony : 'auto'
    const vivid = clamp(opts.vividness != null ? +opts.vividness : 1, 0.35, 1.45)
    const tint = clamp(opts.tint != null ? +opts.tint : 0.009, 0, 0.025)
    const density = DENSITY_FACTORS[opts.density] ? opts.density : 'comfortable'
    const radiusPreset = RADIUS_FACTORS[opts.radiusPreset] != null ? opts.radiusPreset : 'soft'
    const fontPair = FONT_PAIRS[opts.fontPair] ? opts.fontPair : 'studio'
    const df = DENSITY_FACTORS[density], rf = RADIUS_FACTORS[radiusPreset], step16 = (n) => Math.round(n * 16) / 16

    const accentC = clamp(Math.max(0.055, seed.C) * vivid, 0.04, dark ? 0.19 : 0.22)
    let accentL = dark ? clamp(0.73 - accentC * 0.12, 0.66, 0.78) : clamp(0.54 + (seed.H > 55 && seed.H < 120 ? -0.04 : 0), 0.46, 0.62)
    for (let step = 0; step < 6; step++) {
      const cand = { L: accentL, C: accentC, H: seed.H }
      if (contrastInfo(bestOn(cand, 84, seed.H), cand).absLc >= 75) break
      accentL = clamp(accentL + (dark ? 0.03 : -0.03), 0.36, 0.84)
    }

    const out = {
      ...base, mode, harmony, vividness: +vivid.toFixed(2), tint: +tint.toFixed(4), density, radiusPreset, fontPair,
      secondaryHue: opts.secondaryHue != null ? wrapHue(opts.secondaryHue) : null,
      tertiaryHue: opts.tertiaryHue != null ? wrapHue(opts.tertiaryHue) : null,
      toneBg: formatOklch(dark ? 0.145 : 0.976, tint, seed.H),
      toneInk: formatOklch(dark ? 0.945 : 0.205, Math.min(0.028, tint * 2.2), seed.H),
      toneAccent: formatOklch(accentL, accentC, seed.H),
      toneGood: formatOklch(dark ? 0.70 : 0.55, clamp(0.145 * vivid, 0.08, 0.18), 152),
      toneBad: formatOklch(dark ? 0.66 : 0.56, clamp(0.175 * vivid, 0.10, 0.21), 25),
      ...(opts.overrides || {})
    }
    ;[0.25, 0.5, 0.75, 1, 1.5, 2].forEach((n, i) => { out[`space${i + 1}`] = step16(n * df) })
    ;[0.5, 0.875, 1.25].forEach((n, i) => { out[`radius${i + 1}`] = step16(n * rf) })
    return out
  }

  const deriveSemanticVars = (vals) => {
    const v = vals || {}
    const bgParsed = parseOklch(v.toneBg) || { L: 0.976, C: 0.008, H: 250 }
    const inkParsed = parseOklch(v.toneInk) || { L: 0.205, C: 0.025, H: 255 }
    const accParsed = parseOklch(v.toneAccent) || { L: 0.56, C: 0.175, H: 257 }
    const goodParsed = parseOklch(v.toneGood) || { L: 0.58, C: 0.15, H: 152 }
    const badParsed = parseOklch(v.toneBad) || { L: 0.58, C: 0.18, H: 25 }

    const dark = v.mode === 'dark' || (v.mode !== 'light' && bgParsed.L < 0.48)
    const h = accParsed.H, neutralH = bgParsed.C > 0.001 ? bgParsed.H : h, nh = Math.round(neutralH)
    const tint = clamp(v.tint != null ? +v.tint : bgParsed.C, 0, 0.028)
    const vivid = clamp(v.vividness != null ? +v.vividness : 1, 0.35, 1.45)
    const harmony = HARMONIES.includes(v.harmony) ? v.harmony : 'auto'
    const [secH, terH] = harmonyHues(h, harmony, v.secondaryHue, v.tertiaryHue)
    const font = FONT_PAIRS[v.fontPair] || FONT_PAIRS.studio
    const vars = { 'color-scheme': dark ? 'dark' : 'light' }

    const nCurve = dark ? DARK_NEUTRAL_L : LIGHT_NEUTRAL_L, nBias = bgParsed.L - (dark ? 0.145 : 0.974)
    const pCurve = dark ? DARK_BRAND_L : LIGHT_BRAND_L
    for (let i = 0; i < 12; i++) {
      const nl = clamp(nCurve[i] + (i < 5 ? nBias * (1 - i * 0.16) : 0), 0.08, 0.996)
      const nc = i === 0 || i === 11 ? tint * 0.55 : tint * (0.85 + Math.sin((i / 11) * Math.PI) * 0.55)
      vars[`--neutral-${i + 1}`] = formatOklch(nl, nc, neutralH)
      vars[`--primary-${i + 1}`] = formatOklch(pCurve[i], clamp(accParsed.C * (0.22 + 0.88 * Math.sin(((i + 0.6) / 12.6) * Math.PI)), 0.014, 0.24), h)
    }

    const bg = dark ? vars['--neutral-1'] : vars['--neutral-2']
    const s1 = dark ? vars['--neutral-2'] : vars['--neutral-1'], s2 = vars['--neutral-3'], s3 = vars['--neutral-4']
    const emitRole = (name, o, withSoftOn) => {
      const col = formatOklch(o.L, o.C, o.H)
      const soft = formatOklch(dark ? 0.24 : 0.945, clamp(o.C * (dark ? 0.42 : 0.28), 0.018, 0.075), o.H)
      vars[`--${name}`] = col; vars[`--${name}-soft`] = soft; vars[`--${name}-on`] = bestOn(col, 84, o.H)
      if (withSoftOn) vars[`--${name}-soft-on`] = bestOn(soft, 72, o.H)
      return col
    }

    const accent = emitRole('accent', accParsed, true)
    const secondary = emitRole('secondary', { L: dark ? 0.70 : 0.54, C: clamp(accParsed.C * (harmony === 'mono' ? 0.52 : 0.82), 0.04, 0.19), H: secH }, false)
    const tertiary = emitRole('tertiary', { L: dark ? 0.72 : 0.56, C: clamp(accParsed.C * (harmony === 'mono' ? 0.34 : 0.72), 0.035, 0.17), H: terH }, false)
    emitRole('good', goodParsed, true)
    emitRole('warn', { L: dark ? 0.76 : 0.64, C: clamp(0.155 * vivid, 0.09, 0.19), H: 76 }, true)
    emitRole('bad', badParsed, true)

    const inkDim = bestOn(s1, 72, neutralH)
    const shCol = (l, c, a) => `oklch(${l}% ${c} ${nh} / ${a})`
    for (let i = 1; i <= 6; i++) vars[`--sp-${i}`] = (v[`space${i}`] != null ? v[`space${i}`] : defs[i - 1].val) + 'rem'
    ;[90, 210, 295].forEach((off, idx) => {
      vars[`--chart-${idx + 4}`] = formatOklch(dark ? 0.72 : 0.56, clamp(0.135 * vivid, 0.08, 0.17), wrapHue(h + off))
    })

    return Object.assign(vars, {
      '--bg': bg, '--surface-1': s1, '--surface-2': s2, '--surface-3': s3, '--panel': s1, '--panel-2': s2,
      '--ink': formatOklch(inkParsed.L, inkParsed.C, inkParsed.H),
      '--ink-dim': inkDim, '--ink-muted': bestOn(s1, 58, neutralH), '--muted': inkDim,
      '--line': dark ? vars['--neutral-4'] : vars['--neutral-5'],
      '--line-strong': dark ? vars['--neutral-5'] : vars['--neutral-6'],
      '--accent-hover': formatOklch(clamp(accParsed.L + (dark ? 0.05 : -0.05), 0.2, 0.9), accParsed.C, h),
      '--accent-line': formatOklch(dark ? 0.36 : 0.83, clamp(accParsed.C * (dark ? 0.52 : 0.42), 0.025, 0.11), h),
      '--chart-1': accent, '--chart-2': secondary, '--chart-3': tertiary,
      '--r': (v.radius2 != null ? v.radius2 : 0.875) + 'rem',
      '--shadow-in': dark
        ? `inset 0 1px 2px ${shCol(5, 0.01, 0.55)}, inset 0 0 0 1px oklch(100% 0 0 / 0.04)`
        : `inset 0 1px 2px ${shCol(20, 0.02, 0.10)}, inset 0 0 0 1px ${shCol(20, 0.02, 0.05)}`,
      '--shadow-1': dark
        ? `0 1px 2px ${shCol(4, 0.01, 0.50)}, inset 0 1px 0 oklch(100% 0 0 / 0.05)`
        : `0 1px 2px ${shCol(20, 0.02, 0.06)}, 0 1px 1px ${shCol(20, 0.02, 0.04)}`,
      '--shadow-2': dark
        ? `0 8px 24px -4px ${shCol(3, 0.01, 0.62)}, 0 2px 6px ${shCol(3, 0.01, 0.4)}, inset 0 1px 0 oklch(100% 0 0 / 0.06)`
        : `0 8px 24px -6px ${shCol(20, 0.02, 0.11)}, 0 2px 6px -2px ${shCol(20, 0.02, 0.06)}`,
      '--shadow-3': dark
        ? `0 20px 48px -10px ${shCol(2, 0.01, 0.75)}, 0 4px 12px ${shCol(2, 0.01, 0.5)}, inset 0 1px 0 oklch(100% 0 0 / 0.07)`
        : `0 20px 48px -12px ${shCol(20, 0.02, 0.16)}, 0 4px 12px -4px ${shCol(20, 0.02, 0.08)}`,
      '--font-display': font.display, '--font-sans': font.sans, '--font-serif': font.serif, '--font-mono': font.mono,
      '--tracking-display': font.track,
      '--text-xs': '0.75rem', '--text-sm': '0.875rem', '--text-base': '0.96875rem', '--text-lg': '1.125rem',
      '--text-xl': '1.375rem', '--text-2xl': '1.875rem', '--text-3xl': 'clamp(2rem, 1.4rem + 2vw, 2.75rem)',
      '--dur-fast': '120ms', '--dur-base': '180ms', '--dur-slow': '280ms',
      '--ease-standard': 'cubic-bezier(0.2, 0, 0, 1)', '--ease-emphasized': 'cubic-bezier(0.16, 1, 0.3, 1)'
    })
  }

  // ---- Image-to-Theme palette extraction (deterministic OKLab k-means++) ----
  const labDist2 = (a, b) => (a.L - b.L) ** 2 + (a.a - b.a) ** 2 + (a.b - b.b) ** 2

  const extractPaletteFromPixels = (rgba, width, height, k = 6) => {
    const samples = [], total = Math.max(1, (width | 0) * (height | 0)), stride = Math.max(1, Math.floor(total / 2400))
    let lSum = 0, lCount = 0, sinH = 0, cosH = 0
    for (let idx = 0; idx < total; idx += stride) {
      const o = idx * 4
      if (o + 3 >= rgba.length || rgba[o + 3] < 128) continue
      const lab = rgbToOklab(rgba[o], rgba[o + 1], rgba[o + 2]), C = Math.hypot(lab.a, lab.b)
      const H = C < 1e-4 ? 0 : wrapHue(Math.atan2(lab.b, lab.a) * 180 / Math.PI)
      lSum += lab.L; lCount++
      if (C > 0.03) { const rad = H * Math.PI / 180; sinH += Math.sin(rad) * C; cosH += Math.cos(rad) * C }
      samples.push({ L: lab.L, a: lab.a, b: lab.b, C, H, w: 0.25 + C * 6.5 })
    }
    if (!samples.length) return { swatches: [{ hex: '#3b82f6', oklch: 'oklch(58% 0.18 257)', L: 0.58, C: 0.18, H: 257, weight: 1, role: 'primary' }], avgL: 0.9, warmHue: 257, suggestedMode: 'light' }

    const avgL = lSum / Math.max(1, lCount), warmHue = wrapHue(Math.atan2(sinH, cosH) * 180 / Math.PI)
    const count = Math.min(Math.max(2, k), samples.length), centers = []
    let bestFirst = samples[0], bestScore = -1
    for (const s of samples) {
      const sc = (s.C + 0.02) * Math.max(0.2, 1 - Math.abs(s.L - 0.54) * 0.9)
      if (sc > bestScore) { bestScore = sc; bestFirst = s }
    }
    centers.push({ L: bestFirst.L, a: bestFirst.a, b: bestFirst.b })

    while (centers.length < count) {
      let best = null, bestD = -1
      for (const s of samples) {
        let minD = Infinity
        for (const c of centers) { const d = labDist2(s, c); if (d < minD) minD = d }
        const weighted = minD * (0.35 + s.C * 3.5)
        if (weighted > bestD) { bestD = weighted; best = s }
      }
      if (!best || bestD <= 1e-6) break
      centers.push({ L: best.L, a: best.a, b: best.b })
    }

    const assign = new Int32Array(samples.length)
    for (let iter = 0; iter < 10; iter++) {
      const sums = centers.map(() => ({ L: 0, a: 0, b: 0, w: 0 }))
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i]; let bestIdx = 0, bestD = Infinity
        for (let ci = 0; ci < centers.length; ci++) { const d = labDist2(s, centers[ci]); if (d < bestD) { bestD = d; bestIdx = ci } }
        assign[i] = bestIdx
        const acc = sums[bestIdx]
        acc.L += s.L * s.w; acc.a += s.a * s.w; acc.b += s.b * s.w; acc.w += s.w
      }
      for (let ci = 0; ci < centers.length; ci++) if (sums[ci].w > 0) {
        centers[ci].L = sums[ci].L / sums[ci].w; centers[ci].a = sums[ci].a / sums[ci].w; centers[ci].b = sums[ci].b / sums[ci].w
      }
    }

    const counts = new Float64Array(centers.length)
    for (let i = 0; i < samples.length; i++) counts[assign[i]]++
    const raw = []
    for (let ci = 0; ci < centers.length; ci++) {
      if (!counts[ci]) continue
      const c = centers[ci], C = Math.hypot(c.a, c.b), H = C < 1e-4 ? warmHue : wrapHue(Math.atan2(c.b, c.a) * 180 / Math.PI)
      const weight = counts[ci] / samples.length
      raw.push({
        L: c.L, C, H, a: c.a, b: c.b, hex: rgbToHex(oklchToRgb(c.L, C, H)), oklch: formatOklch(c.L, C, H), weight: +weight.toFixed(3),
        salience: ((C + 0.015) ** 1.15) * Math.sqrt(weight) * Math.max(0.25, 1 - Math.abs(c.L - 0.52) * 0.85)
      })
    }
    raw.sort((x, y) => y.salience - x.salience)

    const swatches = [], roles = ['primary', 'secondary', 'tertiary', 'surface', 'accent-alt', 'neutral']
    for (const s of raw) {
      if (swatches.some((kept) => Math.hypot(kept.L - s.L, kept.a - s.a, kept.b - s.b) < 0.055)) continue
      swatches.push({ hex: s.hex, oklch: s.oklch, L: +s.L.toFixed(3), C: +s.C.toFixed(3), H: Math.round(s.H), weight: s.weight, role: roles[swatches.length] || 'swatch' })
    }
    return { swatches, avgL: +avgL.toFixed(3), warmHue: Math.round(warmHue), suggestedMode: avgL < 0.44 ? 'dark' : 'light' }
  }

  const extractPaletteFromImage = (img, k = 6) => {
    const w0 = img.naturalWidth || img.width || 64, h0 = img.naturalHeight || img.height || 64, scale = Math.min(1, 64 / Math.max(w0, h0))
    const w = Math.max(4, Math.round(w0 * scale)), h = Math.max(4, Math.round(h0 * scale)), canvas = document.createElement('canvas')
    canvas.width = w; canvas.height = h
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0, w, h)
    return extractPaletteFromPixels(ctx.getImageData(0, 0, w, h).data, w, h, k)
  }

  const preserveExtra = (source, derived) => {
    if (!source || typeof source !== 'object') return derived
    const out = {}
    for (const k in source) if (!(k in derived)) out[k] = source[k]
    return Object.assign(out, derived)
  }

  const themeFromPalette = (palette, idx = 0, overrides = {}) => {
    const ov = overrides || {}
    const list = (palette && palette.swatches && palette.swatches.length) ? palette.swatches : [{ oklch: 'oklch(56% 0.175 257)', H: 257 }]
    const primary = list[clamp(idx | 0, 0, list.length - 1)]
    const hueDist = (a, b) => { const d = Math.abs(wrapHue(a) - wrapHue(b)); return Math.min(d, 360 - d) }
    const distinct = list.filter((s, i) => i !== idx && s.C > 0.025 && hueDist(s.H, primary.H) >= 26)
    return preserveExtra(ov, deriveTheme({
      seed: primary.oklch, mode: ov.mode || (palette && palette.suggestedMode) || 'light',
      harmony: ov.harmony || 'auto', secondaryHue: distinct[0] ? distinct[0].H : null, tertiaryHue: distinct[1] ? distinct[1].H : null,
      vividness: ov.vividness != null ? ov.vividness : 1, tint: ov.tint != null ? ov.tint : 0.009,
      density: ov.density || 'comfortable', radiusPreset: ov.radiusPreset || 'soft', fontPair: ov.fontPair || 'studio'
    }))
  }

  // ---- CSS variable application & reconciliation ----
  const valsToVars = (vals, list = dmStyle.defs) => {
    const out = hasStd(list) ? deriveSemanticVars(vals) : {}
    for (const d of list) out[d.css] = '' + (vals && vals[d.key] != null ? vals[d.key] : defVal(d)) + (d.unit || '')
    return out
  }

  const applyVars = (root, vars, vals, bindEl) => {
    const s = root && root.style
    if (!s || !vars) return vars
    const prev = root._dmStyleApplied || (root._dmStyleApplied = {})
    for (const k in vars) if (prev[k] !== vars[k]) s.setProperty(k, prev[k] = vars[k])
    for (const k in prev) if (!(k in vars)) { s.removeProperty(k); delete prev[k] }
    if (bindEl && !bindEl._dmStyleHydrating && vals && typeof vals === 'object') {
      if (bindEl._dmStylePersist) try { globalThis.localStorage && localStorage.setItem(bindEl._dmStylePersist, JSON.stringify(vals)) } catch (_) {}
      if (typeof bindEl._dmStyleOnChange === 'function') bindEl._dmStyleOnChange(vals, vars)
    }
    return vars
  }

  const reconcileVars = (root, vals, list = dmStyle.defs) => {
    const next = valsToVars(vals, list), prev = root && root._dmStyleVars
    if (prev) {
      let changed = false, nCount = 0, pCount = 0
      for (const k in next) { nCount++; if (prev[k] !== next[k]) { changed = true; break } }
      if (!changed) { for (const _ in prev) pCount++; if (nCount === pCount) return prev }
    }
    if (root) root._dmStyleVars = next
    return next
  }

  const exportCss = (vals, list = dmStyle.defs) => {
    const vars = valsToVars(vals, list)
    return ':root {\n' + Object.keys(vars).map((k) => `  ${k}: ${vars[k]};`).join('\n') + '\n}'
  }

  const asFiniteNum = (v) => { const n = typeof v === 'number' ? v : parseFloat(v); return Number.isFinite(n) ? n : null }

  const applyImported = (next, d, raw) => {
    if (!d) return
    const k = defKind(d)
    if (k === 'tone' || k === 'color' || (k === 'select' && typeof defVal(d) !== 'number')) { const txt = String(raw == null ? '' : raw).trim(); if (txt) next[d.key] = txt; return }
    const n = asFiniteNum(raw)
    if (n != null) next[d.key] = n
  }

  const importVals = (prev, txt, list = dmStyle.defs) => {
    const next = { ...(prev || {}) }
    try {
      const obj = JSON.parse(txt)
      if (obj && typeof obj === 'object') {
        for (const d of list) if (obj[d.key] != null) applyImported(next, d, obj[d.key])
        for (const mk of Object.keys(metaDefaults)) if (obj[mk] != null) next[mk] = obj[mk]
        return next
      }
    } catch (_) {}
    const css = byCss(list)
    for (const m of String(txt || '').matchAll(/(--[\w-]+|color-scheme)\s*:\s*([^;}{]+)\s*;?/g)) {
      if (m[1] === 'color-scheme') { const cs = m[2].trim(); if (cs === 'dark' || cs === 'light') next.mode = cs }
      else applyImported(next, css[m[1]], m[2])
    }
    return next
  }

  const copy = (vals, list = dmStyle.defs) => {
    const css = exportCss(vals, list), writeText = navigator.clipboard && navigator.clipboard.writeText
    if (typeof writeText === 'function') try { const p = writeText.call(navigator.clipboard, css); if (p && p.catch) p.catch(() => {}) } catch (_) {}
    return css
  }

  const promptImport = (prev, list = dmStyle.defs, promptFn = globalThis.prompt) => {
    const txt = promptFn ? promptFn('Paste JSON or :root { --vars }', '') : ''
    return txt ? importVals(prev, txt, list) : prev
  }

  // ---- Interactive state mutations called from panel controls ----
  const patchMeta = (vals, patch) => {
    const cur = { ...initVals(defs), ...(vals || {}), ...patch }
    return preserveExtra(cur, deriveTheme({
      seed: cur.toneAccent, mode: cur.mode, harmony: cur.harmony,
      vividness: cur.vividness, tint: cur.tint, density: cur.density,
      radiusPreset: cur.radiusPreset, fontPair: cur.fontPair,
      secondaryHue: cur.secondaryHue, tertiaryHue: cur.tertiaryHue
    }))
  }

  // The pills, levels and tooltip each ask on every signal change: keyed by the tone strings, since the signal object mutates in place.
  let lastKey, lastMetrics
  const contrastMetrics = (vals) => {
    const v = vals || initVals(defs)
    const ink = v.toneInk || 'oklch(24% .025 255)', bg = v.toneBg || 'oklch(98% .008 250)', accStr = v.toneAccent || 'oklch(56% .175 257)'
    const key = ink + '|' + bg + '|' + accStr
    if (key === lastKey) return lastMetrics
    const body = contrastInfo(ink, bg), acc = parseOklch(accStr)
    const btn = contrastInfo(bestOn(accStr, 84, acc ? acc.H : 257), accStr)
    lastKey = key
    return lastMetrics = {
      body, btn,
      textLevel: body.absLc >= 75 ? 'good' : body.absLc >= 60 ? 'warn' : 'bad',
      accentLevel: btn.absLc >= 60 ? 'good' : btn.absLc >= 45 ? 'warn' : 'bad'
    }
  }

  const contrastPart = (vals, which) => {
    const { body, btn } = contrastMetrics(vals)
    return which === 'accent' ? `Accent Lc ${btn.absLc}` : `Text Lc ${body.absLc} (${body.ratio}:1 ${body.grade})`
  }

  const contrastLevel = (vals, which) => {
    const m = contrastMetrics(vals)
    return which === 'accent' ? m.accentLevel : m.textLevel
  }

  const contrastBadge = (vals) => `${contrastPart(vals, 'text')} · ${contrastPart(vals, 'accent')}`

  const contrastHelp = (vals) => {
    const { body, btn, textLevel, accentLevel } = contrastMetrics(vals)
    const bodyNote = textLevel === 'good' ? 'Body text is crisp (green, target Lc >= 75).'
      : textLevel === 'warn' ? 'Body text is borderline (amber, 60–74): fine for large/bold text, slightly low for small copy (target Lc >= 75).'
      : 'Body text contrast is low (red, < 60): adjust Page background or Primary text in Fine-Grain Tokens, or toggle Light/Dark.'
    const btnNote = accentLevel === 'good' ? 'Accent label contrast is readable (green, target Lc >= 60).'
      : accentLevel === 'warn' ? 'Accent label contrast is borderline (amber, 45–59): consider nudging Accent lightness in Fine-Grain Tokens.'
      : 'Accent label contrast is low (red, < 45): adjust Accent lightness in Fine-Grain Tokens.'
    return 'Live readability check (green = healthy, amber = borderline, red = fix contrast):\n'
      + `• Text Lc ${body.absLc} (${body.ratio}:1 ${body.grade}): APCA lightness contrast (0–108, >= 75 for body text) and WCAG 2.1 ratio (AA >= 4.5:1, AAA >= 7:1) of Primary text on Page background.\n`
      + `• Accent Lc ${btn.absLc}: APCA contrast (>= 60 target) of text/icons drawn on the Accent color.\n`
      + `${bodyNote} ${btnNote}`
  }

  const loadImageSrc = (src, cb) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => { try { cb(null, extractPaletteFromImage(img, 6)) } catch (e) { cb(e) } }
    img.onerror = () => cb(new Error('Could not decode image'))
    img.src = src
  }

  const loadImageFile = (file, cb) => {
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => loadImageSrc(String(reader.result || ''), cb)
    reader.onerror = () => cb(new Error('Could not read file'))
    reader.readAsDataURL(file)
  }

  // ---- Shadow DOM Inspector Panel (3-tier progressive disclosure, floating or inline anchor) ----
  const defaults = Object.freeze({ signal: 'style', open: 'style-panel.open', help: 'oklch-help', panelName: 'dm-style-panel' })
  const resolveOpts = (opts = {}) => ({
    signal: opts.signal || defaults.signal,
    open: opts.open || defaults.open,
    help: opts.help || defaults.help,
    panelName: opts.panelName || opts.panel || defaults.panelName,
    defs: opts.defs || dmStyle.defs,
    appDefs: Array.isArray(opts.appDefs) ? opts.appDefs.map(normDef) : [],
    appTitle: opts.appTitle || 'App',
    appPresets: Array.isArray(opts.appPresets) ? opts.appPresets : [],
    promote: Array.isArray(opts.promote) ? opts.promote : [],
    anchor: opts.anchor === 'inline' ? 'inline' : 'floating',
    triggerLabel: opts.triggerLabel != null ? String(opts.triggerLabel) : '',
    icon: opts.icon != null ? String(opts.icon) : '◐',
    mount: opts.mount || null,
    target: opts.target || null,
    persist: opts.persist ? String(opts.persist) : '',
    onChange: typeof opts.onChange === 'function' ? opts.onChange : null,
    title: opts.title,
    note: opts.note
  })

  const panelShadowCss = () => `
    :host{--_bg:var(--surface-1,#fff);--_bg2:var(--surface-2,#f1f5f9);--_ink:var(--ink,#0f172a);--_dim:var(--ink-dim,#475569);--_ln:var(--line,#cbd5e1);--_lns:var(--line-strong,#94a3b8);--_ac:var(--accent,#2563eb);--_acon:var(--accent-on,#fff);position:fixed;top:var(--dm-style-top,14px);right:var(--dm-style-right,16px);z-index:900;display:block;font:12.5px/1.4 var(--font-sans,system-ui,-apple-system,sans-serif);color:var(--_ink)}
    :host([anchor='inline']){position:relative;top:auto;right:auto;z-index:90;display:inline-flex}
    *{box-sizing:border-box}
    details.drawer{position:relative;display:grid;justify-items:end}
    button,select{font:inherit;color:inherit}
    summary{list-style:none;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
    summary::-webkit-details-marker{display:none}
    .fab{display:inline-grid;place-items:center;inline-size:40px;block-size:40px;border-radius:999px;border:1px solid var(--_lns);background:color-mix(in oklab,var(--_bg) 86%,transparent);color:var(--_ink);box-shadow:var(--shadow-2,0 8px 24px #0002);backdrop-filter:blur(12px);transition:transform 120ms ease,background 120ms ease,border-color 120ms ease}
    .fab.inline,:host([anchor='inline']) .fab{display:inline-flex;align-items:center;justify-content:center;gap:5px;inline-size:auto;min-inline-size:32px;block-size:32px;padding:0 9px;border-radius:var(--radius-1,8px);box-shadow:var(--shadow-1,0 1px 2px #0001);font-size:12px;font-weight:550;white-space:nowrap}
    .fab.inline.icon-only,:host([anchor='inline']) .fab.icon-only{min-inline-size:28px;block-size:28px;padding:0;font-size:14px}
    .fab-ico{display:inline-block;line-height:1;transition:transform 180ms ease}
    .fab:hover{transform:translateY(-1px);border-color:var(--_ac)}
    details.drawer[open] .fab{background:var(--_ac);color:var(--_acon);border-color:transparent}
    details.drawer[open] .fab .fab-ico{transform:rotate(90deg)}
    .panel{position:absolute;top:calc(100% + 8px);right:0;inline-size:min(22.5rem,calc(100vw - 24px));max-block-size:min(82dvh,46rem);overflow:auto;padding:12px;border:1px solid var(--_ln);border-radius:14px;background:color-mix(in oklab,var(--_bg) 95%,transparent);color:var(--_ink);box-shadow:var(--shadow-3,0 20px 48px #0003);backdrop-filter:blur(18px)}
    .head{display:flex;align-items:center;justify-content:space-between;gap:8px}
    h2,h3,h4,p{margin:0}
    h2{font-size:13px;font-weight:650;letter-spacing:-.01em}
    .note{margin-top:4px;font-size:11px;color:var(--_dim)}
    .contrast-bar{display:flex;flex-wrap:wrap;align-items:center;gap:4px;font:500 10.5px/1.25 var(--font-mono,ui-monospace,monospace);font-variant-numeric:tabular-nums;cursor:help}
    .contrast-bar.sub{margin-top:7px}
    .c-pill{display:inline-flex;align-items:center;gap:4px;padding:3px 6px;border-radius:6px;border:1px solid var(--_ln);background:var(--_bg2);color:var(--_dim);white-space:nowrap}
    .c-pill::before{font-size:9px;line-height:1}
    .c-pill[data-level="good"]{color:var(--good,#15803d);background:color-mix(in oklab,var(--good,#15803d) 12%,var(--_bg));border-color:color-mix(in oklab,var(--good,#15803d) 38%,var(--_ln))}
    .c-pill[data-level="good"]::before{content:"✓"}
    .c-pill[data-level="warn"]{color:var(--warn,#b45309);background:color-mix(in oklab,var(--warn,#b45309) 14%,var(--_bg));border-color:color-mix(in oklab,var(--warn,#b45309) 48%,var(--_ln))}
    .c-pill[data-level="warn"]::before{content:"▲"}
    .c-pill[data-level="bad"]{color:var(--bad,#b91c1c);background:color-mix(in oklab,var(--bad,#b91c1c) 15%,var(--_bg));border-color:color-mix(in oklab,var(--bad,#b91c1c) 55%,var(--_ln));font-weight:650}
    .c-pill[data-level="bad"]::before{content:"✕"}
    .tools{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:9px}
    .tools button,.mode-btn,.chip-btn,.pre-btn{padding:4px 8px;border:1px solid var(--_ln);border-radius:6px;background:var(--_bg2);color:var(--_ink);cursor:pointer;font-size:11px;font-weight:500;transition:border-color 120ms ease}
    .tools button:hover,.mode-btn:hover,.chip-btn:hover,.pre-btn:hover{border-color:var(--_ac)}
    .group,details.sec{margin-top:10px;padding-top:9px;border-top:1px solid var(--_ln)}
    .group h3,.sub-group h4,details.sec>summary{font-size:10px;font-weight:650;color:var(--_dim);text-transform:uppercase;letter-spacing:.06em}
    .group h3,.sub-group h4{margin-bottom:7px}
    .sub-group{margin-top:9px;padding-top:8px;border-top:1px solid color-mix(in oklab,var(--_ln) 70%,transparent)}
    details.sec>summary{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:2px 0;user-select:none}
    details.sec>summary::after{content:'▸';font-size:10px;transition:transform 140ms ease}
    details.sec[open]>summary::after{transform:rotate(90deg)}
    details.sec[open]>summary{margin-bottom:8px;color:var(--_ink)}
    .grid-2{display:grid;grid-template-columns:1fr 1fr;gap:6px}
    .ctl{display:grid;gap:3px;font-size:11px;color:var(--_dim)}
    .ctl select,.app-sel{padding:4px 6px;border:1px solid var(--_ln);border-radius:6px;background:var(--_bg);color:var(--_ink);font-size:11.5px}
    .app-sel{inline-size:100%}
    .promo{display:grid;gap:6px;margin-bottom:8px}
    .presets{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;align-items:center}
    .pre-btn{display:inline-flex;align-items:center;gap:5px;padding:3px 7px;line-height:1.2}
    .pre-btn.active{border-color:var(--_ac);box-shadow:0 0 0 1px var(--_ac)}
    .pre-sw{display:inline-block;inline-size:16px;block-size:10px;border-radius:3px;border:1px solid color-mix(in oklab,var(--_ink) 20%,transparent);flex:none}
    .pre-del{margin-left:1px;padding:0 2px;border:0;background:none;color:var(--_dim);font-size:11px;line-height:1;cursor:pointer}
    .pre-del:hover{color:var(--_ink)}
    .pre-add{padding:3px 7px;border-style:dashed;color:var(--_dim)}
    .img-row{display:grid;gap:6px;margin-top:8px}
    .img-drop{display:flex;align-items:center;justify-content:center;gap:5px;padding:6px 9px;border:1px dashed var(--_lns);border-radius:7px;background:var(--_bg2);cursor:pointer;font-size:11px}
    .img-drop input{display:none}
    .sample-chips{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
    .sample-chips .chip-btn{padding:4px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .swatches{display:flex;gap:5px;margin-top:7px;flex-wrap:wrap}
    .sw-btn{inline-size:20px;block-size:20px;border-radius:999px;border:2px solid var(--_bg);box-shadow:0 0 0 1px var(--_lns);cursor:pointer;padding:0}
    .defs{display:grid;gap:5px;margin:0}
    div.r{display:grid;grid-template-columns:minmax(5.2rem,max-content) minmax(0,1fr);gap:5px 8px;align-items:center;padding-top:5px;border-top:1px solid color-mix(in oklab,var(--_ln) 55%,transparent)}
    div.r:first-child{border-top:0;padding-top:0}
    dt,dd{min-inline-size:0;margin:0}
    .app-lbl{font-size:11.5px;font-weight:500;color:var(--_ink)}
    code{font:10.5px/1.3 var(--font-mono,ui-monospace,monospace);color:var(--_dim)}
    .tone-row{display:flex;gap:6px;align-items:center}
    .sw-pick{position:relative;display:inline-block;inline-size:16px;block-size:16px;border-radius:4px;border:1px solid color-mix(in oklab,var(--_ink) 20%,transparent);box-shadow:inset 0 0 0 1px color-mix(in oklab,var(--_bg) 25%,transparent);cursor:pointer;flex:none;transition:box-shadow 120ms ease}
    .sw-pick:hover,.sw-pick:has(:focus-visible){box-shadow:0 0 0 2px var(--_ac)}
    .sw-pick input{position:absolute;inset:0;inline-size:100%;block-size:100%;margin:0;padding:0;border:0;opacity:0;cursor:pointer}
    .range-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px;align-items:center}
    .range-val{min-inline-size:2.6rem;text-align:right;font-variant-numeric:tabular-nums}
    input{inline-size:100%;font:inherit;color:inherit}
    input[type='text']{padding:3px 6px;border:1px solid var(--_ln);border-radius:5px;background:var(--_bg);font:11px/1.3 var(--font-mono,ui-monospace,monospace)}
    input[type='range']{accent-color:var(--_ac)}
    input:focus-visible,select:focus-visible,button:focus-visible,summary:focus-visible{outline:2px solid var(--_ac);outline-offset:2px}
    @media(max-width:40rem){:host(:not([anchor='inline'])){top:10px;right:10px}.panel{position:fixed;top:58px;right:10px;left:10px;inline-size:auto;max-block-size:calc(100dvh - 72px)}}
  `

  const panel = (name = defaults.panelName, list = dmStyle.defs, opts = {}) => {
    const signal = opts.signal || defaults.signal, open = opts.open || defaults.open, help = opts.help || defaults.help
    const appDefs = Array.isArray(opts.appDefs) ? opts.appDefs.map(normDef) : [], baseList = list || dmStyle.defs
    const appPresets = Array.isArray(opts.appPresets) ? opts.appPresets : [], promote = Array.isArray(opts.promote) ? opts.promote : []
    const allDefs = appDefs.length ? [...appDefs, ...baseList] : baseList
    const isStandard = hasStd(baseList), hasAppDefs = appDefs.length > 0 || appPresets.length > 0 || promote.length > 0, isInline = opts.anchor === 'inline'
    const sigJs = pathJs(signal), helpAttr = help ? ` data-m-ex:.title@${help}` : '', parts = partitionDefs(baseList)
    const hexExpr = "dmStyle.oklchToHex(val) || '#ffffff'"
    dmStyle.panels[name] = allDefs

    const renderDef = (d, isApp) => {
      const k = defKind(d), path = signal + '.' + kebab(d.key), unit = d.unit || ''
      const term = isApp ? `<span class="app-lbl" title="${d.css}">${d.label}</span>` : `<code title="${d.label}">${d.css}</code>`
      if (k === 'select') {
        const isNum = typeof defVal(d) === 'number'
        const optsHtml = (Array.isArray(d.options) ? d.options : []).map((o) => {
          const v = (o && typeof o === 'object') ? o.value : o
          const t = (o && typeof o === 'object') ? (o.label != null ? o.label : o.value) : (String(o) + unit)
          return `<option value="${v}">${t}</option>`
        }).join('')
        return `<div class="r"><dt>${term}</dt><dd><select class="app-sel" aria-label="${d.label}" data-m-ex:.value@${path}="String(val)" data-m-ex:${path}@.change="${isNum ? 'Number(val)' : 'val'}">${optsHtml}</select></dd></div>`
      }
      if (k === 'range') {
        const inp = `<input type="range" min="${d.min}" max="${d.max}" step="${d.step}" aria-label="${d.label}" data-m-ex:.value@${path} data-m-ex:${path}@.input^num data-m-ex:.title@${path}="'${d.label}: ' + val + '${unit}'">`
        return `<div class="r"><dt>${term}</dt><dd>${isApp ? `<div class="range-row">${inp}<code class="range-val" data-m-ex:.@${path}="val + '${unit}'"></code></div>` : inp}</dd></div>`
      }
      const isOklch = k === 'tone' || d.format === 'oklch', tip = isOklch ? helpAttr : ''
      return `<div class="r"><dt>${term}</dt><dd><div class="tone-row"><label class="sw-pick" data-m-ex:.style.background-color@${path}="${hexExpr}"${tip}><input type="color" aria-label="${d.label} color" data-m-ex:.value@${path}="${hexExpr}" data-m-ex:.style.background-color@${path}="${hexExpr}" data-m-ex:${path}@.input="${isOklch ? 'dmStyle.hexToOklch(val)' : 'val'}"${tip}></label><input type="text" aria-label="${d.label}" data-m-ex:.value@${path} data-m-ex:${path}@.input${tip}></div></dd></div>`
    }

    const selHtml = (label, aria, key, fallback, options) =>
      `<label class="ctl">${label}<select aria-label="${aria}" data-m-ex:.value@${signal}="(val && val.${key}) || '${fallback}'" data-m-ex:${signal}@.change="dmStyle.patchMeta(${sigJs}, { ${key}: val })">${options.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`

    const stdControls = {
      harmony: () => selHtml('Harmony', 'Color harmony', 'harmony', 'auto', HARMONIES.map((h) => [h, h[0].toUpperCase() + h.slice(1)])),
      fontPair: () => selHtml('Font', 'Typography pairing', 'fontPair', 'studio', Object.entries(FONT_PAIRS).map(([k, v]) => [k, v.label])),
      density: () => selHtml('Density', 'Density', 'density', 'comfortable', [['compact', 'Compact'], ['comfortable', 'Comfortable'], ['spacious', 'Spacious']]),
      radiusPreset: () => selHtml('Radius', 'Radius preset', 'radiusPreset', 'soft', [['sharp', 'Sharp'], ['refined', 'Refined'], ['soft', 'Soft'], ['pill', 'Pill']])
    }
    const promotedKeys = isStandard ? promote.filter((k) => stdControls[k]) : []
    const tier2Keys = Object.keys(stdControls).filter((k) => !promotedKeys.includes(k))
    const promoHtml = promotedKeys.length ? `<div class="${promotedKeys.length > 1 ? 'grid-2 ' : ''}promo">${promotedKeys.map((k) => stdControls[k]()).join('')}</div>` : ''
    const presetsHtml = appPresets.length ? `<div class="presets" data-app-presets></div>` : ''
    const appSection = hasAppDefs ? `<section class="group app-group" data-tier="1"><h3>${opts.appTitle || 'App'}</h3>${presetsHtml}${promoHtml}<div class="defs">${appDefs.map((d) => renderDef(d, true)).join('')}</div></section>` : ''
    const tier2 = isStandard ? `<details class="sec" data-tier="2"${hasAppDefs ? '' : ' open'}><summary>Theme &amp; Image Studio</summary><div class="grid-2">${tier2Keys.map((k) => stdControls[k]()).join('')}</div><div class="img-row"><label class="img-drop"><span>Extract palette from image…</span><input type="file" accept="image/*" aria-label="Extract palette from image"></label><div class="sample-chips">${sampleImages.map((s) => `<button type="button" class="chip-btn" data-sample="${s.id}" title="Derive theme from ${s.name}">${s.name.split(' ')[0]}</button>`).join('')}</div></div><div class="swatches" data-swatches></div></details>` : ''
    const toolsBar = `<div class="tools"><button type="button" data-m-ex:${signal}@.click="(dmStyle.copy(${sigJs}, dmStyle.panels['${name}']), ${sigJs})">copy styles</button><button type="button" data-m-ex:${signal}@.click="dmStyle.promptImport(${sigJs}, dmStyle.panels['${name}'])">import</button><button type="button" data-m-ex:${signal}@.click="dmStyle.initVals(dmStyle.panels['${name}'])">reset</button></div>`
    const fineGrained = `${toolsBar}${parts.tone.length ? `<div class="sub-group"><h4>Tones</h4><div class="defs">${parts.tone.map((d) => renderDef(d, false)).join('')}</div></div>` : ''}${parts.range.length ? `<div class="sub-group"><h4>Layout</h4><div class="defs">${parts.range.map((d) => renderDef(d, false)).join('')}</div></div>` : ''}`
    const tier3 = isStandard ? `<details class="sec" data-tier="3"><summary>Fine-Grain Tokens &amp; Export</summary>${fineGrained}</details>` : `<section class="group">${fineGrained}</section>`
    const modeBtn = isStandard ? `<button type="button" class="mode-btn" aria-label="Toggle light or dark mode" data-m-ex:.@${signal}="(val && val.mode === 'dark') ? '☾ Dark' : '☀ Light'" data-m-ex:${signal}@.click="dmStyle.patchMeta(${sigJs}, { mode: (${sigJs} && ${sigJs}.mode === 'dark') ? 'light' : 'dark' })"></button>` : ''
    const titleTxt = opts.title !== undefined ? String(opts.title) : (isInline && opts.triggerLabel ? '' : 'Style studio')
    const noteTxt = opts.note !== undefined ? String(opts.note) : ''
    const contrastHtml = isStandard ? `<div class="contrast-bar${titleTxt ? ' sub' : ''}" data-m-ex:.title@${signal}="dmStyle.contrastHelp(val)"><span class="c-pill" data-m-ex:.@${signal}="dmStyle.contrastPart(val, 'text')" data-m-ex:.dataset.level@${signal}="dmStyle.contrastLevel(val, 'text')"></span><span class="c-pill" data-m-ex:.@${signal}="dmStyle.contrastPart(val, 'accent')" data-m-ex:.dataset.level@${signal}="dmStyle.contrastLevel(val, 'accent')"></span></div>` : ''
    const headHtml = titleTxt ? `<div class="head"><h2>${titleTxt}</h2>${modeBtn}</div>${noteTxt ? `<p class="note">${noteTxt}</p>` : ''}${contrastHtml}` : `<div class="head">${contrastHtml}${modeBtn}</div>${noteTxt ? `<p class="note">${noteTxt}</p>` : ''}`
    const icon = opts.icon != null ? String(opts.icon) : '◐', trigLbl = opts.triggerLabel ? `<span class="fab-lbl">${opts.triggerLabel}</span>` : ''

    return dmWc(name, `<style>${panelShadowCss()}</style><details class="drawer" data-m-ex@.^rw@${open}><summary class="fab${isInline ? ' inline' : ''}${isInline && !trigLbl ? ' icon-only' : ''}" aria-label="Toggle style inspector" aria-controls="${name}-panel" title="${titleTxt || opts.triggerLabel || 'Style'}"><span class="fab-ico" aria-hidden="true">${icon}</span>${trigLbl}</summary><section class="panel" id="${name}-panel">${headHtml}${appSection}${tier2}${tier3}</section></details>`, {
      mode: 'open',
      ignoreChildren: true,
      setup(host, { root }) {
        if (isInline && !host.hasAttribute('anchor')) host.setAttribute('anchor', 'inline')
        const drawer = root.querySelector('details.drawer'), openKey = pathCamel(open.toLowerCase()), sigKey = pathCamel(signal.toLowerCase())
        const closeDrawer = () => { if (drawer && drawer.open) { drawer.open = false; if (typeof globalThis.dmSet === 'function') globalThis.dmSet(openKey, false) } }
        const onKey = (e) => { if (e.key === 'Escape' && drawer && drawer.open) { e.stopPropagation(); closeDrawer() } }
        const onOutside = (e) => { if (isInline && drawer && drawer.open && !(e.composedPath ? e.composedPath().includes(host) : host.contains(e.target))) closeDrawer() }
        document.addEventListener('keydown', onKey)
        if (isInline) document.addEventListener('pointerdown', onOutside)
        const cleanups = [() => { document.removeEventListener('keydown', onKey); if (isInline) document.removeEventListener('pointerdown', onOutside) }]

        const preBox = root.querySelector('[data-app-presets]')
        if (preBox && appPresets.length) {
          const storeKey = opts.persist ? `${opts.persist}.presets` : ''
          let custom = []
          if (storeKey) try { const raw = globalThis.localStorage && localStorage.getItem(storeKey); if (raw) { const arr = JSON.parse(raw); if (Array.isArray(arr)) custom = arr } } catch (_) {}
          const saveCustom = () => { if (storeKey) try { globalThis.localStorage && localStorage.setItem(storeKey, JSON.stringify(custom)) } catch (_) {} }
          const colorKeys = appDefs.filter((d) => defKind(d) === 'color' || defKind(d) === 'tone').map((d) => d.key)
          const renderPresets = () => {
            preBox.innerHTML = ''
            const cur = readSig(signal) || {}
            const all = [...appPresets.map((p) => ({ ...p, _c: false })), ...custom.map((p, i) => ({ ...p, _c: true, _i: i }))]
            all.forEach((p) => {
              const vals = p.vals || {}, keys = Object.keys(vals)
              const colors = keys.map((k) => oklchToHex(vals[k]) || vals[k]).filter((v) => typeof v === 'string' && v.startsWith('#'))
              const active = keys.length > 0 && keys.every((k) => String(cur[k] || '').toLowerCase() === String(vals[k] || '').toLowerCase())
              const b = Object.assign(document.createElement('button'), { type: 'button', className: 'pre-btn' + (active ? ' active' : ''), title: p.name })
              if (colors.length) {
                const sw = Object.assign(document.createElement('span'), { className: 'pre-sw' })
                sw.style.background = colors.length > 1 ? `linear-gradient(90deg,${colors.join(',')})` : colors[0]
                b.appendChild(sw)
              }
              b.appendChild(document.createTextNode(p.name))
              b.addEventListener('click', () => {
                if (typeof globalThis.dmSet === 'function') globalThis.dmSet(sigKey, { ...(readSig(signal) || {}), ...vals })
                renderPresets()
              })
              if (p._c) {
                const del = Object.assign(document.createElement('span'), { className: 'pre-del', textContent: '×', title: `Remove ${p.name}` })
                del.setAttribute('role', 'button')
                del.setAttribute('aria-label', `Remove ${p.name}`)
                del.addEventListener('click', (e) => { e.stopPropagation(); custom.splice(p._i, 1); saveCustom(); renderPresets() })
                b.appendChild(del)
              }
              preBox.appendChild(b)
            })
            if (colorKeys.length) {
              const add = Object.assign(document.createElement('button'), { type: 'button', className: 'pre-btn pre-add', textContent: '+ New', title: 'Save current colors as a new scheme' })
              add.addEventListener('click', () => {
                const now = readSig(signal) || {}, vals = {}
                colorKeys.forEach((k) => { if (now[k] != null) vals[k] = now[k] })
                const nameInp = typeof globalThis.prompt === 'function' ? globalThis.prompt('Scheme name', `Custom ${custom.length + 1}`) : `Custom ${custom.length + 1}`
                const lbl = nameInp && String(nameInp).trim()
                if (!lbl) return
                custom.push({ name: lbl, vals })
                saveCustom()
                renderPresets()
              })
              preBox.appendChild(add)
            }
          }
          renderPresets()
          const onInput = () => renderPresets()
          root.addEventListener('input', onInput)
          cleanups.push(() => root.removeEventListener('input', onInput))
        }

        if (isStandard) {
          const swBox = root.querySelector('[data-swatches]'), fileInp = root.querySelector('input[type=file]')
          const applyPalette = (pal) => {
            if (!pal || !pal.swatches || !pal.swatches.length) return
            const { mode: _m, ...keep } = readSig(signal) || {}
            if (typeof globalThis.dmSet === 'function') globalThis.dmSet(sigKey, themeFromPalette(pal, 0, keep))
            if (!swBox) return
            swBox.innerHTML = ''
            pal.swatches.forEach((sw, idx) => {
              const b = Object.assign(document.createElement('button'), { type: 'button', className: 'sw-btn', title: `Anchor on ${sw.hex} (${sw.oklch})` })
              b.style.background = sw.hex
              b.setAttribute('aria-label', `Select swatch ${idx + 1} ${sw.hex}`)
              b.addEventListener('click', () => typeof globalThis.dmSet === 'function' && globalThis.dmSet(sigKey, themeFromPalette(pal, idx, readSig(signal) || {})))
              swBox.appendChild(b)
            })
          }
          const onFile = () => fileInp && fileInp.files && fileInp.files[0] && loadImageFile(fileInp.files[0], (_, pal) => pal && applyPalette(pal))
          const onClick = (e) => {
            const btn = e.target && e.target.closest && e.target.closest('[data-sample]')
            const item = btn && sampleImages.find((s) => s.id === btn.getAttribute('data-sample'))
            if (item) loadImageSrc(item.src, (_, pal) => pal && applyPalette(pal))
          }
          if (fileInp) fileInp.addEventListener('change', onFile)
          root.addEventListener('click', onClick)
          cleanups.push(() => { if (fileInp) fileInp.removeEventListener('change', onFile); root.removeEventListener('click', onClick) })
        }
        return () => cleanups.forEach((fn) => fn())
      }
    })
  }

  const pinExpr = (panelName) => `dmStyle.applyVars(el._dmStyleRoot,dmStyle.reconcileVars(el._dmStyleRoot,val,dmStyle.panels['${panelName}']),val,el)`

  const ensurePinBinding = (root, signal, panelName, target) => {
    const varRoot = target || root
    let bindEl = root.querySelector('[data-dm-style-bind]')
    if (bindEl && bindEl._dmStyleSignal === signal && bindEl._dmStylePanelName === panelName) {
      bindEl._dmStyleRoot = varRoot
      return { bindEl, changed: false }
    }
    if (bindEl) bindEl.remove()
    const box = document.createElement('div')
    box.innerHTML = `<i hidden data-dm-style-bind="1" data-m-ex:.text-content@${signal}="${pinExpr(panelName)}"></i>`
    bindEl = box.firstElementChild
    if (!bindEl) return { bindEl: null, changed: false }
    Object.assign(bindEl, { _dmStyleRoot: varRoot, _dmStyleSignal: signal, _dmStylePanelName: panelName })
    root.appendChild(bindEl)
    return { bindEl, changed: true }
  }

  const pin = (root, opts = {}) => {
    if (!root) return
    const conf = resolveOpts(opts)
    const { signal, open, help, panelName, anchor, mount, target, persist, onChange } = conf
    const varRoot = target || root
    if (!dmStyle.panels[panelName]) panel(panelName, conf.defs, conf)
    const activeDefs = dmStyle.panels[panelName] || conf.defs, hostContainer = mount || root
    let panelEl = (hostContainer && hostContainer.querySelector(panelName)) || root.querySelector(panelName)
    const created = !panelEl
    if (!panelEl) panelEl = hostContainer.appendChild(document.createElement(panelName))
    if (anchor === 'inline') panelEl.setAttribute('anchor', 'inline')

    let stored = null
    if (persist) try { const raw = globalThis.localStorage && localStorage.getItem(persist); if (raw) stored = importVals({}, raw, activeDefs) } catch (_) {}

    const { bindEl, changed: bindingChanged } = ensurePinBinding(root, signal, panelName, varRoot)
    if (bindEl) Object.assign(bindEl, { _dmStylePersist: persist, _dmStyleOnChange: onChange, _dmStyleHydrating: !!(stored && Object.keys(stored).length) })

    const hydrate = () => {
      const cur = readSig(signal), hasStored = !!(stored && Object.keys(stored).length)
      const needsDefaults = !cur || typeof cur !== 'object' || conf.appDefs.some((d) => cur[d.key] === undefined)
      if (bindEl) bindEl._dmStyleHydrating = false
      if ((hasStored || needsDefaults) && typeof globalThis.dmSet === 'function') {
        let merged = { ...initVals(activeDefs), ...(cur && typeof cur === 'object' ? cur : {}), ...(stored || {}) }
        if (hasStored && stored.mode && !stored.toneBg && hasStd(activeDefs)) merged = patchMeta(merged, { mode: stored.mode })
        globalThis.dmSet(pathCamel(signal), merged)
      }
    }

    if (typeof globalThis.dmScan === 'function') {
      if (!root._dmScanned && created && (hostContainer === root || root.contains(hostContainer))) globalThis.dmScan(root)
      else {
        if (created || !panelEl._dmScanned) globalThis.dmScan(panelEl)
        if (bindingChanged && bindEl && !bindEl._dmScanned) globalThis.dmScan(bindEl)
      }
    }

    if (root._dmScanned || !root.hasAttribute('data-m-si') || (typeof document !== 'undefined' && document.readyState !== 'loading')) hydrate()
    else if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', hydrate, { once: true })

    return { root, panel: panelEl, signal, open, help, panelName, defs: activeDefs, anchor }
  }

  const dmStyle = globalThis.dmStyle = {
    defs, panels: {}, FONT_PAIRS, HARMONIES, sampleImages,
    initVals, valsToVars, applyVars, reconcileVars, exportCss, importVals, copy, promptImport,
    oklchToHex, hexToOklch, oklchToRgb, rgbToOklch, parseOklch, formatOklch,
    apcaLc, wcagRatio, contrastInfo, bestOn, contrastBadge, contrastPart, contrastLevel, contrastHelp,
    deriveTheme, deriveSemanticVars, patchMeta,
    extractPaletteFromPixels, extractPaletteFromImage, themeFromPalette, loadImageSrc, loadImageFile,
    panel, pin
  }
})()
