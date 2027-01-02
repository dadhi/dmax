// @js-check
(() => {
  if (!globalThis.dmWc) return
  const kebab = (s) => s.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase())
  const camel = (s) => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase())
  const pathCamel = (s) => String(s || '').split('.').map(camel).join('.')
  const pathJs = (s) => 'dm.' + pathCamel(s)
  const readSig = (s) => globalThis.dm && String(s || '').split('.').reduce((o, k) => o && o[camel(k)], globalThis.dm)
  const clamp = (n, lo, hi) => n < lo ? lo : n > hi ? hi : n
  const lerp = (a, b, t) => a + (b - a) * t
  const sstep = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t) }
  const lerp3 = (a, b, c, t, lo = 0.15, mid = 0.5, hi = 1) => t <= mid ? lerp(a, b, clamp((t - lo) / (mid - lo), 0, 1)) : lerp(b, c, clamp((t - mid) / (hi - mid), 0, 1))
  const wrapHue = (h) => ((h % 360) + 360) % 360
  const lerpHue = (h1, h2, t) => { const d = ((h2 - h1 + 540) % 360) - 180; return wrapHue(h1 + d * t) }
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => '&#' + c.charCodeAt(0) + ';')
  const sysDark = () => !!(globalThis.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches)
  const mqReal = (q) => { try { const m = globalThis.matchMedia && matchMedia(q); return !!(m && m.matches && (m.media === q || q.includes('color-scheme'))) } catch (_) { return false } }
  const isDarkMode = (m, bgL) => m === 'dark' || (m === 'auto' ? sysDark() : m !== 'light' && bgL < 0.48)
  const styleProbe = () => globalThis.dmStyleProbe || (globalThis.dmStyleProbe = document.body.appendChild(Object.assign(document.createElement('span'), { hidden: true })))

  // ---- Pure OKLCH <-> sRGB/Display-P3 math with zero-alloc perceptual chroma gamut mapping ----
  const SRGB_LIN = new Float64Array(256), APCA_POW = new Float64Array(256)
  for (let i = 0; i < 256; i++) {
    const x = i / 255
    SRGB_LIN[i] = x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4
    APCA_POW[i] = x ** 2.4
  }
  const srgbToLin = (c) => (c >= 0 && c <= 255 && (c | 0) === c) ? SRGB_LIN[c] : ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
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

  const inGamut = (L, a, b, p3) => {
    const l0 = L + 0.3963377774 * a + 0.2158037573 * b, m0 = L - 0.1055613458 * a - 0.0638541728 * b, s0 = L - 0.0894841775 * a - 1.2914855480 * b
    const l = l0 * l0 * l0, m = m0 * m0 * m0, s = s0 * s0 * s0
    const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
    const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
    const bl = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    if (!p3) return r >= -1e-4 && r <= 1.0001 && g >= -1e-4 && g <= 1.0001 && bl >= -1e-4 && bl <= 1.0001
    // Linear sRGB -> Linear Display P3 (CSS Color 4)
    const pr = 0.8224621 * r + 0.1775380 * g, pg = 0.0331941 * r + 0.9668058 * g, pb = 0.0170827 * r + 0.0723974 * g + 0.9105199 * bl
    return pr >= -1e-4 && pr <= 1.0001 && pg >= -1e-4 && pg <= 1.0001 && pb >= -1e-4 && pb <= 1.0001
  }

  const clampChroma = (L, C, H, p3 = false) => {
    L = clamp(L, 0, 1); C = Math.max(0, C)
    if (C < 1e-4) return 0
    const rad = H * Math.PI / 180, cos = Math.cos(rad), sin = Math.sin(rad)
    if (inGamut(L, C * cos, C * sin, p3)) return C
    let lo = 0, hi = C
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) * 0.5
      if (inGamut(L, mid * cos, mid * sin, p3)) lo = mid; else hi = mid
    }
    return lo
  }
  const clampChromaP3 = (L, C, H) => clampChroma(L, C, H, true)

  const oklchToRgb = (L, C, H) => {
    L = clamp(L, 0, 1); const cc = clampChroma(L, C, H), rad = H * Math.PI / 180, a = cc * Math.cos(rad), b = cc * Math.sin(rad)
    const l0 = L + 0.3963377774 * a + 0.2158037573 * b, m0 = L - 0.1055613458 * a - 0.0638541728 * b, s0 = L - 0.0894841775 * a - 1.2914855480 * b
    const l = l0 * l0 * l0, m = m0 * m0 * m0, s = s0 * s0 * s0
    const r = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
    const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
    const bl = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    return [
      Math.round(clamp(linToSrgb(clamp(r, 0, 1)), 0, 1) * 255),
      Math.round(clamp(linToSrgb(clamp(g, 0, 1)), 0, 1) * 255),
      Math.round(clamp(linToSrgb(clamp(bl, 0, 1)), 0, 1) * 255)
    ]
  }

  // Machado (2009) s=1.0 linear-sRGB CVD simulation matrices + OKLab perceptual distance
  const CVD_MAT = Object.freeze({
    protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
    deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.011820, 0.042940, 0.968881],
    tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.303900]
  })
  const simCvdRgb = (rgb, type = 'deutan') => {
    const m = CVD_MAT[type] || CVD_MAT.deutan, rl = srgbToLin(rgb[0]), gl = srgbToLin(rgb[1]), bl = srgbToLin(rgb[2])
    return [
      Math.round(linToSrgb(clamp(m[0] * rl + m[1] * gl + m[2] * bl, 0, 1)) * 255),
      Math.round(linToSrgb(clamp(m[3] * rl + m[4] * gl + m[5] * bl, 0, 1)) * 255),
      Math.round(linToSrgb(clamp(m[6] * rl + m[7] * gl + m[8] * bl, 0, 1)) * 255)
    ]
  }
  const cvdDeltaE = (c1, c2, type = 'deutan') => {
    const a = rgbToOklab(...simCvdRgb(toRgb(c1), type)), b = rgbToOklab(...simCvdRgb(toRgb(c2), type))
    return Math.hypot(a.L - b.L, a.a - b.a, a.b - b.b)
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
  const formatGamutOklch = (L, C, H, alpha) => formatOklch(L, clampChroma(L, C, H), H, alpha)

  // Graceful sRGB fallback for browsers lacking CSS Color 4 oklch() (Chrome 92-110, Firefox 90-112, Safari 15.4-16.1)
  const supportsOklch = () => typeof CSS === 'undefined' || typeof CSS.supports !== 'function' || CSS.supports('color', 'oklch(50% 0.1 250)')
  const supportsLightDark = () => typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('color', 'light-dark(tan, tan)')
  let _probeCtx = null
  const canvasColorHex = (str) => {
    try {
      if (_probeCtx === null && typeof document !== 'undefined') {
        if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) _probeCtx = false
        else { const c = document.createElement('canvas'); c.width = c.height = 1; _probeCtx = c.getContext ? (c.getContext('2d') || false) : false }
      }
      if (!_probeCtx) return ''
      _probeCtx.fillStyle = '#000000'; _probeCtx.fillStyle = str
      const out = _probeCtx.fillStyle
      if (/^#[0-9a-f]{6}$/i.test(out)) return out.toLowerCase()
      const m = out.match(/\d+/g)
      return m && m.length >= 3 ? '#' + m.slice(0, 3).map((n) => (+n).toString(16).padStart(2, '0')).join('') : ''
    } catch (_) { return '' }
  }
  const toCssColor = (s) => {
    if (supportsOklch() || typeof s !== 'string' || !s.includes('oklch(')) return s
    return s.replace(/oklch\(\s*([+-]?\d*\.?\d+)(%?)\s+([+-]?\d*\.?\d+)\s+([+-]?\d*\.?\d+)(?:deg)?(?:\s*\/\s*([+-]?\d*\.?\d+)(%?))?\s*\)/gi, (_, l, lp, c, h, a, ap) => {
      const [r, g, b] = oklchToRgb(lp ? parseFloat(l) / 100 : parseFloat(l), parseFloat(c), parseFloat(h))
      if (a == null) return rgbToHex([r, g, b])
      const alpha = ap ? parseFloat(a) / 100 : parseFloat(a)
      return `rgba(${r},${g},${b},${+clamp(alpha, 0, 1).toFixed(3)})`
    })
  }

  const oklchToHex = (oklch) => {
    const str = String(oklch || '').trim()
    if (/^#[0-9a-f]{6}$/i.test(str)) return str.toLowerCase()
    if (/^#[0-9a-f]{3}$/i.test(str)) return ('#' + str[1] + str[1] + str[2] + str[2] + str[3] + str[3]).toLowerCase()
    const p = parseOklch(str)
    if (p) return rgbToHex(oklchToRgb(p.L, p.C, p.H))
    const viaCanvas = canvasColorHex(str)
    if (viaCanvas) return viaCanvas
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
  const apcaPow = (c) => (c >= 0 && c <= 255 && (c | 0) === c) ? APCA_POW[c] : (c / 255) ** 2.4
  const apcaY = (rgb) => 0.2126729 * apcaPow(rgb[0]) + 0.7151522 * apcaPow(rgb[1]) + 0.0721750 * apcaPow(rgb[2])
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
    let lo = useDark ? 0.14 : Math.max(bg.L, 0.35), hi = useDark ? Math.min(bg.L, targetLc < 45 ? 0.96 : 0.72) : 0.985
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
  const DENSITY_ERGO = Object.freeze({
    compact:     { hitMin: 28, lead: 1.42, leadTight: 1.16, measure: 72, cell: 3.75, wrap: 80 },
    comfortable: { hitMin: 34, lead: 1.55, leadTight: 1.22, measure: 64, cell: 4.5,  wrap: 72 },
    spacious:    { hitMin: 44, lead: 1.65, leadTight: 1.28, measure: 60, cell: 5.25, wrap: 64 }
  })
  const RADIUS_FACTORS = Object.freeze({ sharp: 0, refined: 0.72, soft: 1, pill: 1.45 })
  const HARMONIES = Object.freeze(['auto', 'analogous', 'complementary', 'split', 'triadic', 'mono'])
  const NEUTRALS = Object.freeze(['auto', 'warm', 'cool', 'pure', 'brand'])
  const RADIX_NEUTRAL_HUES = Object.freeze([80, 115, 155, 255, 295]) // Sand, Olive, Sage, Slate, Mauve
  const snapNeutralHue = (h) => {
    let best = 255, bestD = 999
    for (const a of RADIX_NEUTRAL_HUES) { const d = Math.min(Math.abs(h - a), 360 - Math.abs(h - a)); if (d < bestD) { bestD = d; best = a } }
    return best
  }
  const CONTRASTS = Object.freeze({
    soft:     { bodyL: 82,  bodyD: 80, dim: 64, lineL: 12, lineD: 15, strongL: 20, strongD: 24, lightBg: 0.962, darkBg: 0.215 },
    balanced: { bodyL: 98,  bodyD: 86, dim: 72, lineL: 14, lineD: 18, strongL: 24, strongD: 28, lightBg: 0.976, darkBg: 0.155 },
    high:     { bodyL: 105, bodyD: 98, dim: 84, lineL: 26, lineD: 30, strongL: 42, strongD: 44, lightBg: 0.995, darkBg: 0.125 }
  })
  const SURFACES = Object.freeze({
    flat:     { shadowScale: 0, alpha: 1,    blur: 0  },
    layered:  { shadowScale: 0.45, alpha: 1, blur: 0  },
    elevated: { shadowScale: 1, alpha: 1,    blur: 0  },
    frosted:  { shadowScale: 1, alpha: 0.84, blur: 14 }
  })
  const MOTIONS = Object.freeze({
    snappy:   { scale: 0.65, zeta: 0.98, ease: 'cubic-bezier(0.2, 0, 0, 1)',    emph: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    balanced: { scale: 1,    zeta: 0.82, ease: 'cubic-bezier(0.2, 0, 0, 1)',    emph: 'cubic-bezier(0.16, 1, 0.3, 1)' },
    serene:   { scale: 1.5,  zeta: 1.05, ease: 'cubic-bezier(0.22, 1, 0.36, 1)', emph: 'cubic-bezier(0.22, 1, 0.36, 1)' },
    still:    { scale: 0,    zeta: 1,    ease: 'linear',                         emph: 'linear' }
  })
  const _SPRING_CACHE = Object.create(null)
  const springLinear = (zeta = 0.82, steps = 16) => {
    if (typeof zeta === 'string' && MOTIONS[zeta]) zeta = MOTIONS[zeta].zeta
    const z = clamp(+zeta || 0.82, 0.45, 1.6), n = clamp(steps | 0, 8, 32)
    const key = Math.round(z * 100) + ':' + n
    if (_SPRING_CACHE[key]) return _SPRING_CACHE[key]
    const wT = z < 1 ? 5.8 / z : 6.2 * z, pts = ['0']
    for (let i = 1; i < n; i++) {
      const wt = wT * (i / n)
      let y
      if (z < 0.999) { const d = Math.sqrt(1 - z * z); y = 1 - Math.exp(-z * wt) * (Math.cos(d * wt) + (z / d) * Math.sin(d * wt)) }
      else if (z <= 1.001) y = 1 - (1 + wt) * Math.exp(-wt)
      else { const r = Math.sqrt(z * z - 1); y = 1 - (Math.exp(-wt * (z - r)) * (z + r) - Math.exp(-wt * (z + r)) * (z - r)) / (2 * r) }
      pts.push(String(+y.toFixed(3)))
    }
    pts.push('1')
    return (_SPRING_CACHE[key] = `linear(${pts.join(',')})`)
  }
  const PROFILES = Object.freeze({
    balanced:  Object.freeze({ label: 'Balanced',     desc: 'Everyday calibrated workspace',             density: 'comfortable', radiusPreset: 'soft',    fontPair: 'studio',    surface: 'elevated', motion: 'balanced', neutral: 'auto', contrast: 'balanced', textScale: 1,    vividness: 1,    tint: 0.008, cMinL: 0.08,  cMaxL: 0.19,  cMinD: 0.07, cMaxD: 0.175, glareCap: 94,  harmonies: ['auto', 'analogous', 'complementary', 'split', 'triadic', 'mono'], neutrals: ['auto', 'warm', 'cool', 'pure', 'brand'], warmth: 0,     crispness: 0.50, energy: 0.55, comfort: 0.45, softness: 0.65 }),
    focused:   Object.freeze({ label: 'Focus',        desc: 'Compact density, crisp slate & fast motion', density: 'compact',     radiusPreset: 'refined', fontPair: 'technical', surface: 'flat',     motion: 'snappy',   neutral: 'cool', contrast: 'balanced', textScale: 0.94, vividness: 0.92, tint: 0.006, cMinL: 0.08,  cMaxL: 0.16,  cMinD: 0.07, cMaxD: 0.15,  glareCap: 94,  harmonies: ['auto', 'analogous', 'mono', 'split', 'complementary'],          neutrals: ['cool', 'pure'],                            warmth: -0.85, crispness: 0.58, energy: 0.72, comfort: 0.05, softness: 0.15 }),
    calm:      Object.freeze({ label: 'Calm',         desc: 'Low-glare velvet, muted chroma & roomy air', density: 'spacious',    radiusPreset: 'pill',    fontPair: 'humanist',  surface: 'layered',  motion: 'serene',   neutral: 'warm', contrast: 'soft',     textScale: 1.04, vividness: 0.68, tint: 0.013, cMinL: 0.055, cMaxL: 0.115, cMinD: 0.05, cMaxD: 0.105, glareCap: 86,  harmonies: ['auto', 'analogous', 'mono'],                                  neutrals: ['warm', 'auto'],                            warmth: 0.85,  crispness: 0.15, energy: 0.22, comfort: 0.95, softness: 0.80 }),
    editorial: Object.freeze({ label: 'Editorial',    desc: 'Warm paper, serif rhythm & 62ch measure',   density: 'comfortable', radiusPreset: 'refined', fontPair: 'editorial', surface: 'layered',  motion: 'balanced', neutral: 'warm', contrast: 'balanced', textScale: 1.06, vividness: 0.80, tint: 0.013, cMinL: 0.075, cMaxL: 0.145, cMinD: 0.07, cMaxD: 0.135, glareCap: 92,  harmonies: ['auto', 'analogous', 'split', 'complementary'],                 neutrals: ['warm', 'auto'],                            warmth: 0.90,  crispness: 0.52, energy: 0.42, comfort: 0.55, softness: 0.38 }),
    clarity:   Object.freeze({ label: 'High-Clarity', desc: 'Max safe contrast, crisp borders & no blur', density: 'spacious',    radiusPreset: 'refined', fontPair: 'studio',    surface: 'flat',     motion: 'still',    neutral: 'pure', contrast: 'high',     textScale: 1.12, vividness: 1.05, tint: 0,     cMinL: 0.12,  cMaxL: 0.22,  cMinD: 0.11, cMaxD: 0.185, glareCap: 105, harmonies: ['auto', 'mono', 'complementary', 'split'],                      neutrals: ['pure'],                                    warmth: 0,     crispness: 1.00, energy: 0.60, comfort: 0.95, softness: 0.35 })
  })
  const mkSc = (id, label, seed, harmony, neutral) => Object.freeze({ id, label, seed, harmony, neutral })
  const PROFILE_SCHEMES = Object.freeze(Object.fromEntries(Object.entries({
    balanced: [
      ['cobalt-studio', 'Cobalt Studio', 'oklch(56% .175 257)', 'analogous', 'auto'],
      ['nordic-pine', 'Nordic Pine', 'oklch(54% .145 158)', 'analogous', 'auto'],
      ['vermilion-craft', 'Vermilion Craft', 'oklch(57% .180 34)', 'split', 'warm'],
      ['iris-atelier', 'Iris Atelier', 'oklch(55% .170 282)', 'complementary', 'auto'],
      ['lagoon-drift', 'Lagoon Drift', 'oklch(55% .150 205)', 'triadic', 'auto']
    ],
    focused: [
      ['arctic-terminal', 'Arctic Terminal', 'oklch(58% .155 245)', 'analogous', 'cool'],
      ['cyan-telemetry', 'Cyan Telemetry', 'oklch(56% .140 202)', 'analogous', 'cool'],
      ['graphite-signal', 'Graphite Signal', 'oklch(56% .145 275)', 'mono', 'cool'],
      ['phosphor-mint', 'Phosphor Mint', 'oklch(55% .135 162)', 'split', 'cool'],
      ['amber-instrument', 'Amber Instrument', 'oklch(76% .145 78)', 'complementary', 'cool']
    ],
    calm: [
      ['eucalyptus-mist', 'Eucalyptus Mist', 'oklch(58% .130 162)', 'analogous', 'warm'],
      ['terracotta-linen', 'Terracotta Linen', 'oklch(58% .145 42)', 'analogous', 'warm'],
      ['dusk-lavender', 'Dusk Lavender', 'oklch(57% .135 292)', 'analogous', 'auto'],
      ['fjord-clay', 'Fjord Clay', 'oklch(57% .130 222)', 'mono', 'warm'],
      ['matcha-stone', 'Matcha Stone', 'oklch(62% .135 130)', 'analogous', 'warm']
    ],
    editorial: [
      ['ochre-press', 'Ochre Press', 'oklch(55% .165 50)', 'analogous', 'warm'],
      ['oxblood-folio', 'Oxblood Folio', 'oklch(48% .170 18)', 'split', 'warm'],
      ['prussian-ink', 'Prussian Ink', 'oklch(47% .155 252)', 'complementary', 'warm'],
      ['botanical-plate', 'Botanical Plate', 'oklch(49% .145 148)', 'analogous', 'warm'],
      ['plum-broadsheet', 'Plum Broadsheet', 'oklch(48% .155 322)', 'analogous', 'warm']
    ],
    clarity: [
      ['carbon-ink', 'Carbon Ink', 'oklch(22% 0 0)', 'mono', 'pure'],
      ['signal-cobalt', 'Signal Cobalt', 'oklch(46% .195 260)', 'complementary', 'pure'],
      ['beacon-teal', 'Beacon Teal', 'oklch(46% .155 190)', 'split', 'pure'],
      ['royal-ultraviolet', 'Royal Ultraviolet', 'oklch(45% .195 292)', 'complementary', 'pure'],
      ['crimson-signal', 'Crimson Signal', 'oklch(47% .195 16)', 'split', 'pure']
    ]
  }).map(([k, rows]) => [k, Object.freeze(rows.map((r) => mkSc(...r)))])))
  const sampleImages = []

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
    mode: 'light', profile: 'balanced', scheme: 'cobalt-studio', seed: 'oklch(56% .175 257)', seedSource: 'profile',
    harmony: 'auto', vividness: 1, tint: 0.009,
    neutral: 'auto', contrast: 'balanced', surface: 'elevated', motion: 'balanced', textScale: 1,
    density: 'comfortable', radiusPreset: 'soft', fontPair: 'studio',
    warmth: 0, crispness: 0.5, energy: 0.55, comfort: 0.45, softness: 0.65,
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

  const resolveNeutralHue = (neutral, seedH, isMono, dark, warmth) => {
    if (neutral === 'pure' || isMono) return 0
    if (neutral === 'brand') return wrapHue(seedH)
    if (typeof warmth === 'number' && Number.isFinite(warmth)) {
      const autoH = snapNeutralHue(seedH)
      return warmth >= 0 ? lerpHue(autoH, dark ? 75 : 85, clamp(warmth, 0, 1)) : lerpHue(autoH, 258, clamp(-warmth, 0, 1))
    }
    if (neutral === 'warm') return dark ? 75 : 85
    if (neutral === 'cool') return 258
    return snapNeutralHue(seedH)
  }

  // Soft-knee hyperbolic chroma projection into a profile's guardrail manifold (elastic when Energy > profile default)
  const projectChroma = (rawC, vivid, dark, P, hard = false) => {
    if (rawC < 0.015 || vivid <= 0.001) return 0
    const scaled = Math.max(0.055, rawC) * vivid
    if (!P) return clamp(scaled, vivid < 1 ? 0.04 * vivid : 0.04, dark ? 0.185 : 0.22)
    const cMin = (dark ? P.cMinD : P.cMinL) * Math.min(1, vivid), baseMax = dark ? P.cMaxD : P.cMaxL
    const ratio = !hard && P.vividness > 0 ? vivid / P.vividness : 1
    const cMax = ratio > 1.02 ? clamp(baseMax * ratio, baseMax, dark ? 0.185 : 0.22) : baseMax
    const knee = cMax * 0.80
    if (scaled <= knee) return Math.max(cMin, scaled)
    return knee + (cMax - knee) * Math.tanh((scaled - knee) / Math.max(1e-4, cMax - knee))
  }

  // Solve accent lightness in-gamut: keeps yellow golden (dark ink) and ochre/blues/reds rich (white ink) while clearing APCA >= 75
  const solveAccent = (seed, dark, vivid, isMono, P, hard = false) => {
    if (isMono) return formatOklch(dark ? 0.86 : 0.22, 0, 0)
    const H = wrapHue(seed.H), targetC = projectChroma(seed.C, vivid, dark, P, hard)
    const isHighLum = H >= 68 && H <= 118
    const evalCand = (L) => {
      const C = clampChroma(L, targetC, H), col = formatOklch(L, C, H)
      return { L, C, col, lc: contrastInfo(bestOn(col, 84, H), col).absLc }
    }
    const tryRange = (start, step, n) => {
      let best = null
      for (let i = 0; i < n; i++) {
        const c = evalCand(clamp(start + i * step, 0.30, 0.88))
        if (!best || (c.lc >= 75 && (best.lc < 75 || c.C > best.C)) || (best.lc < 75 && c.lc > best.lc)) best = c
        if (c.lc >= 75 && c.C >= targetC * 0.92) break
      }
      return best
    }
    if (isHighLum) {
      const bright = tryRange(dark ? 0.80 : 0.82, 0.015, 5)
      if (bright && bright.lc >= 68) return bright.col
    }
    if (dark) {
      const rich = tryRange(0.54, -0.025, 6), pastel = tryRange(0.76, 0.02, 5)
      if (rich && rich.lc >= 75 && (!pastel || rich.C >= pastel.C * 0.9)) return rich.col
      if (pastel && pastel.lc >= 75) return pastel.col
      return (rich && (!pastel || rich.lc >= pastel.lc) ? rich : pastel).col
    }
    return tryRange(0.54, -0.025, 8).col
  }

  const projectToProfile = (seedInput, profileId = 'balanced', mode = 'light', opts = {}) => {
    const P = PROFILES[profileId] || PROFILES.balanced
    const seed = parseOklch(seedInput) || { L: 0.56, C: 0.175, H: 257 }
    const dark = isDarkMode(mode, 1)
    const vivid = opts.vividness != null ? clamp(+opts.vividness, 0, 2) : P.vividness
    return solveAccent(seed, dark, vivid, seed.C < 0.015, P, opts.hard !== false)
  }

  // Continuous contrast targets from crispness [0..1], anchored exactly at soft(0.15) / balanced(0.5) / high(1.0) with dark anti-halation ramp
  const contrastFromCrisp = (t, contrastKey) => {
    if (t == null || !Number.isFinite(t)) return CONTRASTS[contrastKey] || CONTRASTS.balanced
    const c = clamp(t, 0, 1)
    return {
      bodyL: Math.round(lerp3(82, 98, 105, c)),
      bodyD: Math.round(c < 0.85 ? lerp(80, 91, clamp((c - 0.15) / 0.70, 0, 1)) : lerp(91, 98, (c - 0.85) / 0.15)),
      dim: Math.round(lerp3(64, 72, 84, c)),
      lineL: Math.round(lerp3(12, 14, 26, c)),
      lineD: Math.round(lerp3(15, 18, 30, c)),
      strongL: Math.round(lerp3(20, 24, 42, c)),
      strongD: Math.round(lerp3(24, 28, 44, c)),
      lightBg: +lerp3(0.962, 0.976, 0.995, c).toFixed(4),
      darkBg: +lerp3(0.215, 0.155, 0.125, c).toFixed(4)
    }
  }
  const radiusFromSoft = (t) => {
    const s = clamp(t, 0, 1)
    return s <= 0.35 ? lerp(0, 0.72, s / 0.35) : s <= 0.65 ? lerp(0.72, 1, (s - 0.35) / 0.30) : lerp(1, 1.45, (s - 0.65) / 0.35)
  }
  const ergoFromComfort = (t, densityKey) => {
    if (t == null || !Number.isFinite(t)) return { df: DENSITY_FACTORS[densityKey] || 1, ...(DENSITY_ERGO[densityKey] || DENSITY_ERGO.comfortable) }
    const c = clamp(t, 0, 1), step16 = (n) => Math.round(n * 16) / 16
    return {
      df: lerp3(0.85, 1, 1.18, c, 0.05, 0.45, 0.95),
      hitMin: Math.round(lerp3(28, 34, 44, c, 0.05, 0.45, 0.95)),
      lead: +lerp3(1.42, 1.55, 1.65, c, 0.05, 0.45, 0.95).toFixed(2),
      leadTight: +lerp3(1.16, 1.22, 1.28, c, 0.05, 0.45, 0.95).toFixed(2),
      measure: Math.round(lerp3(72, 64, 60, c, 0.05, 0.45, 0.95)),
      cell: step16(lerp3(3.75, 4.5, 5.25, c, 0.05, 0.45, 0.95)),
      wrap: Math.round(lerp3(80, 72, 64, c, 0.05, 0.45, 0.95))
    }
  }

  // Solve status token on s1 for APCA >= minLc, keeping gamut lock
  const solveOnSurface = (s1, baseL, baseC, H, dark, minLc = 62) => {
    let L = baseL
    for (let i = 0; i < 12; i++) {
      const col = formatGamutOklch(L, baseC, H)
      if (contrastInfo(col, s1).absLc >= minLc) return col
      L = clamp(L + (dark ? 0.025 : -0.025), 0.28, 0.91)
    }
    return formatGamutOklch(L, baseC, H)
  }

  // Solve CVD-resilient good (blue-teal 172°) + bad (crimson 22°) with guaranteed deuteranopia separation >= 0.085
  const solveStatusPair = (s1, dark, vivid) => {
    const cScale = dark ? 0.85 : 1
    let good = solveOnSurface(s1, dark ? 0.81 : 0.54, clamp(0.145 * vivid * cScale, 0.075, 0.17), 172, dark, dark ? 64 : 60)
    let bad = solveOnSurface(s1, dark ? 0.69 : 0.50, clamp(0.175 * vivid * cScale, 0.09, 0.20), 22, dark, dark ? 60 : 66)
    if (cvdDeltaE(good, bad, 'deutan') < 0.085) {
      const gp = parseOklch(good), bp = parseOklch(bad)
      if (dark) {
        good = formatGamutOklch(clamp(Math.max(gp.L, bp.L + 0.11), 0.72, 0.90), gp.C, 178)
        bad = solveOnSurface(s1, clamp(bp.L - 0.03, 0.58, 0.74), bp.C, 20, true, 58)
      } else {
        good = solveOnSurface(s1, clamp(gp.L + 0.05, 0.48, 0.64), gp.C, 178, false, 56)
        bad = solveOnSurface(s1, clamp(bp.L - 0.06, 0.38, 0.50), bp.C, 20, false, 70)
      }
    }
    return [good, bad]
  }

  const deriveTheme = (opts = {}) => {
    const base = initVals(defs)
    const profile = PROFILES[opts.profile] ? opts.profile : 'balanced'
    const P = PROFILES[profile]
    const rawSeedStr = opts.seed || opts.toneAccent || base.toneAccent
    const seed = parseOklch(rawSeedStr) || { L: 0.56, C: 0.175, H: 257 }
    const isMono = seed.C < 0.015
    const mode = opts.mode === 'dark' ? 'dark' : opts.mode === 'auto' ? 'auto' : 'light', dark = isDarkMode(mode, 1)
    const harmony = HARMONIES.includes(opts.harmony) ? opts.harmony : 'auto'
    const neutral = NEUTRALS.includes(opts.neutral) ? opts.neutral : P.neutral
    const contrast = CONTRASTS[opts.contrast] ? opts.contrast : P.contrast
    const surface = SURFACES[opts.surface] ? opts.surface : P.surface
    const motion = MOTIONS[opts.motion] ? opts.motion : P.motion
    const density = DENSITY_FACTORS[opts.density] ? opts.density : P.density
    const radiusPreset = RADIUS_FACTORS[opts.radiusPreset] != null ? opts.radiusPreset : P.radiusPreset
    const fontPair = FONT_PAIRS[opts.fontPair] ? opts.fontPair : P.fontPair
    const warmth = opts.warmth != null ? clamp(+opts.warmth, -1, 1) : (opts.neutral === 'warm' ? 0.85 : opts.neutral === 'cool' ? -0.85 : opts.neutral === 'auto' || opts.neutral === 'pure' ? 0 : P.warmth)
    const crispness = opts.crispness != null ? clamp(+opts.crispness, 0, 1) : (opts.contrast === 'soft' ? 0.15 : opts.contrast === 'high' ? 1 : opts.contrast === 'balanced' ? 0.5 : P.crispness)
    const energy = opts.energy != null ? clamp(+opts.energy, 0, 1) : (opts.vividness != null ? clamp((+opts.vividness - 0.48) / 0.87, 0, 1) : P.energy)
    const comfort = opts.comfort != null ? clamp(+opts.comfort, 0, 1) : (opts.density === 'compact' ? 0.05 : opts.density === 'spacious' ? 0.95 : opts.density === 'comfortable' ? 0.45 : P.comfort)
    const softness = opts.softness != null ? clamp(+opts.softness, 0, 1) : (opts.radiusPreset === 'sharp' ? 0 : opts.radiusPreset === 'refined' ? 0.35 : opts.radiusPreset === 'soft' ? 0.65 : opts.radiusPreset === 'pill' ? 0.95 : P.softness)
    const textScale = clamp(opts.textScale != null ? +opts.textScale : P.textScale, 0.5, 2)
    const vivid = clamp(opts.vividness != null ? +opts.vividness : P.vividness, 0, 2)
    const clarityClamp = 1 - sstep(0.78, 1, crispness)
    const autoTint = warmth >= 0 ? lerp(0.008, 0.015, warmth) : lerp(0.008, 0.011, -warmth)
    const rawTint = opts.tint != null ? +opts.tint : (opts.warmth != null ? autoTint * clarityClamp : P.tint)
    const tint = (neutral === 'pure' || isMono) ? 0 : clamp(rawTint, 0, 0.025)
    const step16 = (n) => Math.round(n * 16) / 16
    const useContComfort = opts.comfort != null
    const useContSoft = opts.softness != null
    const ergo = useContComfort ? ergoFromComfort(comfort, density) : { df: DENSITY_FACTORS[density], ...DENSITY_ERGO[density] }
    const rf = useContSoft ? radiusFromSoft(softness) : RADIUS_FACTORS[radiusPreset]
    const C = opts.crispness != null ? contrastFromCrisp(crispness, contrast) : CONTRASTS[contrast]
    const nH = resolveNeutralHue(neutral, seed.H, isMono, dark, opts.warmth != null ? warmth : undefined)
    const bgL = dark ? C.darkBg : C.lightBg
    const bodyLc = (dark ? C.bodyD : C.bodyL) + (dark && density === 'compact' && contrast === 'balanced' ? 4 : 0)
    const toneBg = formatGamutOklch(bgL, tint, nH)
    const toneInk = bestOn(toneBg, bodyLc, nH)
    const paperStep = opts.warmth != null ? lerp(0.016, -0.022, clamp((warmth + 0.3) / 1.3, 0, 1)) : (profile === 'editorial' || profile === 'calm' ? -0.022 : 0.016)
    const s1L = dark ? clamp(bgL + 0.036, 0.14, 0.30) : clamp(bgL + paperStep, 0.92, 0.996)
    const s1 = formatGamutOklch(s1L, tint * 0.8, nH)
    const toneAccent = solveAccent(seed, dark, vivid, isMono, P)
    const [toneGood, toneBad] = solveStatusPair(s1, dark, vivid)
    const scheme = opts.scheme != null ? String(opts.scheme) : (opts.seed ? '' : (PROFILE_SCHEMES[profile]?.[0]?.id || ''))
    const seedSource = opts.seedSource || (opts.seed ? 'custom' : 'profile')

    const out = {
      ...base, mode, profile, scheme, seed: formatOklch(seed.L, seed.C, seed.H), seedSource,
      harmony, neutral, contrast, surface, motion,
      textScale: +textScale.toFixed(2), vividness: +vivid.toFixed(2), tint: +tint.toFixed(4),
      density, radiusPreset, fontPair,
      warmth: +warmth.toFixed(2), crispness: +crispness.toFixed(2), energy: +energy.toFixed(2), comfort: +comfort.toFixed(2), softness: +softness.toFixed(2),
      secondaryHue: opts.secondaryHue != null ? wrapHue(opts.secondaryHue) : null,
      tertiaryHue: opts.tertiaryHue != null ? wrapHue(opts.tertiaryHue) : null,
      toneBg, toneInk, toneAccent, toneGood, toneBad,
      sizeCell: ergo.cell, sizeWrap: ergo.wrap,
      line1: (contrast === 'high' || crispness >= 0.82) ? 2 : 1
    }
    ;[0.25, 0.5, 0.75, 1, 1.5, 2].forEach((n, i) => { out[`space${i + 1}`] = step16(n * ergo.df) })
    ;[0.5, 0.875, 1.25].forEach((n, i) => { out[`radius${i + 1}`] = step16(n * rf) })
    if (opts.overrides && typeof opts.overrides === 'object') Object.assign(out, opts.overrides)
    return out
  }

  // Cache color/APCA derivations (8-entry LRU so dual light+dark export/auto-mode never thrash)
  const colorCache = new Map()
  const deriveSemanticVars = (vals) => {
    const v = vals || {}
    const bgParsed = parseOklch(v.toneBg) || { L: 0.976, C: 0.008, H: 250 }
    const dark = isDarkMode(v.mode, bgParsed.L)
    const pins = Array.isArray(v.pinned) ? v.pinned : []
    const profile = PROFILES[v.profile] ? v.profile : 'balanced'
    const neutral = NEUTRALS.includes(v.neutral) ? v.neutral : 'auto'
    const contrast = !pins.includes('contrast') && mqReal('(prefers-contrast: more)') ? 'high' : (CONTRASTS[v.contrast] ? v.contrast : 'balanced')
    const surface = !pins.includes('surface') && mqReal('(prefers-reduced-transparency: reduce)') && v.surface === 'frosted' ? 'elevated' : (SURFACES[v.surface] ? v.surface : 'elevated')
    const tint = neutral === 'pure' ? 0 : clamp(v.tint != null ? +v.tint : bgParsed.C, 0, 0.028)
    const vivid = clamp(v.vividness != null ? +v.vividness : 1, 0.35, 1.45)
    const harmony = HARMONIES.includes(v.harmony) ? v.harmony : 'auto'
    const crisp = !pins.includes('contrast') && mqReal('(prefers-contrast: more)') ? 1 : (typeof v.crispness === 'number' ? clamp(v.crispness, 0, 1) : null)
    const energy = typeof v.energy === 'number' ? clamp(v.energy, 0, 1) : null
    const cKey = `${dark ? 1 : 0}|${v.toneBg}|${v.toneInk}|${v.toneAccent}|${v.toneGood}|${v.toneBad}|${tint}|${vivid}|${harmony}|${neutral}|${contrast}|${crisp}|${energy}|${profile}|${v.secondaryHue}|${v.tertiaryHue}`
    let colorVars = colorCache.get(cKey)
    if (!colorVars) {
      const inkParsed = parseOklch(v.toneInk) || { L: 0.205, C: 0.025, H: 255 }
      const accParsed = parseOklch(v.toneAccent) || { L: 0.56, C: 0.175, H: 257 }
      const goodParsed = parseOklch(v.toneGood) || { L: 0.54, C: 0.145, H: 172 }
      const badParsed = parseOklch(v.toneBad) || { L: 0.50, C: 0.175, H: 22 }
      const isMono = accParsed.C < 0.015, h = accParsed.H
      const neutralH = neutral === 'pure' ? 0 : (bgParsed.C > 0.001 ? bgParsed.H : resolveNeutralHue(neutral, h, isMono, dark, v.warmth))
      const nh = Math.round(neutralH), C = contrastFromCrisp(crisp, contrast)
      const [secH, terH] = harmonyHues(h, harmony, v.secondaryHue, v.tertiaryHue)
      colorVars = { 'color-scheme': dark ? 'dark' : 'light' }

      const nCurve = dark ? DARK_NEUTRAL_L : LIGHT_NEUTRAL_L, nBias = bgParsed.L - (dark ? 0.145 : 0.974)
      const pCurve = dark ? DARK_BRAND_L : LIGHT_BRAND_L
      for (let i = 0; i < 12; i++) {
        const nl = clamp(nCurve[i] + (i < 5 ? nBias * (1 - i * 0.16) : 0), 0.08, 0.996)
        const nc = i === 0 || i === 11 ? tint * 0.55 : tint * (0.85 + Math.sin((i / 11) * Math.PI) * 0.55)
        colorVars[`--neutral-${i + 1}`] = formatGamutOklch(nl, nc, neutralH)
        colorVars[`--primary-${i + 1}`] = formatGamutOklch(pCurve[i], isMono ? 0 : clamp(accParsed.C * (0.22 + 0.88 * Math.sin(((i + 0.6) / 12.6) * Math.PI)), 0.014, 0.24), h)
      }

      const bg = dark ? colorVars['--neutral-1'] : colorVars['--neutral-2']
      const s1 = dark ? colorVars['--neutral-2'] : colorVars['--neutral-1'], s2 = colorVars['--neutral-3'], s3 = colorVars['--neutral-4']
      const emitRole = (name, o, withSoftOn) => {
        const col = formatGamutOklch(o.L, o.C, o.H)
        const soft = formatGamutOklch(dark ? 0.24 : 0.945, isMono && name === 'accent' ? 0 : clamp(o.C * (dark ? 0.42 : 0.28), 0.014, 0.075), o.H)
        colorVars[`--${name}`] = col; colorVars[`--${name}-soft`] = soft; colorVars[`--${name}-on`] = bestOn(col, 84, o.H)
        if (withSoftOn) colorVars[`--${name}-soft-on`] = bestOn(soft, 72, o.H)
        return col
      }

      emitRole('accent', accParsed, true)
      const accentInk = isMono ? bestOn(s1, 86, neutralH) : solveOnSurface(s1, dark ? Math.max(0.72, accParsed.L) : Math.min(0.52, accParsed.L), accParsed.C, h, dark, 65)
      const secSpread = energy != null ? lerp(0.58, 0.88, energy) : 0.82
      const terSpread = energy != null ? lerp(0.42, 0.78, energy) : 0.72
      const secC = isMono ? 0 : clamp(accParsed.C * (harmony === 'mono' ? 0.52 : secSpread), 0.04, 0.16)
      const terC = isMono ? 0 : clamp(accParsed.C * (harmony === 'mono' ? 0.34 : terSpread), 0.035, 0.14)
      const secSolved = parseOklch(solveAccent({ L: dark ? 0.56 : 0.52, C: secC, H: secH }, dark, 1, isMono))
      const terSolved = parseOklch(solveAccent({ L: dark ? 0.56 : 0.54, C: terC, H: terH }, dark, 1, isMono))
      emitRole('secondary', secSolved || { L: 0.52, C: secC, H: secH }, false)
      emitRole('tertiary', terSolved || { L: 0.54, C: terC, H: terH }, false)
      emitRole('good', goodParsed, true)
      const warnCol = solveOnSurface(s1, dark ? 0.85 : 0.64, clamp(0.15 * vivid * (dark ? 0.85 : 1), 0.08, 0.18), 85, dark, 56)
      emitRole('warn', parseOklch(warnCol), true)
      emitRole('bad', badParsed, true)

      const inkDim = bestOn(s2, C.dim, neutralH)
      const lineP = parseOklch(bestOn(s1, dark ? C.lineD : C.lineL, neutralH))
      const lineStrP = parseOklch(bestOn(s1, dark ? C.strongD : C.strongL, neutralH))
      const lineCol = formatGamutOklch(lineP.L, tint * 1.15, neutralH)
      const lineStrCol = formatGamutOklch(lineStrP.L, tint * 1.35, neutralH)

      // CVD-resilient lightness-staggered categorical chart scale
      const chartHues = [isMono ? 245 : h, secH, 172, 85, 24, 320]
      const chartLs = dark ? [0.70, 0.82, 0.62, 0.88, 0.56, 0.76] : [0.50, 0.68, 0.43, 0.75, 0.56, 0.37]
      const chartC = clamp(0.135 * vivid * (dark ? 0.85 : 1), 0.075, 0.165)
      for (let i = 0; i < 6; i++) colorVars[`--chart-${i + 1}`] = formatGamutOklch(chartLs[i], chartC, chartHues[i])

      // APCA-calibrated code-syntax palette on s1 (harmonized with brand hue & CVD-distinct)
      const synC = clamp(0.14 * vivid * (dark ? 0.88 : 1), 0.08, 0.175), synMin = contrast === 'high' ? 75 : 62
      const synKwH = isMono ? 257 : h, synFnH = isMono ? 295 : (harmony === 'mono' ? wrapHue(h + 48) : secH)
      Object.assign(colorVars, {
        '--syn-cmt': inkDim,
        '--syn-kw': solveOnSurface(s1, dark ? 0.78 : 0.46, synC, synKwH, dark, synMin),
        '--syn-str': solveOnSurface(s1, dark ? 0.80 : 0.45, synC, 152, dark, synMin),
        '--syn-num': solveOnSurface(s1, dark ? 0.82 : 0.48, synC, 55, dark, synMin),
        '--syn-fn': solveOnSurface(s1, dark ? 0.80 : 0.47, synC, synFnH, dark, synMin),
        '--syn-op': solveOnSurface(s1, dark ? 0.77 : 0.47, synC, 345, dark, synMin)
      })

      Object.assign(colorVars, {
        '--bg': bg, '--surface-1': s1, '--surface-2': s2, '--surface-3': s3, '--panel': s1, '--panel-2': s2,
        '--ink': formatGamutOklch(inkParsed.L, inkParsed.C, inkParsed.H),
        '--ink-dim': inkDim, '--ink-muted': bestOn(s2, Math.max(66, C.dim - 6), neutralH), '--muted': inkDim,
        '--line': lineCol, '--line-strong': lineStrCol,
        '--accent-ink': accentInk,
        '--accent-hover': formatGamutOklch(clamp(accParsed.L + (dark ? 0.05 : -0.05), 0.2, 0.9), accParsed.C, h),
        '--accent-line': formatGamutOklch(dark ? 0.42 : 0.82, isMono ? 0 : clamp(accParsed.C * (dark ? 0.52 : 0.42), 0.025, 0.11), h)
      })
      Object.defineProperty(colorVars, '_nh', { value: nh, enumerable: false })
      if (colorCache.size >= 8) colorCache.delete(colorCache.keys().next().value)
      colorCache.set(cKey, colorVars)
    }

    const nh = colorVars._nh != null ? colorVars._nh : 255
    const noTrans = !pins.includes('surface') && mqReal('(prefers-reduced-transparency: reduce)')
    const clarityClamp = crisp != null ? 1 - sstep(0.78, 1, crisp) : (contrast === 'high' ? 0 : 1)
    const S = (!pins.includes('surface') && typeof v.softness === 'number')
      ? {
          shadowScale: +(clamp(lerp(0, 1.05, sstep(0.15, 0.72, v.softness)), 0, 1) * clarityClamp).toFixed(3),
          blur: (!noTrans && (crisp == null || crisp < 0.75) && v.softness > 0.85) ? Math.round(lerp(0, 14, (v.softness - 0.85) / 0.15)) : 0,
          alpha: (!noTrans && (crisp == null || crisp < 0.75) && v.softness > 0.85) ? +lerp(1, 0.84, (v.softness - 0.85) / 0.15).toFixed(3) : 1
        }
      : SURFACES[surface]
    const sc = S.shadowScale, shCol = (l, c, a) => `oklch(${l}% ${c} ${nh} / ${+(a * sc).toFixed(3)})`
    const rim = sc > 0 ? `, inset 0 1px 0 oklch(100% 0 0 / ${+(0.06 * sc).toFixed(3)})` : ''

    const font = FONT_PAIRS[v.fontPair] || FONT_PAIRS.studio
    const density = DENSITY_ERGO[v.density] ? v.density : 'comfortable'
    const ergo = typeof v.comfort === 'number' ? ergoFromComfort(v.comfort, density) : DENSITY_ERGO[density]
    const reducedMot = !pins.includes('motion') && mqReal('(prefers-reduced-motion: reduce)')
    const effMot = reducedMot ? 'still' : v.motion
    let mot = MOTIONS[effMot] || MOTIONS.balanced
    if (!reducedMot && !pins.includes('motion') && energy != null) {
      if (crisp != null && crisp >= 0.94) mot = MOTIONS.still
      else if (effMot !== 'still') {
        const sf = typeof v.softness === 'number' ? v.softness : 0.5, cr = crisp != null ? crisp : 0.5
        mot = {
          scale: +lerp3(1.5, 1, 0.65, energy, 0.22, 0.55, 0.72).toFixed(2),
          zeta: +clamp(1.16 - 0.85 * energy * sf - 0.15 * energy + 0.12 * cr, 0.68, 1.12).toFixed(2),
          ease: energy < 0.35 ? 'cubic-bezier(0.22, 1, 0.36, 1)' : 'cubic-bezier(0.2, 0, 0, 1)',
          emph: energy < 0.35 ? 'cubic-bezier(0.22, 1, 0.36, 1)' : 'cubic-bezier(0.16, 1, 0.3, 1)'
        }
      }
    }
    const motStill = mot.scale === 0
    const spatialEase = motStill ? 'linear' : springLinear(mot.zeta != null ? mot.zeta : 0.82)
    const exitEase = motStill ? 'linear' : 'cubic-bezier(0.32, 0, 0.2, 1)'
    const durFade = motStill ? (reducedMot ? '100ms' : '0ms') : Math.round(120 * mot.scale) + 'ms'
    const durExit = motStill ? '0ms' : Math.round(130 * mot.scale) + 'ms'
    const durStagger = motStill ? '0ms' : Math.round(24 * clamp(mot.scale, 0.5, 1.3)) + 'ms'
    const motDist = motStill ? '0px' : Math.round(8 * clamp(mot.scale, 0.5, 1.3)) + 'px'
    const enterScale = motStill ? '1' : String(+(1 - 0.04 * clamp(mot.scale, 0.5, 1.2)).toFixed(3))
    const pressScale = motStill ? '1' : '0.97'
    const ts = clamp(v.textScale != null ? +v.textScale : 1, 0.5, 2)
    const scTxt = (r) => ts === 1 ? `${r}rem` : `calc(${r}rem * var(--text-scale, 1))`
    const vars = { ...colorVars }
    for (let i = 1; i <= 6; i++) vars[`--sp-${i}`] = (v[`space${i}`] != null ? v[`space${i}`] : defs[i - 1].val) + 'rem'
    const cornerShape = v.radiusPreset === 'sharp' ? 'bevel' : v.radiusPreset === 'pill' ? 'squircle' : v.radiusPreset === 'soft' ? 'superellipse(1.25)' : 'round'
    return Object.assign(vars, {
      '--surface-alpha': String(S.alpha), '--surface-blur': S.blur + 'px',
      '--corner-shape': cornerShape,
      '--shadow-in': sc === 0 ? 'none' : dark
        ? `inset 0 1px 2px ${shCol(5, 0.01, 0.55)}, inset 0 0 0 1px oklch(100% 0 0 / ${+(0.04 * sc).toFixed(3)})`
        : `inset 0 1px 2px ${shCol(20, 0.02, 0.10)}, inset 0 0 0 1px ${shCol(20, 0.02, 0.05)}`,
      '--shadow-1': sc === 0 ? 'none' : dark
        ? `0 1px 2px ${shCol(4, 0.01, 0.50)}${rim}`
        : `0 1px 2px ${shCol(20, 0.02, 0.06)}, 0 1px 1px ${shCol(20, 0.02, 0.04)}`,
      '--shadow-2': sc === 0 ? 'none' : dark
        ? `0 8px 24px -4px ${shCol(3, 0.01, 0.62)}, 0 2px 6px ${shCol(3, 0.01, 0.4)}${rim}`
        : `0 8px 24px -6px ${shCol(20, 0.02, 0.11)}, 0 2px 6px -2px ${shCol(20, 0.02, 0.06)}`,
      '--shadow-3': sc === 0 ? 'none' : dark
        ? `0 20px 48px -10px ${shCol(2, 0.01, 0.75)}, 0 4px 12px ${shCol(2, 0.01, 0.5)}${rim}`
        : `0 20px 48px -12px ${shCol(20, 0.02, 0.16)}, 0 4px 12px -4px ${shCol(20, 0.02, 0.08)}`,
      '--r': (v.radius2 != null ? v.radius2 : 0.875) + 'rem',
      '--font-display': font.display, '--font-sans': font.sans, '--font-serif': font.serif, '--font-mono': font.mono,
      '--tracking-display': font.track, '--tracking-body': dark ? '0.008em' : '0em',
      '--text-scale': String(+ts.toFixed(2)),
      '--leading-body': String(+(ergo.lead + (dark ? 0.04 : 0)).toFixed(2)),
      '--leading-tight': String(ergo.leadTight),
      '--measure': (dark ? ergo.measure - 2 : ergo.measure) + 'ch',
      '--hit-min': ergo.hitMin + 'px',
      '--text-xs': scTxt(0.75), '--text-sm': scTxt(0.875), '--text-base': scTxt(0.96875),
      '--text-lg': scTxt(1.125), '--text-xl': scTxt(1.375), '--text-2xl': scTxt(1.875),
      '--text-3xl': 'clamp(2rem, 1.4rem + 2vw, 2.75rem)',
      '--motion-scale': String(mot.scale),
      '--dur-fast': mot.scale === 1 ? '120ms' : Math.round(120 * mot.scale) + 'ms',
      '--dur-base': mot.scale === 1 ? '180ms' : Math.round(180 * mot.scale) + 'ms',
      '--dur-slow': mot.scale === 1 ? '280ms' : Math.round(280 * mot.scale) + 'ms',
      '--dur-fade': durFade, '--dur-exit': durExit, '--dur-stagger': durStagger, '--motion-dist': motDist, '--enter-scale': enterScale, '--press-scale': pressScale,
      '--ease-spatial': spatialEase, '--ease-effects': mot.ease, '--ease-exit': exitEase,
      '--ease-standard': mot.ease, '--ease-emphasized': mot.emph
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
    const prof = PROFILES[ov.profile] ? ov.profile : 'balanced', P = PROFILES[prof]
    const list = (palette && palette.swatches && palette.swatches.length) ? palette.swatches : [{ oklch: 'oklch(56% 0.175 257)', H: 257 }]
    const primary = list[clamp(idx | 0, 0, list.length - 1)]
    const hueDist = (a, b) => { const d = Math.abs(wrapHue(a) - wrapHue(b)); return Math.min(d, 360 - d) }
    const distinct = list.filter((s, i) => i !== idx && s.C > 0.025 && hueDist(s.H, primary.H) >= 26)
    return preserveExtra(ov, deriveTheme({
      seed: primary.oklch, seedSource: 'image', scheme: '',
      mode: ov.mode || (palette && palette.suggestedMode) || 'light',
      profile: prof, harmony: ov.harmony || 'auto',
      neutral: ov.neutral || P.neutral, contrast: ov.contrast || P.contrast, surface: ov.surface || P.surface, motion: ov.motion || P.motion,
      textScale: ov.textScale != null ? ov.textScale : P.textScale,
      secondaryHue: distinct[0] ? distinct[0].H : null, tertiaryHue: distinct[1] ? distinct[1].H : null,
      vividness: ov.vividness != null ? ov.vividness : P.vividness, tint: ov.tint != null ? ov.tint : P.tint,
      density: ov.density || P.density, radiusPreset: ov.radiusPreset || P.radiusPreset, fontPair: ov.fontPair || P.fontPair,
      warmth: ov.warmth != null ? ov.warmth : P.warmth, crispness: ov.crispness != null ? ov.crispness : P.crispness,
      energy: ov.energy != null ? ov.energy : P.energy, comfort: ov.comfort != null ? ov.comfort : P.comfort, softness: ov.softness != null ? ov.softness : P.softness
    }))
  }

  // ---- CSS variable application & reconciliation ----
  const valsToVars = (vals, list = dmStyle.defs) => {
    const out = hasStd(list) ? deriveSemanticVars(vals) : {}
    for (const d of list) out[d.css] = '' + (vals && vals[d.key] != null ? vals[d.key] : defVal(d)) + (d.unit || '')
    if (!supportsOklch()) for (const k in out) out[k] = toCssColor(out[k])
    return out
  }

  const applyVars = (root, vars) => {
    const s = root && root.style
    if (!s || !vars) return vars
    const prev = root._dmStyleApplied || (root._dmStyleApplied = {})
    for (const k in vars) if (prev[k] !== vars[k]) s.setProperty(k, prev[k] = vars[k])
    for (const k in prev) if (!(k in vars)) { s.removeProperty(k); delete prev[k] }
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

  const IS_COLOR_VAL = /^(?:oklch\(|#[0-9a-f]{3,8}$|rgb|hsl)/i
  const COLOR_IN_STR = /(?:oklch\([^)]+\)|rgba?\([^)]+\)|hsla?\([^)]+\)|#[0-9a-f]{3,8}\b)/gi
  const pairDualColors = (a, b) => {
    const ca = a.match(COLOR_IN_STR), cb = b.match(COLOR_IN_STR)
    if (!ca || !cb || ca.length !== cb.length || a.replace(COLOR_IN_STR, '#') !== b.replace(COLOR_IN_STR, '#')) return null
    let i = 0
    return a.replace(COLOR_IN_STR, () => { const l = ca[i], d = cb[i++]; return l === d ? l : `light-dark(${l}, ${d})` })
  }
  const buildDualVars = (vals, list = dmStyle.defs) => {
    const lv = valsToVars(patchMeta(vals, { mode: 'light' }), list), dv = valsToVars(patchMeta(vals, { mode: 'dark' }), list)
    const rootVars = { 'color-scheme': 'light dark' }, darkOnly = {}
    for (const k of Object.keys(lv)) {
      if (k === 'color-scheme') continue
      const a = lv[k], b = dv[k], paired = a === b ? null : (IS_COLOR_VAL.test(a) && IS_COLOR_VAL.test(b) ? `light-dark(${a}, ${b})` : pairDualColors(a, b))
      if (a === b) rootVars[k] = a
      else if (paired) rootVars[k] = paired
      else { rootVars[k] = a; darkOnly[k] = b }
    }
    return { rootVars, darkOnly }
  }
  const empathyMediaCss = (sel) => [
    `\n@media (prefers-reduced-motion: reduce) {\n  ${sel} { --motion-scale: 0; --dur-fast: 0ms; --dur-base: 0ms; --dur-slow: 0ms; --dur-exit: 0ms; --dur-stagger: 0ms; --dur-fade: 100ms; --motion-dist: 0px; --enter-scale: 1; --press-scale: 1; --ease-spatial: linear; }\n}`,
    `\n@media (prefers-reduced-transparency: reduce) {\n  ${sel} { --surface-alpha: 1; --surface-blur: 0px; }\n}`,
    `\n@media (prefers-contrast: more) {\n  ${sel} { --ink: light-dark(oklch(12% 0.01 257), oklch(98% 0.005 257)); --ink-dim: light-dark(oklch(32% 0.015 257), oklch(90% 0.008 257)); --line: light-dark(oklch(55% 0.015 257), oklch(55% 0.015 257)); --line-strong: light-dark(oklch(38% 0.015 257), oklch(70% 0.015 257)); --line-1: 2px; }\n}`,
    `\n@media (pointer: coarse) {\n  ${sel} { --hit-min: max(var(--hit-min, 34px), 44px); }\n}`
  ].join('')

  const P3_ROLE_KEYS = ['--accent', '--secondary', '--tertiary', '--good', '--warn', '--bad']
  const buildP3MediaCss = (sel, vars) => {
    const out = []
    for (const k of P3_ROLE_KEYS) {
      const p = parseOklch(vars[k])
      if (!p || p.C < 0.02) continue
      const cP3 = clampChroma(p.L, p.C * 1.22, p.H, true)
      if (cP3 > p.C + 0.008) out.push(`    ${k}: ${formatOklch(p.L, cP3, p.H)};`)
    }
    return out.length ? `\n@media (color-gamut: p3) {\n  ${sel} {\n${out.join('\n')}\n  }\n}` : ''
  }
  const TRANSITION_PROPS = ['--bg', '--surface-1', '--surface-2', '--ink', '--line', '--accent', '--accent-on']
  const buildPropertyCss = (vars) => TRANSITION_PROPS.filter((k) => vars[k]).map((k) =>
    `@property ${k} {\n  syntax: '<color>';\n  inherits: true;\n  initial-value: ${vars[k]};\n}`
  ).join('\n')

  const motionCss = (sel = ':root') => {
    const df = 'var(--dur-fade, 120ms)', db = 'var(--dur-base, 180ms)', dx = 'var(--dur-exit, 130ms)'
    const ef = 'var(--ease-effects, ease-out)', sp = 'var(--ease-spatial, ease-out)', ex = 'var(--ease-exit, ease-out)'
    const d = 'var(--motion-dist, 8px)', sc = 'var(--enter-scale, 0.96)'
    return [
      `@layer motion {`,
      `  ${sel} { interpolate-size: allow-keywords; }`,
      `  dialog, [popover] { opacity: 0; translate: 0 ${d}; scale: ${sc}; transition: opacity ${df} ${ef}, translate ${db} ${sp}, scale ${db} ${sp}, overlay ${db} allow-discrete, display ${db} allow-discrete; }`,
      `  dialog[open], [popover]:popover-open { opacity: 1; translate: none; scale: 1; }`,
      `  dialog::backdrop { opacity: 0; transition: opacity ${df} ${ef}, overlay ${df} allow-discrete, display ${df} allow-discrete; }`,
      `  dialog[open]::backdrop { opacity: 1; }`,
      `  details::details-content { block-size: 0; opacity: 0; overflow-y: clip; transition: block-size ${db} ${sp}, opacity ${df} ${ef}, content-visibility ${db} allow-discrete; }`,
      `  details[open]::details-content { block-size: auto; opacity: 1; }`,
      `  [data-m-sh\\^hidden], [data-dm-anim] { transition: opacity ${df} ${ef}, translate ${db} ${sp}, display ${df} allow-discrete; }`,
      `  [data-m-sh\\^hidden][hidden], [data-dm-anim][hidden] { opacity: 0; translate: 0 calc(${d} * -0.5); }`,
      `  [data-dm-stagger] > * { transition-delay: calc(min(var(--i, 0), 8) * var(--dur-stagger, 24ms)); }`,
      `  [data-dm-vt] { view-transition-class: dm-vt; }`,
      `  @starting-style {`,
      `    dialog[open], [popover]:popover-open { opacity: 0; translate: 0 ${d}; scale: ${sc}; }`,
      `    dialog[open]::backdrop { opacity: 0; }`,
      `    [data-m-sh\\^hidden]:not([hidden]), [data-dm-anim]:not([hidden]) { opacity: 0; translate: 0 ${d}; }`,
      `  }`,
      `  ::view-transition-group(*), ::view-transition-group(*.dm-vt) { animation-duration: ${db}; animation-timing-function: ${sp}; }`,
      `  ::view-transition-old(*), ::view-transition-new(*) { animation-duration: ${df}; animation-timing-function: ${ef}; }`,
      `  @keyframes dm-vt-out-l { to { opacity: 0; translate: calc(${d} * -2) 0; } }`,
      `  @keyframes dm-vt-in-r { from { opacity: 0; translate: calc(${d} * 2) 0; } }`,
      `  @keyframes dm-vt-out-r { to { opacity: 0; translate: calc(${d} * 2) 0; } }`,
      `  @keyframes dm-vt-in-l { from { opacity: 0; translate: calc(${d} * -2) 0; } }`,
      `  @keyframes dm-vt-in-sc { from { opacity: 0; scale: ${sc}; } }`,
      `  :active-view-transition-type(slide)::view-transition-old(root) { animation-name: dm-vt-out-l; animation-duration: ${dx}; animation-timing-function: ${ex}; }`,
      `  :active-view-transition-type(slide)::view-transition-new(root) { animation-name: dm-vt-in-r; animation-timing-function: ${sp}; }`,
      `  :active-view-transition-type(slide-back)::view-transition-old(root) { animation-name: dm-vt-out-r; animation-duration: ${dx}; animation-timing-function: ${ex}; }`,
      `  :active-view-transition-type(slide-back)::view-transition-new(root) { animation-name: dm-vt-in-l; animation-timing-function: ${sp}; }`,
      `  :active-view-transition-type(scale)::view-transition-new(root) { animation-name: dm-vt-in-sc; animation-timing-function: ${sp}; }`,
      `  @media (prefers-reduced-motion: no-preference) {`,
      `    @supports (animation-timeline: view()) {`,
      `      @keyframes dm-reveal { from { opacity: 0; translate: 0 ${d}; } to { opacity: 1; translate: none; } }`,
      `      [data-m-reveal] { animation: dm-reveal linear both; animation-timeline: view(); animation-range: entry 0% cover 22%; }`,
      `    }`,
      `  }`,
      `}`
    ].join('\n')
  }

  const exportCss = (vals, list = dmStyle.defs, opts) => {
    const scopeSel = opts && opts.scope ? String(opts.scope).trim() : '', sel = scopeSel ? ':scope' : ':root'
    const layerName = opts && opts.layer ? String(opts.layer).trim() : ''
    const indent = (css) => css.split('\n').map((l) => '  ' + l).join('\n')
    const wrap = (css) => {
      let out = scopeSel ? `@scope (${scopeSel}) {\n${indent(css)}\n}` : css
      if (layerName) out = `@layer ${layerName} {\n${indent(out)}\n}`
      return out
    }
    const motTail = opts && opts.motion ? '\n' + motionCss(scopeSel || ':root') : ''
    const trail = opts && opts.recipe && hasStd(list) ? `\n/* dm-style:${JSON.stringify(extractRecipe(vals))} */` : ''
    if (opts && opts.dual && hasStd(list)) {
      const { rootVars, darkOnly } = buildDualVars(vals, list)
      const rootLines = Object.keys(rootVars).map((k) => `  ${k}: ${rootVars[k]};`)
      const darkLines = Object.keys(darkOnly).map((k) => `    ${k}: ${darkOnly[k]};`)
      const p3Css = opts.p3 ? buildP3MediaCss(sel, valsToVars(vals, list)) : ''
      const propHead = opts.transitions ? buildPropertyCss(valsToVars(patchMeta(vals, { mode: 'light' }), list)) + '\n' : ''
      const body = `${sel} {\n${rootLines.join('\n')}\n}`
        + (darkLines.length ? `\n@media (prefers-color-scheme: dark) {\n  ${sel} {\n${darkLines.join('\n')}\n  }\n}` : '')
        + p3Css
        + (opts.empathy !== false ? empathyMediaCss(sel) : '')
      return propHead + wrap(body) + motTail + trail
    }
    const vars = valsToVars(vals, list)
    const p3Css = opts && opts.p3 ? buildP3MediaCss(sel, vars) : ''
    const propHead = opts && opts.transitions ? buildPropertyCss(vars) + '\n' : ''
    return propHead + wrap(`${sel} {\n` + Object.keys(vars).map((k) => `  ${k}: ${vars[k]};`).join('\n') + '\n}' + p3Css) + motTail + trail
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
    const next = { ...(prev || {}) }, rawStr = String(txt || '')
    try {
      const obj = JSON.parse(rawStr)
      if (obj && typeof obj === 'object') {
        if (obj.dna && typeof obj.dna === 'object' && hasStd(list)) return applyPreset(next, obj)
        for (const d of list) if (obj[d.key] != null) applyImported(next, d, obj[d.key])
        for (const mk of Object.keys(metaDefaults)) if (obj[mk] != null) next[mk] = obj[mk]
        if (Array.isArray(obj.pinned)) next.pinned = obj.pinned.filter((k) => typeof k === 'string')
        return next
      }
    } catch (_) {}
    const rMatch = rawStr.match(/\/\*\s*dm-style:(\{[\s\S]*?\})\s*\*\//)
    if (rMatch && hasStd(list)) {
      try { const rec = JSON.parse(rMatch[1]); if (rec && (rec.dna || rec.profile)) return applyPreset(next, rec) } catch (_) {}
    }
    const css = byCss(list)
    for (const m of rawStr.matchAll(/(--[\w-]+|color-scheme)\s*:\s*([^;}{]+)\s*;?/g)) {
      if (m[1] === 'color-scheme') { const cs = m[2].trim(); if (cs === 'dark' || cs === 'light') next.mode = cs }
      else applyImported(next, css[m[1]], m[2])
    }
    return next
  }

  const copy = (vals, list = dmStyle.defs, opts) => {
    const css = exportCss(vals, list, opts), writeText = navigator.clipboard && navigator.clipboard.writeText
    if (typeof writeText === 'function') try { const p = writeText.call(navigator.clipboard, css); if (p && p.catch) p.catch(() => {}) } catch (_) {}
    return css
  }

  const promptImport = (prev, list = dmStyle.defs, promptFn = globalThis.prompt) => {
    const txt = promptFn ? promptFn('Paste JSON or :root { --vars }', '') : ''
    return txt ? importVals(prev, txt, list) : prev
  }

  // ---- Interactive state mutations: dirty-axis scoping, coupled levers, guarded schemes & saved presets ----
  const COLOR_META = new Set(['mode', 'profile', 'scheme', 'seed', 'harmony', 'vividness', 'tint', 'neutral', 'contrast', 'toneAccent', 'secondaryHue', 'tertiaryHue', 'warmth', 'crispness', 'energy'])
  const SPACE_KEYS = ['space1', 'space2', 'space3', 'space4', 'space5', 'space6', 'sizeCell', 'sizeWrap']
  const RADIUS_KEYS = ['radius1', 'radius2', 'radius3']
  const COLOR_KEYS = ['toneBg', 'toneInk', 'toneAccent', 'toneGood', 'toneBad', 'line1']
  const LEVER_KEYS = ['warmth', 'crispness', 'energy', 'comfort', 'softness']

  const expandPatch = (prev, rawPatch) => {
    const patch = { ...(rawPatch || {}) }
    const pins = Array.isArray(prev.pinned) ? prev.pinned : []
    if ('toneAccent' in patch && !('seed' in patch)) {
      patch.seed = patch.toneAccent
      if (!('seedSource' in patch)) patch.seedSource = 'custom'
      if (!('scheme' in patch)) patch.scheme = ''
    } else if ('seed' in patch && !('seedSource' in patch)) {
      patch.seedSource = 'custom'
      if (!('scheme' in patch)) patch.scheme = ''
    }
    if ('warmth' in patch) {
      const w = clamp(+patch.warmth, -1, 1)
      patch.warmth = +w.toFixed(2)
      if (!('neutral' in patch) && !pins.includes('neutral')) patch.neutral = w <= -0.35 ? 'cool' : w >= 0.35 ? 'warm' : 'auto'
      const cr = 'crispness' in patch ? +patch.crispness : (typeof prev.crispness === 'number' ? prev.crispness : 0.5)
      const cc = 1 - sstep(0.78, 1, cr)
      if (!('tint' in patch)) patch.tint = +((w >= 0 ? lerp(0.008, 0.015, w) : lerp(0.008, 0.011, -w)) * cc).toFixed(4)
    } else if ('neutral' in patch && !('warmth' in patch)) {
      if (patch.neutral === 'warm') patch.warmth = 0.85
      else if (patch.neutral === 'cool') patch.warmth = -0.85
      else if (patch.neutral === 'auto' || patch.neutral === 'pure') patch.warmth = 0
    }
    if ('crispness' in patch) {
      const c = clamp(+patch.crispness, 0, 1)
      patch.crispness = +c.toFixed(2)
      if (!('contrast' in patch) && !pins.includes('contrast')) patch.contrast = c < 0.28 ? 'soft' : c >= 0.82 ? 'high' : 'balanced'
    } else if ('contrast' in patch && !('crispness' in patch)) {
      patch.crispness = patch.contrast === 'soft' ? 0.15 : patch.contrast === 'high' ? 1 : 0.5
    }
    if ('energy' in patch) {
      const e = clamp(+patch.energy, 0, 1)
      patch.energy = +e.toFixed(2)
      if (!('vividness' in patch)) patch.vividness = +lerp(0.48, 1.35, e).toFixed(2)
      if (!('motion' in patch) && !pins.includes('motion')) patch.motion = e < 0.32 ? 'serene' : e > 0.72 ? 'snappy' : 'balanced'
    } else if ('vividness' in patch && !('energy' in patch)) {
      patch.energy = +clamp((+patch.vividness - 0.48) / 0.87, 0, 1).toFixed(2)
    }
    if ('comfort' in patch) {
      const k = clamp(+patch.comfort, 0, 1)
      patch.comfort = +k.toFixed(2)
      if (!('density' in patch)) patch.density = k < 0.30 ? 'compact' : k > 0.70 ? 'spacious' : 'comfortable'
      if (!('textScale' in patch) && !pins.includes('textScale')) patch.textScale = +lerp(0.92, 1.12, k).toFixed(2)
    } else if ('density' in patch && !('comfort' in patch)) {
      patch.comfort = patch.density === 'compact' ? 0.05 : patch.density === 'spacious' ? 0.95 : 0.45
    }
    if ('softness' in patch) {
      const s = clamp(+patch.softness, 0, 1)
      patch.softness = +s.toFixed(2)
      if (!('radiusPreset' in patch)) patch.radiusPreset = s < 0.15 ? 'sharp' : s < 0.50 ? 'refined' : s < 0.82 ? 'soft' : 'pill'
      if (!('surface' in patch) && !pins.includes('surface')) patch.surface = s < 0.20 ? 'flat' : s < 0.50 ? 'layered' : s <= 0.85 ? 'elevated' : 'frosted'
    } else if ('radiusPreset' in patch && !('softness' in patch)) {
      patch.softness = patch.radiusPreset === 'sharp' ? 0 : patch.radiusPreset === 'refined' ? 0.35 : patch.radiusPreset === 'soft' ? 0.65 : 0.95
    }
    return patch
  }

  const deriveFrom = (cur) => deriveTheme({
    seed: cur.seed || cur.toneAccent, seedSource: cur.seedSource, scheme: cur.scheme,
    mode: cur.mode, profile: cur.profile, harmony: cur.harmony,
    neutral: cur.neutral, contrast: cur.contrast, surface: cur.surface, motion: cur.motion,
    textScale: cur.textScale, vividness: cur.vividness, tint: cur.tint,
    density: cur.density, radiusPreset: cur.radiusPreset, fontPair: cur.fontPair,
    warmth: cur.warmth, crispness: cur.crispness, energy: cur.energy, comfort: cur.comfort, softness: cur.softness,
    secondaryHue: cur.secondaryHue, tertiaryHue: cur.tertiaryHue
  })

  const patchMeta = (vals, rawPatch = {}) => {
    const prev = { ...initVals(defs), ...(vals || {}) }
    const patch = expandPatch(prev, rawPatch), pKeys = Object.keys(patch)
    const cur = { ...prev, ...patch }
    const pins = Array.isArray(cur.pinned) ? cur.pinned : []
    const dirtyColor = pKeys.some((k) => COLOR_META.has(k))
    const dirtySpace = 'density' in patch || 'comfort' in patch || 'profile' in patch
    const dirtyRadius = 'radiusPreset' in patch || 'softness' in patch || 'profile' in patch
    if (!dirtyColor && !dirtySpace && !dirtyRadius) return cur

    const derived = deriveFrom(cur)
    const out = preserveExtra(cur, { ...cur, seed: derived.seed })
    const copyKeys = (keys, forcePolarity) => {
      for (const k of keys) {
        if (pins.includes(k) && !(forcePolarity && (k === 'toneBg' || k === 'toneInk'))) continue
        out[k] = derived[k]
      }
    }
    if (dirtyColor) copyKeys(COLOR_KEYS, 'mode' in patch && patch.mode !== prev.mode)
    if (dirtySpace) copyKeys(SPACE_KEYS, false)
    if (dirtyRadius) copyKeys(RADIUS_KEYS, false)
    if (pins.length) out.pinned = [...pins]
    return out
  }

  const setToken = (vals, key, val) => {
    const cur = { ...initVals(defs), ...(vals || {}), [key]: val }
    const pins = Array.isArray(cur.pinned) ? cur.pinned.filter((k) => k !== key) : []
    pins.push(key)
    cur.pinned = pins
    return cur
  }

  const unpinToken = (vals, key) => {
    const cur = { ...initVals(defs), ...(vals || {}) }
    const pins = Array.isArray(cur.pinned) ? cur.pinned.filter((k) => k !== key) : []
    const next = { ...cur, pinned: pins }
    const P = PROFILES[cur.profile] || PROFILES.balanced
    if (key in P && ['neutral', 'contrast', 'surface', 'motion', 'textScale'].includes(key)) {
      next[key] = P[key]
      const res = patchMeta(next, { [key]: P[key] })
      if (!pins.length) delete res.pinned
      return res
    }
    const derived = deriveFrom(cur)
    if (key in derived) next[key] = derived[key]
    if (!pins.length) delete next.pinned
    return next
  }

  const applyProfile = (vals, profileId, opts = {}) => {
    const P = PROFILES[profileId]
    if (!P) return vals || initVals(defs)
    const cur = { ...initVals(defs), ...(vals || {}) }
    const pins = opts.keepPins && Array.isArray(cur.pinned) ? cur.pinned : []
    const patch = { profile: profileId }
    for (const k of ['density', 'radiusPreset', 'fontPair', 'surface', 'motion', 'neutral', 'contrast', 'textScale', 'vividness', 'tint', ...LEVER_KEYS]) {
      if (!pins.includes(k)) patch[k] = P[k]
    }
    const sig = PROFILE_SCHEMES[profileId]?.[0]
    if (sig && (opts.useSignature || !cur.seedSource || cur.seedSource === 'profile')) {
      patch.scheme = sig.id; patch.seed = sig.seed; patch.seedSource = 'profile'
      patch.harmony = sig.harmony; if (!pins.includes('neutral')) patch.neutral = sig.neutral
      patch.secondaryHue = null; patch.tertiaryHue = null
    } else {
      patch.scheme = ''
    }
    const next = patchMeta({ ...cur, pinned: pins }, patch)
    if (!pins.length) delete next.pinned
    return next
  }

  const applyScheme = (vals, schemeId) => {
    const cur = { ...initVals(defs), ...(vals || {}) }
    const prof = PROFILES[cur.profile] ? cur.profile : 'balanced'
    const list = PROFILE_SCHEMES[prof] || []
    let sc = list.find((s) => s.id === schemeId)
    if (!sc) { for (const k in PROFILE_SCHEMES) { const f = PROFILE_SCHEMES[k].find((s) => s.id === schemeId); if (f) { sc = f; break } } }
    if (!sc) return cur
    const P = PROFILES[prof]
    const neutral = P.neutrals.includes(sc.neutral) ? sc.neutral : P.neutral
    return patchMeta(cur, {
      scheme: sc.id, seed: sc.seed, seedSource: 'scheme',
      harmony: sc.harmony, neutral, secondaryHue: null, tertiaryHue: null
    })
  }

  const fitToProfile = (vals) => {
    const cur = { ...initVals(defs), ...(vals || {}) }
    const prof = PROFILES[cur.profile] ? cur.profile : 'balanced', P = PROFILES[prof]
    const next = applyProfile({ ...cur, seedSource: cur.seedSource || 'custom' }, prof, { keepPins: false })
    if (!P.harmonies.includes(next.harmony)) return patchMeta(next, { harmony: P.harmonies[1] || 'analogous' })
    return next
  }

  const DNA_KEYS = ['profile', 'scheme', 'mode', 'seed', 'seedSource', 'harmony', 'neutral', 'contrast', 'surface', 'motion', 'density', 'radiusPreset', 'fontPair', 'vividness', 'textScale', 'tint', ...LEVER_KEYS]
  const extractRecipe = (vals, appDefs = []) => {
    const v = { ...initVals(defs), ...(vals || {}) }, dna = {}
    for (const k of DNA_KEYS) dna[k] = k === 'seed' ? (v.seed || v.toneAccent) : v[k]
    if (v.secondaryHue != null) dna.secondaryHue = v.secondaryHue
    if (v.tertiaryHue != null) dna.tertiaryHue = v.tertiaryHue
    const out = { dna }
    const pins = Array.isArray(v.pinned) ? v.pinned : []
    if (pins.length) {
      const ov = {}
      for (const k of pins) if (v[k] !== undefined) ov[k] = v[k]
      if (Object.keys(ov).length) out.overrides = ov
    }
    if (Array.isArray(appDefs) && appDefs.length) {
      const app = {}
      for (const d of appDefs) if (v[d.key] !== undefined && v[d.key] !== defVal(d)) app[d.key] = v[d.key]
      if (Object.keys(app).length) out.app = app
    }
    return out
  }

  const applyPreset = (vals, preset, opts = {}) => {
    const cur = { ...initVals(defs), ...(vals || {}) }
    if (!preset || typeof preset !== 'object') return cur
    const dna = preset.dna && typeof preset.dna === 'object' ? preset.dna : preset
    const mode = opts.keepMode && cur.mode ? cur.mode : (dna.mode || cur.mode || 'light')
    const polarityFlip = dna.mode && mode !== dna.mode
    const rawOv = preset.overrides && typeof preset.overrides === 'object' ? { ...preset.overrides } : {}
    if (polarityFlip) { delete rawOv.toneBg; delete rawOv.toneInk }
    const derived = deriveTheme({ ...dna, mode, overrides: rawOv })
    const pinKeys = Object.keys(rawOv)
    if (pinKeys.length) derived.pinned = pinKeys
    else delete derived.pinned
    const out = preserveExtra(cur, derived)
    if (preset.app && typeof preset.app === 'object') Object.assign(out, preset.app)
    return out
  }

  const diffProfile = (vals) => {
    const v = { ...initVals(defs), ...(vals || {}) }
    const P = PROFILES[v.profile] || PROFILES.balanced
    const pinned = Array.isArray(v.pinned) ? v.pinned : []
    const axes = []
    for (const k of LEVER_KEYS) if (typeof v[k] === 'number' && Math.abs(v[k] - P[k]) > 0.04) axes.push(k)
    if (v.fontPair !== P.fontPair) axes.push('fontPair')
    if (v.neutral !== P.neutral && !axes.includes('warmth')) axes.push('neutral')
    if (v.surface !== P.surface && !axes.includes('softness')) axes.push('surface')
    if (v.motion !== P.motion && !axes.includes('energy')) axes.push('motion')
    return { count: pinned.length + axes.length, pinnedCount: pinned.length, axes, pinned }
  }

  const HUE_NAMES = [[15, 'Crimson'], [42, 'Terracotta'], [65, 'Amber'], [95, 'Gold'], [135, 'Olive'], [165, 'Sage'], [195, 'Teal'], [228, 'Cyan'], [265, 'Cobalt'], [295, 'Indigo'], [335, 'Plum'], [361, 'Rose']]
  const suggestPresetName = (vals, existing = []) => {
    const v = vals || initVals(defs), p = parseOklch(v.toneAccent || v.seed) || { C: 0.15, H: 257 }
    const dark = isDarkMode(v.mode, parseOklch(v.toneBg)?.L ?? 1)
    const colorWord = p.C < 0.015 ? (dark ? 'Graphite' : 'Ink') : (HUE_NAMES.find(([hi]) => p.H < hi)?.[1] || 'Crimson')
    const profWord = dark && (v.profile || 'balanced') === 'balanced' ? 'Dusk' : (PROFILES[v.profile]?.label || 'Studio').replace('High-', '')
    const base = `${colorWord} ${profWord}`
    const taken = new Set((existing || []).map((s) => String(s || '').trim().toLowerCase()))
    if (!taken.has(base.toLowerCase())) return base
    for (let i = 2; i < 99; i++) { const c = `${base} ${i}`; if (!taken.has(c.toLowerCase())) return c }
    return base
  }

  const leverLabel = (key, val) => {
    const v = +val
    if (key === 'warmth') return v <= -0.35 ? 'Cool' : v >= 0.35 ? 'Warm' : 'Auto'
    if (key === 'crispness') return v < 0.28 ? 'Soft' : v >= 0.82 ? 'Crisp' : 'Balanced'
    if (key === 'energy') return v < 0.32 ? 'Serene' : v > 0.72 ? 'Vibrant' : 'Balanced'
    if (key === 'comfort') return v < 0.30 ? 'Compact' : v > 0.70 ? 'Airy' : 'Comfy'
    return v < 0.15 ? 'Sharp' : v < 0.50 ? 'Refined' : v <= 0.85 ? 'Soft' : 'Glass'
  }

  // Live perceptual diagnostics (APCA floor, dark halation ceiling, accent Lc, Machado CVD status distance, ergonomics)
  let lastKey, lastMetrics
  const contrastMetrics = (vals) => {
    const v = vals || initVals(defs)
    const ink = v.toneInk || 'oklch(24% .025 255)', bg = v.toneBg || 'oklch(98% .008 250)', accStr = v.toneAccent || 'oklch(56% .175 257)'
    const good = v.toneGood || 'oklch(54% .145 172)', bad = v.toneBad || 'oklch(50% .175 22)'
    const key = `${ink}|${bg}|${accStr}|${good}|${bad}|${v.mode || ''}|${v.contrast || ''}|${v.profile || ''}|${v.density || ''}|${v.textScale || 1}|${v.crispness ?? ''}|${v.vividness ?? ''}|${v.harmony || ''}`
    if (key === lastKey) return lastMetrics
    const bgP = parseOklch(bg) || { L: 0.976, C: 0.008, H: 250 }, dark = isDarkMode(v.mode, bgP.L)
    const body = contrastInfo(ink, bg), acc = parseOklch(accStr)
    const btn = contrastInfo(bestOn(accStr, 84, acc ? acc.H : 257), accStr)
    const cvdDeutan = +cvdDeltaE(good, bad, 'deutan').toFixed(3)
    const cvdProtan = +cvdDeltaE(good, bad, 'protan').toFixed(3)
    const cvdTritan = +cvdDeltaE(good, bad, 'tritan').toFixed(3)
    const P = PROFILES[v.profile] || PROFILES.balanced
    const glareCap = v.contrast === 'high' || v.profile === 'clarity' ? 105 : (P.glareCap || 94)
    const glare = dark && v.contrast !== 'high' && v.profile !== 'clarity' && body.absLc > glareCap
    lastKey = key
    return lastMetrics = {
      body, btn, dark, glare, glareCap, cvdDeutan, cvdProtan, cvdTritan,
      textLevel: body.absLc >= 75 ? (glare ? 'warn' : 'good') : body.absLc >= 60 ? 'warn' : 'bad',
      accentLevel: btn.absLc >= 60 ? 'good' : btn.absLc >= 45 ? 'warn' : 'bad'
    }
  }

  let lastDiagM, lastDiag
  const diagnose = (vals) => {
    const m = contrastMetrics(vals)
    if (m === lastDiagM) return lastDiag
    const v = { ...initVals(defs), ...(vals || {}) }, issues = [], drift = []
    const P = PROFILES[v.profile] || PROFILES.balanced
    const bgP = parseOklch(v.toneBg) || { L: 0.976, C: 0.008, H: 250 }, nH = bgP.C > 0.001 ? bgP.H : 257
    const C = contrastFromCrisp(v.crispness, v.contrast)
    if (m.body.absLc < 75) {
      issues.push({ id: 'body-low', level: m.body.absLc < 60 ? 'bad' : 'warn', label: `Low text contrast (Lc ${m.body.absLc})`, detail: 'Adjust Primary text lightness for comfortable reading (target Lc >= 75).', fix: { toneInk: bestOn(v.toneBg, m.dark ? C.bodyD : C.bodyL, nH) } })
    } else if (m.glare) {
      const safeBg = formatGamutOklch(Math.max(bgP.L, 0.155), bgP.C, nH)
      issues.push({ id: 'dark-halation', level: 'warn', label: `Dark glare risk (Lc ${m.body.absLc})`, detail: `Very high light-on-dark contrast (> ${m.glareCap} Lc) can cause halation for astigmatic eyes.`, fix: { toneBg: safeBg, toneInk: bestOn(safeBg, Math.min(86, m.glareCap), nH) } })
    }
    if (m.btn.absLc < 60) {
      const acc = parseOklch(v.toneAccent) || { L: 0.56, C: 0.175, H: 257 }
      issues.push({ id: 'accent-low', level: m.btn.absLc < 45 ? 'bad' : 'warn', label: `Low accent contrast (Lc ${m.btn.absLc})`, detail: 'Nudge Accent lightness so button labels clear APCA Lc >= 60.', fix: { toneAccent: solveAccent(acc, m.dark, v.vividness || 1, acc.C < 0.015, P) } })
    }
    if (m.cvdDeutan < 0.08 || m.cvdProtan < 0.08 || m.cvdTritan < 0.08) {
      const s1 = formatGamutOklch(m.dark ? clamp(bgP.L + 0.036, 0.15, 0.30) : clamp(bgP.L + 0.016, 0.92, 0.996), bgP.C, nH)
      const [g, b] = solveStatusPair(s1, m.dark, v.vividness || 1)
      issues.push({ id: 'cvd-status', level: 'warn', label: `Status tones close in CVD (ΔE ${Math.min(m.cvdDeutan, m.cvdProtan, m.cvdTritan)})`, detail: 'Success and Error may look similar under CVD; stagger hue & lightness.', fix: { toneGood: g, toneBad: b } })
    }
    if (v.density === 'compact' && (v.textScale || 1) > 1.12) {
      issues.push({ id: 'ergo-fit', level: 'warn', label: 'Cramped text scale', detail: 'Large text inside Compact spacing crowds controls.', fix: { density: 'comfortable', comfort: 0.45 } })
    }
    // Tier 3 (Info): Profile mood-envelope drift (non-blocking creative freedom!)
    const accP = parseOklch(v.toneAccent)
    const cMax = m.dark ? P.cMaxD : P.cMaxL
    if (accP && accP.C > cMax + 0.012) drift.push({ id: 'mood-chroma', level: 'info', label: `${P.label.replace('High-', '')} · vibrant chroma` })
    if (v.profile === 'clarity' && bgP.C > 0.004) drift.push({ id: 'mood-neutral', level: 'info', label: 'Clarity · tinted neutral' })
    if (v.harmony && v.harmony !== 'auto' && !P.harmonies.includes(v.harmony)) drift.push({ id: 'mood-harmony', level: 'info', label: `${P.label.replace('High-', '')} · ${v.harmony} harmony` })
    lastDiagM = m
    return lastDiag = { ok: issues.length === 0, issues, drift, ...m }
  }

  const harmonize = (vals, ids) => {
    const cur = { ...initVals(defs), ...(vals || {}) }, diag = diagnose(cur)
    const wanted = Array.isArray(ids) ? new Set(ids) : null
    const patch = {}
    for (const iss of diag.issues) if (!wanted || wanted.has(iss.id)) Object.assign(patch, iss.fix)
    if (!Object.keys(patch).length) return cur
    const next = { ...cur, ...patch }
    if (Array.isArray(next.pinned)) next.pinned = next.pinned.filter((k) => !(k in patch))
    if ('density' in patch) return patchMeta(next, { density: patch.density })
    return next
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
    const { body, btn, textLevel, accentLevel, glare, cvdDeutan } = contrastMetrics(vals)
    const bodyNote = glare ? `Dark-mode glare risk (Lc ${body.absLc} > 94): softening ink or lifting dark canvas reduces halation.`
      : textLevel === 'good' ? 'Body text is crisp (green, target Lc >= 75).'
      : textLevel === 'warn' ? 'Body text is borderline (amber, 60–74): fine for large/bold text, slightly low for small copy (target Lc >= 75).'
      : 'Body text contrast is low (red, < 60): adjust Page background or Primary text in Fine-Grain Tokens, or toggle Light/Dark.'
    const btnNote = accentLevel === 'good' ? 'Accent label contrast is readable (green, target Lc >= 60).'
      : accentLevel === 'warn' ? 'Accent label contrast is borderline (amber, 45–59): consider nudging Accent lightness in Fine-Grain Tokens.'
      : 'Accent label contrast is low (red, < 45): adjust Accent lightness in Fine-Grain Tokens.'
    const cvdNote = cvdDeutan < 0.08 ? `\n• CVD alert: Success/Error deuteranopia ΔE ${cvdDeutan} (< 0.08) — consider harmonizing status tones.` : `\n• CVD check: Success/Error deuteranopia ΔE ${cvdDeutan} (distinct).`
    return 'Live readability check (green = healthy, amber = borderline, red = fix contrast):\n'
      + `• Text Lc ${body.absLc} (${body.ratio}:1 ${body.grade}): APCA lightness contrast (0–108, >= 75 for body text) and WCAG 2.1 ratio (AA >= 4.5:1, AAA >= 7:1) of Primary text on Page background.\n`
      + `• Accent Lc ${btn.absLc}: APCA contrast (>= 60 target) of text/icons drawn on the Accent color.\n`
      + `${bodyNote} ${btnNote}${cvdNote}`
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
    dock: opts.dock === 'right' ? 'right' : '',
    triggerLabel: opts.triggerLabel != null ? String(opts.triggerLabel) : '',
    icon: opts.icon != null ? String(opts.icon) : '◐',
    mount: opts.mount || null,
    target: opts.target || null,
    persist: opts.persist ? String(opts.persist) : '',
    presetsKey: opts.presetsKey === false ? '' : (opts.presetsKey ? String(opts.presetsKey) : (opts.persist ? `${opts.persist}.themes` : 'dm-style.presets')),
    onChange: typeof opts.onChange === 'function' ? opts.onChange : null,
    samples: Array.isArray(opts.samples) ? opts.samples : null,
    title: opts.title,
    note: opts.note,
    tools: opts.tools ? String(opts.tools) : ''
  })

  const panelShadowCss = () => [
    `:host{--_bg:var(--surface-1,#fff);--_bg2:var(--surface-2,#f1f5f9);--_ink:var(--ink,#0f172a);--_dim:var(--ink-dim,#475569);--_ln:var(--line,#cbd5e1);--_lns:var(--line-strong,#94a3b8);--_ac:var(--accent,#2563eb);--_acon:var(--accent-on,#fff);interpolate-size:allow-keywords;position:fixed;top:var(--dm-style-top,14px);right:var(--dm-style-right,16px);z-index:900;display:block;font:12.5px/1.4 var(--font-sans,system-ui,-apple-system,sans-serif);color:var(--_ink)}`,
    `:host([anchor='inline']){position:relative;top:auto;right:auto;z-index:90;display:inline-flex;gap:4px}`,
    `:host(:not([anchor='inline'])){display:flex;gap:6px;align-items:flex-start}`,
    `*{box-sizing:border-box}`,
    `.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0}`,
    `details.drawer{position:relative;display:grid;justify-items:end}`,
    `button,select{font:inherit;color:inherit}`,
    `summary,.fab{list-style:none;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}`,
    `summary::-webkit-details-marker{display:none}`,
    `.fab{display:inline-grid;place-items:center;inline-size:40px;block-size:40px;border-radius:999px;border:1px solid var(--_lns);background:var(--_bg);background:color-mix(in oklab,var(--_bg) 86%,transparent);color:var(--_ink);box-shadow:var(--shadow-2,0 8px 24px #0002);backdrop-filter:blur(12px)}`,
    `.fab.inline,:host([anchor='inline']) .fab{display:inline-flex;align-items:center;justify-content:center;gap:5px;inline-size:auto;min-inline-size:32px;block-size:32px;padding:0 9px;border-radius:var(--radius-1,8px);box-shadow:var(--shadow-1,0 1px 2px #0001);font-size:12px;font-weight:550;white-space:nowrap}`,
    `.fab.inline.icon-only,:host([anchor='inline']) .fab.icon-only{min-inline-size:28px;block-size:28px;padding:0;font-size:14px}`,
    `.fab-ico{display:inline-block;line-height:1}`,
    `.fab:hover{transform:translateY(-1px);border-color:var(--_ac)}`,
    `details.drawer[open] .fab,.fab.tg[aria-pressed='true']{background:var(--_ac);color:var(--_acon);border-color:transparent}`,
    `details.drawer[open] .fab .fab-ico{transform:rotate(-90deg)}`,
    `.panel{position:absolute;top:calc(100% + 8px);right:0;inline-size:min(22.5rem,calc(100vw - 24px));max-block-size:min(82vh,46rem);max-block-size:min(82dvh,46rem);overflow:auto;overscroll-behavior:contain;scrollbar-gutter:stable;scrollbar-color:var(--_lns) transparent;scrollbar-width:thin;padding:12px;border:1px solid var(--_ln);border-radius:14px;background:var(--_bg);background:color-mix(in oklab,var(--_bg) 95%,transparent);color:var(--_ink);box-shadow:var(--shadow-3,0 20px 48px #0003);backdrop-filter:blur(18px)}`,
    `.panel[popover]{margin:0;inset:auto}`,
    `.panel[popover]:popover-open{position:fixed;top:var(--dm-style-pop-top,3.5rem);right:var(--dm-style-pop-right,14px);left:auto;bottom:auto}`,
    `.panel[popover].in3d:popover-open{position:fixed;top:48px;right:14px;left:auto;bottom:auto;position-anchor:none;position-area:none}`,
    `.head{display:flex;align-items:center;justify-content:space-between;gap:8px}`,
    `.head-act{display:inline-flex;align-items:center;gap:4px;flex:none}`,
    `h2,h3,h4,p{margin:0}`,
    `h2{font-size:13px;font-weight:650;letter-spacing:-.01em}`,
    `.note{margin-top:4px;font-size:11px;color:var(--_dim)}`,
    `.contrast-bar{display:flex;flex-wrap:wrap;align-items:center;gap:4px;font:500 10.5px/1.25 var(--font-mono,ui-monospace,monospace);font-variant-numeric:tabular-nums;cursor:help}`,
    `.contrast-bar.sub{margin-top:7px}`,
    `.c-pill{display:inline-flex;align-items:center;gap:4px;padding:3px 6px;border-radius:6px;border:1px solid var(--_ln);background:var(--_bg2);color:var(--_dim);white-space:nowrap;text-box-trim:trim-both;text-box-edge:cap alphabetic}`,
    `.c-pill::before{font-size:9px;line-height:1}`,
    `.c-pill[data-level="good"]{color:var(--good,#15803d);background:var(--_bg2);background:color-mix(in oklab,var(--good,#15803d) 12%,var(--_bg));border-color:var(--good,#15803d);border-color:color-mix(in oklab,var(--good,#15803d) 38%,var(--_ln))}`,
    `.c-pill[data-level="good"]::before{content:"✓"}`,
    `.c-pill[data-level="warn"]{color:var(--warn,#b45309);background:var(--_bg2);background:color-mix(in oklab,var(--warn,#b45309) 14%,var(--_bg));border-color:var(--warn,#b45309);border-color:color-mix(in oklab,var(--warn,#b45309) 48%,var(--_ln))}`,
    `.c-pill[data-level="warn"]::before{content:"▲"}`,
    `.c-pill[data-level="bad"]{color:var(--bad,#b91c1c);background:var(--_bg2);background:color-mix(in oklab,var(--bad,#b91c1c) 15%,var(--_bg));border-color:var(--bad,#b91c1c);border-color:color-mix(in oklab,var(--bad,#b91c1c) 55%,var(--_ln));font-weight:650}`,
    `.c-pill[data-level="bad"]::before{content:"✕"}`,
    `.tools{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:9px}`,
    `.tools button,.mode-btn,.save-btn,.chip-btn,.pre-btn,.drift-btn{min-block-size:24px;padding:4px 8px;border:1px solid var(--_ln);border-radius:6px;background:var(--_bg2);color:var(--_ink);cursor:pointer;font-size:11px;font-weight:500}`,
    `.tools button:hover,.mode-btn:hover,.save-btn:hover,.chip-btn:hover,.pre-btn:hover,.drift-btn:hover{border-color:var(--_ac)}`,
    `.mood-sec{margin-top:9px;padding-top:8px;border-top:1px solid var(--_ln);display:grid;gap:7px}`,
    `.mood-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}`,
    `.mood-btn{display:grid;gap:3px;justify-items:center;padding:5px 2px;border:1px solid var(--_ln);border-radius:7px;background:var(--_bg2);color:var(--_ink);cursor:pointer;font-size:10px;font-weight:550;line-height:1.1;text-align:center}`,
    `.mood-btn:hover{border-color:var(--_ac)}`,
    `.mood-btn[aria-pressed='true']{border-color:var(--_ac);background:color-mix(in oklab,var(--_ac) 12%,var(--_bg));box-shadow:0 0 0 1px var(--_ac)}`,
    `.mood-sw{display:block;inline-size:22px;block-size:8px;border-radius:999px;border:1px solid color-mix(in oklab,var(--_ink) 18%,transparent)}`,
    `.brand-row{display:flex;align-items:center;justify-content:space-between;gap:6px}`,
    `.brand-dots{display:flex;align-items:center;gap:5px;flex-wrap:wrap}`,
    `.brand-lbl{font-size:10.5px;color:var(--_dim);font-weight:550}`,
    `.b-dot{inline-size:24px;block-size:24px;border-radius:999px;border:2px solid var(--_bg);box-shadow:0 0 0 1px var(--_lns);cursor:pointer;padding:0;flex:none}`,
    `.b-dot:hover{transform:scale(1.1)}`,
    `.b-dot[aria-pressed='true']{box-shadow:0 0 0 2px var(--_ac)}`,
    `.b-pick{inline-size:24px;block-size:24px;border-radius:999px}`,
    `.b-pick[data-active='true']{box-shadow:0 0 0 2px var(--_ac)}`,
    `.user-pre{margin-bottom:0}`,
    `.user-pre[hidden]{display:none}`,
    `.pre-form{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:4px;align-items:center}`,
    `.pre-form[hidden]{display:none}`,
    `.pre-form input{min-block-size:26px;padding:3px 7px;border:1px solid var(--_ac);border-radius:6px;background:var(--_bg);font:11.5px/1.3 var(--font-sans,system-ui,sans-serif)}`,
    `.lever-box{display:grid;gap:6px}`,
    `.lever-val{font:500 10px/1.2 var(--font-mono,ui-monospace,monospace);color:var(--_ink)}`,
    `.decouple-row{display:flex;gap:4px;align-items:center}`,
    `.decouple-row>select,.decouple-row>input{flex:1;min-inline-size:0}`,
    `.drift-bar{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 7px;border-radius:7px;border:1px solid var(--_ln);background:var(--_bg2);font-size:10.5px;color:var(--_dim)}`,
    `.drift-bar[hidden]{display:none}`,
    `.drift-bar.has-undo{display:flex}`,
    `.drift-act{display:inline-flex;gap:4px;flex:none}`,
    `.drift-btn{min-block-size:24px;padding:2px 8px;font-size:10.5px}`,
    `.drift-btn.pri{background:var(--_ac);color:var(--_acon);border-color:transparent}`,
    `.scent{font-size:9.5px;font-weight:450;text-transform:none;letter-spacing:0;color:var(--_dim);margin-inline-start:auto;margin-inline-end:4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}`,
    `.unpin{display:inline-grid;place-items:center;min-inline-size:24px;min-block-size:24px;padding:0;border:1px solid var(--_ln);border-radius:4px;background:var(--_bg2);color:var(--_dim);font-size:11px;cursor:pointer;flex:none}`,
    `.unpin:hover{border-color:var(--_ac);color:var(--_ink)}`,
    `.unpin[hidden]{display:none}`,
    `.diag-line{font:500 10.5px/1.3 var(--font-mono,ui-monospace,monospace);color:var(--_dim);margin-bottom:8px;padding:5px 7px;border-radius:6px;background:var(--_bg2);border:1px solid var(--_ln)}`,
    `.group,details.sec{margin-top:10px;padding-top:9px;border-top:1px solid var(--_ln)}`,
    `.group h3,.sub-group h4,details.sec>summary{font-size:10px;font-weight:650;color:var(--_dim);text-transform:uppercase;letter-spacing:.06em}`,
    `.group h3,.sub-group h4{margin-bottom:7px}`,
    `.sub-group{margin-top:9px;padding-top:8px;border-top:1px solid var(--_ln);border-top-color:color-mix(in oklab,var(--_ln) 70%,transparent)}`,
    `details.sec>summary{display:flex;align-items:center;justify-content:space-between;gap:6px;min-block-size:24px;padding:2px 0;user-select:none}`,
    `details.sec>summary::after{content:'▸';font-size:10px;flex:none}`,
    `details.sec[open]>summary::after{transform:rotate(90deg)}`,
    `details.sec[open]>summary{margin-bottom:8px;color:var(--_ink)}`,
    `.grid-2{display:grid;grid-template-columns:1fr 1fr;gap:6px}`,
    `.ctl{display:grid;gap:3px;font-size:11px;color:var(--_dim)}`,
    `.ctl-row{display:flex;justify-content:space-between;align-items:baseline;gap:4px}`,
    `.ctl select,.app-sel{min-block-size:26px;padding:4px 6px;border:1px solid var(--_ln);border-radius:6px;background:var(--_bg);color:var(--_ink);font-size:11.5px}`,
    `.app-sel{inline-size:100%}`,
    `.promo{display:grid;gap:6px;margin-bottom:8px}`,
    `.presets{display:flex;flex-wrap:wrap;gap:5px;margin-bottom:8px;align-items:center}`,
    `.pre-chip{display:inline-flex;align-items:stretch}`,
    `.pre-chip .pre-btn{border-top-right-radius:0;border-bottom-right-radius:0}`,
    `.pre-btn{display:inline-flex;align-items:center;gap:5px;padding:3px 7px;line-height:1.2}`,
    `.pre-btn.active{border-color:var(--_ac);box-shadow:0 0 0 1px var(--_ac)}`,
    `.pre-sw{display:inline-block;inline-size:16px;block-size:10px;border-radius:3px;border:1px solid var(--_ln);border-color:color-mix(in oklab,var(--_ink) 20%,transparent);flex:none}`,
    `.pre-del{display:inline-grid;place-items:center;min-inline-size:24px;min-block-size:24px;padding:0 5px;border:1px solid var(--_ln);border-left:0;border-radius:0 6px 6px 0;background:var(--_bg2);color:var(--_dim);font-size:12px;line-height:1;cursor:pointer}`,
    `.pre-del:hover{color:var(--_ink);border-color:var(--_ac)}`,
    `.pre-add{padding:3px 7px;border-style:dashed;color:var(--_dim)}`,
    `.img-row{display:grid;gap:6px;margin-top:8px}`,
    `.img-drop{position:relative;display:flex;align-items:center;justify-content:center;gap:5px;min-block-size:28px;padding:6px 9px;border:1px dashed var(--_lns);border-radius:7px;background:var(--_bg2);cursor:pointer;font-size:11px}`,
    `.img-drop input{position:absolute;inline-size:1px;block-size:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}`,
    `.img-drop:has(input:focus-visible){outline:2px solid var(--_ac);outline-offset:2px}`,
    `.sample-chips{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}`,
    `.sample-chips .chip-btn{padding:4px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}`,
    `.swatches{display:flex;gap:5px;margin-top:7px;flex-wrap:wrap}`,
    `.sw-btn{inline-size:24px;block-size:24px;border-radius:999px;border:2px solid var(--_bg);box-shadow:0 0 0 1px var(--_lns);cursor:pointer;padding:0}`,
    `.defs{display:grid;gap:5px;margin:0}`,
    `div.r{display:grid;grid-template-columns:minmax(5.2rem,max-content) minmax(0,1fr);gap:5px 8px;align-items:center;padding-top:5px;border-top:1px solid var(--_ln);border-top-color:color-mix(in oklab,var(--_ln) 55%,transparent)}`,
    `div.r:first-child{border-top:0;padding-top:0}`,
    `dt,dd{min-inline-size:0;margin:0}`,
    `.app-lbl{font-size:11.5px;font-weight:500;color:var(--_ink)}`,
    `code{font:10.5px/1.3 var(--font-mono,ui-monospace,monospace);color:var(--_dim)}`,
    `.tone-row{display:flex;gap:6px;align-items:center}`,
    `.sw-pick{position:relative;display:inline-block;inline-size:24px;block-size:24px;border-radius:5px;border:1px solid var(--_ln);border-color:color-mix(in oklab,var(--_ink) 20%,transparent);box-shadow:inset 0 0 0 1px color-mix(in oklab,var(--_bg) 25%,transparent);cursor:pointer;flex:none}`,
    `.sw-pick:hover,.sw-pick:focus-within,.sw-pick:has(:focus-visible){box-shadow:0 0 0 2px var(--_ac)}`,
    `.sw-pick input{position:absolute;inset:0;inline-size:100%;block-size:100%;margin:0;padding:0;border:0;opacity:0;cursor:pointer}`,
    `.range-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:5px;align-items:center}`,
    `.range-val{min-inline-size:2.6rem;text-align:right;font-variant-numeric:tabular-nums}`,
    `input{inline-size:100%;font:inherit;color:inherit}`,
    `input[type='text']{min-block-size:26px;padding:3px 6px;border:1px solid var(--_ln);border-radius:5px;background:var(--_bg);font:11px/1.3 var(--font-mono,ui-monospace,monospace)}`,
    `input[type='range']{accent-color:var(--_ac)}`,
    `input:focus-visible,select:focus-visible,button:focus-visible,summary:focus-visible{outline:2px solid var(--_ac);outline-offset:2px}`,
    `dialog.imp-dlg{inline-size:min(24rem,calc(100vw - 24px));padding:14px;border:1px solid var(--_ln);border-radius:14px;background:var(--_bg);color:var(--_ink);box-shadow:var(--shadow-3,0 20px 48px #0003)}`,
    `dialog.imp-dlg::backdrop{background:oklch(15% .02 257 / .45);backdrop-filter:blur(2px)}`,
    `dialog.imp-dlg textarea{inline-size:100%;min-block-size:6rem;max-block-size:16rem;field-sizing:content;margin:8px 0;padding:8px;border:1px solid var(--_ln);border-radius:8px;background:var(--_bg2);color:var(--_ink);font:11px/1.45 var(--font-mono,ui-monospace,monospace);resize:vertical}`,
    `dialog.imp-dlg .dlg-act{display:flex;justify-content:flex-end;gap:6px}`,
    `details.sec::details-content{block-size:0;overflow:clip}`,
    `details.sec[open]::details-content{block-size:auto}`,
    `@supports (anchor-name: --a){.fab{anchor-name:--dm-style-fab}.panel:not(.in3d),.panel[popover]:not(.in3d):popover-open{position:fixed;inset:auto;position-anchor:--dm-style-fab;position-area:block-end span-inline-start;position-try-fallbacks:flip-inline,flip-block,flip-block flip-inline;margin-block-start:8px}}`,
    `:host([dock='right']) .panel[popover]:not(.in3d):popover-open{position:fixed;top:var(--dm-style-pop-top,var(--dm-style-top,3.5rem));right:var(--dm-style-right,14px);left:auto;bottom:auto;position-anchor:none;position-area:none;margin:0}`,
    `@media (prefers-reduced-motion:no-preference){.fab{transition:transform var(--dur-fast,120ms) var(--ease-spatial,ease-out),background var(--dur-fast,120ms) var(--ease-effects,ease-out),border-color var(--dur-fast,120ms) var(--ease-effects,ease-out)}.fab-ico{transition:transform var(--dur-base,180ms) var(--ease-spatial,ease-out)}.tools button,.mode-btn,.save-btn,.chip-btn,.pre-btn,.drift-btn,.mood-btn{transition:border-color var(--dur-fast,120ms) var(--ease-effects,ease-out),transform var(--dur-fast,120ms) var(--ease-spatial,ease-out)}.tools button:active,.mode-btn:active,.save-btn:active,.chip-btn:active,.pre-btn:active,.drift-btn:active,.mood-btn:active{transform:scale(var(--press-scale,.97))}details.sec>summary::after{transition:transform var(--dur-fast,140ms) var(--ease-spatial,ease-out)}details.sec::details-content{transition:block-size var(--dur-base,160ms) var(--ease-spatial,ease-out),content-visibility var(--dur-base,160ms);transition-behavior:allow-discrete}dialog.imp-dlg{opacity:0;transition:opacity var(--dur-fade,120ms) var(--ease-effects,ease-out),overlay var(--dur-fade,120ms),display var(--dur-fade,120ms);transition-behavior:allow-discrete}dialog.imp-dlg[open]{opacity:1}@starting-style{dialog.imp-dlg[open]{opacity:0}}details.drawer[open] .panel,.panel[popover]:popover-open{transform-origin:top right;transition:opacity var(--dur-fade,120ms) var(--ease-effects,ease-out),transform var(--dur-fast,140ms) var(--ease-spatial,ease-out)}@starting-style{details.drawer[open] .panel,.panel[popover]:popover-open{opacity:0;transform:translateY(calc(var(--motion-dist,8px) * -.5)) scale(var(--enter-scale,.96))}}.sw-pick{transition:box-shadow var(--dur-fast,120ms) var(--ease-effects,ease-out)}}`,
    `@media (prefers-reduced-transparency:reduce){.fab,.panel{background:var(--_bg);backdrop-filter:none}}`,
    `@media (forced-colors:active){details.drawer[open] .fab,.fab.tg[aria-pressed='true']{forced-color-adjust:none;background:Highlight;color:HighlightText}.sw-pick,.sw-btn,.pre-sw,.mood-sw,.b-dot{forced-color-adjust:none}.pre-btn.active,.mood-btn[aria-pressed='true'],.b-dot[aria-pressed='true'],.b-pick[data-active='true']{outline:2px solid Highlight;outline-offset:1px}}`,
    `@media(max-width:40rem){:host(:not([anchor='inline'])){top:var(--dm-style-top,10px);right:10px}.panel:not(.in3d),.panel[popover]:not(.in3d):popover-open,:host([dock='right']) .panel[popover]:not(.in3d):popover-open{position:fixed;top:var(--dm-style-pop-top,calc(var(--dm-style-top,50px) + 8px));right:10px;left:10px;inline-size:auto;position-anchor:none;position-area:none;margin:0;max-block-size:calc(100vh - var(--dm-style-pop-top,58px) - 14px);max-block-size:calc(100dvh - var(--dm-style-pop-top,58px) - 14px)}}`
  ].join('')

  const panel = (name = defaults.panelName, list = dmStyle.defs, opts = {}) => {
    const signal = opts.signal || defaults.signal, open = opts.open || defaults.open, help = opts.help || defaults.help
    const appDefs = Array.isArray(opts.appDefs) ? opts.appDefs.map(normDef) : [], baseList = list || dmStyle.defs
    const appPresets = Array.isArray(opts.appPresets) ? opts.appPresets : [], promote = Array.isArray(opts.promote) ? opts.promote : []
    const samples = Array.isArray(opts.samples) ? opts.samples : dmStyle.sampleImages
    const allDefs = appDefs.length ? [...appDefs, ...baseList] : baseList
    const isStandard = hasStd(baseList), hasAppDefs = appDefs.length > 0 || appPresets.length > 0 || promote.length > 0, isInline = opts.anchor === 'inline'
    const sigJs = pathJs(signal), helpAttr = help ? ` data-m-ex:.title@${help}` : '', parts = partitionDefs(baseList)
    const hexExpr = "dmStyle.oklchToHex(val) || '#ffffff'"
    dmStyle.panels[name] = allDefs

    const renderDef = (d, isApp) => {
      const k = defKind(d), path = signal + '.' + kebab(d.key), unit = d.unit || '', lbl = esc(d.label), css = esc(d.css)
      const term = isApp ? `<span class="app-lbl" title="${css}">${lbl}</span>` : `<code title="${lbl}">${css}</code>`
      const pinKey = esc(d.key)
      const unpinBtn = !isApp && isStandard ? `<button type="button" class="unpin" title="Restore ${lbl} to profile default" aria-label="Reset ${lbl}" hidden data-m-sh^hidden@${signal}="Array.isArray(val && val.pinned) && val.pinned.includes('${pinKey}')" data-m-ex:${signal}@.click="dmStyle.unpinToken(${sigJs}, '${pinKey}')">↺</button>` : ''
      if (k === 'select') {
        const isNum = typeof defVal(d) === 'number'
        const optsHtml = (Array.isArray(d.options) ? d.options : []).map((o) => {
          const v = (o && typeof o === 'object') ? o.value : o
          const t = (o && typeof o === 'object') ? (o.label != null ? o.label : o.value) : (String(o) + unit)
          return `<option value="${esc(v)}">${esc(t)}</option>`
        }).join('')
        return `<div class="r"><dt>${term}</dt><dd><select class="app-sel" aria-label="${lbl}" data-m-ex:.value@${path}="String(val)" data-m-ex:${path}@.change="${isNum ? 'Number(val)' : 'val'}">${optsHtml}</select></dd></div>`
      }
      if (k === 'range') {
        const writeAttr = !isApp && isStandard ? `data-m-ex:${signal}@.input^raf="dmStyle.setToken(${sigJs}, '${pinKey}', +val)"` : `data-m-ex:${path}@.input^raf^num`
        const inp = `<input type="range" min="${esc(d.min)}" max="${esc(d.max)}" step="${esc(d.step)}" aria-label="${lbl}" data-m-ex:.value@${path} ${writeAttr} data-m-ex:.title@${path}="${esc(JSON.stringify(d.label + ': '))} + val + ${esc(JSON.stringify(unit))}">`
        return `<div class="r"><dt>${term}</dt><dd><div class="range-row">${inp}<code class="range-val" data-m-ex:.@${path}="val + ${esc(JSON.stringify(unit))}"></code>${unpinBtn}</div></dd></div>`
      }
      const isOklch = k === 'tone' || d.format === 'oklch', tip = isOklch ? helpAttr : ''
      const colorWrite = !isApp && isStandard ? `data-m-ex:${signal}@.input^raf="dmStyle.setToken(${sigJs}, '${pinKey}', ${isOklch ? 'dmStyle.hexToOklch(val)' : 'val'})"` : `data-m-ex:${path}@.input^raf="${isOklch ? 'dmStyle.hexToOklch(val)' : 'val'}"`
      const textWrite = !isApp && isStandard ? `data-m-ex:${signal}@.input="dmStyle.setToken(${sigJs}, '${pinKey}', val)"` : `data-m-ex:${path}@.input`
      return `<div class="r"><dt>${term}</dt><dd><div class="tone-row"><label class="sw-pick" data-m-ex:.style.background-color@${path}="${hexExpr}"${tip}><input type="color" aria-label="${lbl} color" data-m-ex:.value@${path}="${hexExpr}" data-m-ex:.style.background-color@${path}="${hexExpr}" ${colorWrite}${tip}></label><input type="text" aria-label="${lbl}" data-m-ex:.value@${path} ${textWrite}${tip}>${unpinBtn}</div></dd></div>`
    }

    const selHtml = (label, aria, key, fallback, options, pinOnChange) => {
      const write = pinOnChange
        ? `dmStyle.setToken(dmStyle.patchMeta(${sigJs}, { ${key}: val }), '${key}', val)`
        : `dmStyle.patchMeta(${sigJs}, { ${key}: val })`
      const unpin = pinOnChange
        ? `<button type="button" class="unpin" title="Restore ${esc(label)} to coupled lever" aria-label="Reset ${esc(label)}" hidden data-m-sh^hidden@${signal}="Array.isArray(val && val.pinned) && val.pinned.includes('${key}')" data-m-ex:${signal}@.click="dmStyle.unpinToken(${sigJs}, '${key}')">↺</button>`
        : ''
      const sel = `<select aria-label="${esc(aria)}" data-m-ex:.value@${signal}="(val && val.${key}) || '${fallback}'" data-m-ex:${signal}@.change="${write}">${options.map(([v, t]) => `<option value="${esc(v)}">${esc(t)}</option>`).join('')}</select>`
      return `<label class="ctl">${esc(label)}${pinOnChange ? `<span class="decouple-row">${sel}${unpin}</span>` : sel}</label>`
    }

    const stdControls = {
      contrast: () => selHtml('Contrast', 'Contrast level', 'contrast', 'balanced', [['soft', 'Soft'], ['balanced', 'Balanced'], ['high', 'High']], true),
      neutral: () => selHtml('Neutral', 'Neutral temperature', 'neutral', 'auto', [['auto', 'Auto (Safe)'], ['warm', 'Warm paper'], ['cool', 'Cool slate'], ['pure', 'Pure gray'], ['brand', 'Brand tint']], true),
      surface: () => selHtml('Surface', 'Surface materiality', 'surface', 'elevated', [['flat', 'Flat'], ['layered', 'Layered'], ['elevated', 'Elevated'], ['frosted', 'Frosted']], true),
      motion: () => selHtml('Motion', 'Motion temperament', 'motion', 'balanced', [['snappy', 'Snappy'], ['balanced', 'Balanced'], ['serene', 'Serene'], ['still', 'Still (0ms)']], true),
      fontPair: () => selHtml('Font', 'Typography pairing', 'fontPair', 'studio', Object.entries(FONT_PAIRS).map(([k, v]) => [k, v.label])),
      density: () => selHtml('Density', 'Density', 'density', 'comfortable', [['compact', 'Compact'], ['comfortable', 'Comfortable'], ['spacious', 'Spacious']]),
      radiusPreset: () => selHtml('Radius', 'Radius preset', 'radiusPreset', 'soft', [['sharp', 'Sharp'], ['refined', 'Refined'], ['soft', 'Soft'], ['pill', 'Pill']]),
      harmony: () => selHtml('Harmony', 'Color harmony', 'harmony', 'auto', HARMONIES.map((h) => [h, h[0].toUpperCase() + h.slice(1)]))
    }
    const promotedKeys = isStandard ? promote.filter((k) => stdControls[k]) : []
    const promoHtml = promotedKeys.length ? `<div class="${promotedKeys.length > 1 ? 'grid-2 ' : ''}promo">${promotedKeys.map((k) => stdControls[k]()).join('')}</div>` : ''
    const presetsHtml = appPresets.length ? `<div class="presets" data-app-presets></div>` : ''
    const appSection = hasAppDefs ? `<section class="group app-group" data-tier="1"><h3>${esc(opts.appTitle || 'App')}</h3>${presetsHtml}${promoHtml}<div class="defs">${appDefs.map((d) => renderDef(d, true)).join('')}</div></section>` : ''

    // Level 1: Empathetic Mood Cards + Profile-Aligned Schemes + Saved Presets + Guided Freedom Drift Bar
    const MOOD_SWATCH = { balanced: 'linear-gradient(90deg,#f5f7fb 50%,#3b82f6 50%)', focused: 'linear-gradient(90deg,#1e293b 50%,#60a5fa 50%)', calm: 'linear-gradient(90deg,#f3efe8 50%,#7ca69c 50%)', editorial: 'linear-gradient(90deg,#faf6ee 50%,#b45309 50%)', clarity: 'linear-gradient(90deg,#ffffff 50%,#111111 50%)' }
    const moodSection = isStandard ? [
      `<section class="mood-sec" data-level="1" aria-label="Mood profiles">`,
      `<div class="mood-grid" role="group" aria-label="Ergonomic mood">${Object.entries(PROFILES).map(([id, p]) => `<button type="button" class="mood-btn" data-mood="${id}" title="${esc(p.desc)}" data-m-ex:.aria-pressed@${signal}="((val && val.profile) || 'balanced') === '${id}' ? 'true' : 'false'" data-m-ex:${signal}@.click="dmStyle.applyProfile(${sigJs}, '${id}')"><span class="mood-sw" style="background:${MOOD_SWATCH[id] || ''}"></span><span>${esc(p.label.replace('High-', ''))}</span></button>`).join('')}</div>`,
      `<div class="brand-row"><span class="brand-lbl">Palette</span><div class="brand-dots" data-scheme-dots><label class="sw-pick b-pick" title="Custom brand color (projected into active mood)" data-m-ex:.style.background-color@${signal}.tone-accent="${hexExpr}"><input type="color" aria-label="Custom brand color" data-m-ex:.value@${signal}.tone-accent="${hexExpr}" data-m-ex:${signal}@.input^raf="dmStyle.patchMeta(${sigJs}, { seed: dmStyle.hexToOklch(val), seedSource: 'custom', scheme: '' })"></label></div></div>`,
      `<div class="presets user-pre" data-user-presets hidden></div>`,
      `<form class="pre-form" data-pre-form hidden><input type="text" maxlength="32" aria-label="Preset name" placeholder="Preset name"><button type="submit" class="drift-btn pri" data-pre-submit>Save</button><button type="button" class="drift-btn" data-pre-cancel aria-label="Cancel">✕</button></form>`,
      `<div class="drift-bar" hidden data-drift-bar data-m-sh^hidden@${signal}="(() => { const d = dmStyle.diagnose(val); return (val && val.pinned && val.pinned.length > 0) || !d.ok || d.drift.length > 0 || dmStyle.diffProfile(val).count > 0 })()">`,
      `<span data-m-ex:.@${signal}="(() => { const d = dmStyle.diagnose(val); if (!d.ok) return d.issues[0].label; const n = (val && val.pinned && val.pinned.length) || 0; const p = (dmStyle.PROFILES[(val && val.profile) || 'balanced'] || dmStyle.PROFILES.balanced).label; if (n) return p + ' · ' + n + ' custom'; if (d.drift.length) return d.drift[0].label; const df = dmStyle.diffProfile(val).count; return df ? p + ' · ' + df + ' tuned' : p })()"></span>`,
      `<span class="drift-act"><button type="button" class="drift-btn pri" data-harmonize data-m-ex:${signal}@.click="dmStyle.diagnose(${sigJs}).ok ? dmStyle.fitToProfile(${sigJs}) : dmStyle.harmonize(${sigJs})" data-m-ex:.@${signal}="dmStyle.diagnose(val).ok ? 'Fit' : 'Fix'">Fix</button><button type="button" class="drift-btn" data-undo hidden>Undo</button></span>`,
      `</div>`,
      `</section>`
    ].join('') : ''

    // Level 2: 4+1 Coupled Mood-Spectrum Levers + 2 Discrete Character Pickers (Font, Harmony) + Image-to-Theme
    const leverHtml = (key, label, aria, min, max, step, defValNum) => {
      const dlId = `${esc(name)}-dl-${key}`
      return `<label class="ctl"><span class="ctl-row"><span>${esc(label)}</span><code class="lever-val" data-m-ex:.@${signal}="dmStyle.leverLabel('${key}', val && val.${key} != null ? val.${key} : ${defValNum})"></code></span><input type="range" min="${min}" max="${max}" step="${step}" list="${dlId}" aria-label="${esc(aria)}" title="Double-click to snap to active mood default" data-lever="${key}" data-m-ex:.value@${signal}="String(val && val.${key} != null ? val.${key} : ${defValNum})" data-m-ex:.aria-valuetext@${signal}="dmStyle.leverLabel('${key}', val && val.${key} != null ? val.${key} : ${defValNum})" data-m-ex:${signal}@.input^raf="dmStyle.patchMeta(${sigJs}, { ${key}: +val })"><datalist id="${dlId}"><option value="${defValNum}"></option></datalist></label>`
    }
    const coupledLevers = `<div class="lever-box"><div class="grid-2">${leverHtml('warmth', 'Warmth', 'Neutral warmth spectrum', -1, 1, 0.05, 0)}${leverHtml('crispness', 'Crispness', 'Contrast crispness spectrum', 0, 1, 0.02, 0.5)}${leverHtml('energy', 'Energy', 'Chroma and motion energy', 0, 1, 0.02, 0.55)}${leverHtml('comfort', 'Comfort', 'Spacing and reading comfort', 0, 1, 0.02, 0.45)}</div>${leverHtml('softness', 'Softness', 'Corner radius and surface tactility', 0, 1, 0.02, 0.65)}</div>`
    const charPickers = `<div class="grid-2" style="margin-top:8px">${!promotedKeys.includes('fontPair') ? stdControls.fontPair() : ''}${!promotedKeys.includes('harmony') ? stdControls.harmony() : ''}</div>`
    const chipsHtml = samples.length ? `<div class="sample-chips">${samples.map((s) => `<button type="button" class="chip-btn" data-sample="${esc(s.id)}" title="Derive theme from ${esc(s.name)}">${esc(s.name.split(' ')[0])}</button>`).join('')}</div>` : ''
    const tier2 = isStandard ? `<details class="sec" name="dm-style-tier" data-tier="2"><summary><span>Tune feel</span><span class="scent">Warmth · Crispness · Energy · Image</span></summary>${coupledLevers}${charPickers}<div class="img-row"><label class="img-drop"><span>Extract palette from image…</span><input type="file" accept="image/*" aria-label="Extract palette from image"></label>${chipsHtml}</div><div class="swatches" data-swatches></div></details>` : ''

    // Level 3: Tools, Diagnostics, Axis Decouplers (with per-axis unpin), Raw Tones & Layout
    const toolsBar = `<div class="tools"><button type="button" data-copy-css>copy styles</button>${isStandard ? '<button type="button" data-copy-dual title="Copy light-dark() dual CSS with OS empathy rules">dual css</button>' : ''}<button type="button" data-import-css>import</button><button type="button" data-reset data-m-ex:${signal}@.click="dmStyle.initVals(dmStyle.panels['${name}'])">reset</button></div>`
    const diagLine = isStandard ? `<div class="diag-line" data-m-ex:.@${signal}="(() => { const d = dmStyle.diagnose(val); return 'CVD ΔE ' + d.cvdDeutan + (d.glare ? ' · glare!' : '') + (d.ok ? (d.drift.length ? ' · ' + d.drift[0].label : ' · all checks ok') : ' · ' + d.issues.length + ' hint' + (d.issues.length > 1 ? 's' : '')) })()"></div>` : ''
    const textScaleDecouple = `<label class="ctl"><span class="ctl-row"><span>Text size</span><code data-m-ex:.@${signal}="Math.round(((val && val.textScale) || 1) * 100) + '%'"></code></span><span class="decouple-row"><input type="range" min="0.5" max="2" step="0.02" list="${esc(name)}-dl-ts" aria-label="Text size" title="50%–200% · double-click to reset to 100%" data-m-ex:.value@${signal}="String((val && val.textScale) || 1)" data-m-ex:${signal}@.input^raf="dmStyle.setToken(dmStyle.patchMeta(${sigJs}, { textScale: +val }), 'textScale', +val)" data-m-ex:${signal}@.dblclick="dmStyle.unpinToken(${sigJs}, 'textScale')"><datalist id="${esc(name)}-dl-ts"><option value="0.88"><option value="1"><option value="1.12"><option value="1.25"><option value="1.5"></datalist><button type="button" class="unpin" title="Restore Text size to Comfort lever" aria-label="Reset Text size" hidden data-m-sh^hidden@${signal}="Array.isArray(val && val.pinned) && val.pinned.includes('textScale')" data-m-ex:${signal}@.click="dmStyle.unpinToken(${sigJs}, 'textScale')">↺</button></span></label>`
    const decoupleSec = isStandard ? `<div class="sub-group"><h4>Decouple axes</h4><div class="grid-2">${stdControls.neutral()}${stdControls.surface()}${stdControls.motion()}${textScaleDecouple}</div></div>` : ''
    const fineGrained = `${toolsBar}${diagLine}${decoupleSec}${parts.tone.length ? `<div class="sub-group"><h4>Tones</h4><div class="defs">${parts.tone.map((d) => renderDef(d, false)).join('')}</div></div>` : ''}${parts.range.length ? `<div class="sub-group"><h4>Layout</h4><div class="defs">${parts.range.map((d) => renderDef(d, false)).join('')}</div></div>` : ''}`
    const tier3 = isStandard ? `<details class="sec" name="dm-style-tier" data-tier="3"><summary><span>Tokens &amp; CSS</span><span class="scent">Overrides · OKLCH · CVD · Export</span></summary>${fineGrained}</details>` : `<section class="group">${fineGrained}</section>`
    const modeBtn = isStandard ? `<button type="button" class="mode-btn" aria-label="Cycle light, dark, or auto mode" data-m-ex:.@${signal}="(val && val.mode === 'dark') ? '☾ Dark' : (val && val.mode === 'auto') ? '◑ Auto' : '☀ Light'" data-m-ex:.title@${signal}="(val && val.mode === 'auto') ? ('Auto (currently ' + (dmStyle.valsToVars(val)['color-scheme'] === 'dark' ? 'dark' : 'light') + ') — click for Light') : (val && val.mode === 'dark') ? 'Dark mode — click for System Auto' : 'Light mode — click for Dark'" data-m-ex:${signal}@.click="dmStyle.patchMeta(${sigJs}, { mode: (${sigJs} && ${sigJs}.mode === 'dark') ? 'auto' : (${sigJs} && ${sigJs}.mode === 'auto') ? 'light' : 'dark' })"></button>` : ''
    const saveBtn = isStandard ? `<button type="button" class="save-btn" data-save-preset title="Save current look as a reusable preset">+ Save</button>` : ''
    const headAct = isStandard ? `<span class="head-act">${saveBtn}${modeBtn}</span>` : ''
    const titleTxt = opts.title !== undefined ? String(opts.title) : (isInline && opts.triggerLabel ? '' : 'Style studio')
    const noteTxt = opts.note !== undefined ? String(opts.note) : ''
    const contrastHtml = isStandard ? `<div class="contrast-bar${titleTxt ? ' sub' : ''}" data-m-ex:.title@${signal}="dmStyle.contrastHelp(val)"><span class="c-pill" data-m-ex:.@${signal}="dmStyle.contrastPart(val, 'text')" data-m-ex:.dataset.level@${signal}="dmStyle.contrastLevel(val, 'text')"></span><span class="c-pill" data-m-ex:.@${signal}="dmStyle.contrastPart(val, 'accent')" data-m-ex:.dataset.level@${signal}="dmStyle.contrastLevel(val, 'accent')"></span></div>` : ''
    const headHtml = titleTxt ? `<div class="head"><h2>${esc(titleTxt)}</h2>${headAct}</div>${noteTxt ? `<p class="note">${esc(noteTxt)}</p>` : ''}${contrastHtml}` : `<div class="head">${contrastHtml}${headAct}</div>${noteTxt ? `<p class="note">${esc(noteTxt)}</p>` : ''}`
    const icon = esc(opts.icon != null ? String(opts.icon) : '◐'), trigLbl = opts.triggerLabel ? `<span class="fab-lbl">${esc(opts.triggerLabel)}</span>` : ''

    const toolsBtn = opts.tools ? `<button type="button" class="fab tg${isInline ? ' inline' : ''} icon-only" aria-pressed="false" aria-label="dmax DevTools" title="dmax DevTools on or off (off drops what they captured): requests, streams, morphs, signals and the 3D X-ray (Alt+Shift+D drawer, Alt+Shift+3 X-ray). Kept on for this tab"><span class="fab-ico" aria-hidden="true">⚡</span></button>` : ''

    const impDlg = `<dialog class="imp-dlg" closedby="any" aria-label="Import styles"><form method="dialog"><h3>Import JSON or :root CSS</h3><textarea name="raw" placeholder="Paste JSON or :root { --vars }"></textarea><div class="dlg-act"><button type="submit" value="cancel">Cancel</button><button type="submit" value="apply">Apply</button></div></form></dialog>`
    return dmWc(name, `<style>${panelShadowCss()}</style><span class="sr-only" role="status" aria-live="polite" data-live></span>${toolsBtn}<details class="drawer" data-m-ex@.^rw@${open}><summary class="fab${isInline ? ' inline' : ''}${isInline && !trigLbl ? ' icon-only' : ''}" aria-label="Toggle style inspector" aria-controls="${esc(name)}-panel" title="${esc(titleTxt || opts.triggerLabel || 'Style')}"><span class="fab-ico" aria-hidden="true">${icon}</span>${trigLbl}</summary><section class="panel" id="${esc(name)}-panel" popover="manual">${headHtml}${appSection}${moodSection}${tier2}${tier3}</section></details>${impDlg}`, {
      mode: 'open',
      ignoreChildren: true,
      setup(host, { root }) {
        if (isInline && !host.hasAttribute('anchor')) host.setAttribute('anchor', 'inline')
        if (opts.dock === 'right' && !host.hasAttribute('dock')) host.setAttribute('dock', 'right')
        const drawer = root.querySelector('details.drawer'), panelEl = root.querySelector('.panel'), fabEl = root.querySelector('summary.fab'), dlg = root.querySelector('dialog.imp-dlg'), liveEl = root.querySelector('[data-live]'), openKey = pathCamel(open.toLowerCase()), sigKey = pathCamel(signal.toLowerCase())
        const hasPop = !!(panelEl && typeof panelEl.showPopover === 'function')
        const hasAnchor = typeof CSS !== 'undefined' && typeof CSS.supports === 'function' && CSS.supports('anchor-name', '--a') && CSS.supports('position-area', 'block-end')
        const syncPopover = () => {
          if (!panelEl) return
          const in3d = document.documentElement.classList.contains('dm-tools-3d')
          panelEl.classList.toggle('in3d', in3d)
          if (!hasPop) return
          if (drawer && drawer.open) {
            const docked = host.getAttribute('dock') === 'right', narrow = (window.innerWidth || 1280) <= 640
            if (!in3d && fabEl && (docked || narrow || !hasAnchor)) {
              const r = fabEl.getBoundingClientRect()
              if (r.height > 0) panelEl.style.setProperty('--dm-style-pop-top', `${Math.max(44, Math.min(180, Math.round(r.bottom + 8)))}px`)
              if (!docked && !hasAnchor) panelEl.style.setProperty('--dm-style-pop-right', `${Math.max(8, Math.round((window.innerWidth || 1280) - r.right))}px`)
            }
            try { if (!panelEl.matches(':popover-open')) panelEl.showPopover() } catch (_) {}
          } else {
            try { if (panelEl.matches(':popover-open')) panelEl.hidePopover() } catch (_) {}
          }
        }
        const onResize = () => { if (drawer && drawer.open) syncPopover() }
        const announce = (msg) => { if (!liveEl) return; liveEl.textContent = ''; queueMicrotask(() => { if (liveEl.isConnected) liveEl.textContent = msg }) }
        const closeDrawer = () => { if (drawer && drawer.open) { drawer.open = false; syncPopover(); if (typeof globalThis.dmSet === 'function') globalThis.dmSet(openKey, false) } }
        const preFormEl = root.querySelector('[data-pre-form]')
        let cancelPreForm = null
        const onKey = (e) => {
          if (e.isComposing || e.keyCode === 229 || e.key !== 'Escape' || e.defaultPrevented || !drawer || !drawer.open || dlg?.open) return
          if (preFormEl && !preFormEl.hidden && cancelPreForm) { e.preventDefault(); e._dmHandled = true; cancelPreForm(true); return }
          e.preventDefault(); e._dmHandled = true; closeDrawer(); fabEl?.focus?.()
        }
        const onOutside = (e) => {
          if (!drawer || !drawer.open || dlg?.open) return
          if (!isInline && !document.documentElement.classList.contains('dm-tools-3d')) return
          const p = e.composedPath ? e.composedPath() : []
          if (p.length ? (p.includes(host) || p.includes(panelEl)) : host.contains(e.target)) return
          closeDrawer()
        }
        if (drawer) drawer.addEventListener('toggle', syncPopover)
        document.addEventListener('dm-tools:state', syncPopover)
        document.addEventListener('keydown', onKey)
        document.addEventListener('pointerdown', onOutside)
        window.addEventListener('resize', onResize)
        const cleanups = [() => {
          if (drawer) drawer.removeEventListener('toggle', syncPopover)
          document.removeEventListener('dm-tools:state', syncPopover)
          document.removeEventListener('keydown', onKey)
          document.removeEventListener('pointerdown', onOutside)
          window.removeEventListener('resize', onResize)
          try { if (hasPop && panelEl?.matches(':popover-open')) panelEl.hidePopover() } catch (_) {}
        }]

        const wireCopy = (btn, dual, label) => {
          if (!btn) return
          let copyTimer = 0
          const onCopy = async () => {
            const css = exportCss(readSig(signal) || initVals(allDefs), allDefs, dual ? { dual: true, recipe: true } : { recipe: true })
            let ok = false
            try { if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') { await navigator.clipboard.writeText(css); ok = true } } catch (_) {}
            clearTimeout(copyTimer)
            if (btn.isConnected) btn.textContent = ok ? '✓ copied' : 'copy failed'
            announce(ok ? 'Styles copied to clipboard' : 'Copy failed')
            copyTimer = setTimeout(() => { if (btn.isConnected) btn.textContent = label }, 1100)
          }
          btn.addEventListener('click', onCopy)
          cleanups.push(() => { clearTimeout(copyTimer); btn.removeEventListener('click', onCopy) })
        }
        wireCopy(root.querySelector('[data-copy-css]'), false, 'copy styles')
        wireCopy(root.querySelector('[data-copy-dual]'), true, 'dual css')

        // Generalized 1-step Undo (Mood, Scheme, Preset apply/overwrite/delete, Fit/Fix, Reset)
        const undoBtn = root.querySelector('[data-undo]'), driftBar = root.querySelector('[data-drift-bar]')
        let undoFn = null, undoMsg = 'Reverted previous style'
        const armUndo = (fn, msg = 'Reverted previous style') => {
          if (!undoBtn) return
          undoFn = fn; undoMsg = msg
          undoBtn.hidden = false
          if (driftBar) driftBar.classList.add('has-undo')
        }
        if (undoBtn) {
          const onCap = (e) => {
            const b = e.target && e.target.closest && e.target.closest('[data-mood],[data-harmonize],[data-reset],[data-scheme],[data-user-preset],.b-dot')
            if (!b) return
            const cur = readSig(signal)
            if (cur && typeof cur === 'object') {
              const snap = { ...cur, pinned: Array.isArray(cur.pinned) ? [...cur.pinned] : undefined }
              armUndo(() => typeof globalThis.dmSet === 'function' && globalThis.dmSet(sigKey, snap), 'Reverted previous style')
            }
          }
          const onUndo = () => {
            if (!undoFn) return
            const fn = undoFn, msg = undoMsg; undoFn = null; undoBtn.hidden = true
            if (driftBar) driftBar.classList.remove('has-undo')
            fn(); announce(msg)
          }
          root.addEventListener('click', onCap, true)
          undoBtn.addEventListener('click', onUndo)
          cleanups.push(() => { root.removeEventListener('click', onCap, true); undoBtn.removeEventListener('click', onUndo) })
        }

        // Profile-aligned curated schemes + Saved user presets (semantic DNA, inline save/rename, cross-tab storage sync, focus-safe in-place updates)
        if (isStandard) {
          const schemeBox = root.querySelector('[data-scheme-dots]')
          const customPick = schemeBox && schemeBox.querySelector('.b-pick')
          const userPreBox = root.querySelector('[data-user-presets]')
          const preForm = preFormEl
          const preInp = preForm && preForm.querySelector('input')
          const preSubmit = preForm && preForm.querySelector('[data-pre-submit]')
          const preCancel = preForm && preForm.querySelector('[data-pre-cancel]')
          const saveBtnEl = root.querySelector('[data-save-preset]')
          const uKey = opts.presetsKey === false ? '' : (opts.presetsKey || (opts.persist ? `${opts.persist}.themes` : 'dm-style.presets'))
          let userPresets = [], activeUserId = '', editingId = '', showAllPre = false, lastSchemeKey = '', lastPreKey = ''
          const loadUserPresets = () => {
            userPresets = []
            if (!uKey) return
            try { const raw = globalThis.localStorage && localStorage.getItem(uKey); if (raw) { const arr = JSON.parse(raw); if (Array.isArray(arr)) userPresets = arr.filter((p) => p && p.name && p.dna) } } catch (_) {}
          }
          const saveUserPresets = () => { if (uKey) try { globalThis.localStorage && localStorage.setItem(uKey, JSON.stringify(userPresets)) } catch (_) {} }
          loadUserPresets()

          const COMPARE_KEYS = ['profile', 'scheme', 'seed', 'harmony', 'neutral', 'contrast', 'surface', 'motion', 'density', 'radiusPreset', 'fontPair', 'vividness', 'textScale', 'warmth', 'crispness', 'energy', 'comfort', 'softness', 'secondaryHue', 'tertiaryHue']
          const sameRecipe = (cur, p) => {
            if (!cur || !p || !p.dna) return false
            const rec = extractRecipe(cur, appDefs)
            for (const k of COMPARE_KEYS) if ((rec.dna[k] ?? null) !== (p.dna[k] ?? null)) return false
            return JSON.stringify(rec.overrides || {}) === JSON.stringify(p.overrides || {})
              && JSON.stringify(rec.app || {}) === JSON.stringify(p.app || {})
          }

          const renderSchemes = (val) => {
            if (!schemeBox) return
            const cur = val || readSig(signal) || initVals(defs)
            const prof = PROFILES[cur.profile] ? cur.profile : 'balanced', P = PROFILES[prof]
            const dark = isDarkMode(cur.mode, parseOklch(cur.toneBg)?.L ?? 1)
            const sKey = `${prof}|${dark ? 1 : 0}`
            if (sKey !== lastSchemeKey) {
              lastSchemeKey = sKey
              const focusedScheme = root.activeElement?.dataset?.scheme || ''
              const list = PROFILE_SCHEMES[prof] || []
              for (const old of [...schemeBox.querySelectorAll('.b-dot')]) old.remove()
              list.forEach((sc) => {
                const scP = parseOklch(sc.seed)
                const acc = solveAccent(scP, dark, P.vividness, scP.C < 0.015, P, true)
                const accHex = oklchToHex(acc) || '#2563eb'
                const nH = resolveNeutralHue(sc.neutral, scP.H, scP.C < 0.015, dark)
                const bgHex = oklchToHex(formatGamutOklch(dark ? CONTRASTS[P.contrast].darkBg : CONTRASTS[P.contrast].lightBg, sc.neutral === 'pure' ? 0 : P.tint, nH)) || '#f8fafc'
                const b = Object.assign(document.createElement('button'), { type: 'button', className: 'b-dot', title: `${sc.label} (${sc.harmony} · ${P.label} guardrails)` })
                b.dataset.scheme = sc.id
                b.style.background = `linear-gradient(135deg,${bgHex} 42%,${accHex} 42%)`
                b.setAttribute('aria-label', `${sc.label} palette`)
                b.addEventListener('click', () => {
                  activeUserId = ''
                  if (typeof globalThis.dmSet === 'function') globalThis.dmSet(sigKey, applyScheme(readSig(signal) || initVals(defs), sc.id))
                })
                if (customPick) schemeBox.insertBefore(b, customPick)
                else schemeBox.appendChild(b)
              })
              if (focusedScheme) schemeBox.querySelector(`[data-scheme="${focusedScheme}"]`)?.focus?.()
              for (const k of LEVER_KEYS) {
                const dl = root.getElementById(`${name}-dl-${k}`)
                if (dl && dl.firstElementChild) dl.firstElementChild.value = String(P[k])
              }
            }
            for (const b of schemeBox.querySelectorAll('.b-dot')) b.setAttribute('aria-pressed', String(cur.scheme === b.dataset.scheme))
            if (customPick) customPick.dataset.active = String(!cur.scheme && (cur.seedSource === 'custom' || cur.seedSource === 'image'))
          }

          const closePreForm = (focusBack) => {
            if (!preForm) return
            preForm.hidden = true; editingId = ''
            if (focusBack) saveBtnEl?.focus?.()
          }
          cancelPreForm = closePreForm
          const openPreForm = (renamePreset) => {
            if (!preForm || !preInp) return
            const cur = readSig(signal) || initVals(defs)
            editingId = renamePreset ? renamePreset.id : ''
            preInp.value = renamePreset ? renamePreset.name : suggestPresetName(cur, userPresets.map((p) => p.name))
            if (preSubmit) preSubmit.textContent = renamePreset ? 'Rename' : 'Save'
            preForm.hidden = false
            preInp.focus(); preInp.select?.()
          }

          const renderUserPresets = (val, force) => {
            if (!userPreBox) return
            const cur = val || readSig(signal) || initVals(defs)
            const matched = userPresets.find((p) => sameRecipe(cur, p))
            if (saveBtnEl) {
              const canUpdate = !!(activeUserId && userPresets.some((p) => p.id === activeUserId) && !matched)
              saveBtnEl.textContent = canUpdate ? 'Update' : '+ Save'
              saveBtnEl.title = canUpdate ? 'Update active preset with current tweaks' : 'Save current look as a reusable preset'
            }
            const dark = isDarkMode(cur.mode, parseOklch(cur.toneBg)?.L ?? 1)
            const pKey = `${dark ? 1 : 0}|${showAllPre ? 1 : 0}|${userPresets.map((p) => p.id + ':' + p.name + ':' + p.dna.seed + ':' + p.dna.profile).join(',')}`
            if (force || pKey !== lastPreKey) {
              lastPreKey = pKey
              const focusedId = root.activeElement?.dataset?.userPreset || ''
              userPreBox.replaceChildren()
              if (!userPresets.length) { userPreBox.hidden = true; return }
              userPreBox.hidden = false
              const visible = showAllPre ? userPresets : userPresets.slice(0, 4)
              visible.forEach((p) => {
                const idx = userPresets.indexOf(p)
                const P = PROFILES[p.dna.profile] || PROFILES.balanced
                const accHex = oklchToHex(projectToProfile(p.dna.seed, p.dna.profile, dark ? 'dark' : 'light', { vividness: p.dna.vividness, hard: false })) || '#2563eb'
                const bgHex = oklchToHex(formatGamutOklch(dark ? 0.17 : 0.97, P.tint, resolveNeutralHue(p.dna.neutral, parseOklch(p.dna.seed)?.H || 257, false, dark, p.dna.warmth))) || '#f8fafc'
                const chip = Object.assign(document.createElement('span'), { className: 'pre-chip' })
                const b = Object.assign(document.createElement('button'), { type: 'button', className: 'pre-btn', title: `${p.name} (double-click or F2 to rename)` })
                b.dataset.userPreset = p.id
                const sw = Object.assign(document.createElement('span'), { className: 'pre-sw' })
                sw.style.background = `linear-gradient(90deg,${bgHex} 50%,${accHex} 50%)`
                b.append(sw, document.createTextNode(p.name))
                b.addEventListener('click', () => {
                  activeUserId = p.id
                  if (typeof globalThis.dmSet === 'function') globalThis.dmSet(sigKey, applyPreset(readSig(signal) || initVals(defs), p, { keepMode: true }))
                })
                b.addEventListener('dblclick', (e) => { e.preventDefault(); openPreForm(p) })
                b.addEventListener('keydown', (e) => { if (e.key === 'F2') { e.preventDefault(); openPreForm(p) } })
                const del = Object.assign(document.createElement('button'), { type: 'button', className: 'pre-del', textContent: '×', title: `Remove ${p.name}` })
                del.setAttribute('aria-label', `Remove ${p.name}`)
                del.addEventListener('click', () => {
                  const removed = userPresets.splice(idx, 1)[0]
                  if (activeUserId === removed.id) activeUserId = ''
                  saveUserPresets(); renderUserPresets(null, true)
                  armUndo(() => { userPresets.splice(idx, 0, removed); saveUserPresets(); renderUserPresets(null, true) }, `Restored ${removed.name}`)
                  ;(undoBtn || saveBtnEl)?.focus?.()
                  announce(`Removed ${removed.name}`)
                })
                chip.append(b, del)
                userPreBox.appendChild(chip)
              })
              if (userPresets.length > 4) {
                const more = Object.assign(document.createElement('button'), { type: 'button', className: 'pre-btn', textContent: showAllPre ? 'Less' : `+${userPresets.length - 4} more` })
                more.addEventListener('click', () => { showAllPre = !showAllPre; renderUserPresets(null, true) })
                userPreBox.appendChild(more)
              }
              if (focusedId) userPreBox.querySelector(`[data-user-preset="${focusedId}"]`)?.focus?.()
            }
            for (const b of userPreBox.querySelectorAll('[data-user-preset]')) {
              const p = userPresets.find((x) => x.id === b.dataset.userPreset)
              const active = !!(p && sameRecipe(cur, p))
              b.classList.toggle('active', active)
              b.setAttribute('aria-pressed', String(active))
            }
          }

          // Clear activeUserId when switching Mood, Resetting, or picking a fresh custom color (prevents accidental preset overwrite)
          const onResetActive = (e) => {
            if (e.target && e.target.closest && e.target.closest('[data-mood],[data-reset]')) activeUserId = ''
          }
          const onCustomSeedInput = (e) => {
            if (customPick && customPick.contains(e.target)) activeUserId = ''
          }
          // Double-click any Level-2 coupled lever slider to snap back to active profile default
          const onLeverDblClick = (e) => {
            const inp = e.target && e.target.closest && e.target.closest('input[data-lever]')
            if (!inp || typeof globalThis.dmSet !== 'function') return
            const cur = readSig(signal) || initVals(defs), P = PROFILES[cur.profile] || PROFILES.balanced, k = inp.dataset.lever
            if (k in P) globalThis.dmSet(sigKey, patchMeta(cur, { [k]: P[k] }))
          }
          root.addEventListener('click', onResetActive, true)
          root.addEventListener('input', onCustomSeedInput, true)
          root.addEventListener('dblclick', onLeverDblClick)

          if (saveBtnEl) {
            saveBtnEl.addEventListener('click', () => {
              const cur = readSig(signal) || initVals(defs)
              const existingIdx = activeUserId ? userPresets.findIndex((p) => p.id === activeUserId) : -1
              if (saveBtnEl.textContent === 'Update' && existingIdx >= 0) {
                const prevItem = userPresets[existingIdx]
                userPresets[existingIdx] = { ...prevItem, ...extractRecipe(cur, appDefs) }
                saveUserPresets(); renderUserPresets(cur, true)
                armUndo(() => { userPresets[existingIdx] = prevItem; saveUserPresets(); renderUserPresets(null, true) }, `Restored ${prevItem.name}`)
                announce(`Updated ${prevItem.name}`)
              } else {
                openPreForm(null)
              }
            })
          }
          if (preInp) {
            preInp.addEventListener('input', () => {
              if (!preSubmit || editingId) return
              const nm = preInp.value.trim().toLowerCase()
              preSubmit.textContent = userPresets.some((p) => p.name.toLowerCase() === nm) ? 'Update' : 'Save'
            })
          }
          if (preCancel) preCancel.addEventListener('click', () => closePreForm(true))
          if (preForm) {
            preForm.addEventListener('submit', (e) => {
              e.preventDefault()
              const nm = (preInp && preInp.value.trim()) || ''
              if (!nm) return
              const cur = readSig(signal) || initVals(defs)
              if (editingId) {
                const idx = userPresets.findIndex((p) => p.id === editingId)
                if (idx >= 0) {
                  const prevName = userPresets[idx].name
                  userPresets[idx] = { ...userPresets[idx], name: nm }
                  saveUserPresets(); renderUserPresets(cur, true)
                  armUndo(() => { userPresets[idx] = { ...userPresets[idx], name: prevName }; saveUserPresets(); renderUserPresets(null, true) }, `Renamed back to ${prevName}`)
                  announce(`Renamed preset to ${nm}`)
                }
              } else {
                const matchIdx = userPresets.findIndex((p) => p.name.toLowerCase() === nm.toLowerCase())
                const rec = extractRecipe(cur, appDefs)
                if (matchIdx >= 0) {
                  const prevItem = userPresets[matchIdx]
                  userPresets[matchIdx] = { ...prevItem, name: nm, ...rec }
                  activeUserId = prevItem.id
                  armUndo(() => { userPresets[matchIdx] = prevItem; saveUserPresets(); renderUserPresets(null, true) }, `Restored ${prevItem.name}`)
                  announce(`Updated ${nm}`)
                } else {
                  const id = 'u_' + Date.now().toString(36) + (userPresets.length)
                  userPresets.push({ id, name: nm, ...rec })
                  activeUserId = id
                  announce(`Saved preset ${nm}`)
                }
                saveUserPresets(); renderUserPresets(cur, true)
              }
              closePreForm(false)
              if (activeUserId) userPreBox?.querySelector(`[data-user-preset="${activeUserId}"]`)?.focus?.()
            })
          }
          const onStorage = (e) => { if (uKey && e.key === uKey) { loadUserPresets(); renderUserPresets(null, true) } }
          window.addEventListener('storage', onStorage)
          const offStdSub = typeof globalThis.dmSub === 'function' ? globalThis.dmSub(host, signal, (v) => { renderSchemes(v); renderUserPresets(v) }) : null
          renderSchemes(); renderUserPresets(null, true)
          cleanups.push(() => {
            root.removeEventListener('click', onResetActive, true)
            root.removeEventListener('input', onCustomSeedInput, true)
            root.removeEventListener('dblclick', onLeverDblClick)
            window.removeEventListener('storage', onStorage)
            offStdSub?.()
          })
        }

        const impBtn = root.querySelector('[data-import-css]')
        if (impBtn) {
          const applyImp = (txt) => {
            if (!txt || typeof globalThis.dmSet !== 'function') return
            globalThis.dmSet(sigKey, importVals(readSig(signal) || initVals(allDefs), txt, allDefs))
            announce('Styles imported')
          }
          const onImp = () => {
            if (dlg && typeof dlg.showModal === 'function') {
              const ta = dlg.querySelector('textarea')
              if (ta) ta.value = ''
              try { dlg.showModal(); ta && ta.focus(); return } catch (_) {}
            }
            applyImp(globalThis.prompt ? globalThis.prompt('Paste JSON or :root { --vars }', '') : '')
          }
          const onDlgClose = () => { if (dlg.returnValue === 'apply') applyImp((dlg.querySelector('textarea') || {}).value) }
          // Safari fallback for <dialog closedby="any"> light-dismiss
          const onDlgClick = (e) => {
            if (e.target !== dlg) return
            const r = dlg.getBoundingClientRect()
            if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dlg.close('cancel')
          }
          const needsClosedByFb = dlg && !('closedBy' in ((globalThis.HTMLDialogElement && HTMLDialogElement.prototype) || {}))
          impBtn.addEventListener('click', onImp)
          if (dlg) dlg.addEventListener('close', onDlgClose)
          if (needsClosedByFb) dlg.addEventListener('click', onDlgClick)
          cleanups.push(() => { impBtn.removeEventListener('click', onImp); if (dlg) dlg.removeEventListener('close', onDlgClose); if (needsClosedByFb) dlg.removeEventListener('click', onDlgClick) })
        }

        // DevTools load only when switched on (opts.tools is the dm-tools.js URL): nobody else pays for them. On for this tab.
        const tg = root.querySelector('.tg')
        if (tg) {
          const KEY = 'dm-tools.on', tools = () => globalThis.dmTools
          const set = (on, open) => {
            tg.setAttribute('aria-pressed', String(on))
            try { on ? sessionStorage.setItem(KEY, '1') : sessionStorage.removeItem(KEY) } catch (_) {}
            if (!on) { tools()?.destroy(); document.getElementById('dm-tools-js')?.remove(); return }
            if (tools()) { if (open) tools().open(tg); return }
            if (document.getElementById('dm-tools-js')) return
            const s = Object.assign(document.createElement('script'), { id: 'dm-tools-js', src: opts.tools })
            // A removed script still runs once fetched: switched off during the load takes the tools down again.
            s.onload = () => tg.getAttribute('aria-pressed') === 'true' ? open && tools()?.open(tg.isConnected ? tg : null) : tools()?.destroy() // an unmounted switch has no box to grow from
            s.onerror = () => set(false)
            document.head.append(s)
          }
          const onTg = () => set(tg.getAttribute('aria-pressed') !== 'true', true)
          tg.addEventListener('click', onTg)
          cleanups.push(() => tg.removeEventListener('click', onTg))
          // Tools the page loaded itself show as on without being remembered for the tab.
          let on = false
          try { on = sessionStorage.getItem(KEY) === '1' } catch (_) {}
          if (tools()) tg.setAttribute('aria-pressed', 'true'); else if (on) set(true, false)
        }

        const preBox = root.querySelector('[data-app-presets]')
        if (preBox && appPresets.length) {
          const storeKey = opts.persist ? `${opts.persist}.presets` : ''
          let custom = []
          if (storeKey) try { const raw = globalThis.localStorage && localStorage.getItem(storeKey); if (raw) { const arr = JSON.parse(raw); if (Array.isArray(arr)) custom = arr } } catch (_) {}
          const saveCustom = () => { if (storeKey) try { globalThis.localStorage && localStorage.setItem(storeKey, JSON.stringify(custom)) } catch (_) {} }
          const colorKeys = appDefs.filter((d) => defKind(d) === 'color' || defKind(d) === 'tone').map((d) => d.key)
          const renderPresets = () => {
            preBox.replaceChildren()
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
                const chip = Object.assign(document.createElement('span'), { className: 'pre-chip' })
                const del = Object.assign(document.createElement('button'), { type: 'button', className: 'pre-del', textContent: '×', title: `Remove ${p.name}` })
                del.setAttribute('aria-label', `Remove ${p.name}`)
                del.addEventListener('click', () => { custom.splice(p._i, 1); saveCustom(); renderPresets() })
                chip.append(b, del)
                preBox.appendChild(chip)
              } else {
                preBox.appendChild(b)
              }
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
            swBox.replaceChildren()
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
            const item = btn && samples.find((s) => s.id === btn.getAttribute('data-sample'))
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
    if (conf.dock) panelEl.setAttribute('dock', conf.dock)

    let stored = null
    if (persist) try { const raw = globalThis.localStorage && localStorage.getItem(persist); if (raw) stored = importVals({}, raw, activeDefs) } catch (_) {}
    let hydrating = !!(stored && Object.keys(stored).length)

    if (root._dmStyleOff) { root._dmStyleOff(); root._dmStyleOff = null }
    if (typeof globalThis.dmScan === 'function') {
      if (!root._dmScanned && created && (hostContainer === root || root.contains(hostContainer))) globalThis.dmScan(root)
      else if (created || !panelEl._dmScanned) globalThis.dmScan(panelEl)
    }

    let fired = false
    const onVal = (val) => {
      if (!val || typeof val !== 'object') return
      const vars = reconcileVars(varRoot, val, activeDefs)
      if (val.mode === 'auto' && hasStd(activeDefs) && supportsLightDark()) {
        const { rootVars, darkOnly } = buildDualVars(val, activeDefs)
        const isDarkNow = vars['color-scheme'] === 'dark'
        applyVars(varRoot, isDarkNow ? { ...rootVars, ...darkOnly } : rootVars)
      } else applyVars(varRoot, vars)
      if (!hydrating) {
        fired = true
        if (persist) try { globalThis.localStorage && localStorage.setItem(persist, JSON.stringify(val)) } catch (_) {}
        if (onChange) onChange(val, vars)
      }
    }
    const offSub = typeof globalThis.dmSub === 'function' ? globalThis.dmSub(root, signal, onVal) : null
    const mqOffs = []
    if (hasStd(activeDefs) && globalThis.matchMedia) {
      const mql = matchMedia('(prefers-color-scheme: dark)')
      const onMq = () => { const cur = readSig(signal); if (cur && cur.mode === 'auto' && typeof globalThis.dmSet === 'function') globalThis.dmSet(pathCamel(signal), patchMeta(cur, { mode: 'auto' })) }
      mql.addEventListener?.('change', onMq)
      mqOffs.push(() => mql.removeEventListener?.('change', onMq))
      for (const q of ['(prefers-contrast: more)', '(prefers-reduced-motion: reduce)', '(prefers-reduced-transparency: reduce)']) {
        const m = matchMedia(q)
        if (m && m.media === q) {
          const fn = () => { const cur = readSig(signal); if (cur && typeof cur === 'object') onVal(cur) }
          m.addEventListener?.('change', fn)
          mqOffs.push(() => m.removeEventListener?.('change', fn))
        }
      }
    }
    root._dmStyleOff = () => { offSub?.(); mqOffs.forEach((f) => f()) }
    root._dmStyleSig = signal

    const hydrate = () => {
      const cur = readSig(signal), hasStored = !!(stored && Object.keys(stored).length)
      const needsDefaults = !cur || typeof cur !== 'object' || conf.appDefs.some((d) => cur[d.key] === undefined)
      hydrating = false
      if ((hasStored || needsDefaults) && typeof globalThis.dmSet === 'function') {
        let merged = { ...initVals(activeDefs), ...(cur && typeof cur === 'object' ? cur : {}), ...(stored || {}) }
        if (hasStored && stored.mode && !stored.toneBg && hasStd(activeDefs)) merged = patchMeta(merged, { mode: stored.mode })
        globalThis.dmSet(pathCamel(signal), merged)
      } else if (!fired && cur && typeof cur === 'object') onVal(cur)
    }

    if (root._dmScanned || !root.hasAttribute('data-m-si') || (typeof document !== 'undefined' && document.readyState !== 'loading')) hydrate()
    else if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', hydrate, { once: true })

    return { root, panel: panelEl, signal, open, help, panelName, defs: activeDefs, anchor, off: root._dmStyleOff }
  }

  const dmStyle = globalThis.dmStyle = {
    defs, panels: {}, FONT_PAIRS, HARMONIES, PROFILES, PROFILE_SCHEMES, NEUTRALS, CONTRASTS, SURFACES, MOTIONS, sampleImages,
    initVals, valsToVars, applyVars, reconcileVars, exportCss, importVals, copy, promptImport, springLinear, motionCss,
    oklchToHex, hexToOklch, oklchToRgb, rgbToOklch, clampChroma, clampChromaP3, parseOklch, formatOklch,
    apcaLc, wcagRatio, contrastInfo, bestOn, cvdDeltaE, contrastBadge, contrastPart, contrastLevel, contrastHelp,
    deriveTheme, deriveSemanticVars, patchMeta, setToken, unpinToken, applyProfile, applyScheme, fitToProfile, projectToProfile,
    extractRecipe, applyPreset, diffProfile, suggestPresetName, leverLabel, diagnose, harmonize,
    extractPaletteFromPixels, extractPaletteFromImage, themeFromPalette, loadImageSrc, loadImageFile,
    panel, pin
  }
})()
