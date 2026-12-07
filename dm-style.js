// @js-check
(() => {
  if (!globalThis.dmWc) return
  const kebab = (s) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())
  const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
  const pathJs = (s) => 'dm.' + String(s || '').split('.').map(camel).join('.')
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
    const { L, a, b: bb } = rgbToOklab(r, g, b)
    const C = Math.hypot(a, bb)
    const H = C < 1e-4 ? 0 : wrapHue(Math.atan2(bb, a) * 180 / Math.PI)
    return { L: clamp(L, 0, 1), C, H }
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

  const inSrgbGamut = (lin) => lin[0] >= -1e-4 && lin[0] <= 1.0001 && lin[1] >= -1e-4 && lin[1] <= 1.0001 && lin[2] >= -1e-4 && lin[2] <= 1.0001

  const oklchToRgb = (L, C, H) => {
    L = clamp(L, 0, 1)
    C = Math.max(0, C)
    const rad = H * Math.PI / 180, cos = Math.cos(rad), sin = Math.sin(rad)
    let lin = oklabToLinRgb(L, C * cos, C * sin)
    if (!inSrgbGamut(lin)) {
      let lo = 0, hi = C
      for (let i = 0; i < 14; i++) {
        const mid = (lo + hi) * 0.5
        const test = oklabToLinRgb(L, mid * cos, mid * sin)
        if (inSrgbGamut(test)) { lo = mid; lin = test } else hi = mid
      }
      lin = oklabToLinRgb(L, lo * cos, lo * sin)
    }
    return [
      Math.round(clamp(linToSrgb(clamp(lin[0], 0, 1)), 0, 1) * 255),
      Math.round(clamp(linToSrgb(clamp(lin[1], 0, 1)), 0, 1) * 255),
      Math.round(clamp(linToSrgb(clamp(lin[2], 0, 1)), 0, 1) * 255)
    ]
  }

  const rgbToHex = (rgb) => '#' + rgb.map((n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0')).join('')

  const hexToRgb = (hex) => {
    const s = String(hex || '').trim().replace(/^#/, '')
    if (s.length === 3) return [parseInt(s[0] + s[0], 16), parseInt(s[1] + s[1], 16), parseInt(s[2] + s[2], 16)]
    if (s.length >= 6) return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)]
    return null
  }

  const parseOklch = (input) => {
    if (!input) return null
    if (typeof input === 'object' && typeof input.L === 'number') {
      return { L: clamp(input.L > 1 ? input.L / 100 : input.L, 0, 1), C: Math.max(0, +input.C || 0), H: wrapHue(+input.H || 0) }
    }
    const str = String(input).trim()
    if (str[0] === '#') {
      const rgb = hexToRgb(str)
      return rgb ? rgbToOklch(rgb[0], rgb[1], rgb[2]) : null
    }
    const m = str.match(/^oklch\(\s*([+-]?\d*\.?\d+)(%?)\s+([+-]?\d*\.?\d+)\s+([+-]?\d*\.?\d+)(?:deg)?/i)
    if (m) {
      const L = m[2] === '%' ? parseFloat(m[1]) / 100 : parseFloat(m[1])
      return { L: clamp(L, 0, 1), C: Math.max(0, parseFloat(m[3])), H: wrapHue(parseFloat(m[4])) }
    }
    return null
  }

  const formatOklch = (L, C, H, alpha) => {
    const lPct = (clamp(L, 0, 1) * 100).toFixed(1).replace(/\.0$/, '')
    const cStr = Math.max(0, C).toFixed(3).replace(/0+$/, '').replace(/\.$/, '') || '0'
    const hInt = Math.round(wrapHue(H))
    return alpha != null && alpha < 1 ? `oklch(${lPct}% ${cStr} ${hInt} / ${alpha.toFixed(2)})` : `oklch(${lPct}% ${cStr} ${hInt})`
  }

  const oklchToHex = (oklch) => {
    const p = parseOklch(oklch)
    if (p) return rgbToHex(oklchToRgb(p.L, p.C, p.H))
    try {
      const probe = styleProbe()
      probe.style.color = ''
      probe.style.color = oklch || ''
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
    const Ytxt = apcaSoftClamp(apcaY(fgRgb))
    const Ybg = apcaSoftClamp(apcaY(bgRgb))
    if (Math.abs(Ybg - Ytxt) < 0.0005) return 0
    if (Ybg > Ytxt) {
      const s = (Ybg ** 0.56 - Ytxt ** 0.57) * 1.14
      return s < 0.1 ? 0 : (s - 0.027) * 100
    }
    const s = (Ybg ** 0.65 - Ytxt ** 0.62) * 1.14
    return s > -0.1 ? 0 : (s + 0.027) * 100
  }

  const wcagLum = (rgb) => 0.2126 * srgbToLin(rgb[0]) + 0.7152 * srgbToLin(rgb[1]) + 0.0722 * srgbToLin(rgb[2])
  const wcagRatio = (a, b) => {
    const la = wcagLum(a), lb = wcagLum(b)
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
  }

  const toRgb = (v) => {
    if (Array.isArray(v)) return v
    const p = parseOklch(v)
    return p ? oklchToRgb(p.L, p.C, p.H) : [0, 0, 0]
  }

  const contrastInfo = (fg, bg) => {
    const fgRgb = toRgb(fg), bgRgb = toRgb(bg)
    const lc = apcaLc(fgRgb, bgRgb), absLc = Math.abs(lc), ratio = wcagRatio(fgRgb, bgRgb)
    const grade = ratio >= 7 ? 'AAA' : ratio >= 4.5 ? 'AA' : ratio >= 3 ? 'AA+' : 'Low'
    return { lc: Math.round(lc), absLc: Math.round(absLc), ratio: +ratio.toFixed(1), grade }
  }

  // Pick a subtly brand-tinted foreground color calibrated to an APCA target Lc
  const bestOn = (bgInput, targetLc = 86, tintH) => {
    const bg = parseOklch(bgInput) || { L: 0.98, C: 0.008, H: 250 }
    const bgRgb = oklchToRgb(bg.L, bg.C, bg.H)
    const h = tintH != null ? wrapHue(tintH) : bg.H
    const darkMax = Math.abs(apcaLc(oklchToRgb(0.14, 0.014, h), bgRgb))
    const lightMax = Math.abs(apcaLc(oklchToRgb(0.985, 0.006, h), bgRgb))
    const useDark = darkMax >= lightMax
    const c = useDark ? 0.015 : 0.006
    if (useDark) {
      if (darkMax <= targetLc) return formatOklch(0.14, c, h)
      let lo = 0.14, hi = Math.min(bg.L, 0.72)
      for (let i = 0; i < 12; i++) {
        const mid = (lo + hi) * 0.5
        if (Math.abs(apcaLc(oklchToRgb(mid, c, h), bgRgb)) >= targetLc) lo = mid; else hi = mid
      }
      return formatOklch(lo, c, h)
    }
    if (lightMax <= targetLc) return formatOklch(0.985, c, h)
    let lo = Math.max(bg.L, 0.35), hi = 0.985
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) * 0.5
      if (Math.abs(apcaLc(oklchToRgb(mid, c, h), bgRgb)) >= targetLc) hi = mid; else lo = mid
    }
    return formatOklch(hi, c, h)
  }

  // ---- Scales, font pairings, harmonies & sample images ----
  const FONT_PAIRS = Object.freeze({
    studio: {
      label: 'Studio Sans',
      display: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      mono: "ui-monospace, 'SF Mono', Menlo, Consolas, 'Liberation Mono', monospace",
      track: '-0.025em'
    },
    editorial: {
      label: 'Editorial Serif',
      display: "'Iowan Old Style', 'Charter', 'Palatino Linotype', Georgia, serif",
      sans: "-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif",
      mono: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
      track: '-0.015em'
    },
    technical: {
      label: 'Technical Mono',
      display: "'Segoe UI', system-ui, -apple-system, sans-serif",
      sans: "'Segoe UI', system-ui, -apple-system, sans-serif",
      mono: "'Cascadia Code', 'JetBrains Mono', ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
      track: '-0.02em'
    },
    humanist: {
      label: 'Humanist',
      display: "Optima, Candara, 'Segoe UI', Ubuntu, system-ui, sans-serif",
      sans: "Optima, Candara, 'Segoe UI', Ubuntu, system-ui, sans-serif",
      mono: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
      track: '-0.01em'
    }
  })

  const DENSITY_FACTORS = Object.freeze({ compact: 0.85, comfortable: 1, spacious: 1.18 })
  const RADIUS_FACTORS = Object.freeze({ sharp: 0, refined: 0.72, soft: 1, pill: 1.45 })
  const HARMONIES = Object.freeze(['auto', 'analogous', 'complementary', 'split', 'triadic', 'mono'])

  // 4 zero-dependency studio product scenes (SVG data URIs) for 1-click image-to-theme testing
  const svgUri = (svg) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace(/\s+/g, ' ').trim())
  const sampleImages = Object.freeze([
    {
      id: 'ceramic',
      name: 'Nordic Ceramic',
      caption: 'Warm terracotta, linen & sage',
      src: svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220">
        <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#f6efe6"/><stop offset="100%" stop-color="#e5d7c5"/></linearGradient>
        <linearGradient id="vase" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#c96a4a"/><stop offset="55%" stop-color="#a84c31"/><stop offset="100%" stop-color="#7c3320"/></linearGradient></defs>
        <rect width="320" height="220" fill="url(#bg)"/>
        <rect x="0" y="156" width="320" height="64" fill="#d9c6b0"/>
        <ellipse cx="164" cy="178" rx="68" ry="12" fill="#8b6f56" opacity="0.28"/>
        <path d="M128 74 C128 52 142 42 160 42 C178 42 192 52 192 74 L204 148 C206 164 188 176 160 176 C132 176 114 164 116 148 Z" fill="url(#vase)"/>
        <ellipse cx="160" cy="44" rx="22" ry="6" fill="#632617"/>
        <path d="M168 44 Q198 18 228 24 Q208 46 178 52 Z" fill="#5e7a62"/>
        <path d="M156 44 Q130 14 102 28 Q122 48 148 52 Z" fill="#739176"/>
        <circle cx="242" cy="146" r="24" fill="#ede4d7" stroke="#c7b6a1" stroke-width="2"/>
        <circle cx="80" cy="150" r="18" fill="#46372c"/>
      </svg>`)
    },
    {
      id: 'chrono',
      name: 'Alpine Chrono',
      caption: 'Deep sapphire, titanium & amber',
      src: svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220">
        <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#111827"/><stop offset="100%" stop-color="#1e293b"/></linearGradient>
        <radialGradient id="dial" cx="45%" cy="35%" r="65%"><stop offset="0%" stop-color="#2563eb"/><stop offset="55%" stop-color="#1d3f8a"/><stop offset="100%" stop-color="#0f1d3d"/></radialGradient></defs>
        <rect width="320" height="220" fill="url(#bg)"/>
        <rect x="128" y="8" width="64" height="204" rx="14" fill="#334155"/>
        <circle cx="160" cy="110" r="68" fill="#cbd5e1"/>
        <circle cx="160" cy="110" r="60" fill="url(#dial)"/>
        <circle cx="160" cy="110" r="52" fill="none" stroke="#93c5fd" stroke-opacity="0.35" stroke-width="1.5" stroke-dasharray="2 10"/>
        <line x1="160" y1="110" x2="160" y2="72" stroke="#f8fafc" stroke-width="4" stroke-linecap="round"/>
        <line x1="160" y1="110" x2="194" y2="122" stroke="#f8fafc" stroke-width="3" stroke-linecap="round"/>
        <line x1="160" y1="110" x2="128" y2="132" stroke="#f59e0b" stroke-width="2" stroke-linecap="round"/>
        <circle cx="160" cy="110" r="5" fill="#f59e0b"/>
      </svg>`)
    },
    {
      id: 'matcha',
      name: 'Botanical Matcha',
      caption: 'Ceremonial jade, cream & bamboo',
      src: svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220">
        <defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f4f6f0"/><stop offset="100%" stop-color="#e3eadb"/></linearGradient>
        <radialGradient id="tea" cx="45%" cy="40%" r="60%"><stop offset="0%" stop-color="#6fa85a"/><stop offset="100%" stop-color="#356634"/></radialGradient></defs>
        <rect width="320" height="220" fill="url(#bg)"/>
        <rect x="0" y="150" width="320" height="70" fill="#d6cfb9"/>
        <path d="M84 96 C84 156 116 178 160 178 C204 178 236 156 236 96 Z" fill="#2d332c"/>
        <ellipse cx="160" cy="96" rx="76" ry="22" fill="#3e463c"/>
        <ellipse cx="160" cy="98" rx="64" ry="16" fill="url(#tea)"/>
        <rect x="236" y="40" width="16" height="122" rx="8" fill="#c79e59" transform="rotate(14 244 100)"/>
        <circle cx="72" cy="148" r="22" fill="#4f8347" opacity="0.88"/>
        <circle cx="96" cy="158" r="14" fill="#8bb873" opacity="0.9"/>
      </svg>`)
    },
    {
      id: 'synth',
      name: 'Obsidian Synth',
      caption: 'Matte graphite, ochre & coral LED',
      src: svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 220">
        <rect width="320" height="220" fill="#18181b"/>
        <rect x="22" y="26" width="276" height="168" rx="14" fill="#27272a" stroke="#3f3f46" stroke-width="2"/>
        <rect x="38" y="42" width="112" height="44" rx="6" fill="#09090b"/>
        <path d="M48 68 Q64 46 80 68 T112 68 T140 62" fill="none" stroke="#f59e0b" stroke-width="2.5"/>
        <circle cx="192" cy="64" r="18" fill="#18181b" stroke="#f59e0b" stroke-width="3"/>
        <line x1="192" y1="64" x2="202" y2="52" stroke="#fef3c7" stroke-width="2.5" stroke-linecap="round"/>
        <circle cx="246" cy="64" r="18" fill="#18181b" stroke="#fb7185" stroke-width="3"/>
        <line x1="246" y1="64" x2="236" y2="52" stroke="#ffe4e6" stroke-width="2.5" stroke-linecap="round"/>
        <g fill="#f4f4f5"><rect x="38" y="106" width="28" height="72" rx="4"/><rect x="70" y="106" width="28" height="72" rx="4"/><rect x="102" y="106" width="28" height="72" rx="4"/><rect x="134" y="106" width="28" height="72" rx="4"/><rect x="166" y="106" width="28" height="72" rx="4"/><rect x="198" y="106" width="28" height="72" rx="4"/><rect x="230" y="106" width="28" height="72" rx="4"/></g>
        <g fill="#18181b"><rect x="58" y="106" width="16" height="42" rx="3"/><rect x="90" y="106" width="16" height="42" rx="3"/><rect x="154" y="106" width="16" height="42" rx="3"/><rect x="186" y="106" width="16" height="42" rx="3"/><rect x="218" y="106" width="16" height="42" rx="3"/></g>
      </svg>`)
    }
  ])

  // ---- Core token definitions (backwards-compatible with dmStyle.defs) ----
  const defs = [
    { type: 'range', key: 'space1', css: '--space-1', label: 'Space 1', min: '.125', max: '1', step: '.125', val: 0.25, unit: 'rem' },
    { type: 'range', key: 'space2', css: '--space-2', label: 'Space 2', min: '.25', max: '1.5', step: '.125', val: 0.5, unit: 'rem' },
    { type: 'range', key: 'space3', css: '--space-3', label: 'Space 3', min: '.375', max: '2', step: '.125', val: 0.75, unit: 'rem' },
    { type: 'range', key: 'space4', css: '--space-4', label: 'Space 4', min: '.5', max: '2.5', step: '.125', val: 1, unit: 'rem' },
    { type: 'range', key: 'space5', css: '--space-5', label: 'Space 5', min: '.75', max: '3', step: '.125', val: 1.5, unit: 'rem' },
    { type: 'range', key: 'space6', css: '--space-6', label: 'Space 6', min: '1', max: '4', step: '.125', val: 2, unit: 'rem' },
    { type: 'range', key: 'radius1', css: '--radius-1', label: 'Radius 1', min: '0', max: '1.5', step: '.125', val: 0.5, unit: 'rem' },
    { type: 'range', key: 'radius2', css: '--radius-2', label: 'Radius 2', min: '0', max: '2', step: '.125', val: 0.875, unit: 'rem' },
    { type: 'range', key: 'radius3', css: '--radius-3', label: 'Radius 3', min: '0', max: '2.5', step: '.125', val: 1.25, unit: 'rem' },
    { type: 'range', key: 'line1', css: '--line-1', label: 'Line 1', min: '1', max: '3', step: '1', val: 1, unit: 'px' },
    { type: 'range', key: 'line2', css: '--line-2', label: 'Line 2', min: '1', max: '4', step: '1', val: 2, unit: 'px' },
    { type: 'range', key: 'sizeCell', css: '--size-cell', label: 'Cell size', min: '3', max: '7', step: '.125', val: 4.5, unit: 'rem' },
    { type: 'range', key: 'sizeWrap', css: '--size-wrap', label: 'Wrap size', min: '48', max: '96', step: '1', val: 72, unit: 'rem' },
    { type: 'tone', key: 'toneBg', css: '--tone-bg', label: 'Tone bg', val: 'oklch(98% .008 250)' },
    { type: 'tone', key: 'toneInk', css: '--tone-ink', label: 'Tone ink', val: 'oklch(24% .025 255)' },
    { type: 'tone', key: 'toneAccent', css: '--tone-accent', label: 'Tone accent', val: 'oklch(56% .175 257)' },
    { type: 'tone', key: 'toneGood', css: '--tone-good', label: 'Tone good', val: 'oklch(58% .15 152)' },
    { type: 'tone', key: 'toneBad', css: '--tone-bad', label: 'Tone bad', val: 'oklch(58% .18 25)' },
  ]

  const metaDefaults = Object.freeze({
    mode: 'light',
    harmony: 'auto',
    vividness: 1,
    tint: 0.009,
    density: 'comfortable',
    radiusPreset: 'soft',
    fontPair: 'studio',
    secondaryHue: null,
    tertiaryHue: null
  })

  const byCss = (list) => list._css || (list._css = (() => {
    const out = {}
    for (const d of list) out[d.css] = d
    return out
  })())

  const partitionDefs = (list) => list._parts || (list._parts = (() => {
    const range = [], tone = []
    for (const d of list) (d.type === 'tone' ? tone : range).push(d)
    return { range, tone }
  })())

  const initVals = (list = dmStyle.defs) => {
    const out = {}
    for (const d of list) out[d.key] = d.val
    if (list === defs) Object.assign(out, metaDefaults)
    return out
  }

  // ---- Harmony & full Stellar-inspired semantic token derivation ----
  const harmonyHues = (baseH, harmony, secHint, terHint) => {
    const h = wrapHue(baseH)
    if (harmony === 'analogous') return [wrapHue(h + 32), wrapHue(h - 32)]
    if (harmony === 'complementary') return [wrapHue(h + 180), wrapHue(h + 34)]
    if (harmony === 'split') return [wrapHue(h + 150), wrapHue(h + 210)]
    if (harmony === 'triadic') return [wrapHue(h + 120), wrapHue(h + 240)]
    if (harmony === 'mono') return [h, h]
    // 'auto' — honor extracted image companions when distinct enough, else refined split-analogous
    const s = secHint != null ? wrapHue(secHint) : wrapHue(h + 36)
    const t = terHint != null ? wrapHue(terHint) : wrapHue(h - 38)
    return [s, t]
  }

  const LIGHT_NEUTRAL_L = [0.992, 0.974, 0.952, 0.926, 0.892, 0.842, 0.772, 0.674, 0.548, 0.432, 0.304, 0.192]
  const DARK_NEUTRAL_L  = [0.145, 0.178, 0.214, 0.256, 0.306, 0.368, 0.452, 0.560, 0.678, 0.786, 0.882, 0.952]
  const LIGHT_BRAND_L   = [0.978, 0.946, 0.902, 0.842, 0.768, 0.684, 0.602, 0.532, 0.464, 0.396, 0.326, 0.248]
  const DARK_BRAND_L    = [0.185, 0.228, 0.278, 0.338, 0.408, 0.486, 0.568, 0.648, 0.728, 0.806, 0.878, 0.938]

  const deriveTheme = (opts = {}) => {
    const base = initVals(defs)
    const seed = parseOklch(opts.seed || opts.toneAccent || base.toneAccent) || { L: 0.56, C: 0.175, H: 257 }
    const mode = opts.mode === 'dark' ? 'dark' : 'light'
    const dark = mode === 'dark'
    const harmony = HARMONIES.includes(opts.harmony) ? opts.harmony : 'auto'
    const vivid = clamp(opts.vividness != null ? +opts.vividness : 1, 0.35, 1.45)
    const tint = clamp(opts.tint != null ? +opts.tint : 0.009, 0, 0.025)
    const density = DENSITY_FACTORS[opts.density] ? opts.density : 'comfortable'
    const radiusPreset = RADIUS_FACTORS[opts.radiusPreset] != null ? opts.radiusPreset : 'soft'
    const fontPair = FONT_PAIRS[opts.fontPair] ? opts.fontPair : 'studio'
    const df = DENSITY_FACTORS[density], rf = RADIUS_FACTORS[radiusPreset]
    const roundStep = (n) => Math.round(n * 16) / 16

    const accentC = clamp(Math.max(0.055, seed.C) * vivid, 0.04, dark ? 0.19 : 0.22)
    let accentL = dark ? clamp(0.73 - (accentC * 0.12), 0.66, 0.78) : clamp(0.54 + (seed.H > 55 && seed.H < 120 ? -0.04 : 0), 0.46, 0.62)
    // Calibrate accent lightness so its APCA foreground clears >= 75 Lc when possible
    for (let step = 0; step < 6; step++) {
      const onC = bestOn({ L: accentL, C: accentC, H: seed.H }, 84, seed.H)
      if (contrastInfo(onC, { L: accentL, C: accentC, H: seed.H }).absLc >= 75) break
      accentL = clamp(accentL + (dark ? 0.03 : -0.03), 0.36, 0.84)
    }
    const bgL = dark ? 0.145 : 0.976
    const inkL = dark ? 0.945 : 0.205
    const goodL = dark ? 0.70 : 0.55
    const badL = dark ? 0.66 : 0.56

    return {
      ...base,
      mode,
      harmony,
      vividness: +vivid.toFixed(2),
      tint: +tint.toFixed(4),
      density,
      radiusPreset,
      fontPair,
      secondaryHue: opts.secondaryHue != null ? wrapHue(opts.secondaryHue) : null,
      tertiaryHue: opts.tertiaryHue != null ? wrapHue(opts.tertiaryHue) : null,
      space1: roundStep(0.25 * df),
      space2: roundStep(0.5 * df),
      space3: roundStep(0.75 * df),
      space4: roundStep(1 * df),
      space5: roundStep(1.5 * df),
      space6: roundStep(2 * df),
      radius1: roundStep(0.5 * rf),
      radius2: roundStep(0.875 * rf),
      radius3: roundStep(1.25 * rf),
      toneBg: formatOklch(bgL, tint, seed.H),
      toneInk: formatOklch(inkL, Math.min(0.028, tint * 2.2), seed.H),
      toneAccent: formatOklch(accentL, accentC, seed.H),
      toneGood: formatOklch(goodL, clamp(0.145 * vivid, 0.08, 0.18), 152),
      toneBad: formatOklch(badL, clamp(0.175 * vivid, 0.10, 0.21), 25),
      ...(opts.overrides || {})
    }
  }

  const deriveSemanticVars = (vals) => {
    const v = vals || {}
    const bgParsed = parseOklch(v.toneBg) || { L: 0.976, C: 0.008, H: 250 }
    const inkParsed = parseOklch(v.toneInk) || { L: 0.205, C: 0.025, H: 255 }
    const accParsed = parseOklch(v.toneAccent) || { L: 0.56, C: 0.175, H: 257 }
    const goodParsed = parseOklch(v.toneGood) || { L: 0.58, C: 0.15, H: 152 }
    const badParsed = parseOklch(v.toneBad) || { L: 0.58, C: 0.18, H: 25 }

    const dark = v.mode === 'dark' || (v.mode !== 'light' && bgParsed.L < 0.48)
    const h = accParsed.H
    const neutralH = bgParsed.C > 0.001 ? bgParsed.H : h
    const tint = clamp(v.tint != null ? +v.tint : bgParsed.C, 0, 0.028)
    const vivid = clamp(v.vividness != null ? +v.vividness : 1, 0.35, 1.45)
    const harmony = HARMONIES.includes(v.harmony) ? v.harmony : 'auto'
    const [secH, terH] = harmonyHues(h, harmony, v.secondaryHue, v.tertiaryHue)
    const font = FONT_PAIRS[v.fontPair] || FONT_PAIRS.studio

    const vars = {
      'color-scheme': dark ? 'dark' : 'light'
    }

    // 12-step neutral ramp (subtle brand tinting, zero muddiness)
    const nCurve = dark ? DARK_NEUTRAL_L : LIGHT_NEUTRAL_L
    const nBias = bgParsed.L - (dark ? 0.145 : 0.974)
    for (let i = 0; i < 12; i++) {
      const l = clamp(nCurve[i] + (i < 5 ? nBias * (1 - i * 0.16) : 0), 0.08, 0.996)
      const c = i === 0 || i === 11 ? tint * 0.55 : tint * (0.85 + Math.sin((i / 11) * Math.PI) * 0.55)
      vars[`--neutral-${i + 1}`] = formatOklch(l, c, neutralH)
    }

    // 12-step primary brand ramp
    const pCurve = dark ? DARK_BRAND_L : LIGHT_BRAND_L
    for (let i = 0; i < 12; i++) {
      const bell = Math.sin(((i + 0.6) / 12.6) * Math.PI)
      const c = clamp(accParsed.C * (0.22 + 0.88 * bell), 0.014, 0.24)
      vars[`--primary-${i + 1}`] = formatOklch(pCurve[i], c, h)
    }

    // Core surfaces & borders
    const bg = dark ? vars['--neutral-1'] : vars['--neutral-2']
    const s1 = dark ? vars['--neutral-2'] : vars['--neutral-1']
    const s2 = vars['--neutral-3']
    const s3 = vars['--neutral-4']
    const accent = formatOklch(accParsed.L, accParsed.C, accParsed.H)
    const secL = dark ? 0.70 : 0.54
    const secC = clamp(accParsed.C * (harmony === 'mono' ? 0.52 : 0.82), 0.04, 0.19)
    const secondary = formatOklch(secL, secC, secH)
    const tertiary = formatOklch(dark ? 0.72 : 0.56, clamp(accParsed.C * (harmony === 'mono' ? 0.34 : 0.72), 0.035, 0.17), terH)
    const warn = formatOklch(dark ? 0.76 : 0.64, clamp(0.155 * vivid, 0.09, 0.19), 76)
    const good = formatOklch(goodParsed.L, goodParsed.C, goodParsed.H)
    const bad = formatOklch(badParsed.L, badParsed.C, badParsed.H)

    const softOf = (cObj) => formatOklch(dark ? 0.24 : 0.945, clamp(cObj.C * (dark ? 0.42 : 0.28), 0.018, 0.075), cObj.H)
    const lineOf = (cObj) => formatOklch(dark ? 0.36 : 0.83, clamp(cObj.C * (dark ? 0.52 : 0.42), 0.025, 0.11), cObj.H)

    // APCA-calibrated ink & foreground tokens
    const ink = formatOklch(inkParsed.L, inkParsed.C, inkParsed.H)
    const inkDim = bestOn(s1, 72, neutralH)
    const inkMuted = bestOn(s1, 58, neutralH)
    const accentOn = bestOn(accent, 84, h)
    const secondaryOn = bestOn(secondary, 84, secH)
    const tertiaryOn = bestOn(tertiary, 84, terH)
    const goodOn = bestOn(good, 84, goodParsed.H)
    const warnOn = bestOn(warn, 84, 76)
    const badOn = bestOn(bad, 84, badParsed.H)

    const accentSoft = softOf(accParsed)
    const secObj = parseOklch(secondary), terObj = parseOklch(tertiary), warnObj = parseOklch(warn)
    const secondarySoft = softOf(secObj)
    const tertiarySoft = softOf(terObj)
    const goodSoft = softOf(goodParsed)
    const warnSoft = softOf(warnObj)
    const badSoft = softOf(badParsed)

    Object.assign(vars, {
      '--bg': bg,
      '--surface-1': s1,
      '--surface-2': s2,
      '--surface-3': s3,
      '--panel': s1,
      '--panel-2': s2,
      '--ink': ink,
      '--ink-dim': inkDim,
      '--ink-muted': inkMuted,
      '--muted': inkDim,
      '--line': dark ? vars['--neutral-4'] : vars['--neutral-5'],
      '--line-strong': dark ? vars['--neutral-5'] : vars['--neutral-6'],
      '--accent': accent,
      '--accent-hover': formatOklch(clamp(accParsed.L + (dark ? 0.05 : -0.05), 0.2, 0.9), accParsed.C, h),
      '--accent-soft': accentSoft,
      '--accent-line': lineOf(accParsed),
      '--accent-on': accentOn,
      '--accent-soft-on': bestOn(accentSoft, 72, h),
      '--secondary': secondary,
      '--secondary-soft': secondarySoft,
      '--secondary-on': secondaryOn,
      '--tertiary': tertiary,
      '--tertiary-soft': tertiarySoft,
      '--tertiary-on': tertiaryOn,
      '--good': good,
      '--good-soft': goodSoft,
      '--good-on': goodOn,
      '--good-soft-on': bestOn(goodSoft, 72, goodParsed.H),
      '--warn': warn,
      '--warn-soft': warnSoft,
      '--warn-on': warnOn,
      '--warn-soft-on': bestOn(warnSoft, 72, 76),
      '--bad': bad,
      '--bad-soft': badSoft,
      '--bad-on': badOn,
      '--bad-soft-on': bestOn(badSoft, 72, badParsed.H),

      // Harmonized qualitative chart palette (constant perceptual weight)
      '--chart-1': accent,
      '--chart-2': secondary,
      '--chart-3': tertiary,
      '--chart-4': formatOklch(dark ? 0.72 : 0.56, clamp(0.135 * vivid, 0.08, 0.17), wrapHue(h + 90)),
      '--chart-5': formatOklch(dark ? 0.72 : 0.56, clamp(0.135 * vivid, 0.08, 0.17), wrapHue(h + 210)),
      '--chart-6': formatOklch(dark ? 0.72 : 0.56, clamp(0.135 * vivid, 0.08, 0.17), wrapHue(h + 295)),

      // Layered OKLCH-tinted elevation shadows (inset well + 3 lift steps)
      '--shadow-in': dark
        ? `inset 0 1px 2px oklch(5% 0.01 ${Math.round(neutralH)} / 0.55), inset 0 0 0 1px oklch(100% 0 0 / 0.04)`
        : `inset 0 1px 2px oklch(20% 0.02 ${Math.round(neutralH)} / 0.10), inset 0 0 0 1px oklch(20% 0.02 ${Math.round(neutralH)} / 0.05)`,
      '--shadow-1': dark
        ? `0 1px 2px oklch(4% 0.01 ${Math.round(neutralH)} / 0.50), inset 0 1px 0 oklch(100% 0 0 / 0.05)`
        : `0 1px 2px oklch(20% 0.02 ${Math.round(neutralH)} / 0.06), 0 1px 1px oklch(20% 0.02 ${Math.round(neutralH)} / 0.04)`,
      '--shadow-2': dark
        ? `0 8px 24px -4px oklch(3% 0.01 ${Math.round(neutralH)} / 0.62), 0 2px 6px oklch(3% 0.01 ${Math.round(neutralH)} / 0.4), inset 0 1px 0 oklch(100% 0 0 / 0.06)`
        : `0 8px 24px -6px oklch(20% 0.02 ${Math.round(neutralH)} / 0.11), 0 2px 6px -2px oklch(20% 0.02 ${Math.round(neutralH)} / 0.06)`,
      '--shadow-3': dark
        ? `0 20px 48px -10px oklch(2% 0.01 ${Math.round(neutralH)} / 0.75), 0 4px 12px oklch(2% 0.01 ${Math.round(neutralH)} / 0.5), inset 0 1px 0 oklch(100% 0 0 / 0.07)`
        : `0 20px 48px -12px oklch(20% 0.02 ${Math.round(neutralH)} / 0.16), 0 4px 12px -4px oklch(20% 0.02 ${Math.round(neutralH)} / 0.08)`,

      // Typography & motion tokens
      '--font-display': font.display,
      '--font-sans': font.sans,
      '--font-mono': font.mono,
      '--tracking-display': font.track,
      '--text-xs': '0.75rem',
      '--text-sm': '0.875rem',
      '--text-base': '0.96875rem',
      '--text-lg': '1.125rem',
      '--text-xl': '1.375rem',
      '--text-2xl': '1.875rem',
      '--text-3xl': 'clamp(2rem, 1.4rem + 2vw, 2.75rem)',
      '--dur-fast': '120ms',
      '--dur-base': '180ms',
      '--dur-slow': '280ms',
      '--ease-standard': 'cubic-bezier(0.2, 0, 0, 1)',
      '--ease-emphasized': 'cubic-bezier(0.16, 1, 0.3, 1)'
    })
    return vars
  }

  // ---- Image-to-Theme palette extraction (deterministic OKLab k-means++) ----
  const extractPaletteFromPixels = (rgba, width, height, k = 6) => {
    const samples = []
    const total = Math.max(1, (width | 0) * (height | 0))
    const stride = Math.max(1, Math.floor(total / 2400))
    let lSum = 0, lCount = 0, sinH = 0, cosH = 0
    for (let idx = 0; idx < total; idx += stride) {
      const o = idx * 4
      if (o + 3 >= rgba.length || rgba[o + 3] < 128) continue
      const r = rgba[o], g = rgba[o + 1], b = rgba[o + 2]
      const lab = rgbToOklab(r, g, b)
      const C = Math.hypot(lab.a, lab.b)
      const H = C < 1e-4 ? 0 : wrapHue(Math.atan2(lab.b, lab.a) * 180 / Math.PI)
      lSum += lab.L; lCount++
      if (C > 0.03) {
        const rad = H * Math.PI / 180
        sinH += Math.sin(rad) * C; cosH += Math.cos(rad) * C
      }
      // Emphasize chromatic pixels while keeping enough neutral surface structure
      const w = 0.25 + C * 6.5
      samples.push({ L: lab.L, a: lab.a, b: lab.b, C, H, w })
    }
    if (!samples.length) {
      const fallback = { hex: '#3b82f6', oklch: 'oklch(58% 0.18 257)', L: 0.58, C: 0.18, H: 257, weight: 1, role: 'primary' }
      return { swatches: [fallback], avgL: 0.9, warmHue: 257, suggestedMode: 'light' }
    }

    const avgL = lSum / Math.max(1, lCount)
    const warmHue = wrapHue(Math.atan2(sinH, cosH) * 180 / Math.PI)
    const count = Math.min(Math.max(2, k), samples.length)

    // Deterministic k-means++ seeding in OKLab
    const centers = []
    let bestFirst = samples[0], bestScore = -1
    for (const s of samples) {
      const midBonus = 1 - Math.abs(s.L - 0.54) * 0.9
      const sc = (s.C + 0.02) * Math.max(0.2, midBonus)
      if (sc > bestScore) { bestScore = sc; bestFirst = s }
    }
    centers.push({ L: bestFirst.L, a: bestFirst.a, b: bestFirst.b })

    while (centers.length < count) {
      let best = null, bestD = -1
      for (const s of samples) {
        let minD = Infinity
        for (const c of centers) {
          const d = (s.L - c.L) ** 2 + (s.a - c.a) ** 2 + (s.b - c.b) ** 2
          if (d < minD) minD = d
        }
        const weighted = minD * (0.35 + s.C * 3.5)
        if (weighted > bestD) { bestD = weighted; best = s }
      }
      if (!best || bestD <= 1e-6) break
      centers.push({ L: best.L, a: best.a, b: best.b })
    }

    // Lloyd iterations in OKLab
    const assign = new Int32Array(samples.length)
    for (let iter = 0; iter < 10; iter++) {
      const sums = centers.map(() => ({ L: 0, a: 0, b: 0, w: 0, n: 0 }))
      for (let i = 0; i < samples.length; i++) {
        const s = samples[i]
        let bestIdx = 0, bestD = Infinity
        for (let ci = 0; ci < centers.length; ci++) {
          const c = centers[ci]
          const d = (s.L - c.L) ** 2 + (s.a - c.a) ** 2 + (s.b - c.b) ** 2
          if (d < bestD) { bestD = d; bestIdx = ci }
        }
        assign[i] = bestIdx
        const acc = sums[bestIdx]
        acc.L += s.L * s.w; acc.a += s.a * s.w; acc.b += s.b * s.w; acc.w += s.w; acc.n++
      }
      for (let ci = 0; ci < centers.length; ci++) {
        if (sums[ci].w > 0) {
          centers[ci].L = sums[ci].L / sums[ci].w
          centers[ci].a = sums[ci].a / sums[ci].w
          centers[ci].b = sums[ci].b / sums[ci].w
        }
      }
    }

    // Tally weights & deduplicate close clusters
    const counts = new Float64Array(centers.length)
    for (let i = 0; i < samples.length; i++) counts[assign[i]]++
    const raw = []
    for (let ci = 0; ci < centers.length; ci++) {
      if (!counts[ci]) continue
      const c = centers[ci]
      const C = Math.hypot(c.a, c.b)
      const H = C < 1e-4 ? warmHue : wrapHue(Math.atan2(c.b, c.a) * 180 / Math.PI)
      const rgb = oklchToRgb(c.L, C, H)
      const weight = counts[ci] / samples.length
      const midBonus = 1 - Math.abs(c.L - 0.52) * 0.85
      const salience = ((C + 0.015) ** 1.15) * Math.sqrt(weight) * Math.max(0.25, midBonus)
      raw.push({ L: c.L, C, H, a: c.a, b: c.b, hex: rgbToHex(rgb), oklch: formatOklch(c.L, C, H), weight: +weight.toFixed(3), salience })
    }
    raw.sort((x, y) => y.salience - x.salience)

    const swatches = []
    for (const s of raw) {
      if (swatches.some((kept) => Math.hypot(kept.L - s.L, kept.a - s.a, kept.b - s.b) < 0.055)) continue
      swatches.push({ hex: s.hex, oklch: s.oklch, L: +s.L.toFixed(3), C: +s.C.toFixed(3), H: Math.round(s.H), weight: s.weight })
    }
    const roles = ['primary', 'secondary', 'tertiary', 'surface', 'accent-alt', 'neutral']
    swatches.forEach((s, i) => { s.role = roles[i] || 'swatch' })
    return { swatches, avgL: +avgL.toFixed(3), warmHue: Math.round(warmHue), suggestedMode: avgL < 0.44 ? 'dark' : 'light' }
  }

  const extractPaletteFromImage = (img, k = 6) => {
    const w0 = img.naturalWidth || img.width || 64
    const h0 = img.naturalHeight || img.height || 64
    const scale = Math.min(1, 64 / Math.max(w0, h0))
    const w = Math.max(4, Math.round(w0 * scale)), h = Math.max(4, Math.round(h0 * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w; canvas.height = h
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(img, 0, 0, w, h)
    const { data } = ctx.getImageData(0, 0, w, h)
    return extractPaletteFromPixels(data, w, h, k)
  }

  const themeFromPalette = (palette, idx = 0, overrides = {}) => {
    const list = (palette && palette.swatches && palette.swatches.length) ? palette.swatches : [{ oklch: 'oklch(56% 0.175 257)', H: 257 }]
    const primary = list[clamp(idx | 0, 0, list.length - 1)]
    const hueDist = (a, b) => { const d = Math.abs(wrapHue(a) - wrapHue(b)); return Math.min(d, 360 - d) }
    const distinct = list.filter((s, i) => i !== idx && s.C > 0.025 && hueDist(s.H, primary.H) >= 26)
    const sec = distinct[0], ter = distinct[1]
    return deriveTheme({
      seed: primary.oklch,
      mode: overrides.mode || (palette && palette.suggestedMode) || 'light',
      harmony: overrides.harmony || 'auto',
      secondaryHue: sec ? sec.H : null,
      tertiaryHue: ter ? ter.H : null,
      vividness: overrides.vividness != null ? overrides.vividness : 1,
      tint: overrides.tint != null ? overrides.tint : 0.009,
      density: overrides.density || 'comfortable',
      radiusPreset: overrides.radiusPreset || 'soft',
      fontPair: overrides.fontPair || 'studio'
    })
  }

  // ---- CSS variable application & reconciliation ----
  const valsToVars = (vals, list = dmStyle.defs) => {
    const out = list === defs ? deriveSemanticVars(vals) : {}
    for (const d of list) out[d.css] = '' + (vals && vals[d.key] != null ? vals[d.key] : d.val) + (d.unit || '')
    return out
  }

  const applyVars = (root, vars) => {
    const s = root && root.style
    if (!s || !vars) return vars
    let prev = root._dmStyleApplied
    if (!prev) root._dmStyleApplied = prev = {}
    for (const k in vars) {
      const v = vars[k]
      if (prev[k] !== v) s.setProperty(k, prev[k] = v)
    }
    for (const k in prev) if (!(k in vars)) {
      s.removeProperty(k)
      delete prev[k]
    }
    return vars
  }

  const reconcileVars = (root, vals, list = dmStyle.defs) => {
    const next = valsToVars(vals, list)
    const prev = root && root._dmStyleVars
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
    const keys = Object.keys(vars)
    return ':root {\n' + keys.map((k) => `  ${k}: ${vars[k]};`).join('\n') + '\n}'
  }

  const asFiniteNum = (v) => {
    const n = typeof v === 'number' ? v : parseFloat(v)
    return Number.isFinite(n) ? n : null
  }

  const applyImported = (next, d, raw) => {
    if (!d) return
    if (d.type === 'tone') {
      const txt = String(raw == null ? '' : raw).trim()
      if (txt) next[d.key] = txt
      return
    }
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
    const css = exportCss(vals, list)
    const writeText = navigator.clipboard && navigator.clipboard.writeText
    if (typeof writeText === 'function') {
      try {
        const p = writeText.call(navigator.clipboard, css)
        if (p && typeof p.catch === 'function') p.catch(() => {})
      } catch (_) {}
    }
    return css
  }

  const promptImport = (prev, list = dmStyle.defs, promptFn = globalThis.prompt) => {
    const txt = promptFn ? promptFn('Paste JSON or :root { --vars }', '') : ''
    return txt ? importVals(prev, txt, list) : prev
  }

  // ---- Interactive state mutations called from panel controls ----
  const patchMeta = (vals, patch) => {
    const cur = { ...initVals(defs), ...(vals || {}), ...patch }
    return deriveTheme({
      seed: cur.toneAccent,
      mode: cur.mode,
      harmony: cur.harmony,
      vividness: cur.vividness,
      tint: cur.tint,
      density: cur.density,
      radiusPreset: cur.radiusPreset,
      fontPair: cur.fontPair,
      secondaryHue: cur.secondaryHue,
      tertiaryHue: cur.tertiaryHue
    })
  }

  const contrastBadge = (vals) => {
    const v = vals || initVals(defs)
    const body = contrastInfo(v.toneInk || 'oklch(24% .025 255)', v.toneBg || 'oklch(98% .008 250)')
    const acc = parseOklch(v.toneAccent || 'oklch(56% .175 257)')
    const onAcc = bestOn(v.toneAccent || 'oklch(56% .175 257)', 84, acc ? acc.H : 257)
    const btn = contrastInfo(onAcc, v.toneAccent || 'oklch(56% .175 257)')
    return `Text Lc ${body.absLc} (${body.ratio}:1 ${body.grade}) · Accent Lc ${btn.absLc}`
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

  // ---- Shadow DOM Inspector Panel (right-anchored floating trigger + drawer) ----
  const defaults = Object.freeze({ signal: 'style', open: 'style-panel.open', help: 'oklch-help', panelName: 'dm-style-panel' })
  const resolveOpts = (opts = {}) => ({
    signal: opts.signal || defaults.signal,
    open: opts.open || defaults.open,
    help: opts.help || defaults.help,
    panelName: opts.panelName || opts.panel || defaults.panelName,
    defs: opts.defs || dmStyle.defs,
    title: opts.title,
    note: opts.note,
  })

  const panelShadowCss = () => `
    :host{position:fixed;top:var(--dm-style-top,14px);right:var(--dm-style-right,16px);z-index:900;display:block;font:12.5px/1.4 var(--font-sans,system-ui,-apple-system,sans-serif);color:var(--ink,#0f172a)}
    *{box-sizing:border-box}
    details{position:relative;display:grid;justify-items:end}
    button,select{font:inherit;color:inherit}
    summary{display:grid;list-style:none;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
    summary::-webkit-details-marker{display:none}
    .fab{display:grid;place-items:center;inline-size:40px;block-size:40px;border-radius:999px;border:1px solid var(--line-strong,#cbd5e1);background:color-mix(in oklab,var(--surface-1,#fff) 86%,transparent);color:var(--ink,#0f172a);box-shadow:var(--shadow-2,0 8px 24px #0002);backdrop-filter:blur(12px);transition:transform var(--dur-fast,120ms) ease,background var(--dur-fast,120ms) ease,border-color var(--dur-fast,120ms) ease}
    .fab:hover{transform:translateY(-1px);border-color:var(--accent,#2563eb)}
    details[open] .fab{background:var(--accent,#2563eb);color:var(--accent-on,#fff);border-color:transparent}
    .panel{position:absolute;top:calc(100% + 10px);right:0;inline-size:min(23.5rem,calc(100vw - 24px));max-block-size:min(82dvh,46rem);overflow:auto;padding:14px;border:1px solid var(--line,#cbd5e1);border-radius:16px;background:color-mix(in oklab,var(--surface-1,#fff) 94%,transparent);color:var(--ink,#0f172a);box-shadow:var(--shadow-3,0 20px 48px #0003);backdrop-filter:blur(18px)}
    .head{display:flex;align-items:center;justify-content:space-between;gap:8px}
    h2,h3,p{margin:0}
    h2{font-size:13.5px;font-weight:650;letter-spacing:-.01em}
    .note{margin-top:4px;font-size:11.5px;color:var(--ink-dim,#475569)}
    .contrast-bar{margin-top:8px;padding:6px 8px;border-radius:8px;background:var(--surface-2,#f1f5f9);border:1px solid var(--line,#e2e8f0);font:500 11px/1.3 var(--font-mono,ui-monospace,monospace);color:var(--ink-dim,#475569);font-variant-numeric:tabular-nums}
    .tools{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
    .tools button,.mode-btn,.chip-btn{padding:5px 9px;border:1px solid var(--line,#cbd5e1);border-radius:8px;background:var(--surface-2,#f1f5f9);color:var(--ink,#0f172a);cursor:pointer;font-size:11.5px;font-weight:500;transition:border-color 120ms ease,background 120ms ease}
    .tools button:hover,.mode-btn:hover,.chip-btn:hover{border-color:var(--accent,#2563eb)}
    .mode-btn[data-active='1']{background:var(--accent,#2563eb);color:var(--accent-on,#fff);border-color:transparent}
    .group{margin-top:12px;padding-top:10px;border-top:1px solid var(--line,#e2e8f0)}
    .group h3{font-size:10.5px;font-weight:650;color:var(--ink-dim,#475569);text-transform:uppercase;letter-spacing:.06em;margin-bottom:8px}
    .grid-2{display:grid;grid-template-columns:1fr 1fr;gap:6px}
    .ctl{display:grid;gap:3px;font-size:11px;color:var(--ink-dim,#475569)}
    .ctl select{padding:5px 6px;border:1px solid var(--line,#cbd5e1);border-radius:8px;background:var(--surface-1,#fff);color:var(--ink,#0f172a)}
    .img-row{display:grid;gap:6px;margin-top:8px}
    .img-drop{display:flex;align-items:center;justify-content:center;gap:5px;padding:6px 9px;border:1px dashed var(--line-strong,#94a3b8);border-radius:8px;background:var(--surface-2,#f8fafc);cursor:pointer;font-size:11.5px;color:var(--ink,#0f172a)}
    .img-drop input{display:none}
    .sample-chips{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}
    .sample-chips .chip-btn{padding:5px 4px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .swatches{display:flex;gap:5px;margin-top:7px;flex-wrap:wrap}
    .sw-btn{inline-size:24px;block-size:24px;border-radius:999px;border:2px solid var(--surface-1,#fff);box-shadow:0 0 0 1px var(--line-strong,#94a3b8);cursor:pointer;padding:0}
    .defs{display:grid;gap:6px;margin:0}
    div.r{display:grid;grid-template-columns:minmax(5.6rem,max-content) minmax(0,1fr);gap:6px 8px;align-items:center;padding-top:6px;border-top:1px solid color-mix(in oklab,var(--line,#e2e8f0) 65%,transparent)}
    div.r:first-child{border-top:0;padding-top:0}
    dt,dd{min-inline-size:0;margin:0}
    code{font:11px/1.3 var(--font-mono,ui-monospace,monospace);color:var(--ink-dim,#475569)}
    .tone-row{display:grid;grid-template-columns:2.1rem minmax(0,1fr);gap:6px;align-items:center}
    input{inline-size:100%;font:inherit;color:inherit}
    input[type='color']{inline-size:2.1rem;block-size:1.85rem;padding:0;border:1px solid var(--line-strong,#cbd5e1);border-radius:7px;background:var(--surface-1,#fff);cursor:pointer}
    input[type='text']{padding:5px 7px;border:1px solid var(--line,#cbd5e1);border-radius:7px;background:var(--surface-1,#fff);font:11.5px/1.3 var(--font-mono,ui-monospace,monospace)}
    input[type='range']{accent-color:var(--accent,#2563eb)}
    input:focus-visible,select:focus-visible,button:focus-visible,summary:focus-visible{outline:2px solid var(--accent,#2563eb);outline-offset:2px}
    @media(max-width:40rem){:host{top:10px;right:10px}.panel{position:fixed;top:58px;right:10px;left:10px;inline-size:auto;max-block-size:calc(100dvh - 72px)}}
  `

  const panel = (name = defaults.panelName, list = dmStyle.defs, opts = {}) => {
    const signal = opts.signal || defaults.signal, open = opts.open || defaults.open, help = opts.help || defaults.help
    const sigJs = pathJs(signal), helpAttr = help ? ` data-m-ex:.title@${help}` : '', parts = partitionDefs(list)
    const isStandard = list === defs
    dmStyle.panels[name] = list
    const range = (d, path = signal + '.' + kebab(d.key)) => `<div class="r"><dt><code title="${d.label}">${d.css}</code></dt><dd><input type="range" min="${d.min}" max="${d.max}" step="${d.step}" aria-label="${d.label}" data-m-ex:.value@${path} data-m-ex:${path}@.input^num data-m-ex:.title@${path}="'${d.label}: ' + val"></dd></div>`
    const tone = (d, path = signal + '.' + kebab(d.key), colorLabel = d.label + ' color') => `<div class="r"><dt><code title="${d.label}">${d.css}</code></dt><dd><div class="tone"><div class="tone-row"><input type="color" aria-label="${colorLabel}" data-m-ex:.value@${path}="dmStyle.oklchToHex(val) || '#ffffff'" data-m-ex:${path}@.input="dmStyle.hexToOklch(val)" data-m-ex:.style.background-color@${path}="dmStyle.oklchToHex(val) || '#ffffff'" data-m-ex:.style.border-color@${path}="dmStyle.oklchToHex(val) || '#cbd5e1'"${helpAttr}><input type="text" aria-label="${d.label}" data-m-ex:.value@${path} data-m-ex:${path}@.input${helpAttr}></div></div></dd></div>`

    const studioControls = isStandard ? `
      <div class="contrast-bar" data-m-ex:.@${signal}="dmStyle.contrastBadge(val)"></div>
      <section class="group">
        <h3>System</h3>
        <div class="grid-2">
          <label class="ctl">Harmony
            <select aria-label="Color harmony" data-m-ex:.value@${signal}="(val && val.harmony) || 'auto'" data-m-ex:${signal}@.change="dmStyle.patchMeta(${sigJs}, { harmony: val })">
              ${HARMONIES.map((h) => `<option value="${h}">${h[0].toUpperCase() + h.slice(1)}</option>`).join('')}
            </select>
          </label>
          <label class="ctl">Typography
            <select aria-label="Typography pairing" data-m-ex:.value@${signal}="(val && val.fontPair) || 'studio'" data-m-ex:${signal}@.change="dmStyle.patchMeta(${sigJs}, { fontPair: val })">
              ${Object.entries(FONT_PAIRS).map(([k, v]) => `<option value="${k}">${v.label}</option>`).join('')}
            </select>
          </label>
          <label class="ctl">Density
            <select aria-label="Density" data-m-ex:.value@${signal}="(val && val.density) || 'comfortable'" data-m-ex:${signal}@.change="dmStyle.patchMeta(${sigJs}, { density: val })">
              <option value="compact">Compact</option><option value="comfortable">Comfortable</option><option value="spacious">Spacious</option>
            </select>
          </label>
          <label class="ctl">Radius
            <select aria-label="Radius preset" data-m-ex:.value@${signal}="(val && val.radiusPreset) || 'soft'" data-m-ex:${signal}@.change="dmStyle.patchMeta(${sigJs}, { radiusPreset: val })">
              <option value="sharp">Sharp</option><option value="refined">Refined</option><option value="soft">Soft</option><option value="pill">Pill</option>
            </select>
          </label>
        </div>
        <div class="img-row">
          <label class="img-drop"><span>Extract palette from image…</span><input type="file" accept="image/*" aria-label="Extract palette from image"></label>
          <div class="sample-chips">${sampleImages.map((s) => `<button type="button" class="chip-btn" data-sample="${s.id}" title="Derive theme from ${s.name}">${s.name.split(' ')[0]}</button>`).join('')}</div>
        </div>
        <div class="swatches" data-swatches></div>
      </section>` : ''

    const modeBtn = isStandard
      ? `<button type="button" class="mode-btn" aria-label="Toggle light or dark mode" data-m-ex:.@${signal}="(val && val.mode === 'dark') ? '☾ Dark' : '☀ Light'" data-m-ex:${signal}@.click="dmStyle.patchMeta(${sigJs}, { mode: (${sigJs} && ${sigJs}.mode === 'dark') ? 'light' : 'dark' })"></button>`
      : ''

    return dmWc(name, `<style>${panelShadowCss()}</style><details data-m-ex@.^rw@${open}><summary class="fab" aria-label="Toggle style inspector" aria-controls="${name}-panel" title="Style inspector">◐</summary><section class="panel" id="${name}-panel"><div class="head"><h2>${opts.title || 'Style studio'}</h2>${modeBtn}</div><p class="note">${opts.note || 'OKLCH tokens with APCA contrast. Copy styles exports the live :root sheet.'}</p><div class="tools"><button type="button" data-m-ex:${signal}@.click="(dmStyle.copy(${sigJs}, dmStyle.panels['${name}']), ${sigJs})">copy styles</button><button type="button" data-m-ex:${signal}@.click="dmStyle.promptImport(${sigJs}, dmStyle.panels['${name}'])">import</button><button type="button" data-m-ex:${signal}@.click="dmStyle.initVals(dmStyle.panels['${name}'])">reset</button></div>${studioControls}<section class="group"><h3>Tones</h3><div class="defs">${parts.tone.map((d) => tone(d)).join('')}</div></section><section class="group"><h3>Layout</h3><div class="defs">${parts.range.map((d) => range(d)).join('')}</div></section></section></details>`, {
      mode: 'open',
      ignoreChildren: true,
      setup(host, { root }) {
        if (!isStandard) return
        const swBox = root.querySelector('[data-swatches]')
        const fileInp = root.querySelector('input[type=file]')
        const applyPalette = (pal) => {
          if (!pal || !pal.swatches || !pal.swatches.length) return
          const cur = globalThis.dm && signal.split('.').reduce((o, k) => o && o[camel(k)], globalThis.dm)
          const next = themeFromPalette(pal, 0, { harmony: cur && cur.harmony, fontPair: cur && cur.fontPair, density: cur && cur.density, radiusPreset: cur && cur.radiusPreset })
          if (typeof globalThis.dmSet === 'function') globalThis.dmSet(signal.split('.').map(camel).join('.'), next)
          if (!swBox) return
          swBox.innerHTML = ''
          pal.swatches.forEach((sw, idx) => {
            const b = document.createElement('button')
            b.type = 'button'
            b.className = 'sw-btn'
            b.style.background = sw.hex
            b.title = `Anchor on ${sw.hex} (${sw.oklch})`
            b.setAttribute('aria-label', `Select swatch ${idx + 1} ${sw.hex}`)
            b.addEventListener('click', () => {
              const live = globalThis.dm && signal.split('.').reduce((o, k) => o && o[camel(k)], globalThis.dm)
              const t = themeFromPalette(pal, idx, { mode: live && live.mode, harmony: live && live.harmony, fontPair: live && live.fontPair, density: live && live.density, radiusPreset: live && live.radiusPreset })
              if (typeof globalThis.dmSet === 'function') globalThis.dmSet(signal.split('.').map(camel).join('.'), t)
            })
            swBox.appendChild(b)
          })
        }
        const onFile = () => { const f = fileInp && fileInp.files && fileInp.files[0]; if (f) loadImageFile(f, (_, pal) => pal && applyPalette(pal)) }
        const onClick = (e) => {
          const btn = e.target && e.target.closest && e.target.closest('[data-sample]')
          if (!btn) return
          const item = sampleImages.find((s) => s.id === btn.getAttribute('data-sample'))
          if (item) loadImageSrc(item.src, (_, pal) => pal && applyPalette(pal))
        }
        if (fileInp) fileInp.addEventListener('change', onFile)
        root.addEventListener('click', onClick)
        return () => {
          if (fileInp) fileInp.removeEventListener('change', onFile)
          root.removeEventListener('click', onClick)
        }
      }
    })
  }

  const findPanelEl = (root, name) => root && root.querySelector(name)
  const pinExpr = (panelName) => `dmStyle.applyVars(el._dmStyleRoot,dmStyle.reconcileVars(el._dmStyleRoot,val,dmStyle.panels['${panelName}']))`
  const pinMarkup = (signal, panelName) => `<i hidden data-dm-style-bind="1" data-m-ex:.text-content@${signal}="${pinExpr(panelName)}"></i>`

  const ensurePinBinding = (root, signal, panelName) => {
    let bindEl = root.querySelector('[data-dm-style-bind]')
    if (bindEl && bindEl._dmStyleSignal === signal && bindEl._dmStylePanelName === panelName) return { bindEl, changed: false }
    if (bindEl) bindEl.remove()
    const box = document.createElement('div')
    box.innerHTML = pinMarkup(signal, panelName)
    bindEl = box.firstElementChild
    if (!bindEl) return { bindEl: null, changed: false }
    bindEl._dmStyleRoot = root
    bindEl._dmStyleSignal = signal
    bindEl._dmStylePanelName = panelName
    root.appendChild(bindEl)
    return { bindEl, changed: true }
  }

  const pin = (root, opts = {}) => {
    if (!root) return
    const conf = resolveOpts(opts)
    const { signal, open, help, panelName, defs: list } = conf
    if (!dmStyle.panels[panelName]) panel(panelName, list, conf)
    let panelEl = findPanelEl(root, panelName)
    const created = !panelEl
    if (!panelEl) {
      panelEl = document.createElement(panelName)
      root.appendChild(panelEl)
    }
    const { bindEl, changed: bindingChanged } = ensurePinBinding(root, signal, panelName)
    const scan = typeof globalThis.dmScan === 'function'
    if (scan) {
      if (!root._dmScanned) {
        if (created) globalThis.dmScan(root)
        else {
          if (!panelEl._dmScanned) globalThis.dmScan(panelEl)
          if (bindingChanged && bindEl && !bindEl._dmScanned) globalThis.dmScan(bindEl)
        }
      } else {
        if ((created || !panelEl._dmScanned)) globalThis.dmScan(panelEl)
        if (bindingChanged && bindEl && !bindEl._dmScanned) globalThis.dmScan(bindEl)
      }
    }
    return { root, panel: panelEl, signal, open, help, panelName, defs: list }
  }

  const dmStyle = globalThis.dmStyle = {
    defs, panels: {}, FONT_PAIRS, HARMONIES, sampleImages,
    initVals, valsToVars, applyVars, reconcileVars, exportCss, importVals, copy, promptImport,
    oklchToHex, hexToOklch, oklchToRgb, rgbToOklch, parseOklch, formatOklch,
    apcaLc, wcagRatio, contrastInfo, bestOn, contrastBadge,
    deriveTheme, deriveSemanticVars, patchMeta,
    extractPaletteFromPixels, extractPaletteFromImage, themeFromPalette, loadImageSrc, loadImageFile,
    panel, pin
  }
})()
