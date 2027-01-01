// @js-check
    const doc = document, win = window, isArr = Array.isArray, assign = Object.assign, byId = (id) => doc.getElementById(id)
    const indexFirst = (s, chars, pos = 0) => {
      let i, first = s.length
      for (let c of chars) if ((i = s.indexOf(c, pos)) >= 0 && i < first) first = i
      return first === s.length ? -1 : first
    }

    const NIL = Object.freeze([])
    const _KEBABS = new Map(), _CAMELS = new Map()
    const toName = (s, k) => {
      if (!s || (k ? s.indexOf('-') < 0 : !/[A-Z]/.test(s))) return s
      const m = k ? _CAMELS : _KEBABS, cached = m.get(s)
      if (cached !== undefined) return cached
      const out = k ? s.replace(/-+([a-zA-Z]?)/g, (_, ch) => ch ? ch.toUpperCase() : '') : s.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase())
      return m.set(s, out), out
    }

    const MOD = '^', TARG = ':', TRIG = '@', ADD = '+'
    const ALL = [MOD, TARG, TRIG, ADD]

    const DOT = '.', ID = '#', NOT = '!', BRACKET_OPEN = '[', BRACKET_CLOSE = ']'
    const NAME_DELIMS = [DOT, BRACKET_OPEN]
    const SEL_LEADS = '#.[*:', SI = 's', EP = DOT, SP = '_'

    const M_WITH_SHAPE = 'with_shape', WC_HOST_ROOT = '_wc'
    const M_ONCE = 'once', M_DEBOUNCE = 'debounce', M_THROTTLE = 'throttle', M_RAF = 'raf', M_PREVENT = 'prevent', M_AND = 'and', M_EQ = 'eq', M_NE = 'ne', M_LT = 'lt', M_GE = 'ge', M_UNIV = '', M_EL = 'el', M_ATTRS = 'attrs', M_SEL_ALL = 'selAll', M_JSOS = 'jsos', M_STAT = 'stat', H_ACCEPT = 'accept', H_CONTENT_TYPE = 'content-type'
    const noProto = () => Object.create(null)
    const ACT_HS_SSE = { [H_ACCEPT]: 'text/event-stream', 'cache-control': 'no-cache', pragma: 'no-cache' }
    const SP_DEFS = assign(noProto(), {
      window: { ta: 1, ev: 'resize' }, document: { ta: 2, ev: 'visibilitychange' },
      history: { ta: 'history' }, form: { ta: 3, ev: 'submit', immediate: 1 },
      interval: { ms: 500, repeat: 1 }, timeout: { ms: 500 }, viewed: { io: 1 }, init: { init: 1 }, media: { mq: 1 }
    })
    const ACT_METHODS = { get: 'GET', post: 'POST', put: 'PUT', patch: 'PATCH', delete: 'DELETE' }, DM_KEY = 'data-m-'
    const DM_NO = DM_KEY + 'no', DM_NO_SCAN = DM_NO + '^scan', NO_SCAN_SEL = '[data-m-no],[data-m-no\\^scan]'
    const inNoScan = (el) => !!el?.closest?.(NO_SCAN_SEL)
    const IT_STATES = new WeakMap(), IT_ATTRS = new WeakMap()
    const isSp = (n) => n.startsWith(SP) && hasOwn(SP_DEFS, n.slice(1))
    const mkIt = (kind, not, root, path, mods = NIL) => ({ kind, not, root, path, mods, sp: kind === SP ? SP_DEFS[root] || null : null, isSi: kind === SI, isEv: kind === EP, isSp: kind === SP, isImmediate: null })
    const mkSi = (root, path = null) => mkIt(SI, null, root, path)
    const mkMod = (not, root, path) => ({ not, root, path, isImmediate: root === 'immediate' ? true : root === 'notImmediate' ? false : null })
    const mkSub = (el, trig, fn = null, siChangeM = null, ev = null, clearId = null) => ({ el, trig, fn, siChangeM, ev, clearId, wch: null, view: 0, own: null, off: null, an: null, av: null, _i: -1, _q: null, _g: null, _w: null })
    const spTarget = (r) => r === 'window' ? win : r === 'document' ? doc : r === 'history' ? win.history : null
    const RE_DIGITS = /^\d+$/
    const parseRef = (dKey, n, pos = 0) => {
      if (!n) return null
      let p = pos, l = n.length
      while (n.startsWith(NOT, p)) ++p
      let not = p == 0 ? null : p % 2 != 0
      let d = indexFirst(n, NAME_DELIMS, p)
      let root = d < 0 ? (p == 0 ? n : n.slice(p)) : n.slice(p, d), kind = EP
      if (root && root.length > 0) {
        const id = root[0] === ID
        if (id || isSp(root)) {
          kind = id ? EP : SP; root = root.slice(1)
          if (!root) return logErr('empty', kind + ':', n, dKey), null
        } else kind = SI, root = toName(root, 1)
      }
      if (d < 0 && !root && not !== null) { logErr('bare', NOT + ':', n); return null }
      if (d < 0 || (n[d] === DOT && d + 1 == l)) return mkIt(kind, not, root, null)
      p = d; let path = []
      while (p >= 0 && p < l) {
        const c = n[p]
        if (c === DOT) {
          const partStart = ++p
          d = indexFirst(n, NAME_DELIMS, p)
          const part = n.slice(partStart, p = d < 0 ? l : d)
          if (!part) { logErr('empty path part:', n, dKey); return null }
          path.push(part[0] === '-' ? part : toName(part, 1))
        } else if (c === BRACKET_OPEN) {
          d = n.indexOf(BRACKET_CLOSE, p + 1)
          if (d < 0) { logErr('missing ]:', n, dKey); return null }
          const part = n.slice(p + 1, d)
          if (!isDigitsOnly(part)) return logErr('non-const idx:', part, n, dKey), null
          path.push(part); p = d + 1
        } else return logErr('bad path token:', n, dKey), null
      }
      return mkIt(kind, not, root, path)
    }
    const parseMod = (dKey, name) => {
      if (!name) return null
      let p = 0, l = name.length
      while (name.startsWith(NOT, p)) ++p
      const not = p == 0 ? null : p % 2 != 0, d = indexFirst(name, NAME_DELIMS, p)
      let root = d < 0 ? (p == 0 ? name : name.slice(p)) : name.slice(p, d)
      if (root) root = toName(root, 1)
      const tail = d < 0 || d + 1 >= l ? '' : name.slice(d + 1)
      if (root === 'const' || root === 'persist' || root === 'sel' || root === M_SEL_ALL || root === 'is' || root === 'if' || root === 'else' || (root === 'toggle' && tail) || ((root === 'inc' || root === 'dec') && /^\d+\.\d+$/.test(tail))) return mkMod(not, root, tail)
      if (root === 'pr') return logErr('^pr removed, use ^ ^ev ^el ^si:', name, dKey), null
      if (root === M_ATTRS) {
        if (!tail || tail[0] !== ID) return mkMod(not, root, { r: '', v: tail })
        const d2 = tail.indexOf(DOT, 1), r = tail.slice(1, d2 < 0 ? tail.length : d2)
        return r ? mkMod(not, root, { r, v: d2 < 0 ? '' : tail.slice(d2 + 1) }) : (logErr('empty attrs mod:', name, dKey), null)
      }
      return mkMod(not, root, !tail ? null : name.indexOf(DOT, p = d + 1) < 0 ? (tail[0] === '-' ? tail : toName(tail, 1)) : parseRef(dKey, name, p))
    }
    const parse = (dKey, p) => { p ??= 'data-'.length
      const n = dKey.length, items = noProto(); items[MOD] = items[TARG] = items[TRIG] = items[ADD] = NIL
      while (p >= 0 && p < n) {
        if ((p = indexFirst(dKey, ALL, p)) < 0) { p = n; break }
        const t = dKey[p]; let item = null
        if (++p < n) {
          const end = indexFirst(dKey, ALL, p), name = dKey.slice(p, p = end < 0 ? n : end)
          if (name) item = t == MOD ? parseMod(dKey, name) : parseRef(dKey, name)
        }
        if (!item) continue
        if (t == MOD) {
          items[MOD] === NIL ? (items[MOD] = [item]) : items[MOD].push(item)
          if (item.isImmediate !== null) items[MOD].isImmediate = item.isImmediate
          continue
        }
        let localMods = null
        while (p < n && dKey[p] == MOD) {
          const end = indexFirst(dKey, ALL, ++p), mod = parseMod(dKey, dKey.slice(p, p = end < 0 ? n : end))
          if (!mod) continue
          localMods ? localMods.push(mod) : (localMods = [mod])
          if (mod.isImmediate !== null) localMods.isImmediate = mod.isImmediate
        }
        const globalMods = items[MOD], ts = items[t]
        item.mods = localMods ? globalMods.length ? localMods.concat(globalMods) : localMods : globalMods
        item.isImmediate = localMods?.isImmediate ?? globalMods.isImmediate ?? null
        ts === NIL ? (items[t] = [item]) : ts.push(item)
      }
      if (p < n) warn('unparsed tail:', dKey.slice(p), dKey)
      return [items, p]
    }

    const _parseCache = new Map()
    const setCap = (m, k, v, cap) => (m.set(k, v).size > cap && m.delete(m.keys().next().value), v)
    const parseCached = (dKey) => _parseCache.get(dKey) || setCap(_parseCache, dKey, parse(dKey)[0], 2048)

    const FN_ARGS = ['dm', 'el', 'trig', 'val', 'detail', 'wc']

    // <html data-nonce="..">: compile through a nonce'd <script>, so a CSP without 'unsafe-eval' still runs expressions
    const NONCE = doc.documentElement.dataset.nonce
    let _ttP
    const getTt = () => globalThis.dmTrustedPolicy || (_ttP !== undefined ? _ttP : (_ttP = (() => { try { return globalThis.trustedTypes?.createPolicy?.('dmax', { createHTML: s => s, createScript: s => s }) || null } catch (_) { return globalThis.trustedTypes?.defaultPolicy || null } })()))
    const ttHtml = (h) => getTt()?.createHTML?.(h) ?? h
    const mkScript = (txt) => { const s = doc.createElement('script'); s.setAttribute('nonce', NONCE), s.text = getTt()?.createScript?.(txt) ?? txt, doc.head.appendChild(s).remove(); return s.f }
    const mkFn = (args, body) => {
      if (!NONCE) return Function(...args, body)
      const f = mkScript(`document.currentScript.f=function(${args}){${body}}`)
      if (!f) throw new SyntaxError('not compiled (syntax error or CSP nonce mismatch)')
      return f
    }
    const _compiledFnCache = new Map()
    // bounded: morph rebinds changed values, so server-made expressions (ids, times) would grow it for the page's life
    const cacheFn = (key, fn) => setCap(_compiledFnCache, key, fn, 1024)
    const RE_STMT_START = /^\s*(?:return|const|let|var|if|for|while|do|switch|try|throw)\b/
    const exprEnd = (s) => {
      if (RE_STMT_START.test(s)) return -1
      if (!s.includes(';')) return s.length
      let semi = -1, tok = 0
      for (let i = 0, d = 0, q = ''; i < s.length; ++i) {
        const c = s[i], n = s[i + 1]
        if (q) { if (c === '\\') ++i; else if (c === q) q = '' }
        else if (c === '/' && n === '/') { i = s.indexOf('\n', i + 2); if (i < 0) break }
        else if (c === '/' && n === '*') { i = s.indexOf('*/', i + 2); if (i < 0) break; ++i }
        else if (c === ' ' || c === '\t' || c === '\n' || c === '\r') continue
        else if (semi >= 0 && c !== ';') return -1
        else if (c === ';' && d === 0) { if (semi < 0) semi = i }
        else {
          tok = 1
          if (c === "'" || c === '"' || c === '`') q = c
          else if (c === '(' || c === '{' || c === '[') ++d
          else if (c === ')' || c === '}' || c === ']') { if (d > 0) --d }
        }
      }
      return semi < 0 ? s.length : tok ? semi : -1
    }
    const fnBody = (val) => {
      const end = exprEnd(val), body = end < 0 ? val : `return(${val.slice(0, end)}\n)`
      return `try{ ${body} }catch(e){ console.error('[dmax]','eval:',e.message,${JSON.stringify(val)}); return }`
    }
    const RE_NUM = /^-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?$/
    const idValFn = (a, b, c, v) => v
    const M_CONSTS = assign(noProto(), { null: null, true: true, false: false, undefined: undefined })
    const tryFastFn = (() => {
      const ROOT_FNS = [a => a, (a, b) => b, (a, b, c) => c, idValFn, (a, b, c, d, e) => e, (a, b, c, d, e, w) => w]
      const REF = `(!{1,2}|\\+)?(val|dm|wc|el|detail|trig)((?:\\??\\.[A-Za-z_$][\\w$]*|\\[\\d+\\])*)`
      const ATM = `(?:'[^'\\\\]*'|"[^"\\\\]*"|-?\\d+(?:\\.\\d+)?|true|false|null|undefined|(?:${REF.replace(/\((?!\?:)/g, '(?:')}))`
      const OP = `(?:===|!==|==|!=|>=|<=|\\|\\||\\?\\?|&&|[+\\-*/%><])`
      const RE_REF = new RegExp(`^${REF}$`), RE_BIN = new RegExp(`^(${ATM})\\s*(${OP})\\s*(${ATM})$`)
      const getOpt = (o, p) => { for (let i = 0; i < p.length; ++i) { if (o == null) return; o = o[p[i]] } return o }
      const ev = (x,a,b,c,d,e,w) => x[0] ? x[1] : x[1](a,b,c,d,e,w)
      const applyOp = (o, a, b) => o === '+' ? a + b : o === '-' ? a - b : o === '*' ? a * b : o === '/' ? a / b : o === '%' ? a % b : o === '===' ? a === b : o === '!==' ? a !== b : o === '==' ? a == b : o === '!=' ? a != b : o === '>' ? a > b : o === '<' ? a < b : o === '>=' ? a >= b : a <= b
      const atom = (s) => {
        if (s in M_CONSTS) return [1, M_CONSTS[s]]
        if (RE_NUM.test(s)) return [1, +s]
        if ((s[0] === "'" || s[0] === '"') && s.length > 1 && s[s.length - 1] === s[0] && s.indexOf(s[0], 1) === s.length - 1 && !s.includes('\\')) return [1, s.slice(1, -1)]
        const m = RE_REF.exec(s)
        if (!m) return null
        const [, u, r, t] = m, segs = t ? t.match(/[A-Za-z_$][\w$]*|\d+/g) : null
        let f = ROOT_FNS[FN_ARGS.indexOf(r)]
        if (segs) {
          const k = segs[0], rf = f
          f = r === 'dm' ? (segs.length > 1 ? ((rest) => a => getOpt(a === DM ? _dm.get(k) : a?.[k], rest))(segs.slice(1)) : a => a === DM ? _dm.get(k) : a?.[k])
            : segs.length === 1 ? (a,b,c,d,e,w) => rf(a,b,c,d,e,w)?.[k] : (a,b,c,d,e,w) => getOpt(rf(a,b,c,d,e,w), segs)
        }
        return [0, u ? (a,b,c,d,e,w) => u === '!' ? !f(a,b,c,d,e,w) : u === '!!' ? !!f(a,b,c,d,e,w) : +f(a,b,c,d,e,w) : f]
      }
      const scanUnq = (s, fn) => {
        for (let i = 0, q = ''; i < s.length; ++i) {
          const c = s[i]
          if (q) { if (c === '\\') return 0; if (c === q) q = '' }
          else if (c === "'" || c === '"') q = c
          else if (fn(c, i) === 0) return 0
        }
        return 1
      }
      const splitAdd = (s) => {
        const ps = []; let st = 0
        if (!scanUnq(s, (c, i) => { if (c === '+') { const a = atom(s.slice(st, i).trim()); if (!a) return 0; ps.push(a); st = i + 1 } })) return null
        const last = atom(s.slice(st).trim()); if (!last || ps.length < 2) return null; ps.push(last)
        return (a,b,c,d,e,w) => { let r = ev(ps[0],a,b,c,d,e,w); for (let i = 1; i < ps.length; ++i) r += ev(ps[i],a,b,c,d,e,w); return r }
      }
      const bin = (s) => {
        const sp = s.indexOf(' '), a = sp < 0 || s[0] === "'" || s[0] === '"' ? atom(s) : null
        if (a) return a[0] ? () => a[1] : a[1]
        if (sp === 3 && s.charCodeAt(0) === 118 && s.startsWith('val + ') && RE_NUM.test(s.slice(6))) { const rv = +s.slice(6); return (a, b, c, v) => v + rv }
        const m = RE_BIN.exec(s)
        if (!m) return s.includes('+') ? splitAdd(s) : null
        const la = atom(m[1]), op = m[2], ra = atom(m[3])
        if (op === '||' || op === '??' || op === '&&') return (a,b,c,d,e,w) => op === '||' ? ev(la,a,b,c,d,e,w) || ev(ra,a,b,c,d,e,w) : op === '??' ? ev(la,a,b,c,d,e,w) ?? ev(ra,a,b,c,d,e,w) : ev(la,a,b,c,d,e,w) && ev(ra,a,b,c,d,e,w)
        if (la[0] && ra[0]) { const c = applyOp(op, la[1], ra[1]); return () => c }
        if (!la[0] && ra[0] && la[1] === idValFn && op === '+') { const rv = ra[1]; return (a, b, c, v) => v + rv }
        return (a,b,c,d,e,w) => applyOp(op, ev(la,a,b,c,d,e,w), ev(ra,a,b,c,d,e,w))
      }
      return (raw) => {
        const s = raw.trim(); if (!s) return idValFn
        if (s.length > 160 || s.includes('++') || s.includes('--')) return null
        const fn = bin(s); if (fn || !s.includes('?')) return fn
        let qi = -1, ci = -1
        if (!scanUnq(s, (c, i) => c === '?' && s[i + 1] !== '.' && s[i + 1] !== '?' && s[i - 1] !== '?' ? (qi < 0 ? (qi = i, 1) : 0) : c === ':' && qi >= 0 ? (ci < 0 ? (ci = i, 1) : 0) : 1) || qi < 1 || ci <= qi + 1) return null
        const cf = bin(s.slice(0, qi).trim()), tf = bin(s.slice(qi + 1, ci).trim()), ff = bin(s.slice(ci + 1).trim())
        return cf && tf && ff ? (a,b,c,d,e,w) => cf(a,b,c,d,e,w) ? tf(a,b,c,d,e,w) : ff(a,b,c,d,e,w) : null
      }
    })()
    const compileFn = (dVal, dKey, args = FN_ARGS) => {
      const val = '' + dVal, cacheKey = args === FN_ARGS ? val : null
      if (cacheKey !== null && _compiledFnCache.has(cacheKey)) return _compiledFnCache.get(cacheKey)
      let fn = cacheKey !== null ? tryFastFn(val) : null
      if (!fn) try { fn = mkFn(args, fnBody(val)) }
      catch (e) { logErr(`compile ${dKey}:`, e.message, val); return }
      if (cacheKey !== null) cacheFn(cacheKey, fn)
      return fn
    }
    const isLitUrl = (s) => /^(?:\/|https?:\/\/)\S*$/.test(s) && !/['"`]/.test(s)
    const walkKids = (el, fn) => { if (el.shadowRoot) fn(el.shadowRoot); if (el.tagName !== 'TEMPLATE') for (let ch = el.firstElementChild; ch; ch = ch.nextElementSibling) fn(ch) }
    const precompile = (roots) => {
      if (!NONCE) return
      const keys = new Set(), bodies = []
      const walk = (el) => {
        if (el.hasAttributes?.()) {
          if (noScan(el)) return
          for (const a of el.attributes) {
            const n = a.name, v = a.value
            if (!v || n.charCodeAt(0) !== 100 || n.indexOf(DM_KEY)) continue
            const c = n.charCodeAt(7), c8 = n.charCodeAt(8)
            if (c === 119 || c === 110 || c === 105 || c === 118 || (c === 115 && c8 === 105) || (c === 100 && c8 === 98)) continue
            if ((c === 103 || c === 112 || c === 100) && /^data-m-(?:get|post|put|patch|delete)\b/.test(n) && isLitUrl(v)) continue
            if (!keys.has(v) && !_compiledFnCache.has(v)) { const fast = tryFastFn(v); if (fast) cacheFn(v, fast); else keys.add(v), bodies.push(`function(${FN_ARGS}){${fnBody(v)}}`) }
          }
        }
        walkKids(el, walk)
      }
      for (const r of roots) if (r) walk(r)
      if (!keys.size) return
      const fns = mkScript(`document.currentScript.f=[${bodies.join(',')}]`)
      if (fns) { let i = 0; for (const k of keys) cacheFn(k, fns[i++]) }
    }

    const _dm = new Map()
    const _wcSubs = new WeakMap(), _wcRoots = new WeakMap()
    const WC_SCOPES = new WeakSet(), WC_NO_CHILDREN = new WeakSet(), _wcLoose = new Set()
    let _wcCount = 0
    const isWcRoot = (root) => root === WC_HOST_ROOT
    // Nearest ancestor with initialized _wc (or el itself).
    const resolveWcHost = (el) => {
      for (let c = el; c; c = c.parentNode || c.host) if (isObj(c._wc)) return c
      return el || null
    }
    const getWcObj = (el) => _wcCount && el ? (resolveWcHost(el)?._wc ?? null) : null
    // Host _wc subs plus any loose descendants registered before host got _wc (skipping nested WC_SCOPES).
    const isDescOf = (el, anc) => { for (let c = el; c; c = c.parentNode || c.host) if (c === anc) return true; return false }
    const getWcSubsFor = (host) => {
      const out = (_wcSubs.get(host) || NIL).slice()
      if (_wcLoose.size) for (const sub of _wcLoose) {
        if (sub.wch === host || !isDescOf(sub.el, host)) continue
        const h = resolveWcHost(sub.el)
        if (h === host || !WC_SCOPES.has(h)) out.push(sub)
      }
      return out
    }
    const DM = new Proxy({}, {
      get: (_, k) => _dm.get(k), set: (_, k, v) => (_dm.set(k, v), true), has: (_, k) => _dm.has(k),
      ownKeys: () => Array.from(_dm.keys()),
      getOwnPropertyDescriptor: (_, k) => _dm.has(k) ? { value: _dm.get(k), enumerable: true, configurable: true } : undefined
    })

    const isBadKey = (k) => k === '_' + '_proto__' || k === 'constructor' || k === 'prototype'
    const ensurePath = (o, p, n = p.length) => { for (let i = 0, k; i < n; ++i) { if (isBadKey(k = p[i])) return null; o = isObj(o[k]) ? o[k] : (o[k] = noProto()) } return o }
    const ensureWcObj = (h) => isObj(h._wc) ? h._wc : (h._wc = noProto(), ++_wcCount, h._wc)
    const initWcStore = (host, path, val) => {
      WC_SCOPES.add(host)
      if (!path || !path.length) { if (!host._wc) ++_wcCount; host._wc = isObj(val) ? val : noProto(); return }
      const l = path.at(-1), p = isBadKey(l) ? null : ensurePath(ensureWcObj(host), path, path.length - 1); if (p) p[l] = val
    }

    const coerceLike = (raw, sample) => typeof sample === 'number' ? (+raw === +raw ? +raw : sample) : typeof sample === 'boolean' ? raw !== 'false' && raw !== '0' && raw !== '' : raw
    const bindSiSync = (el, dKey, roots, persistMod, useSession, useQuery) => {
      if (!roots.length) return
      const elSubs = el ? upsert(_cleanupBoundSubs, el) : null
      const watchRoots = (fn) => { for (const r of roots) { const sub = mkSub(el, mkSi(r), fn, SI_CHANGED_ANY); pushSub(_subs, r, sub, 1), elSubs?.push(sub) } }
      if (persistMod || useSession) {
        let st = null; try { st = useSession ? sessionStorage : localStorage } catch (_) {}
        const sk = persistMod?.path || 'dmax'
        if (st) {
          try { const saved = JSON.parse(st.getItem(sk) || 'null'); if (isPlainObj(saved)) for (const r of roots) if (hasOwn(saved, r)) setSiAndNotifySubsNDeep(dKey, mkSi(r), saved[r], el) } catch (_) {}
          watchRoots(() => { try { const cur = JSON.parse(st.getItem(sk) || '{}'), out = isPlainObj(cur) ? cur : {}; for (const r of roots) out[r] = _dm.get(r); st.setItem(sk, JSON.stringify(out)) } catch (_) {} })
        }
      }
      if (useQuery && typeof location !== 'undefined') {
        const samples = noProto(); for (const r of roots) samples[r] = _dm.get(r)
        let inPop = 0
        const withPop = (fn) => { inPop = 1; try { fn() } finally { inPop = 0 } }, curQs = () => new URLSearchParams(location.search)
        const readQ = (reset) => {
          const qs = curQs()
          for (const r of roots) { const k = qs.has(r) ? r : qs.has(toName(r, 0)) ? toName(r, 0) : null; if (k || reset) setSiAndNotifySubsNDeep(dKey, mkSi(r), k ? coerceLike(qs.get(k), samples[r]) : samples[r], el) }
        }
        withPop(readQ)
        watchRoots(() => {
          if (inPop) return
          const qs = curQs()
          for (const r of roots) { const v = _dm.get(r); isNil(v) || v === '' ? (qs.delete(r), qs.delete(toName(r, 0))) : qs.set(r, '' + v) }
          const q = qs.toString(), nextUrl = location.pathname + (q ? '?' + q : '') + location.hash
          if (nextUrl === location.pathname + location.search + location.hash) return
          withPop(() => { try { history[useQuery.path === 'push' ? 'pushState' : 'replaceState'](history.state, '', nextUrl) } catch (_) {} })
        })
        const onPop = () => { if (!inPop) withPop(() => readQ(1)) }
        const nav = win.navigation, nTa = nav?.addEventListener ? nav : win, nEv = nTa === nav ? 'currententrychange' : 'popstate'
        nTa.addEventListener(nEv, onPop), elSubs?.push({ off: () => nTa.removeEventListener(nEv, onPop) })
      }
    }
    const dmSi = (el, dKey, dVal) => {
      const it = parseCached(dKey), tars = it[TARG]
      let persistMod = null, useSession = false, useQuery = null, badMod = false
      for (const m of it[MOD]) m.root === 'persist' ? (persistMod = m) : m.root === 'session' ? (useSession = true) : m.root === 'query' ? (useQuery = m) : (badMod = true)
      if (badMod || it[TRIG].length || it[ADD].length) warn('targets only:', dKey)
      let val = null
      if (dVal) {
        const tr = dVal.trim()
        if (tr[0] === '{' || tr[0] === '[') try { val = JSON.parse(tr) } catch (_) { val = NIL }
        else val = NIL
        if (val === NIL) { const fn = compileFn(dVal, dKey); if (!fn) return; val = fn(DM, el, null, null, null, getWcObj(el)) }
      }
      const roots = []
      if (!tars.length) {
        if (!(isObj(val))) return logErr('object value expected:', dKey, dVal)
        for (const t in val) { const r = toName(t, 1); setSiAndNotifySubsNDeep(dKey, mkSi(r), val[t], el); roots.push(r) }
      } else for (const t of tars) {
        if (t.kind != SI) { logErr('signal targets only:', t, dKey); continue }
        if (t.mods.length) warn('mods ignored:', t.mods, dKey)
        if (isWcRoot(t.root)) { if (!el) { logErr('dmSi :_wc needs a host element:', dKey); continue } initWcStore(el, t.path, val) }
        else _dm.set(t.root, val), roots.push(t.root)
      }
      if (persistMod || useSession || useQuery) bindSiSync(el, dKey, roots, persistMod, useSession, useQuery)
    }

    // data-m-dbg renders the current dm state as formatted JSON into the node.
    const dmDbg = (el) => { if (el) {_debugEls.add(el); updateDebug() } }
    const getElById = (id, dKey, el = byId(id)) => el || (logErr(`no #${id}:`, dKey), null)
    const isCtlTag = (t) => t === 'INPUT' || t === 'SELECT' || t === 'TEXTAREA'
    const getDefaultPr = (el) => { const t = el.type, n = el.tagName; return t === 'checkbox' || t === 'radio' ? 'checked' : n === 'DETAILS' ? 'open' : isCtlTag(n) || n && n.indexOf('-') >= 0 && 'value' in el ? 'value' : 'textContent' }
    const getDefaultEv = (el) => { const n = el.tagName; return n === 'FORM' ? 'submit' : n === 'DETAILS' ? 'toggle' : isCtlTag(n) ? 'change' : 'click' }
    const getElPrVal = (el, prPath) => {
      if (!el) return null
      const prop = prPath && prPath.length ? prPath[0] : getDefaultPr(el)
      let val = el[prop]
      if (val === undefined) val = getA(el, toName(prop, 0))
      return prPath && prPath.length > 1 ? getPrVal(val, prPath, -1, 1) : val
    }

    const isDefaultPrName = (el, prop) => prop === 'value' || prop === 'checked' || prop === 'textContent' || (prop === 'open' && el.tagName === 'DETAILS')
    const isNil = (v) => v === null || v === undefined, isObj = (v) => !!v && typeof v === 'object', isStr = (v) => typeof v === 'string', isFn = (v) => typeof v === 'function'

    const getPrVal = (obj, path, depth = -1, off = 0) => {
      if (isNil(obj) || !path) return obj
      let v = obj, n = depth == -1 || depth > path.length - off ? path.length - off : depth
      for (let i = 0; i < n; ++i) if (isNil(v = v[path[i + off]])) return v
      return v
    }

    const VAL_CHANGE_DEPTH_MAX = 32
    const valChangedDeep = (before, after, depth = 0) => {
      if (before === after) return false
      if (depth >= VAL_CHANGE_DEPTH_MAX) { warn('too deep to diff, treated as changed at depth', depth); return true }
      const b = before, a = after
      if (isArr(b)) { // means b is also an array
        if (!isArr(a) || b.length != a.length) return true
        for (let i = 0; i < b.length; ++i) if (valChangedDeep(b[i], a[i], depth + 1)) return true
      } else if (isObj(b)) {
        if (!isObj(a)) return true
        for (const k in b) if (hasOwn(b, k) && (!hasOwn(a, k) || valChangedDeep(b[k], a[k], depth + 1))) return true
        for (const k in a) if (hasOwn(a, k) && !hasOwn(b, k)) return true
      } else return true
      return false
    }

    const valEq = (a, b) => a === b || (isObj(a) && isObj(b) && !valChangedDeep(a, b))
    const deepActiveEl = () => { let a = doc.activeElement; while (a?.shadowRoot?.activeElement) a = a.shadowRoot.activeElement; return a }
    const RE_LIVE_INP = /^(?:number|date|time|datetime-local)$/, forOwn = (o, fn) => { for (const k in o) if (hasOwn(o, k)) fn(k, o[k]) }
    const setCssV = (s, k, v, c = k[0] === '-' ? k : '--' + toName(k, 0)) => s.getPropertyValue(c) !== '' + v && s.setProperty(c, v)
    const setText = (el, val) => {
      const s = val == null ? '' : '' + val, fc = el.firstChild
      if (!fc) return s && (el.textContent = s), s
      if (s && !fc.nextSibling && fc.nodeType === TEXT_NODE) return fc.nodeValue !== s && (fc.nodeValue = s), s
      return el.textContent !== s && (el.textContent = s), s
    }
    const getTarObj = (tar, el, dKey) => tar.isSp ? spTarget(tar.root) : tar.root ? getElById(tar.root, dKey) : el
    const setPr = (el, dKey, tar, val) => {
      if (!(tar.isEv || tar.isSp)) return null
      let obj = getTarObj(tar, el, dKey)
      const path = tar.path; let prop = !path ? getDefaultPr(obj) : null
      if (path && path.length) { if (path.some(isBadKey)) return null; obj = getPrVal(obj, path, path.length - 1), prop = path.at(-1) }
      if (!obj || !prop) return logErr('no property:', tar, dKey)
      try {
        if (prop === 'textContent') return setText(obj, val)
        const cur = obj[prop]
        if (isFn(cur)) return isArr(val) ? cur.apply(obj, val) : cur.call(obj, val)
        if (prop === 'style' && isPlainObj(val) && cur) for (const k in val) k in cur ? (!valEq(cur[k], val[k]) && (cur[k] = val[k])) : setCssV(cur, k, val[k])
        else if (isFn(obj.setProperty) && !(prop in obj)) setCssV(obj, prop, val)
        else {
          const nv = val == null && prop === 'value' && isCtlTag(obj.tagName) ? '' : val
          if (prop === 'value' && obj === deepActiveEl() && obj.tagName === 'INPUT' && RE_LIVE_INP.test(obj.type) && (obj.validity?.badInput || (cur === '' && (nv === 0 || nv === '0')))) return cur
          if (!valEq(cur, nv)) obj[prop] = nv
        }
      } catch (e) { logErr('set property:', e.message, tar, el) }
      return obj[prop]
    }

    const applyClVal = (adds, taEl, val) => { for (const a of adds) taEl.classList.toggle(a.kb || (a.kb = toName(a.root, 0)), a.not ? !val : !!val) }

    // Show restores the element's own inline display (or none at all); no getComputedStyle, which forced a style pass per bound element.
    // ^hidden / ^until-found toggle the native hidden attribute instead of inline style (CSP-clean + @starting-style compatible).
    const applyDisplayValue = (taEl, inline, val, mode) => {
      if (mode) {
        const want = val ? null : mode === 'untilFound' ? 'until-found' : ''
        if (getA(taEl, 'hidden') !== want) want === null ? taEl.removeAttribute('hidden') : taEl.setAttribute('hidden', want)
        return
      }
      const d = taEl.style.display
      if (!val) { if (d !== 'none') taEl.style.display = 'none' }
      else {
        if (taEl.hidden) taEl.hidden = false
        if (inline) { if (d !== inline) taEl.style.display = inline }
        else if (d) taEl.style.removeProperty('display')
      }
    }

    const diffShapeShallow = (before, after) => {
      let b = before, a = after
      if (!isObj(b)) b = NIL
      if (!isObj(a)) a = NIL
      if (isArr(b)) {
        if (isArr(a)) {
          const al = a.length, bl = b.length
          return al == bl ? null : al > bl ? { addedRange: [bl, al - bl] } : { removedRange: [al, bl - al] }
        }
        return { added: Object.keys(a), removedRange: [0, b.length] }
      }
      if (isArr(a)) return { removed: Object.keys(b), addedRange: [0, a.length] }
      let added = [], removed = []
      for (const k in a) if (!(k in b)) added.push(k)
      for (const k in b) if (!(k in a)) removed.push(k)
      return added.length ? (removed.length ? { added, removed } : { added }) : (removed.length ? { removed } : null)
    }

    const samePath = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]), SI_CHANGED_ANY = 0, SI_CHANGED_WITH_SHAPE = 1, SI_CHANGED_SHAPE_ONLY = 2
    const MV_UNIV = 0, MV_SI = 1, MV_EV = 2, MV_ATTRS = 3, MV_SEL = 4, MV_SEL_ALL = 5, MV_EL = 6, MV_CONST = 7, MV_IS = 8, MV_IF = 9, MV_ELSE = 10
    const parseLit = (s) => (s = s == null ? '' : '' + s) in M_CONSTS ? M_CONSTS[s] : RE_NUM.test(s) ? +s : s
    const MF_ONCE = 1, MF_ALWAYS = 2, MF_PREVENT = 4, MF_NUM = 8, MF_RW = 16, MF_RAF = 32, MF_STR = 64, MF_BOOL = 128
    const compileTrMods = (tr, globMods) => compileMods(tr, tr.mods.length ? tr.mods : globMods)
    const modPath = (x) => x == null ? NIL : x.kind ? x.root ? x.path?.length ? [x.root, ...x.path] : [x.root] : x.path || NIL : isArr(x) ? x : [x]
    const M_FLAGS = assign(noProto(), { [M_ONCE]: MF_ONCE, always: MF_ALWAYS, [M_PREVENT]: MF_PREVENT, num: MF_NUM, str: MF_STR, bool: MF_BOOL, [M_RAF]: MF_RAF, rw: MF_RW })
    const EMPTY_MOD = Object.freeze({ f: 0, d: 0, t: 0, p: null, rm: NIL, c: SI_CHANGED_ANY, j: null })
    const compileMods = (tr, mods) => {
      if (!mods.length) return EMPTY_MOD
      const isTimer = tr.sp?.ms != null, rm = []
      let f = 0, d = 0, t = 0, p = null, c = SI_CHANGED_ANY, j = null
      for (const m of mods) {
        const r = m.root
        if (r in M_FLAGS) f |= M_FLAGS[r]
        else if (r in M_CONSTS) rm.push({ s: MV_CONST, v: M_CONSTS[r] })
        else if (r === M_WITH_SHAPE) c = SI_CHANGED_WITH_SHAPE
        else if (r === 'shape_only') c = SI_CHANGED_SHAPE_ONLY
        else if (r === M_EL) rm.push({ s: MV_EL, r: m.path?.root || '', v: m.path?.path || NIL })
        else if (r === M_ATTRS) rm.push({ s: MV_ATTRS, r: m.path?.r || '', v: m.path?.v || '' })
        else if (r === 'sel' || r === M_SEL_ALL) rm.push({ s: r === 'sel' ? MV_SEL : MV_SEL_ALL, v: m.path || '' })
        else if (r === 'si' || r === 'ev' || r === M_UNIV) rm.push({ s: r === 'si' ? MV_SI : r === 'ev' ? MV_EV : MV_UNIV, v: modPath(m.path) })
        else if (r === 'const') rm.push({ s: MV_CONST, v: parseLit(m.path) })
        else if (r === 'is' || r === 'if' || r === 'else') rm.push({ s: r === 'is' ? MV_IS : r === 'if' ? MV_IF : MV_ELSE, v: parseLit(m.path), n: !!m.not })
        else if (r === M_JSOS) j = m.path ?? 2
        else if (!isTimer && r === M_DEBOUNCE) d = +(resolveMPathVal(m.path) ?? 500) || 500
        else if (!isTimer && r === M_THROTTLE) t = +(resolveMPathVal(m.path) ?? 500) || 500
        else if (r in PERMIT_MODS) p = p ? p.push ? (p.push(m), p) : [p, m] : m
      }
      return { f, d, t, p, rm, c, j }
    }
    const getTrPrTa = (el, dKey, tr, mod, usePrPath = true) => {
      const taEl = tr.root ? getElById(tr.root, dKey) : el
      if (!taEl) return null
      let ev = tr.path?.[0] ?? null, prPath = null
      if (ev && isDefaultPrName(taEl, ev)) prPath = tr.path, ev = getDefaultEv(taEl)
      const rm = mod.rm, elRm = rm.find(r => r.s === MV_EL && r.r), valRm = rm.find(r => r.s === MV_UNIV && r.v.length)
      const readEl = elRm ? (getElById(elRm.r, dKey) || taEl) : taEl
      const readPath = (valRm || rm.find(r => r.s === MV_ATTRS) || rm.find(r => r.s === MV_SEL || r.s === MV_SEL_ALL))?.v ?? prPath
      if (usePrPath && valRm && !elRm) prPath = valRm.v
      return { taEl, readEl, ev: ev ?? getDefaultEv(taEl), prPath, readPath, tar: mkIt(EP, null, tr.root, prPath, NIL) }
    }
    const PERMIT_MODS = assign(noProto(), { [M_AND]: 1, [M_EQ]: 1, [M_NE]: 1, [M_LT]: 1, gt: 1, le: 1, [M_GE]: 1 })
    const getSiVal = (it, host, s = isWcRoot(it.root) ? ((host = resolveWcHost(host)) ? (host._wc ||= noProto()) : null) : _dm.get(it.root)) => it.path ? getPrVal(s, it.path) : s
    const getSiValOrIt = (it, host) => !it.kind ? it : it.not ? !getSiVal(it, host) : getSiVal(it, host)
    const resolveMPathVal = (v, host) => {
      if (v?.kind) return getSiValOrIt(v, host)
      if (!isStr(v) || RE_NUM.test(v)) return v
      if (!isWcRoot(v) && _dm.has(v)) return _dm.get(v)
      const p = parseRef('mod', v)
      return !p?.kind || (p.isSi && !p.path && !isWcRoot(p.root) && !_dm.has(p.root)) ? v : getSiValOrIt(p, host)
    }

    const dmJsos = (v, sp = 2) => isStr(v) ? v : JSON.stringify(v, null, +(resolveMPathVal(sp) ?? 2) || 0)
    const resolveHtmlSelector = (mPath, v = resolveMPathVal(mPath)) => isStr(v) && v ? (SEL_LEADS.includes(v[0]) ? v : '#' + v) : ''
    const mkOrStatSi = (mod, fallbackRoot) => {
      if (!mod) return null
      const p = mod.path
      return isStr(p) ? mkSi(p || fallbackRoot) : p?.isSi ? p : mkSi(fallbackRoot)
    }
    const STAT_KEYS = ['busy', 'complete', 'open', 'close', 'err', 'code', 'abort']
    const defStatSi = (stat, host) => {
      if (!stat) return null
      const wc = isWcRoot(stat.root), h = wc ? resolveWcHost(host) : null
      if (wc && !h) return null
      let cur = wc ? ensureWcObj(h) : _dm.get(stat.root), parent = isObj(cur) ? cur : (_dm.set(stat.root, cur = noProto()), cur)
      if (stat.path && !(parent = ensurePath(parent, stat.path))) return null
      for (let i = 0; i < STAT_KEYS.length; ++i) if (!hasOwn(parent, STAT_KEYS[i])) parent[STAT_KEYS[i]] = i < 4 ? false : null
      return stat
    }
    const mkActStats = (mod, host) => {
      const stat = defStatSi(mkOrStatSi(mod, M_STAT), host)
      if (!stat) return null
      const { root, path } = stat, out = noProto()
      for (const k of STAT_KEYS) out[k] = { root, path: path ? path.concat(k) : [k] }
      return out
    }

    const isJsonContentType = (ct) => /application\/json|\+json(?:[;\s]|$)/i.test(ct || '')
    const isPlainObj = (val) => isObj(val) && !isArr(val)
    const hasOwn = Object.hasOwn || ((obj, key) => Object.prototype.hasOwnProperty.call(obj, key))
    const cloneOwnProps = (o) => assign(noProto(), o), mergeActHs = (b, e) => !b ? e || noProto() : !e ? b : assign(noProto(), b, e)
    const buildActBaseHs = (j, tx, h, fm, sse, nc) => { const hs = noProto(); j ? (hs[H_CONTENT_TYPE] = hs[H_ACCEPT] = 'application/json') : fm ? (hs[H_CONTENT_TYPE] = 'application/x-www-form-urlencoded') : tx && (hs[H_CONTENT_TYPE] = 'text/plain;charset=UTF-8'); h && (hs[H_ACCEPT] = 'text/html'); sse && (hs[H_ACCEPT] = 'text/event-stream'); (sse || nc) && (hs['cache-control'] = hs.pragma = 'no-cache'); return hs }

    const isDigitsOnly = (s) => isStr(s) && RE_DIGITS.test(s)
    const buildItRefBase = (r, p) => p ? r + '.' + p.join('.') : r
    const buildItExprBase = (r, p) => { let out = isWcRoot(r) ? 'wc' : 'dm.' + r; if (p) for (const s of p) out += isDigitsOnly(s) ? '[' + s + ']' : '.' + s; return out }
    const replaceItTokens = (s, itTok, ixTok) => !isStr(s) || !s.includes('$') ? s : s.replace(/\$(?:it|ix)/g, (m) => m === '$it' ? itTok : ixTok)
    const compileItPlan = (n, plan = [], p = NIL, rw) => {
      if (!rw && noScan(n)) return plan
      const as = n.attributes, ops = []
      for (let i = as.length - 1; i >= 0; --i) {
        const { name: on, value: ov } = as[i], f = (on.includes('$it') || on.includes('$ix') ? 1 : 0) | (ov.includes('$it') || ov.includes('$ix') ? 2 : 0) | (!rw && on.startsWith(DM_KEY) ? 4 : 0)
        if (f) ops.push([i, on, ov, f])
      }
      if (ops.length) plan.push([p, ops])
      for (let c = n.firstElementChild, idx = 0; c; c = c.nextElementSibling, ++idx) compileItPlan(c, plan, p.concat(idx), rw)
      return plan
    }
    const rewriteItBindings = (r, ref, expr, ix) => {
      for (const [p] of compileItPlan(r, [], NIL, 1)) {
        let n = r; for (const j of p) n = n.children[j]
        IT_ATTRS.set(n, Array.from(n.attributes).reverse().map((a) => { const nn = replaceItTokens(a.name, ref, ix), nv = replaceItTokens(a.value, expr, ix); if (nn === a.name && nv !== a.value) a.value = nv; return [nn, nv] }))
      }
    }
    const hasA = (e, k) => e?.hasAttribute?.(k), getA = (e, k) => e?.getAttribute?.(k), isEl = (n) => n.nodeType === ELEMENT_NODE
    const noScan = (e) => hasA(e, DM_NO) || hasA(e, DM_NO_SCAN), noMorph = (e) => hasA(e, DM_NO) || hasA(e, DM_NO + '^morph'), noChildren = (e) => hasA(e, DM_NO + '^children')
    const warn = (...a) => console.warn('[dmax]', ...a), logErr = (...a) => console.error('[dmax]', ...a)
    const wireElAttrs = (el, onlySi, it = IT_ATTRS.get(el), isIt = !!it?.length, attrs = isIt ? it : el.attributes) => {
      if (attrs) for (let i = 0, a, k; i < attrs.length; ++i) a = attrs[i], k = isIt ? a[0] : a.name, (!onlySi || k.startsWith('data-m-si')) && globalThis.wireNode(el, k, isIt ? a[1] : a.value)
    }
    const wireItClone = (el) => { if (el && !noScan(el)) { wireElAttrs(el); for (let c = el.firstElementChild; c; c = c.nextElementSibling) wireItClone(c) } }
    const expected = (v, ...msg) => v || (warn(...msg), null)

    const lisStep = (tails, tailIdx, prev, oi, i) => {
      let lo = 0, hi = tails.length
      while (lo < hi) { const mid = (lo + hi) >> 1; tails[mid] < oi ? (lo = mid + 1) : (hi = mid) }
      tails[lo] = oi; tailIdx[lo] = i; prev[i] = lo ? tailIdx[lo - 1] : -1
    }
    const MK_WC_IT = mkSi(WC_HOST_ROOT, ['it']), MK_WC_IX = mkSi(WC_HOST_ROOT, ['ix'])
    const renderKeyedItState = (el, tr, st, tplFirst, kPlan, keyPath, usesIx) => {
      const val = getSiValOrIt(tr, el)
      if (!expected(isArr(val), 'dmIt needs an array:', tr, el)) return
      const n = val.length, map = st.map, oldIdx = new Map(), seen = new Set(), keys = new Array(n)
      for (let i = 0; i < st.keys.length; ++i) oldIdx.set(st.keys[i], i)
      const tails = [], tailIdx = [], prev = new Array(n).fill(-1)
      for (let i = 0; i < n; ++i) {
        const item = val[i]
        let k = !keyPath ? item : isStr(keyPath) ? item?.[keyPath] : getPrVal(item, keyPath)
        if (seen.has(k)) warn('dmIt duplicate key:', k, el), k = Symbol(String(k))
        keys[i] = k; seen.add(k)
        const oi = oldIdx.get(k)
        if (oi !== undefined) lisStep(tails, tailIdx, prev, oi, i)
      }
      for (const k of st.keys) if (!seen.has(k)) { const e = map.get(k); if (e) map.delete(k), cleanupBoundSubsDeep(e.node), e.node.remove() }
      for (let i = n - 1, lk = tails.length ? tailIdx[tails.length - 1] : -1, ref = null; i >= 0; --i) {
        const item = val[i], k = keys[i], ent = map.get(k)
        if (ent) {
          i === lk ? (lk = prev[lk]) : moveNode(el, ent.node, ref)
          if (!valEq(ent.item, item)) setSiAndNotifySubsNDeep('dmIt', MK_WC_IT, item, ent.node), ent.item = item
          if (usesIx && ent.ix !== i) setSiAndNotifySubsNDeep('dmIt', MK_WC_IX, i, ent.node), ent.ix = i
          ref = ent.node
        } else {
          const root = tplFirst.cloneNode(true)
          WC_SCOPES.add(root); root._wc = { it: item, ix: i }; ++_wcCount
          el.insertBefore(root, ref)
          for (let j = 0; j < kPlan.length; ++j) {
            const [p, ops] = kPlan[j]; let nd = root
            for (let q = 0; q < p.length; ++q) nd = nd.children[p[q]]
            for (let m = 0, na = nd.attributes; m < ops.length; ++m) {
              const [ai, nn, nv, f] = ops[m]
              if (!(f & 1) && (f & 2)) na[ai].value = nv
              if (f & 5) globalThis.wireNode(nd, nn, nv)
            }
          }
          map.set(k, { node: root, item, ix: i }); ref = root
        }
      }
      st.keys = keys
    }
    const renderItState = (el, tr, st, tplFirst, refBase, exprBase, plan) => {
      const val = getSiValOrIt(tr, el)
      if (!expected(isArr(val), 'dmIt needs an array:', tr, el)) return
      const newLen = val.length, oldLen = st.count || 0
      if (newLen < oldLen) { for (let i = 0, r; i < oldLen - newLen; i++) if ((r = st.nodes.pop())) cleanupBoundSubsDeep(r), r.remove(); st.count = newLen }
      if (newLen > oldLen) {
        const count = newLen - oldLen, dst = count === 1 ? el : doc.createDocumentFragment()
        for (let idx = oldLen; idx < newLen; idx++) { const node = tplFirst.cloneNode(true); dst.appendChild(node), st.nodes.push(node) }
        if (dst !== el) el.appendChild(dst)
        if (plan.length) for (let i = 0, base = st.nodes.length - count; i < count; ++i) {
          const ix = '' + (oldLen + i), ref = refBase + '.' + ix, expr = exprBase + '[' + ix + ']', root = st.nodes[base + i]
          for (let k = 0; k < plan.length; ++k) {
            const [p, ops] = plan[k]; let n = root
            for (let j = 0; j < p.length; ++j) n = n.children[p[j]]
            for (let m = 0, na = n.attributes; m < ops.length; ++m) {
              const [ai, on, ov, f] = ops[m], nn = f & 1 ? replaceItTokens(on, ref, ix) : on, nv = f & 2 ? replaceItTokens(ov, expr, ix) : ov
              if (!(f & 1) && nv !== ov) na[ai].value = nv
              if (f & 5) globalThis.wireNode(n, nn, nv)
            }
          }
        }
        st.count = newLen
      }
    }

    const mergeActVals = (prev, next) => isArr(prev) && isArr(next) ? prev.concat(next) : !isPlainObj(prev) || !isPlainObj(next) ? next : (() => { const out = cloneOwnProps(prev); forOwn(next, (k, v) => (out[k] = hasOwn(out, k) ? mergeActVals(out[k], v) : v)); return out })()

    const combineActResult = (prev, next, wm, host) => {
      const mode = wm?.root || wm
      if (mode === 'merge') return mergeActVals(prev, next)
      if (mode === 'toggle') { if (!wm?.path) return !prev; const vs = ('' + wm.path).split(DOT).map(parseLit); return vs[(vs.findIndex((x) => x == prev) + 1) % vs.length] }
      if (mode === 'inc' || mode === 'dec') { const st = wm?.path != null ? (+resolveMPathVal(wm.path, host) || 0) : 1; return (+prev || 0) + (mode === 'inc' ? st : -st) }
      if (mode === 'append' || mode === 'prepend') {
        if (isArr(prev) && isArr(next)) return mode === 'append' ? prev.concat(next) : next.concat(prev)
        if (isStr(prev) || isStr(next)) return mode === 'append' ? '' + (prev ?? '') + (next ?? '') : '' + (next ?? '') + (prev ?? '')
      }
      return next
    }
    const WRITE_MODES = { replace: 1, merge: 1, append: 1, prepend: 1, inc: 1, dec: 1, toggle: 1 }
    const getWriteMode = (mods) => { for (const m of mods || NIL) if (m.root in WRITE_MODES) return m.path != null ? m : m.root; return 'replace' }

    const patchMatchingSis = (dKey, payload, resultMode, host) => isPlainObj(payload) && dmBatch(() => forOwn(payload, (k, v, r = toName(k, 1)) => _dm.has(r) && setSiAndNotifySubsNDeep(dKey, mkSi(r), combineActResult(_dm.get(r), v, resultMode, host))))

    const applyActPayload = (dKey, ta, payload, mode, host) => ta && setSiAndNotifySubsNDeep(dKey, ta, combineActResult(getSiValOrIt(ta, host), payload, mode, host), host)

    const permitVal = (m, val, n = m.root, v = resolveMPathVal(m.path)) => n === M_AND ? !!v != !!m.not : n == M_EQ ? val == v : n == M_NE ? val != v : n == 'gt' ? +val > +v : n == M_LT ? +val < +v : n == M_GE ? +val >= +v : +val <= +v
    const modsPermitVal = (mods, val) => !mods.push ? permitVal(mods, val) : !mods.some((m) => !permitVal(m, val))

    const _subs = new Map(), _sigRank = noProto()
    const _debugEls = new Set()
    let _debugQueued = false
    const upsert = (map, key) => { let list = map.get(key); if (!list) map.set(key, list = []); return list }
    const cowList = (map, key, list) => { if (!list._e) return list; const f = list._f, d = list._d; list = list.slice(); list._f = f; list._d = d; map.set(key, list); return list }
    const pushSub = (map, key, sub, fast) => { const list = cowList(map, key, upsert(map, key)); sub._i = list.length; list.push(sub); if (fast) list._f = (list._f || 0) + 1; if (sub._w) list._d = (list._d || 0) + 1; return list }
    const bumpRank = (root, r) => {
      if (r <= (_sigRank[root] || 0) || r > 32) return
      _sigRank[root] = r
      for (const s of _subs.get(root) || NIL) if (s._w) for (const w of s._w) bumpRank(w, r + 1)
    }
    const removeSiSub = (sub) => {
      _wcLoose.delete(sub)
      const wc = isWcRoot(sub.trig.root), map = wc ? _wcSubs : _subs, key = wc ? sub.wch : sub.trig.root
      let subs = key && map.get(key)
      let i = subs?.length ? sub._i : -1
      if (i >= 0 && subs[i] !== sub) i = subs.indexOf(sub)
      if (i < 0) return
      subs = cowList(map, key, subs)
      if (!sub.trig.path && sub.siChangeM === SI_CHANGED_ANY && subs._f) --subs._f
      if (sub._w && subs._d) --subs._d
      const last = subs.pop()
      if (i < subs.length) subs[i] = last, last._i = i; else if (!subs.length) map.delete(key)
      sub._i = -1
    }
    const removeSubOrClearId = (sub) => {
      try {
        const ev = sub.ev, sp = sub.trig?.sp
        if (sub.off) sub.off()
        else if (ev) ev.taEl.removeEventListener(ev.evName, sub.fn, ev.opts)
        else if (sub.clearId != null) (sp?.io ? sub.clearId.disconnect() : (sp?.repeat ? clearInterval : clearTimeout)(sub.clearId), sub.clearId = null)
        else if (sub.trig) removeSiSub(sub)
      } catch (_) {}
    }
    const PASSIVE_LISTENER_OPTS = { passive: true }
    const isScrollEv = (ev) => ev === 'touchstart' || ev === 'touchmove' || ev === 'wheel' || ev === 'mousewheel'
    const listenerOpts = (mod, ev) => !(mod.f & MF_PREVENT) && isScrollEv(ev) ? PASSIVE_LISTENER_OPTS : false
    const ELEMENT_NODE = 1, TEXT_NODE = 3
    const invokeSub = (fn, detail, trVal, el, tr, host) => fn(DM, el, tr, tr.isSi ? getSiVal(tr, host || el) : trVal, detail, host ? host._wc : getWcObj(el))
    const invokeBoundSub = (sub, detail = null, host, val = NIL) => {
      const v = val !== NIL ? val : sub.trig?.isSi ? getSiVal(sub.trig, host || sub.el) : null, wc = host ? host._wc : sub.view & 2 ? getWcObj(sub.el) : null
      return sub.view & 4 ? setText(sub.el, sub.fn(DM, sub.el, sub.trig, v, detail, wc)) : sub.fn(DM, sub.el, sub.trig, v, detail, wc)
    }
    const onTimerSub = (sub) => { const t = sub.trig.root; try { invokeSub(sub.fn, { tick: sub.tick++, ms: sub.ms, type: t }, sub.ms, sub.el, sub.trig) } catch (e) { logErr(`${t} ${sub.ms}ms:`, e?.message ?? e) } }
    const getAttrs = (el, pre = '', out = []) => { for (const a of el?.attributes || NIL) if (!a.name.indexOf(pre)) out.push({ name: a.name, value: a.value }); return out }
    const getQueryRoot = (el) => { let r = el?.getRootNode?.(); if (!r || r === el) r = el?.ownerDocument || doc; return r && isFn(r.querySelectorAll) ? r : doc }
    const escIdSel = (id, s = String(id || '')) => !s ? '' : typeof CSS !== 'undefined' && CSS?.escape ? CSS.escape(s) : s.replace(/["\\]/g, '\\$&')
    const dmSel = (sel, root = doc) => root.querySelector(sel || ''), dmSelAll = (sel, root = doc) => Array.from(root.querySelectorAll(sel || ''))
    const dmEl = (id, root = doc) => {
      const s = id ? '' + id : '', rid = s[0] === '#' ? s.slice(1) : s
      return !rid ? null : root?.getElementById ? root.getElementById(rid) : (root?.querySelector ? root : getQueryRoot(root))?.querySelector?.('#' + escIdSel(rid)) ?? null
    }
    const runRm = (val, readEl, mod, detail) => {
      for (const rm of mod.rm) {
        if (rm.s === MV_CONST) val = rm.v
        else if (rm.s === MV_EV) val = rm.v.length ? getElPrVal(detail, rm.v) : getEvVal(detail)
        else if (rm.s === MV_SI) val = rm.v.length ? getPrVal(val, rm.v) : val
        else if (rm.s === MV_SEL) val = dmSel(rm.v, getQueryRoot(readEl))
        else if (rm.s === MV_SEL_ALL) val = dmSelAll(rm.v, getQueryRoot(readEl))
        else if (rm.s === MV_EL) { const el = rm.r ? (dmEl(rm.r) || readEl) : readEl; val = rm.v.length ? getElPrVal(el, rm.v) : el }
        else if (rm.s === MV_ATTRS) val = isArr(val) ? val.map(e => getAttrs(e, rm.v)) : getAttrs(val, rm.v)
        else if (rm.s >= MV_IS) val = rm.s === MV_IS ? (val == rm.v) !== rm.n : rm.s === MV_IF ? ((!!val !== rm.n) ? rm.v : null) : val == null || val === '' ? rm.v : val
        else if (rm.s === MV_UNIV && rm.v.length) { const first = getElPrVal(val, [rm.v[0]]); val = rm.v.length > 1 ? getPrVal(first, rm.v, rm.v.length - 1, 1) : first }
      }
      return val
    }
    const getTrVal = (detail, readEl, mod, readPath) => mod.rm.length ? runRm(readEl, readEl, mod, detail) : detail?.command != null && !readPath ? detail.command : getElPrVal(readEl, readPath)
    const bindEv = (el, tr, mod, fn, elSubs, taEl, ev, getV) => {
      const opts = listenerOpts(mod, ev), sub = mkSub(el, tr, null, null, { taEl, evName: ev, opts }), modded = applyTrMs(fn, tr, mod, sub, taEl)
      sub.fn = (d) => invokeSub(modded, d, getV(d), el, tr)
      taEl.addEventListener(ev, sub.fn, opts), elSubs.push(sub)
      return modded
    }
    const addSpSub = (el, tr, sp, mod, fn, elSubs, evName) => {
      if (sp.ms != null) {
        const ms = +evName || sp.ms, sub = mkSub(el, tr)
        sub.ms = ms, sub.tick = 0, sub.fn = applyTrMs(fn, tr, mod, sub, el), sub.clearId = (sp.repeat ? setInterval : setTimeout)(onTimerSub, ms, sub), elSubs.push(sub)
        return sub.fn
      }
      if (sp.io) {
        if (typeof IntersectionObserver === 'undefined') return warn('IntersectionObserver missing, skip _viewed:', el), null
        const sub = mkSub(el, tr); sub.fn = applyTrMs(fn, tr, mod, sub, el)
        const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) try { invokeSub(sub.fn, { ratio: e.intersectionRatio, type: 'viewed' }, e.intersectionRatio, el, tr) } catch (er) { logErr('viewed handler:', er?.message ?? er) } })
        return io.observe(el), sub.clearId = io, elSubs.push(sub), sub.fn
      }
      if (sp.mq) {
        if (!isFn(win.matchMedia) || !tr.path?.length) return null
        const q = `(${toName(tr.path[0], 0)}${tr.path.length > 1 ? ':' + tr.path.slice(1).map((p) => toName(p, 0)).join(' ') : ''})`
        const mql = win.matchMedia(q), sub = mkSub(el, tr), modded = applyTrMs(fn, tr, mod, sub, el)
        sub.fn = (e) => invokeSub(modded, e, mql.matches, el, tr)
        mql.addEventListener?.('change', sub.fn), sub.off = () => mql.removeEventListener?.('change', sub.fn), elSubs.push(sub)
        if (tr.isImmediate != false) sub.fn({ matches: mql.matches, media: q, type: 'media' })
        return modded
      }
      if (sp.init) return applyTrMs(fn, tr, mod, null, el)
      const taEl = sp.ta === 1 ? win : sp.ta === 2 ? doc : sp.ta === 3 ? el?.closest?.('form') : null, ev = tr.path?.[0] || sp.ev || null
      if (sp.ta === 3 && !taEl) return logErr('no form:', tr, el), null
      if (!expected(taEl && ev, 'no event target:', tr, el)) return null
      return bindEv(el, tr, mod, fn, elSubs, taEl, ev, (d) => mod.rm.length ? getTrVal(d, taEl, mod, null) : d?.type ?? null)
    }
    const addTrSub = (el, tr, mod, fn, elSubs, taEl, evName, prPath, readPath = prPath, readEl = taEl, wSigs = null) => {
      if (tr.isSi) {
        const sub = mkSub(el, tr, fn, mod.c); sub.fn = applyTrMs(fn, tr, mod, sub, el); if (wSigs) sub._w = wSigs
        if (isWcRoot(tr.root)) {
          const h = resolveWcHost(el) || el
          sub.wch = h, pushSub(_wcSubs, h, sub); if (!WC_SCOPES.has(h)) _wcLoose.add(sub)
        } else pushSub(_subs, tr.root, sub, !tr.path && mod.c === SI_CHANGED_ANY)
        ;(elSubs || upsert(_cleanupBoundSubs, el)).push(sub)
        return sub
      }
      if (tr.sp) return addSpSub(el, tr, tr.sp, mod, fn, elSubs, evName)
      if (!expected(taEl && evName, 'no event target:', tr, el)) return null
      return bindEv(el, tr, mod, fn, elSubs, taEl, taEl?.tagName?.indexOf('-') >= 0 ? toName(evName, 0) : evName, (d) => getTrVal(d, readEl, mod, readPath))
    }
    const findFirstKind = (items, kind) => items.find((x) => x.kind === kind) || null
    const updateDebug = () => {
      if (!_debugEls.size || _debugQueued) return
      _debugQueued = true
      queueMicrotask(() => {
        _debugQueued = false
        const state = noProto()
        for (const [k, v] of _dm) state[k] = v
        const txt = JSON.stringify(state, null, 2)
        for (const el of _debugEls) el.textContent = txt
      })
    }

    let _batchDepth = 0, _batchQ = null
    const subRank = (h) => { if (!h._w) return 99; let r = 1; for (const w of h._w) if (_sigRank[w] > r) r = _sigRank[w]; return r }
    const emitSub = (h, det, host, val) => {
      if (!_batchDepth) return invokeBoundSub(h, det, host, val)
      const k = h._g || h, v = h._g ? NIL : val
      if (k._q) { if (det) k._q[1] = det; k._q[3] = v; return }
      (_batchQ ??= []).push(k._q = [h, det, host, v, k, subRank(h)])
    }
    const flushBatch = () => {
      if (!--_batchDepth && _batchQ) {
        ++_batchDepth
        try {
          let guard = 0
          for (; _batchQ?.length && guard <= MAX_SYNC_DEPTH; ++guard) {
            const q = _batchQ; _batchQ = null
            let minR = 99, maxR = 0
            for (let i = 0; i < q.length; ++i) { const r = q[i][5]; if (r < minR) minR = r; if (r > maxR) maxR = r }
            let run = q
            if (minR !== maxR) { run = []; for (let i = 0; i < q.length; ++i) { const e = q[i]; e[5] === minR ? run.push(e) : (_batchQ ??= []).push(e) } }
            for (let i = 0; i < run.length; ++i) run[i][4]._q = null
            for (let i = 0, e; i < run.length; ++i) if ((e = run[i])[0]._i !== -1) try { invokeBoundSub(e[0], e[1], e[2], e[3]) } catch (er) { logErr('batch sub:', er) }
          }
          if (guard > MAX_SYNC_DEPTH) logErr('signal loop:', 'batch')
        } finally {
          if (_batchQ) { for (let i = 0; i < _batchQ.length; ++i) _batchQ[i][4]._q = null; _batchQ = null }
          --_batchDepth
        }
        updateDebug()
      }
    }
    const dmBatch = (fn) => { ++_batchDepth; try { return fn() } finally { flushBatch() } }
    const setSiAndNotifySubs = (dKey, tar, val, host) => {
      const root = tar?.root, path = tar?.path
      if (!root) return null
      const wc = isWcRoot(root), actualHost = wc ? resolveWcHost(host) : null
      if (wc && !actualHost) return null
      let siVal = wc ? ensureWcObj(actualHost) : _dm.get(root), curVal = siVal, parent = siVal, last = null
      if (path) {
        if (!path.length || isBadKey(last = path.at(-1))) return null
        if (!isObj(parent)) parent = siVal = wc ? (actualHost._wc = noProto()) : (_dm.set(root, curVal = noProto()), curVal)
        if (!(parent = ensurePath(parent, path, path.length - 1))) return null
        curVal = parent[last]
      }
      if (valEq(curVal, val)) return
      const handlers = wc ? getWcSubsFor(actualHost) : _subs.get(root) || NIL
      if (!handlers || !handlers.length) { if (!path) { if (wc) actualHost._wc = isObj(val) ? val : noProto(); else _dm.set(root, val) } else parent[last] = val; return }
      if (!path && !wc && handlers._f === handlers.length) {
        _dm.set(root, val)
        const autoB = !_batchDepth && handlers._d > 0
        if (autoB) ++_batchDepth
        handlers._e = (handlers._e || 0) + 1
        try { for (let i = 0; i < handlers.length; ++i) emitSub(handlers[i], null, actualHost, val) }
        finally { --handlers._e; if (autoB) flushBatch() }
        return _batchDepth ? undefined : updateDebug()
      }

      const collected = []; let colDiffs = null, colVals = null, diffed = false, diff = null, pCache = null
      for (const h of handlers) {
        const hp = h.trig.path, cm = h.siChangeM
        let exact = false
        if (!hp) { if (path) { collected.push(h); continue } exact = true }
        else if (path) {
          const pl = path.length, hl = hp.length, minLen = hl < pl ? hl : pl
          let i = 0; for (; i < minLen && path[i] == hp[i]; ++i);
          if (i < minLen) continue
          if (hl < pl) { collected.push(h); continue }
          if (pl == hl) exact = true
        }
        if (exact) {
          if (!diffed && cm !== SI_CHANGED_ANY) diffed = true, diff = diffShapeShallow(curVal, val)
          if (cm !== SI_CHANGED_SHAPE_ONLY || diff) { if (diff && cm !== SI_CHANGED_ANY) (colDiffs ??= [])[collected.length] = diff; collected.push(h) }
          continue
        }
        const pk = hp._k || (hp._k = hp.join('\x00'))
        let ent = pCache && pCache[pk]
        if (!ent) {
          const pCur = getPrVal(siVal, hp), pVal = getPrVal(val, hp)
          ent = (pCache ??= noProto())[pk] = [pCur, pVal, valChangedDeep(pCur, pVal), undefined]
        }
        if (!ent[2]) continue
        let pathDiff = null
        if (cm != SI_CHANGED_ANY) pathDiff = ent[3] !== undefined ? ent[3] : (ent[3] = diffShapeShallow(ent[0], ent[1]))
        if (cm !== SI_CHANGED_SHAPE_ONLY || pathDiff) { if (pathDiff) (colDiffs ??= [])[collected.length] = pathDiff; (colVals ??= [])[collected.length] = ent[1]; collected.push(h) }
      }
      if (!path) { if (wc) actualHost._wc = isObj(val) ? val : noProto(); else _dm.set(root, val) } else parent[last] = val
      const autoB = !_batchDepth && handlers._d > 0
      if (autoB) ++_batchDepth
      try {
        for (let i = 0, h; i < collected.length; ++i) {
          if ((h = collected[i])._i === -1) continue
          const v = !path && !h.trig.path ? val : colVals && i in colVals ? colVals[i] : NIL
          emitSub(h, colDiffs ? (colDiffs[i] ?? null) : null, actualHost, v)
        }
      } finally { if (autoB) flushBatch() }
      if (!_batchDepth) updateDebug()
    }

    let syncDepth=0,MAX_SYNC_DEPTH=32;
    const setSiAndNotifySubsNDeep = (dKey, tar, val, host) => {
      if (syncDepth > MAX_SYNC_DEPTH) return logErr('signal loop:', tar?.root, dKey)
      try { ++syncDepth; return setSiAndNotifySubs(dKey, tar, val, host) } finally { syncDepth-- }
    }

    const onRaf = (fn) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : setTimeout)(fn, 16)
    const getEvVal = (detail, dd = detail && detail.detail) => detail?.command != null ? detail.command : dd === undefined ? detail : isObj(dd) ? dd.value ?? dd.ms ?? dd : dd
    const applyTrMs = (fn, tr, mod, removeSub, readEl = null) => {
      const isSig = tr.isSi, deb = mod.d, thr = mod.t, pMods = mod.p, f = mod.f, once = f & MF_ONCE && !(f & MF_ALWAYS) && removeSub, prevent = !isSig && f & MF_PREVENT, raf = f & MF_RAF, jsos = mod.j, hasRm = mod.rm.length > 0
      if (!(once || prevent || deb || thr || raf || pMods || tr.not || f & (MF_NUM | MF_STR | MF_BOOL) || jsos != null || hasRm) && (isSig || removeSub || tr.sp?.init)) return fn
      let tm = 0, last = 0, inDeb = 0, inRaf = 0, rafP = 0, dArgs, rArgs, onDeb, rRun
      const h = (dm, el, trIt, pVal, detail, wc) => {
        trIt ||= tr
        if (!inDeb) {
          if (prevent) detail?.preventDefault?.()
          if (deb) { onDeb ??= () => { inDeb = 1; try { h(...dArgs) } finally { inDeb = 0 } }; dArgs = [dm, el, null, pVal, detail, wc]; clearTimeout(tm), tm = setTimeout(onDeb, deb); return }
          if (thr) { const now = Date.now(); if (now - last < thr) return; last = now }
          if (raf && !inRaf) {
            rArgs = [dm, el, null, pVal, detail, wc]
            if (rafP) return
            rafP = 1, rRun ??= () => { rafP = 0, inRaf = 1; try { h(...rArgs) } finally { inRaf = 0 } }, onRaf(rRun); return
          }
        }
        let v = isSig ? (pVal ?? getSiVal(trIt, el)) : hasRm ? getTrVal(detail, readEl || el, mod, null) : (pVal ?? getEvVal(detail))
        if (isSig && hasRm) v = runRm(v, el, mod, null)
        if (f & MF_NUM) v = v == null || v === '' ? null : +v
        if (f & MF_STR) v = v == null ? '' : '' + v
        if (f & MF_BOOL) v = !!v
        if (trIt.not) v = !v
        if (pMods && !modsPermitVal(pMods, v)) return
        if (jsos != null) v = dmJsos(v, jsos)
        try { fn(dm, el, trIt, v, detail, wc === undefined ? getWcObj(el) : wc) } catch (e) { logErr('handler:', e) }
        if (once) removeSubOrClearId(removeSub)
      }
      return h
    }
    const RE_DM_SIG = /'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|(?:^|[^\w$.])(dm|wc)((?:\??\.[A-Za-z_$][\w$]*|\[\s*(?:\d+|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")\s*\])+)(\s*\()?/g
    const RE_DM_SEG = /\??\.([A-Za-z_$][\w$]*)|\[\s*(?:(\d+)|'([^'\\]*)'|"([^"\\]*)")\s*\]/g
    const _rootTr = new Map()
    const inferSiTrigs = (expr) => {
      if (!expr || !(expr.includes('dm') || expr.includes('wc'))) return NIL
      let out = null, seen = null, first = null
      RE_DM_SIG.lastIndex = 0
      for (let m; (m = RE_DM_SIG.exec(expr)); ) {
        if (!m[2]) continue
        const segs = []
        for (const p of m[2].matchAll(RE_DM_SEG)) segs.push(p[1] ?? p[2] ?? p[3] ?? p[4])
        if (m[3] && segs.length > 1) segs.pop()
        if (!segs.length) continue
        const isW = m[1] === 'wc', key = (isW ? '_wc.' : '') + segs.join('.'), mk = () => isW ? mkSi(WC_HOST_ROOT, segs) : mkSi(segs[0], segs.length > 1 ? segs.slice(1) : null)
        if (first === null) { first = key; out = !isW && segs.length === 1 ? (_rootTr.get(key) || (_rootTr.set(key, out = [mkSi(key)]), out)) : [mk()] }
        else if (key !== first) { if (!seen) seen = new Set([first]), out = out.slice(); if (!seen.has(key)) seen.add(key), out.push(mk()) }
      }
      return out || NIL
    }
    const hasMod = (ms, r) => !!ms && ms.some((m) => m.root === r), hasOnce = (mods) => hasMod(mods, M_ONCE)
    const getTrigs = (it, dVal, fn) => it[TRIG].length || !dVal || hasOnce(it[MOD]) ? it[TRIG] : fn ? (fn._tr ??= inferSiTrigs(dVal)) : inferSiTrigs(dVal)
    const _cleanupBoundSubs = new WeakMap() // Track all event boundSubs and signal handlers for cleanup
    // Bind fn to every trigger; the first immediate one also runs it now; true when all bound.
    // imm: a signal trigger runs unless ^not-immediate; 1 (actions): only with ^immediate; 2 (dmSub): each one runs
    const bindTrigs = (el, dKey, trigs, globMods, fn, elSubs, view, own, imm, wSigs = null) => {
      elSubs ||= upsert(_cleanupBoundSubs, el)
      let ran = false, maxR = 0
      const grp = trigs.length > 1 && imm !== 2 && fn !== idValFn ? {} : null
      for (const tr of trigs) {
        const mod = compileTrMods(tr, globMods), sp = tr.sp
        if (tr.isSi) {
          if (wSigs && !isWcRoot(tr.root) && (_sigRank[tr.root] || 0) > maxR) maxR = _sigRank[tr.root]
          const tx = (view & 4) && mod !== EMPTY_MOD, subFn = tx ? (dm, e, t, v, d, w) => setText(e, fn(dm, e, t, v, d, w)) : fn
          const sub = addTrSub(el, tr, mod, subFn, elSubs, null, null, null, null, null, wSigs)
          sub.view = tx ? view & ~4 : view; if (own) sub.own = own; if (grp) sub._g = grp
          if ((!ran || imm === 2) && (imm === 1 ? tr.isImmediate : tr.isImmediate != false)) { if (imm !== 2) ran = true; invokeBoundSub(sub) }
          continue
        }
        if (!tr.isEv && !sp) return logErr('bad trigger:', tr.kind, dKey)
        const p = sp ? null : getTrPrTa(el, dKey, tr, mod, false)
        if (!sp && !p) return
        const evFn = view & 4 ? (dm, e, t, v, d, w) => setText(e, fn(dm, e, t, v, d, w)) : fn
        const modded = sp ? addTrSub(el, tr, mod, evFn, elSubs, null, tr.path?.[0] || sp.ev || null) : addTrSub(el, tr, mod, evFn, elSubs, p.taEl, p.ev, p.prPath, p.readPath, p.readEl)
        if (!modded || ran) continue
        if (sp?.init) ran = true, invokeSub(modded, { type: 'init' }, mod.rm.length ? getTrVal(null, el, mod, null) : 'init', el, tr)
        else if (tr.isImmediate && (!sp || sp.immediate)) ran = true, invokeSub(modded, null, sp ? null : getTrVal(null, p.readEl, mod, p.readPath), el, tr)
      }
      if (wSigs) for (const w of wSigs) bumpRank(w, maxR + 1)
      return true
    }
    // - data-m-ex:.@user.name
    // - data-m-ex:user.name@.input="val"
    const dmEx = (el, dKey, dVal) => {
      const it = parseCached(dKey), tars = it[TARG], globMods = it[MOD]
      if (it[ADD].length) warn('targets/triggers/mods only:', dKey)
      const hasExpr = dVal != null && '' + dVal, usesWc = hasExpr && hasExpr.includes('wc') ? 2 : 0
      let fn = !hasExpr || dVal === 'val' ? idValFn : compileFn(dVal, dKey)
      if (hasExpr && !fn) return
      const trigs = getTrigs(it, hasExpr ? dVal : '', fn)
      const elSubs = el ? upsert(_cleanupBoundSubs, el) : null
      if (!tars.length && trigs.length) {
        const rTr = [], wPr = [], wSi = []
        for (const tr of trigs) {
          if (!hasMod(tr.mods.length ? tr.mods : globMods, 'rw')) {
            rTr.push(tr)
            if (tr.isSi) wSi.push([tr, getWriteMode(tr.mods)])
            continue
          }
          if (!tr.isEv) return logErr('^rw needs an element trigger:', dKey)
          const mod = compileTrMods(tr, globMods), prTa = getTrPrTa(el, dKey, tr, mod)
          if (!prTa) return
          wPr.push({ ...prTa, tr, mod, w: getWriteMode(tr.mods) })
        }
        if (wPr.length && rTr.length) {
          if (!bindTrigs(el, dKey, rTr, globMods, (dm, _e, sTr, tv, det, wc) => {
            const v = fn(dm, el, sTr, tv, det, wc)
            for (const p of wPr) setPr(el, dKey, p.tar, p.w === 'replace' ? v : combineActResult(getElPrVal(p.taEl, p.prPath), v, p.w, el))
          }, elSubs, 1 | usesWc)) return
          const wSiFn = (dm, _e, sTr, tv, det, wc) => {
            const v = fn(dm, el, sTr, tv, det, wc)
            for (const s of wSi) setSiAndNotifySubsNDeep(dKey, s[0], combineActResult(getSiVal(s[0], el), v, s[1], el), el)
          }
          if (wSi.length) for (const p of wPr) {
            const mh = addTrSub(el, p.tr, p.mod, wSiFn, elSubs, p.taEl, p.ev, p.prPath, p.readPath, p.readEl)
            if (p.tr.isImmediate != false) invokeSub(mh, null, getTrVal(null, p.readEl, p.mod, p.readPath), el, p.tr)
          }
          return
        }
      }
      let txFast = 0
      if (tars.length) {
        const rawFn = fn
        if (!it._tm) { it._tm = 1; for (const tar of tars) tar._m = getWriteMode(tar.mods), tar._j = hasMod(tar.mods, M_JSOS) }
        for (const tar of tars) if (tar.isEv && tar.root) getElById(tar.root, dKey)
        const t0 = tars[0], p0 = t0.path
        if (tars.length === 1 && t0.isEv && !t0.root && !t0._j && t0._m === 'replace' && ((!p0 && getDefaultPr(el) === 'textContent') || (p0?.length === 1 && p0[0] === 'textContent'))) {
          txFast = 4
        } else if (rawFn === idValFn && it._w) fn = it._w
        else {
          fn = (dm, el, tr, tv, det, wc) => {
            const ev = rawFn(dm, el, tr, tv, det, wc); let fail = null
            try {
              for (const tar of tars) {
                fail = tar; const out = tar._j ? dmJsos(ev) : ev
                const nxt = tar._m === 'replace' ? out : combineActResult(tar.isSi ? getSiVal(tar, el) : getElPrVal(getTarObj(tar, el, dKey), tar.path), out, tar._m, el)
                tar.isSi ? setSiAndNotifySubsNDeep(dKey, tar, nxt, el) : setPr(el, dKey, tar, nxt)
              }
            } catch (e) { logErr('set target:', fail, dKey, e) }
          }
          if (rawFn === idValFn) it._w = fn
        }
      }
      const ownAttr = tars.length === 1 && tars[0].isEv && !tars[0].root ? ownedAttrOf(tars[0].path) : null
      const view = (tars.length && tars.every((t) => t.isEv) ? 1 : 0) | usesWc | txFast
      if (!trigs.length) {
        if (!hasExpr) return
        if (elSubs && view & 1) elSubs.push({ el, trig: null, fn, view, own: ownAttr })
        const rv = fn(DM, el, null, null, null, usesWc ? getWcObj(el) : null)
        if (txFast) setText(el, rv)
        return
      }
      const wSigs = tars.length ? tars.filter((t) => t.isSi && !isWcRoot(t.root)).map((t) => t.root) : null
      // element props only: never replay history/window/document calls
      bindTrigs(el, dKey, trigs, globMods, fn, elSubs, view, ownAttr, 0, wSigs?.length ? wSigs : null)
    }
    const ownedAttrOf = (p) => !p ? null : p[0] === 'style' ? 'style' : p.length === 1 && (p[0] === 'disabled' || p[0] === 'hidden' || p[0] === 'inert' || p[0] === 'title' || p[0].startsWith('aria')) ? toName(p[0], 0) : p.length === 2 && p[0] === 'dataset' ? 'data-' + toName(p[1], 0) : null
    const bindView = (el, dKey, dVal, it, name, taEl, a1, a2, isCl, own = null) => {
      const mods = it[MOD], fn = !dVal ? null : dVal === 'val' ? idValFn : compileFn(dVal, dKey)
      if (dVal && !fn) return
      const trigs = getTrigs(it, dVal, fn)
      if (!trigs.length) return fn && hasOnce(mods) ? (isCl ? applyClVal(a1, taEl, fn(DM, el, null, null, null, getWcObj(el))) : applyDisplayValue(taEl, a1, fn(DM, el, null, null, null, getWcObj(el)), a2)) : logErr(name + ' needs a trigger:', dKey)
      const cb = isCl && taEl === el && (!fn || fn === idValFn) ? (it._cl ??= (dm, e, t, v) => applyClVal(a1, e, fn || t.isSi || t.sp?.mq ? v : true))
        : (dm, e, t, v, d, wc) => { const rv = fn ? fn(dm, e, t, v, d, wc) : t.isSi || t.sp?.mq ? v : true; isCl ? applyClVal(a1, taEl, rv) : applyDisplayValue(taEl, a1, rv, a2) }
      bindTrigs(el, dKey, trigs, mods, cb, null, 1 | (dVal && dVal.includes('wc') ? 2 : 0), own)
    }
    const dmCl = (el, dKey, dVal) => {
      const it = parseCached(dKey), adds = it[ADD], taEl = getTaFromTars(el, dKey, it[TARG])
      if (!adds.length) return logErr('dmCl needs +class:', dKey)
      if (taEl) bindView(el, dKey, dVal, it, 'dmCl', taEl, adds, null, 1)
    }
    const dmSh = (el, dKey, dVal) => {
      const it = parseCached(dKey), mods = it[MOD], taEl = getTaFromTars(el, dKey, it[TARG])
      if (!taEl) return
      const mode = hasMod(mods, 'untilFound') ? 'untilFound' : hasMod(mods, 'hidden') ? 'hidden' : null
      bindView(el, dKey, dVal, it, 'dmSh', taEl, mode ? '' : (taEl.style.display !== 'none' && taEl.style.display || ''), mode, 0, taEl === el ? (mode ? 'hidden' : 'style') : null)
    }
    const dataM = {}, _dmFn = new Map()
    const _wired = new WeakMap() // sub-less attrs only: el -> { attrName: value }
    const unbindAttr = (el, an) => {
      const live = _cleanupBoundSubs.get(el); if (!live) return
      let w = 0
      for (let i = 0; i < live.length; ++i) { const s = live[i]; s.an === an ? removeSubOrClearId(s) : (live[w++] = s) }
      live.length = w
    }
    const getDmFn = (an) => {
      let fn = _dmFn.get(an)
      if (fn !== undefined) return fn
      const rest = an.slice(DM_KEY.length), feEnd = indexFirst(rest, ALL, 0)
      return setCap(_dmFn, an, dataM[feEnd >= 0 ? rest.slice(0, feEnd) : rest] || null, 2048)
    }
    const wireChecked = (n, an, v) => {
      const fn = getDmFn(an); if (!fn) return
      const elSubs = _cleanupBoundSubs.get(n)
      if (elSubs) for (let i = 0; i < elSubs.length; ++i) if (elSubs[i].an === an) { if (elSubs[i].av === v) return; unbindAttr(n, an); break }
      let w = _wired.get(n)
      if (w && an in w) { if (w[an] === v) return; delete w[an] }
      const start = elSubs ? elSubs.length : 0
      fn(n, an, v)
      const post = elSubs || _cleanupBoundSubs.get(n)
      if (post && post.length > start) { for (let i = start; i < post.length; ++i) post[i].an = an, post[i].av = v }
      else (w || (_wired.set(n, w = noProto()), w))[an] = v
    }
    const wireNode = (n, an, v) => { if (!an.indexOf(DM_KEY) && !noScan(n)) wireChecked(n, an, v) }
    // after morph changed data-m attrs: unbind removed/changed, bind new
    const rewire = (el) => {
      const c = _cleanupBoundSubs.get(el)
      if (c) {
        let k = 0
        for (let i = 0; i < c.length; ++i) { const s = c[i]; isStr(s.an) && getA(el, s.an) !== s.av ? removeSubOrClearId(s) : (c[k++] = s) }
        c.length = k
      }
      const w = _wired.get(el)
      if (w) for (const an in w) if (getA(el, an) !== w[an]) delete w[an]
      for (const a of el.attributes) wireNode(el, a.name, a.value)
    }
    const noOp = () => {}
    let observeCleanupRoot = noOp
    const dmScan = (root = doc.body) => (observeCleanupRoot(root), precompile([root]), scanTree(root))
    const scanTree = (root) => {
      const deferred = []
      const walk = (n) => {
        if (n.hasAttributes?.()) {
          const attrs = n.attributes; let si = null
          for (let j = 0, len = attrs.length; j < len; ++j) {
            const a = attrs[j], an = a.name
            if (an.charCodeAt(0) !== 100 || an.indexOf(DM_KEY)) continue
            if (an === DM_NO || an === DM_NO_SCAN) return
            if (an.indexOf('data-m-si') === 0) (si ??= []).push(an, a.value)
            else deferred.push(n, an, a.value)
          }
          if (si) for (let j = 0; j < si.length; j += 2) wireChecked(n, si[j], si[j + 1])
        }
        if (n.shadowRoot) walk(n.shadowRoot)
        if (n.tagName !== 'TEMPLATE') for (let ch = n.firstElementChild; ch; ch = ch.nextElementSibling) walk(ch)
      }
      if (root) walk(root)
      for (let i = 0; i < deferred.length; i += 3) wireChecked(deferred[i], deferred[i + 1], deferred[i + 2])
    }
    const getApiDKey = (dKey, head) => dKey.indexOf(DM_KEY) === 0 ? dKey : DM_KEY + head + dKey
    const bindAddedSubs = (el, bind) => {
      if (!el || !isEl(el)) return logErr('dm element expected:', el), noOp
      const elSubs = upsert(_cleanupBoundSubs, el), n = elSubs.length
      bind(el, elSubs)
      if (n >= elSubs.length) return noOp
      const tag = {}
      for (let i = n; i < elSubs.length; ++i) elSubs[i].an = tag
      return () => unbindAttr(el, tag)
    }
    const getTaFromTars = (el, dKey, tars) => { const p = findFirstKind(tars, EP); return p && p.root ? getElById(p.root, dKey) : el }
    // - dmSet('user.name', 'Ada')
    // - dmSet({ user: { name: 'Ada' }, count: 2 })
    const dmSet = (tar, val, dKey = 'dmSet') => isPlainObj(tar) ? dmBatch(() => (forOwn(tar, (k, v) => dmSet(k, v, dKey)), tar))
      : (isStr(tar) && tar && (tar = parseCached(getApiDKey(tar, tar[0] === ':' ? 'si' : 'si:'))[TARG][0]),
        tar?.kind !== SI ? (logErr('dmSet needs a signal:', tar, dKey), null) : isWcRoot(tar.root) ? (logErr('dmSet: use dmSetHost for _wc:', dKey), null) : (setSiAndNotifySubsNDeep(dKey, tar, val), val))
    // - const off = dmSub('user.name', (v) => console.log(v))
    // - const off = dmSub(btn, '.click^once', () => console.log('click'))
    const dmSub = (a, b, c, isA = isStr(a), el = isA ? doc.body : a, dKey = getApiDKey(isA ? a : b, 'ex@'), fn = isA ? b : c) => {
      if (!isFn(fn)) return logErr('dmSub function expected:', dKey), noOp
      return bindAddedSubs(el, (host, elSubs) => {
        const it = parseCached(dKey), trigs = it[TRIG]
        if (!trigs.length || it[TARG].length || it[ADD].length) return logErr('dmSub triggers/mods only:', dKey)
        bindTrigs(host, dKey, trigs, it[MOD], (dm, _el, trig, trigVal, detail) => fn(trigVal, detail, trig, dm, host), elSubs, 0, null, 2)
      })
    }
    const splitHostPath = (p) => String(p).split('.').map(s => RE_DIGITS.test(s) ? s : toName(s, 1))
    const dmGetHost = (host, path) => !host ? undefined : !path ? host._wc : getPrVal(host._wc, splitHostPath(path))
    const dmSetHost = (host, path, val) => !host ? (logErr('dmSetHost: host required'), null) : isPlainObj(path) ? dmBatch(() => (forOwn(path, (k, v) => dmSetHost(host, k, v)), path)) : (setSiAndNotifySubsNDeep('dmSetHost', mkSi(WC_HOST_ROOT, path ? splitHostPath(path) : null), val, host), val)
    const dmIt = (el, dKey) => {
      const it = parseCached(dKey), tr = it[TRIG][0], adds = it[ADD]
      if (!tr?.isSi) return logErr('dmIt needs a signal trigger:', dKey)
      const mod = compileTrMods(tr, it[MOD]), tpl = (adds[0]?.isEv && adds[0].root ? getElById(adds[0].root, dKey) : null) || el.querySelector('template')
      if (tpl?.parentNode === el) tpl.remove()
      const tplFirst = tpl?.content?.firstElementChild
      if (!tplFirst) return logErr(tpl ? 'dmIt: empty template:' : 'dmIt: no template:', dKey)
      let itState = IT_STATES.get(el)
      const km = it[MOD].find((m) => m.root === 'key') || tr.mods.find((m) => m.root === 'key'), plan = compileItPlan(tplFirst)
      if (km) {
        if (!itState) IT_STATES.set(el, itState = { map: new Map(), keys: [] })
        let usesIx = false
        const kp = !km.path ? null : isStr(km.path) ? km.path : modPath(km.path)
        const kPlan = plan.map(([p, ops]) => [p, ops.map(([ai, on, ov, f]) => {
          if (on.includes('$ix') || ov.includes('$ix')) usesIx = true
          return [ai, f & 1 ? replaceItTokens(on, '_wc.it', '_wc.ix') : on, f & 2 ? replaceItTokens(ov, 'wc.it', 'wc.ix') : ov, f]
        })])
        const run = () => renderKeyedItState(el, tr, itState, tplFirst, kPlan, kp, usesIx)
        addTrSub(el, tr, mod, run, upsert(_cleanupBoundSubs, el))
        if (tr.isImmediate ?? true) run()
        return
      }
      if (!itState) IT_STATES.set(el, itState = { nodes: [], count: 0 })
      const refB = buildItRefBase(tr.root, tr.path), exprB = buildItExprBase(tr.root, tr.path)
      addTrSub(el, tr, mod, () => renderItState(el, tr, itState, tplFirst, refB, exprB, plan), upsert(_cleanupBoundSubs, el))
      if (tr.isImmediate ?? true) renderItState(el, tr, itState, tplFirst, refB, exprB, plan)
    }
    const ACT_MODES = assign(noProto(), { replace: 1, merge: 1, append: 1, prepend: 1, before: 1, after: 1, inner: 1, remove: 1 })
    const hasHdr = (hs, low) => { for (const k in hs) if (hasOwn(hs, k) && k.toLowerCase() === low) return true; return false }
    const appendQuery = (url, obj) => {
      let out = url, hasQ = out.includes('?')
      for (const k in obj) out += (hasQ ? '&' : '?') + encodeURIComponent(k) + '=' + encodeURIComponent(isObj(obj[k]) ? JSON.stringify(obj[k]) : '' + (obj[k] ?? '')), hasQ = true
      return out
    }
    const dmAct = (el, dKey, dVal) => {
      const afterData = dKey.slice(DM_KEY.length), methodEnd = indexFirst(afterData, ALL, 0)
      const method = ACT_METHODS[methodEnd >= 0 ? afterData.slice(0, methodEnd) : afterData]
      if (!method) return logErr('unknown method:', dKey)
      const it = parseCached(dKey), tars = it[TARG], trigs = it[TRIG], adds = it[ADD], globMods = it[MOD]
      const urlFn = !dVal ? null : isLitUrl(dVal) ? () => dVal : compileFn(dVal, dKey)
      if (dVal && !urlFn) return
      const resultTa = findFirstKind(tars, SI), f = noProto()
      let resultMode = 'replace', htmlDomMod = null, actRouteMods = null, actHdrMods = null, hasUrlM = 0, hasBodyM = 0
      for (const m of globMods) {
        const mr = m.root, p = m.path; f[mr] ??= m
        if (mr === 'url' || mr === 'body' || mr === 'h') {
          const k = isStr(p) ? p : p?.isSi ? (p.path ? p.path.at(-1) : p.root) : null
          if (k) mr === 'h' ? (actHdrMods ??= []).push([toName(k, 0), p]) : ((mr === 'body' ? (hasBodyM = 1) : (hasUrlM = 1)), (actRouteMods ??= []).push([mr === 'body', k, p]))
        } else if (mr in ACT_MODES) (resultMode = mr, mr !== 'merge' && (htmlDomMod = m))
      }
      const isJson = !!f.json, isHtml = !!f.html, isForm = !!f.form, isSse = !!f.sse, hsNoKebab = !!f.hsRaw, sendAll = !!(f.syncAll || f.sendAll), patchAll = !!(f.syncAll || f.patchAll)
      if (resultTa?.mods) resultMode = getWriteMode(resultTa.mods)
      const hPath = f.hs?.path, aPath = f.auth?.path, rMod = f.retry, isGD = method === 'GET' || method === 'DELETE'
      const baseHs = buildActBaseHs(isJson, !!f.text, isHtml, isForm, isSse, !!(f.noCache || isSse))
      const mode = htmlDomMod?.root || 'outer', hp = htmlDomMod?.path, elTaRoot = hp ? '' : (findFirstKind(tars, EP)?.root ?? '')
      for (const add of adds) {
        add.key = (add.path ? add.path.at(-1) : add.root) || 'value'
        if (add.isEv && add.root) getElById(add.root, dKey)
        if (hasMod(add.mods, 'spread')) add.spread = true
      }
      const o = {
        method, dKey, host: el, stat: mkActStats(f[M_STAT], el), sse: isSse, openHidden: !!f.openHidden, vt: f.vt ? (f.vt.path || true) : false, mode, html: isHtml || (isSse && !resultTa), safe: !!f.safe,
        retry: rMod ? (+(resolveMPathVal(rMod.path) ?? 1000) || 1000) : 0, retryMax: f.retryMax ? (+resolveMPathVal(f.retryMax.path) || 0) : 0,
        onData: (p) => { applyActPayload(dKey, resultTa, p, resultMode, el); if (patchAll) patchMatchingSis(dKey, p, resultMode, el) },
        onErr: (e) => logErr('dmAct fail:', e)
      }
      const readModSi = (r) => isStr(r) ? _dm.get(r) : getSiValOrIt(r, el)
      const readAdd = (a) => a.isEv ? getElPrVal(a.root ? getElById(a.root, dKey) : el, a.path) : getSiValOrIt(a, el)
      const hasQ = (isGD && (sendAll || adds.length)) || hasUrlM, hasB = (!isGD && (sendAll || adds.length)) || hasBodyM
      const oneAdd = !isGD && !sendAll && !hasBodyM && adds.length === 1 && !adds[0].spread ? adds[0] : null
      const toFormQs = (it, strOnly) => { const p = new URLSearchParams(); for (const [k, v] of it) if (!strOnly || isStr(v)) p.append(k, '' + (v ?? '')); return p.toString() }
      const build = () => {
        const url = urlFn ? urlFn(DM, el, null, null, null, getWcObj(el)) : ''
        if (!url) return logErr('empty URL:', dKey)
        const qParams = hasQ ? noProto() : null, bFields = hasB && !oneAdd ? noProto() : null, addDst = isGD ? qParams : bFields
        if (sendAll) for (const [k, v] of _dm) if (k[0] !== SP) addDst[k] = v
        if (addDst) for (const add of adds) {
          const val = readAdd(add)
          if (add.spread) isObj(val) ? forOwn(val, (k, v) => (addDst[k] = v)) : (addDst.value = val)
          else addDst[add.key] = val
        }
        if (actRouteMods) for (const [isBody, key, ref] of actRouteMods) (isBody ? bFields : qParams)[key] = readModSi(ref)
        const hs = noProto(), ho = hPath ? resolveMPathVal(hPath) : null, auth = aPath != null ? resolveMPathVal(aPath) : null
        if (isPlainObj(ho)) forOwn(ho, (hk, hv) => (hs[hsNoKebab ? hk : toName(hk, 0)] = '' + hv))
        assign(hs, baseHs)
        if (auth != null) hs.authorization = '' + auth
        if (actHdrMods) for (const [k, ref] of actHdrMods) hs[k] = '' + (readModSi(ref) ?? '')
        const bKeys = bFields ? Object.keys(bFields) : NIL; let body = null
        if (oneAdd || bKeys.length) {
          const raw = oneAdd ? readAdd(oneAdd) : bKeys.length === 1 ? bFields[bKeys[0]] : bFields
          body = isForm && (isPlainObj(raw) || isArr(raw)) ? toFormQs(Object.entries(raw)) : isJson || isPlainObj(raw) || isArr(raw) ? JSON.stringify(raw) : '' + raw
        } else if (isForm && !isGD) {
          const form = el.tagName === 'FORM' ? el : el.closest?.('form')
          if (form) {
            const sub = evDetail?.submitter, fd = sub?.form === form ? new FormData(form, sub) : new FormData(form)
            body = (form.enctype || '').includes('multipart') ? (delete hs[H_CONTENT_TYPE], fd) : toFormQs(fd, 1)
          }
        }
        const selector = hp ? resolveHtmlSelector(hp) : (mode === 'before' || mode === 'after') ? (elId(el) ? '#' + elId(el) : '') : (mode === 'append' || mode === 'prepend') ? (elTaRoot ? '#' + elTaRoot : '') : ''
        return [qParams ? appendQuery(url, qParams) : url, hs, body, selector]
      }
      let cur = null, evDetail = null // latest trigger wins
      const doRequest = (_dm, _el, _tr, _v, detail) => { if (o.dead) return; evDetail = detail; cur?.abort(); (cur = runReq(o, build)).catch(o.onErr) }
      // a removed element stops retries and its ^sse stream; a one-shot command in flight still lands
      upsert(_cleanupBoundSubs, el).push({ off: () => { o.dead = 1; if (isSse) cur?.abort() } })
      if (!trigs.length) return doRequest()
      bindTrigs(el, dKey, trigs, globMods, doRequest, null, 0, null, 1)
    }
    // - const off = dmAct(btn, 'get^stat.req:data@go^not-immediate', "'/api/data'")
    // - dmSet('go', 1)
    const dmActApi = (el, dKey, dVal) => bindAddedSubs(el, (host) => dmAct(host, getApiDKey(dKey, ''), dVal))
    const WC_TMPLS = new WeakSet(), WC_INITS = new WeakSet(), WC_MOUNTED = new WeakSet(), WC_CLEANUPS = new WeakMap()
    const fireWcEv = (t, ev, detail) => t.dispatchEvent(new CustomEvent(ev, { detail, bubbles: true, composed: true }))
    const coerceProp = (raw, t) => t === 'num' ? (raw == null || raw === '' ? 0 : +raw) : t === 'bool' ? (raw != null && raw !== 'false' && raw !== '0') : t === 'json' ? (() => { try { return raw ? JSON.parse(raw) : null } catch (_) { return null } })() : raw
    const extractShadowSheet = (tpl) => {
      if (!tpl.content || typeof CSSStyleSheet !== 'function' || typeof ShadowRoot === 'undefined' || !('adoptedStyleSheets' in ShadowRoot.prototype)) return null
      const styles = tpl.content.querySelectorAll('style')
      if (!styles.length) return null
      try {
        const sheet = new CSSStyleSheet(); let css = ''
        for (const s of styles) css += s.textContent + '\n', s.remove()
        return sheet.replaceSync(css), sheet
      } catch (_) { return null }
    }
    const projectSlots = (host, frag) => {
      const slots = frag.querySelectorAll('slot')
      if (!slots.length) return
      const def = [], named = noProto()
      for (const ch of Array.from(host.childNodes)) {
        if (isEl(ch)) { const sn = getA(ch, 'slot'); (sn ? (named[sn] ??= []) : def).push(ch) }
        else if (ch.nodeType === TEXT_NODE && ch.nodeValue.trim()) def.push(ch)
      }
      for (const slot of slots) {
        const sn = getA(slot, 'name'), list = sn ? named[sn] : def
        if (list?.length && slot.parentNode) { for (const c of list) slot.parentNode.insertBefore(c, slot); slot.remove() }
      }
    }
    const defWc = (tpl, name, mods, opts = null) => {
      if (!name || name.indexOf('-') < 0) return logErr('dmWc needs a custom-element name:', name)
      const reg = opts?.registry || customElements
      if (reg.get(name) || WC_TMPLS.has(tpl)) return tpl
      WC_TMPLS.add(tpl)
      const rawProps = opts?.props != null ? (isArr(opts.props) ? opts.props.join(' ') : '' + opts.props) : (getA(tpl, DM_KEY + 'wc-props') || '')
      const propByAttr = noProto(), propSpecs = (rawProps.match(/[^,\s]+/g) || NIL).map((tok) => {
        const ci = tok.indexOf(':'), r = ci < 0 ? tok : tok.slice(0, ci), s = [toName(r, 1), toName(r, 0), ci < 0 ? '' : tok.slice(ci + 1)]
        return propByAttr[s[1]] = s
      })
      const optMode = opts?.mode || opts?.shadow
      let shadowMode = optMode === 'open' || optMode === 'closed' ? optMode : null, ignoreKids = !!opts?.ignoreChildren
      for (const m of mods || NIL) {
        if (m.root === 'dom') { const p = isArr(m.path) ? m.path[0] : m.path; shadowMode = p === 'closed' ? 'closed' : (!p || p === 'open') ? 'open' : null }
        else if (m.root === 'noChildren' || m.root === 'children') ignoreKids = true
      }
      const sharedSheet = shadowMode ? extractShadowSheet(tpl) : null
      const syncForm = opts?.formAssociated && opts.formValue !== false ? (h, v) => { const fv = v == null ? null : '' + v; if (h._internals?.setFormValue && h._fv !== fv) h._internals.setFormValue(h._fv = fv) } : null
      const WC = class extends HTMLElement {
        static observedAttributes = propSpecs.map((s) => s[1])
        static formAssociated = !!opts?.formAssociated
        constructor() { super(); if (opts?.formAssociated && this.attachInternals) this._internals = this.attachInternals() }
        attributeChangedCallback(attr, prev, next) { const s = prev !== next && propByAttr[attr]; if (s) this[s[0]] = coerceProp(next, s[2]) }
        connectedCallback() {
          if (WC_INITS.has(this)) return
          WC_INITS.add(this), WC_SCOPES.add(this), ensureWcObj(this)
          const mounted = WC_MOUNTED.has(this), hadShadow = !!(shadowMode && this.shadowRoot && !mounted)
          const target = _wcRoots.get(this) || (shadowMode ? (this.shadowRoot || this.attachShadow({ mode: shadowMode, delegatesFocus: !!opts?.delegatesFocus })) : this)
          _wcRoots.set(this, target)
          if (sharedSheet && target.adoptedStyleSheets && !target.adoptedStyleSheets.includes(sharedSheet)) try { target.adoptedStyleSheets = [...target.adoptedStyleSheets, sharedSheet] } catch (_) {}
          const preSet = []
          for (const [p, attr, type] of propSpecs) {
            const k = '$' + p
            if (hasOwn(this, p)) { const v = this[p]; delete this[p]; this._wc[p] = this[k] = v; preSet.push([p, v]) }
            else if (this[k] !== undefined) this._wc[p] = this[k], preSet.push([p, this[k]])
            else if (hasA(this, attr)) this._wc[p] = this[k] = coerceProp(getA(this, attr), type)
          }
          if (!hadShadow && !mounted && tpl.content) { const frag = tpl.content.cloneNode(true); if (!shadowMode) projectSlots(this, frag); target.appendChild(frag) }
          WC_MOUNTED.add(this)
          if (!noScan(this)) wireElAttrs(this, 1)
          if (shadowMode) wireItClone(target), wireItClone(this)
          else if (!noScan(this)) { for (let i = 0; i < this.children.length; ++i) wireItClone(this.children[i]); wireElAttrs(this) }
          for (const [p, v] of preSet) this[p] = v
          if (syncForm) dmSub(this, WC_HOST_ROOT + DOT + 'value', (v) => syncForm(this, v))
          if (isFn(opts?.setup)) {
            const off = opts.setup(this, {
              root: target, wc: this._wc, internals: this._internals || null,
              get: (p) => dmGetHost(this, p), set: (p, v) => dmSetHost(this, p, v), emit: (ev, d) => fireWcEv(this, ev, d),
              sub: (p, fn) => dmSub(this, p ? WC_HOST_ROOT + DOT + p : WC_HOST_ROOT, fn),
              state: (k, on) => { try { const s = (this._internals ??= this.attachInternals?.())?.states; if (s) on ? s.add(k) : s.delete(k) } catch (_) {} }
            })
            if (isFn(off)) WC_CLEANUPS.set(this, off)
          }
        }
        disconnectedCallback() {
          queueMicrotask(() => {
            if (this.isConnected) return
            WC_INITS.delete(this)
            const off = WC_CLEANUPS.get(this), r = _wcRoots.get(this)
            if (off) { WC_CLEANUPS.delete(this); try { off() } catch (e) { logErr('wc cleanup:', e) } }
            if (r && r !== this) cleanupBoundSubsDeep(r)
            cleanupBoundSubsDeep(this)
          })
        }
      }
      if (opts?.formAssociated) for (const k of ['Associated', 'Reset', 'Disabled', 'StateRestore']) if (opts['onForm' + k]) WC.prototype['form' + k + 'Callback'] = function (...a) { opts['onForm' + k](this, ...a) }
      if (isFn(opts?.onMove)) WC.prototype.connectedMoveCallback = function () { opts.onMove(this) }
      for (const [p] of propSpecs) Object.defineProperty(WC.prototype, p, {
        get() { return this._wc && p in this._wc ? this._wc[p] : this['$' + p] },
        set(v) {
          this['$' + p] = v
          if (this._wc) setSiAndNotifySubsNDeep(name, mkSi(WC_HOST_ROOT, [p]), v, this)
          fireWcEv(this, p, v)
          for (let ch = (_wcRoots.get(this) || this).firstElementChild; ch; ch = ch.nextElementSibling) fireWcEv(ch, p, v)
        }
      })
      if (ignoreKids) WC_NO_CHILDREN.add(WC)
      return reg.define(name, WC), tpl
    }
    const stripUnsafe = (r) => {
      for (const n of r.querySelectorAll('script,iframe,object,embed')) n.remove()
      for (const n of r.querySelectorAll('*')) for (let i = n.attributes.length - 1, a; i >= 0; --i) if (/^on/i.test((a = n.attributes[i]).name) || /^\s*(?:javascript|vbscript):/i.test(a.value)) n.removeAttribute(a.name)
    }
    const setTplHtml = (t, h, safe) => safe ? (t.setHTML ? t.setHTML(h) : (t.innerHTML = ttHtml(h), stripUnsafe(t.content))) : h.includes('shadowrootmode') && t.setHTMLUnsafe ? t.setHTMLUnsafe(ttHtml(h)) : (t.innerHTML = ttHtml(h))
    const toWcTpl = (html, props, tpl = doc.createElement('template')) => (props != null && tpl.setAttribute(DM_KEY + 'wc-props', isArr(props) ? props.join(' ') : '' + props), setTplHtml(tpl, html), tpl)
    const dmWc = (a, b, c, d) => a?.tagName === 'TEMPLATE' ? defWc(a, b?.trim(), isPlainObj(c) ? d : c, isPlainObj(c) ? c : null)
      : isStr(b) ? (c = isPlainObj(c) ? c : { props: c }, defWc(isStr(a) ? toWcTpl(b, c.props) : a, a?.trim(), d, c))
      : logErr('dmWc args: (name, html, opts) or (template, name, opts):', a)
    const dmWcAttr = (el, dKey, dVal) => el.tagName !== 'TEMPLATE' ? logErr('data-m-wc goes on a <template>:', dKey) : dmWc(el, dVal, parseCached(dKey)[MOD])
    dataM.si = dmSi; dataM.ex = dmEx; dataM.it = dmIt; dataM.wc = dmWcAttr; dataM.cl = dmCl; dataM.sh = dmSh; dataM.dbg = dmDbg; dataM.no = noOp
    dataM.get = dataM.post = dataM.put = dataM.patch = dataM.delete = dmAct
    const elId = (n) => isEl(n) ? (isStr(n.id) ? n.id : getA(n, 'id') || '') : ''
    const sameSlot = (a, b) => { if (a.nodeType !== b.nodeType) return false; if (!isEl(a)) return true; const ia = isStr(a.id) ? a.id : getA(a, 'id') || '', ib = isStr(b.id) ? b.id : getA(b, 'id') || ''; return ia || ib ? ia === ib : a.tagName === b.tagName }

    const _HTML_PARSE_TEMPLATE = doc.createElement('template')
    const SI_BAD_SYMS = ' \t\r\n#>+~:.[],|'
    const getSimpleIdSelector = (sel) => {
      if (!sel || sel.length < 2 || sel[0] !== '#') return null
      for (let i = 1; i < sel.length; ++i) if (SI_BAD_SYMS.includes(sel[i])) return null
      return sel.slice(1)
    }

    const getPatchTars = (selector, simpleId = selector && getSimpleIdSelector(selector), el = simpleId && byId(simpleId)) => !selector ? NIL : simpleId ? el ? [el] : NIL : doc.querySelectorAll(selector)

    const moveNode = (parent, node, before) => {
      if (parent.moveBefore) { try { parent.moveBefore(node, before); return } catch (_) {} }
      const dlg = node.tagName === 'DIALOG' && node.open, modal = dlg && node.matches?.(':modal'), pop = !dlg && node.matches?.(':popover-open')
      parent.insertBefore(node, before)
      if (modal) { try { !node.open && node.showModal() } catch (_) {} }
      else if (dlg) { try { !node.open && node.show() } catch (_) {} }
      else if (pop) { try { node.showPopover() } catch (_) {} }
    }

    // 0/false: same; 1: changed; 3: a data-m attr changed. setAttribute rejects names like data-m-ex:x@.click
    const isDmAttr = (n) => n.indexOf(DM_KEY) === 0 && n !== 'data-m-v'
    const setAttr = (el, ta, n, dm) => { if (dm) el.setAttributeNode(ta.cloneNode()); else try { el.setAttribute(n, ta.value) } catch (_) { el.setAttributeNode(ta.cloneNode()) } }
    const updateAttrs = (from, to) => {
      const toAttrs = to.attributes, fromAttrs = from.attributes, tl = toAttrs.length, fl = fromAttrs.length
      if (!fl && !tl) return 0
      let ch = 0
      if (fl === tl) {
        let i = 0
        for (; i < tl; i++) {
          const fa = fromAttrs[i], ta = toAttrs[i], n = ta.name
          if (fa.name !== n) break
          if (fa.value !== ta.value) { if (isDmAttr(n)) break; setAttr(from, ta, n); ch |= 1 }
        }
        if (i === tl) return ch
      }
      for (let i = 0; i < tl; i++) {
        const ta = toAttrs[i], n = ta.name
        if (getA(from, n) !== ta.value) { const dm = isDmAttr(n); setAttr(from, ta, n, dm); ch |= dm ? 3 : 1 }
      }
      let subs = !(ch & 2) ? _cleanupBoundSubs.get(from) : null
      if (subs) for (let i = 0; i < fl; i++) { const n = fromAttrs[i].name; if (isDmAttr(n) && !hasA(to, n)) { subs = null; break } }
      for (let i = fl - 1; i >= 0; i--) {
        const n = fromAttrs[i].name
        if (hasA(to, n) || (n === 'open' && from.tagName === 'DIALOG' && from.open) || subs && subs.some((s) => s.own === n)) continue
        from.removeAttribute(n), ch |= isDmAttr(n) ? 3 : 1
      }
      return ch
    }
    const insertScanned = (parent, node, before, skipScan) => (parent.insertBefore(node, before), isEl(node) && !(skipScan ?? inNoScan(parent)) && scanTree(node))

    // Reconcile from children to match to children: prefix + suffix fast-trim, then LIS minimal keyed moves.
    const morphChildren = (from, to, reuse = false, skipScan) => {
      let cur = from.firstChild, tc = to.firstChild, delFast = 1
      const rm = (n, id = elId(n)) => { if (_morphRoot && id) (_morphDetached ??= noProto())[id] = n; if (n.parentNode === from) from.removeChild(n) }
      const findMoved = (n) => {
        const id = _morphRoot ? elId(n) : ''
        if (!id) return null
        let m = _morphDetached?.[id]
        if (m) delete _morphDetached[id]
        else if (from.isConnected) m = byId(id)
        return m && m !== from && m.parentNode !== from && m.tagName === n.tagName && (!m.parentNode || _morphRoot.contains(m)) && !m.contains(from) ? m : null
      }
      const ins = (n, b) => {
        const m = findMoved(n)
        if (m) return moveNode(from, m, b), morphInner(m, n, reuse, skipScan), m.parentNode === from ? m : (b ? b.previousSibling : from.lastChild)
        const x = reuse ? n : n.cloneNode(true); insertScanned(from, x, b, skipScan); return x
      }
      while (cur && tc) {
        const nt = tc.nextSibling
        if (sameSlot(cur, tc)) { const nc = cur.nextSibling; morphInner(cur, tc, reuse, skipScan); cur = nc; tc = nt; continue }
        const tid = elId(tc)
        if (nt && sameSlot(cur, nt) && !(tid && (!from.isConnected || byId(tid)))) { ins(tc, cur); tc = nt; continue }
        const nc = cur.nextSibling
        if (delFast && nc && sameSlot(nc, tc)) {
          let kept = 0, cid = elId(cur)
          if (cid) for (let t = nt; t; t = t.nextSibling) if (elId(t) === cid) { kept = 1; break }
          if (!kept) { delFast = 0; rm(cur); cur = nc; continue }
        }
        break
      }
      if (!cur) { while (tc) { const nt = tc.nextSibling; ins(tc, null); tc = nt } return }
      if (!tc) { while (cur) { const nc = cur.nextSibling; rm(cur); cur = nc } return }
      let curEnd = from.lastChild, tcEnd = to.lastChild, endAnchor = null
      while (sameSlot(curEnd, tcEnd)) {
        const pc = curEnd.previousSibling, pt = tcEnd.previousSibling
        morphInner(curEnd, tcEnd, reuse, skipScan)
        endAnchor = curEnd.parentNode === from ? curEnd : (endAnchor ? endAnchor.previousSibling : from.lastChild)
        if (curEnd === cur) { cur = null; tcEnd = tcEnd === tc ? null : pt; break }
        if (tcEnd === tc) { tc = null; curEnd = pc; break }
        curEnd = pc; tcEnd = pt
      }
      if (!cur) { for (let n = tc, nt; tcEnd && n; n = nt) { nt = n.nextSibling; ins(n, endAnchor); if (n === tcEnd) break } return }
      if (!tc) { for (let n = cur, nc; n; n = nc) { nc = n.nextSibling; rm(n); if (n === curEnd) break } return }
      if (cur === curEnd && tc === tcEnd) { rm(cur); ins(tc, endAnchor); return }
      const oldArr = [], tcArr = [], matches = [], tails = [], tailIdx = [], prev = []
      let ids = null, uStart = 0
      for (let n = cur; ; n = n.nextSibling) { oldArr.push(n); const id = elId(n); if (id) (ids ??= noProto())[id] = id in ids ? -2 : oldArr.length - 1; if (n === curEnd) break }
      for (let n = tc; ; n = n.nextSibling) {
        const i = tcArr.push(n) - 1, tid = elId(n), dup = tid && ids?.[tid] === -2
        let oi = tid && !dup ? (ids?.[tid] ?? -1) : -1
        if (oi >= 0 && !oldArr[oi]) oi = -1
        else if (!tid || dup) for (let j = uStart; j < oldArr.length; ++j) {
          const o = oldArr[j]
          if (o && (dup ? elId(o) === tid : !elId(o)) && sameSlot(o, n)) { oi = j; if (j === uStart) uStart = j + 1; break }
        }
        if (oi >= 0) matches.push(oldArr[oi]), oldArr[oi] = null, lisStep(tails, tailIdx, prev, oi, i)
        else matches.push(null), prev[i] = -1
        if (n === tcEnd) break
      }
      for (const o of oldArr) if (o) rm(o)
      for (let i = tcArr.length - 1, lk = tails.length ? tailIdx[tails.length - 1] : -1, ref = endAnchor; i >= 0; --i) {
        const m = matches[i], tn = tcArr[i]
        if (!m) ref = ins(tn, ref)
        else { i === lk ? (lk = prev[lk]) : moveNode(from, m, ref); morphInner(m, tn, reuse, skipScan); ref = m.parentNode === from ? m : (ref ? ref.previousSibling : from.lastChild) }
      }
    }

    // The server owns form state: once a morph ends, each unfocused control in the morphed tree shows what its markup states,
    // and a signal-bound one replays its binding. Controls under a morph island or client-owned children are left alone.
    const selDirty = (c) => { for (let i = 0, o; o = c.options[i]; i++) if (o.selected !== o.defaultSelected) return true; return false }
    const defSelIdx = (c) => {
      let def = -1, first = -1
      for (let i = 0, o; o = c.options[i]; i++) o.defaultSelected ? (def = i) : first < 0 && !o.disabled && !o.parentNode?.disabled && (first = i)
      return def < 0 && c.size <= 1 ? first : def
    }
    const syncCtls = (root, active) => {
      const list = isCtlTag(root.tagName) ? [root] : root.firstElementChild ? root.querySelectorAll('input,select,textarea') : NIL
      for (const c of list) {
        const t = c.type, isSel = c.tagName === 'SELECT', isBox = t === 'checkbox' || t === 'radio'
        if (c === active || t === 'file') continue
        const def = isSel && !c.multiple ? defSelIdx(c) : -1
        if (isSel ? (c.multiple ? !selDirty(c) : c.selectedIndex === def) : isBox ? c.checked === c.defaultChecked : c.value === c.defaultValue) continue
        let own = !noMorph(c)
        for (let a = c === root ? null : c.parentNode; own && a; a = a === root ? null : a.parentNode) own = !noMorph(a) && !noChildren(a) && !WC_NO_CHILDREN.has(a.constructor)
        if (!own) continue
        if (isSel) { if (c.multiple) for (const o of c.options) o.selected = o.defaultSelected; else c.selectedIndex = def }
        else if (isBox) c.checked = c.defaultChecked
        else c.value = c.defaultValue
        for (const sub of _cleanupBoundSubs.get(c) || NIL) if (sub.view & 1) invokeBoundSub(sub)
      }
    }
    let _morphActiveEl = null, _morphRoot = null, _morphDetached = null, _toHasDm = true, _patchHasCtl = true
    const RE_CTL_HTML = /<(?:input|select|textarea)\b/i
    const withMorph = (el, fn) => {
      const pA = _morphActiveEl, pR = _morphRoot, pD = _morphDetached
      _morphActiveEl = deepActiveEl(); _morphRoot = el; _morphDetached = null
      try { return fn() } finally {
        if (el && _patchHasCtl) syncCtls(el, _morphActiveEl)
        _morphActiveEl = pA; _morphRoot = pR; _morphDetached = pD
      }
    }
    const morphInner = (from, to, reuse = false, skipScan) => {
      if (from.nodeType === TEXT_NODE && to.nodeType === TEXT_NODE) { if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue; return }
      if (!isEl(from) || !isEl(to)) return
      const tag = from.tagName, toSr = to.shadowRoot, shallow = !toSr && tag !== 'TEMPLATE' && !from.firstElementChild?.firstElementChild
      if (shallow && tag === to.tagName && from.isEqualNode(to)) return
      const fa = from.hasAttributes(), ta = to.hasAttributes()
      if ((fa && noMorph(from)) || (_toHasDm && ta && noMorph(to))) return
      if (tag !== to.tagName) { if (from.parentNode) insertScanned(from.parentNode, reuse ? to : to.cloneNode(true), from, skipScan), from.remove(); return }
      if (_toHasDm && fa && ta) { const fv = getA(from, 'data-m-v'); if (fv && fv === getA(to, 'data-m-v')) return }
      const fromFirst = from.firstChild, toFirst = to.firstChild, textOnly = fromFirst && toFirst && !fromFirst.nextSibling && !toFirst.nextSibling && fromFirst.nodeType === TEXT_NODE && toFirst.nodeType === TEXT_NODE
      const isFocused = from === _morphActiveEl // no scroll capture: a scrollTop read per node forces layout
      let selStart = -1, selEnd = -1, selDir = 'none', selVal = null, selIdx = -1
      if (isFocused && (tag === 'INPUT' || tag === 'TEXTAREA')) {
        try { selStart = from.selectionStart; selEnd = from.selectionEnd; selDir = from.selectionDirection || 'none' } catch (_) {}
      } else if (isFocused && tag === 'SELECT') selVal = from.value, selIdx = from.selectedIndex
      const ch = fa || ta ? updateAttrs(from, to) : 0, skipKids = (fa && noChildren(from)) || (_toHasDm && ta && noChildren(to)) || WC_NO_CHILDREN.has(from.constructor)
      if (!ch && !toSr && (skipKids || (!fromFirst && !toFirst))) return
      if (ch & 2) rewire(from)
      if (!skipKids) {
        if (textOnly) { if (fromFirst.nodeValue !== toFirst.nodeValue) fromFirst.nodeValue = toFirst.nodeValue }
        else if (fromFirst || toFirst) morphChildren(from, to, reuse, skipScan || (fa && noScan(from)))
      }
      if (from.shadowRoot && toSr) morphChildren(from.shadowRoot, toSr, reuse, skipScan || (fa && noScan(from)))
      if (ch) for (const sub of _cleanupBoundSubs.get(from) || NIL) if (sub.view & 1) invokeBoundSub(sub)
      if (isFocused && selStart >= 0) { try { from.setSelectionRange(selStart, selEnd, selDir) } catch (_) {} }
      else if (isFocused && tag === 'SELECT') {
        from.value = selVal
        if (from.value !== selVal && selIdx >= 0 && selIdx < from.options.length) from.selectedIndex = selIdx
      }
    }
    const morph = (from, to, reuse = false, skipScan) => withMorph(isEl(from) ? from : null, () => morphInner(from, to, reuse, skipScan))

    const JSON_MERGE_DELETE = Symbol('d'), HTML_ID_RE = /^\s*<[^>]*\sid\s*=\s*(?:"([^"]+)"|'([^']+)')/i, ERR_NO_ID = 'patch needs element ids or a selector'

    const RE_DOC_TAG = /^\s*<(html|head|body)\b/i
    const parseSseEls = (html, ns, safe) => {
      if (!html) return NIL
      ns = (ns || 'html').toLowerCase()
      if (ns === 'html') {
        const dm = RE_DOC_TAG.exec(html)
        if (dm) {
          const d = new DOMParser().parseFromString(ttHtml(html), 'text/html'), t = dm[1].toLowerCase()
          const el = t === 'html' ? d.documentElement : d[t]
          if (safe && el) stripUnsafe(el)
          return el ? [el] : NIL
        }
        const c = _HTML_PARSE_TEMPLATE.content; setTplHtml(_HTML_PARSE_TEMPLATE, html, safe)
        const first = c.firstElementChild
        return !first ? NIL : !first.nextElementSibling ? [first] : Array.from(c.children)
      }
      const isSvg = ns === 'svg', t = isSvg ? 'svg' : 'math', d = new DOMParser().parseFromString(`<${t} xmlns="http://www.w3.org/${isSvg ? '2000/svg' : '1998/Math/MathML'}">${html}</${t}>`, isSvg ? 'image/svg+xml' : 'application/xml')
      return d.documentElement ? Array.from(d.documentElement.children) : []
    }

    const insertFragRelative = (taEl, srcEls, mode, reuse = false, skipScan) => {
      if (!taEl || !srcEls?.length) return
      const parent = mode === 'append' || mode === 'prepend' ? taEl : taEl.parentNode, before = mode === 'append' ? null : mode === 'prepend' ? taEl.firstChild : mode === 'before' ? taEl : taEl.nextSibling
      if (parent) { const sk = skipScan ?? inNoScan(parent); for (const src of srcEls) insertScanned(parent, reuse ? src : src.cloneNode(true), before, sk) }
    }
    const applyPatchPair = (taEl, srcEl, mode, reuse = false, skipScan) => {
      if (!taEl || !srcEl) return
      if (mode === 'replace') taEl.parentNode && (insertScanned(taEl.parentNode, reuse ? srcEl : srcEl.cloneNode(true), taEl, skipScan), taEl.remove())
      else if (mode === 'inner') withMorph(taEl, () => morphChildren(taEl, srcEl, reuse, skipScan ?? inNoScan(taEl)))
      else morph(taEl, srcEl, reuse, skipScan)
    }
    const isRelMode = (m) => m === 'append' || m === 'prepend' || m === 'before' || m === 'after'
    const isSameOrigin = (u) => {
      if (!/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(u)) return true
      try { return typeof location !== 'undefined' && new URL(u, location.href).origin === location.origin } catch (_) { return false }
    }
    const withVt = (vt, fn, scopeEl) => {
      const host = scopeEl && isFn(scopeEl.startViewTransition) ? scopeEl : doc
      if (!vt || !isFn(host.startViewTransition) || win.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return fn()
      const done = (tr) => (tr?.ready?.catch?.(noOp), tr)
      if (isStr(vt)) try { return done(host.startViewTransition({ update: fn, types: [vt] })) } catch (_) {}
      return done(host.startViewTransition(fn))
    }
    const applyPatchEls = (args) => {
      const mode = (args.mode || 'outer').toLowerCase(), rawNs = args.namespace ? '' + args.namespace : ''
      const rawEls = args.html || args.dmElements || args.dmElement || args.elements || '', userSel = args.selector ? '' + args.selector : ''
      const vt = args.vt || (args.viewTransitionTypes ? '' + args.viewTransitionTypes : (args.useViewTransition || '').toLowerCase() === 'true')
      const idM = !userSel && !rawNs && rawEls ? HTML_ID_RE.exec(rawEls) : null
      const firstTar = userSel ? getPatchTars(userSel)[0] : idM && byId(idM[1] || idM[2])
      const tNs = !rawNs && firstTar?.namespaceURI, ns = rawNs || (tNs && tNs.includes('svg') ? 'svg' : tNs && tNs.includes('MathML') ? 'math' : 'html')
      const scopeEl = vt && (mode === 'outer' || mode === 'inner') ? (userSel ? (t => t.length === 1 ? t[0] : null)(getPatchTars(userSel)) : firstTar) : null
      return withVt(vt, () => {
        const srcEls = parseSseEls(rawEls, ns, !!args.safe), hasDmAttr = rawEls.includes(DM_KEY), skipScan = hasDmAttr ? undefined : true, prevHasDm = _toHasDm, prevHasCtl = _patchHasCtl
        _toHasDm = hasDmAttr; _patchHasCtl = (hasDmAttr && rawEls.includes('data-m-v')) || RE_CTL_HTML.test(rawEls)
        try {
          if (hasDmAttr) precompile(srcEls)
          if (mode === 'remove' || isRelMode(mode)) {
            const sel = userSel || (idM ? '#' + (idM[1] || idM[2] || '') : '')
            if (mode === 'remove') {
              if (sel) for (const t of doc.querySelectorAll(sel)) t.remove()
              else for (const src of srcEls) { const sid = elId(src); sid ? byId(sid)?.remove() : warn(ERR_NO_ID) }
              return
            }
            if (!sel || !srcEls.length) return
            const tars = doc.querySelectorAll(sel), reuse = tars.length === 1
            for (const t of tars) insertFragRelative(t, srcEls, mode, reuse, skipScan)
            return
          }
          if (!srcEls.length) return
          if (userSel) {
            const tars = getPatchTars(userSel)
            if (tars.length === 1 && srcEls.length === 1) return applyPatchPair(tars[0], srcEls[0], mode, true, skipScan)
            for (let i = 0; i < tars.length; i++) applyPatchPair(tars[i], srcEls[i] || srcEls[0], mode, false, skipScan)
            return
          }
          for (const src of srcEls) {
            const dmMode = hasDmAttr ? getA(src, 'data-m-mode') : null, tSel = hasDmAttr ? getA(src, 'data-m-target') : null
            if (dmMode) src.removeAttribute('data-m-mode')
            if (tSel) src.removeAttribute('data-m-target')
            const m2 = dmMode ? dmMode.toLowerCase() : mode, sid = elId(src), dt = !tSel && !sid && (src.tagName === 'BODY' ? doc.body : src.tagName === 'HEAD' ? doc.head : src.tagName === 'HTML' ? doc.documentElement : null), tars = tSel ? getPatchTars(tSel) : sid ? [byId(sid)] : dt ? [dt] : NIL
            if (m2 === 'remove') { for (const t of tars) t?.remove(); continue }
            if (isRelMode(m2)) { for (const t of tars) if (t) insertFragRelative(t, [src], m2, tars.length === 1, skipScan); continue }
            if (tars[0]) applyPatchPair(tars[0], src, m2, true, skipScan); else warn(ERR_NO_ID)
          }
        } finally { _toHasDm = prevHasDm; _patchHasCtl = prevHasCtl; _HTML_PARSE_TEMPLATE.content.replaceChildren() }
      }, scopeEl)
    }

    const applyJsonMergePatch = (prev, patch) => {
      if (patch === null) return JSON_MERGE_DELETE
      if (!isPlainObj(patch)) return patch
      const out = isPlainObj(prev) ? cloneOwnProps(prev) : noProto()
      forOwn(patch, (k, v) => { if (!isBadKey(k)) { const next = applyJsonMergePatch(out[k], v); next === JSON_MERGE_DELETE ? delete out[k] : (out[k] = next) } })
      return out
    }
    const applyPatchSigs = (dKey, args) => {
      if (!args.dmSignals) return
      let patchObj = null
      try { patchObj = JSON.parse(args.dmSignals) } catch (_) { return logErr('bad dm-signals JSON:', dKey) }
      if (!isPlainObj(patchObj)) return
      const onlyIfMissing = (args.onlyIfMissing || '').toLowerCase() === 'true'
      dmBatch(() => forOwn(patchObj, (root, pv) => {
        if (onlyIfMissing && _dm.has(root)) return
        const next = applyJsonMergePatch(_dm.get(root), pv), it = mkSi(root)
        if (next !== JSON_MERGE_DELETE) setSiAndNotifySubsNDeep(dKey, it, next)
        else if (_dm.has(root)) setSiAndNotifySubsNDeep(dKey, it, undefined), _dm.delete(root)
      }))
    }

    const runPatchEls = (a) => (globalThis.applyDmaxPatchElements || applyPatchEls)(a)
    const MAX_SSE_B = 4194304
    const mkSseSt = (hooks, q = null) => ['message', null, false, '', 0, hooks, 0, q, 0]
    const ssePatchKey = (a, m = (a.mode || 'outer').toLowerCase(), r = a.dmElement || a.dmElements || a.html || '') => {
      const hit = m === 'outer' && !a.selector && r && !r.includes('data-m-mode') && !r.includes('data-m-target') ? HTML_ID_RE.exec(r) : null
      return hit ? (hit[1] || hit[2] || '') : ''
    }
    const flushSse = (st, dKey) => { // st: [ev, args, has, raw, n, hooks, closed, q, len]
      const args = st[1], ev = st[0]
      if (st[8] > MAX_SSE_B) logErr('SSE event too large:', dKey)
      else if (ev === 'dm-close') st[4]++, st[6] = 1, st[5]?.onClose?.(st[3])
      else if (st[2] && args) {
        const isEl = ev === 'dm-element' || ev === 'dm-elements'
        if (isEl || ev === 'dm-signals') {
          if (isEl && st[5]?.vt) args.vt = st[5].vt
          if (isEl && st[5]?.safe) args.safe = 1
          st[7] ? st[7].push([isEl ? 1 : 2, args, isEl ? ssePatchKey(args) : '']) : (isEl ? runPatchEls(args) : applyPatchSigs(dKey, args))
          st[4]++
        }
      }
      st[0] = 'message', st[1] = null, st[2] = false, st[3] = '', st[8] = 0
    }
    const consumeSseLine = (raw, st, dKey) => {
      const line = raw[raw.length - 1] === '\r' ? raw.slice(0, -1) : raw
      if (!line) return flushSse(st, dKey)
      if (line[0] === ':' || st[8] > MAX_SSE_B) return
      const ci = line.indexOf(':'), field = ci < 0 ? line : line.slice(0, ci)
      let val = ci < 0 ? '' : line.slice(ci + 1)
      if (val[0] === ' ') val = val.slice(1)
      if (field === 'event') st[0] = val || 'message'
      else if (field === 'retry') { if (isDigitsOnly(val)) st[5]?.onRetry?.(+val) }
      else if (field === 'id') { if (!val.includes('\0')) st[5]?.onId?.(val) }
      else if (field === 'data') {
        if ((st[8] += val.length + 1) > MAX_SSE_B) return (st[1] = null, st[2] = false, st[3] = '')
        st[2] = true
        const ev = st[0], cat = () => (st[3] = st[3] ? st[3] + '\n' + val : val)
        if (ev === 'dm-close') return void cat()
        if (ev === 'dm-element' || ev === 'dm-signals' && (st[3] || val[0] === '{')) return void ((st[1] ||= noProto())[ev === 'dm-element' ? 'dmElement' : 'dmSignals'] = cat())
        const si = val.indexOf(' '), a = si < 0 ? null : (st[1] ||= noProto())
        if (a) { const k = val.slice(0, si), v = val.slice(si + 1); a[k] = a[k] ? a[k] + '\n' + v : v }
      }
    }
    const feedSse = (text, st, dKey, scan = 0) => {
      let start = 0, nl
      while ((nl = text.indexOf('\n', scan)) >= 0) { consumeSseLine(text.slice(start, nl), st, dKey); start = scan = nl + 1; if (st[6]) return '' }
      return start ? text.slice(start) : text
    }
    const applySse = (raw, dKey = 'dmax-sse', sseHooks) => {
      if (!raw) return 0
      const s = '' + raw, vt = sseHooks?.vt && s.includes('dm-element') ? sseHooks.vt : false
      const st = mkSseSt(vt ? assign({}, sseHooks, { vt: false }) : sseHooks)
      const run = () => { const tail = feedSse(s, st, dKey); if (!st[6]) tail && consumeSseLine(tail, st, dKey), flushSse(st, dKey) }
      return (vt ? withVt(vt, run) : run()), st[4]
    }

    const drainSseQ = async (q, dKey, cvt) => {
      const n = q.length; if (!n) return
      let elCnt = 0
      if (n > 1) {
        let last = noProto()
        for (let i = n - 1, it; i >= 0; --i) {
          it = q[i]
          if (it[0] === 2) last = noProto()
          else if (it[2]) last[it[2]] ? (q[i] = null) : (last[it[2]] = 1, ++elCnt)
          else ++elCnt
        }
      }
      const applyQ = (it) => it[0] === 1 ? runPatchEls(it[1]) : applyPatchSigs(dKey, it[1])
      if (cvt && elCnt > 1) {
        withVt(cvt, () => { for (let i = 0, it; i < n; ++i) if ((it = q[i])) { if (it[0] === 1) it[1].vt = false; applyQ(it) } })
        q.length = 0; return
      }
      const canYield = typeof scheduler !== 'undefined' && isFn(scheduler.yield)
      let t0 = canYield ? performance.now() : 0
      for (let i = 0, it; i < n; ++i) if ((it = q[i])) {
        applyQ(it)
        if (canYield && i + 1 < n && performance.now() - t0 > 16) { await scheduler.yield(); t0 = performance.now() }
      }
      q.length = 0
    }
    const consumeSseStream = async (body, dKey, actStats, sseHooks, host) => {
      if (!body || !isFn(body.getReader)) return 0
      const ss = (k, v) => actStats && setSiAndNotifySubsNDeep(dKey, actStats[k], v, host)
      const q = [], reader = body.getReader(), decoder = new TextDecoder(), st = mkSseSt(sseHooks, q)
      let buf = '', opened = false
      try {
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          if (!opened) opened = true, dmBatch(() => { ss('open', true); ss('close', false) })
          const chunk = buf + decoder.decode(value, { stream: true }), cvt = sseHooks?.vt && chunk.includes('dm-element') ? sseHooks.vt : false
          buf = feedSse(chunk, st, dKey, buf.length)
          await drainSseQ(q, dKey, cvt)
          if (st[6]) { reader.cancel?.().catch?.(noOp); break }
        }
        if (!st[6] && !(buf + decoder.decode())) { flushSse(st, dKey); await drainSseQ(q, dKey) }
      } catch (e) {
        ss('open', false)
        throw e // the caller's error path keeps err/code and retries; an abort stays silent there
      }
      dmBatch(() => { ss('open', false); ss('close', true) })
      return st[4]
    }

    const _fetchKeys = new Map()
    const abortFetchKey = (key) => { const stop = _fetchKeys.get(key); if (stop) _fetchKeys.delete(key), stop() }
    const collectSend = (s) => {
      if (!s) return null
      const out = noProto()
      if (s === 'all' || s === true) { for (const [k, v] of _dm) if (k[0] !== SP) out[k] = v }
      else if (isArr(s)) { for (const k of s) if (_dm.has(k)) out[k] = _dm.get(k) }
      else if (s instanceof RegExp || /RegExp/.test(Object.prototype.toString.call(s))) { for (const [k, v] of _dm) if (s.test(k)) out[k] = v }
      else if (isPlainObj(s)) forOwn(s, (k, v) => (out[k] = v))
      return out
    }
    const mkFetchRes = (ok, status, payload, aborted = false, timedOut = false, closed = false, error) => assign({ ok, status, payload, aborted, timedOut, closed }, error && { error })
    const runReq = (o, build) => {
      const isSse = !!o.sse, key = o.key || '', dKey = o.dKey, stat = o.stat, host = o.host
      const ss = (k, v) => stat && setSiAndNotifySubsNDeep(dKey, stat[k], v, host)
      const settleStat = (done) => dmBatch(() => { ss('abort', null); ss('open', false); ss('busy', false); if (done) ss('complete', true) })
      if (key) abortFetchKey(key)
      o.retry = +o.retry || 0
      const hasR = isSse || o.retry > 0, onErr = o.onErr || noOp
      let ab = null, retryTm = 0, dead = false, gen = 0, tries = 0, lastEvId = '', srvCl = false, cReason = ''
      const clrR = () => (clearTimeout(retryTm), retryTm = 0), wake = () => (clrR(), run().catch(onErr)), pause = () => (clrR(), ++gen, ab?.(), ab = null, ss('open', false), ss('busy', false))
      const onVis = (ev) => { const t = ev?.type; if (!dead && !o.dead && !srvCl) t === 'online' ? (retryTm && !ab && (!isSse || o.openHidden || !doc.hidden) && wake()) : t === 'pagehide' ? pause() : t === 'pageshow' ? (ev.persisted && !ab && (o.openHidden || !doc.hidden) && wake()) : doc.hidden ? pause() : !ab && wake() }
      const WEVS = ['online', 'pagehide', 'pageshow']
      const cleanup = () => { doc.removeEventListener('visibilitychange', onVis); for (const e of WEVS) win.removeEventListener?.(e, onVis); o.signal?.removeEventListener?.('abort', stop); if (key && _fetchKeys.get(key) === stop) _fetchKeys.delete(key) }
      const stop = () => { if (dead) return; dead = true, ++gen, clrR(), ab?.(), ab = null, cleanup(), settleStat(0) }
      if (key) _fetchKeys.set(key, stop)
      if (o.signal) {
        if (o.signal.aborted) { stop(); const r = Promise.resolve(mkFetchRes(false, 0, undefined, true)); r.abort = stop; return r }
        o.signal.addEventListener('abort', stop, { once: true })
      }
      const sseHooks = hasR || o.vt || o.safe ? { onRetry: (ms) => { if (hasR) o.retry = ms }, onId: (id) => { lastEvId = id }, onClose: (r) => { srvCl = true, cReason = r || '' }, vt: o.vt || false, safe: !!o.safe } : null
      const parseRa = (h) => h ? (+h >= 0 ? +h * 1000 : Math.max(0, Date.parse(h) - Date.now())) : 0
      const schedRetry = (ms = 0) => { if (!dead && !o.dead && o.retry > 0 && (!o.retryMax || tries < o.retryMax)) ++tries, retryTm = setTimeout(wake, ms > 0 ? ms : o.retry * (0.5 + Math.random())); else cleanup() }
      const run = async () => {
        if (dead || o.dead) { cleanup(); return mkFetchRes(false, 0) }
        if (isSse && !o.openHidden && doc.hidden) return mkFetchRes(false, 0)
        srvCl = false, cReason = ''
        const my = ++gen, stale = () => dead || my !== gen, ac = new AbortController()
        clrR(), ab?.()
        let toTm = 0, timedOut = false
        ab = () => { clearTimeout(toTm); ac.abort() }
        try {
          const r = build()
          if (!r) return ab = null, mkFetchRes(false, 0)
          const [url, hs, body, selector] = r, prev = stat && getSiVal(stat.abort, host)
          if (isFn(prev) && prev !== stop) prev()
          if (o.timeout > 0) toTm = setTimeout(() => { timedOut = true; ac.abort() }, o.timeout)
          dmBatch(() => { ss('busy', true); ss('complete', false); ss('err', null); ss('code', null); ss('abort', stop) })
          if (isSse && !hasHdr(hs, H_ACCEPT)) assign(hs, ACT_HS_SSE)
          if (isSameOrigin(url) && !hasHdr(hs, 'dm-request')) hs['dm-request'] = '1'
          if (isSse && lastEvId) hs['Last-Event-ID'] = lastEvId
          const init = { method: o.method, headers: hs, signal: ac.signal }; if (body != null) init.body = body; if (o.priority) init.priority = o.priority
          const res = await win.fetch(url, init)
          if (isSse || stale()) clearTimeout(toTm)
          if (stale()) return mkFetchRes(false, res.status || 0, undefined, true, timedOut)
          if (res.ok === false) throw assign(new Error('HTTP ' + res.status), { status: res.status, ra: parseRa(res.headers?.get('retry-after')) })
          const ct = res.headers?.get('content-type') || '', isSseCt = ct.includes('text/event-stream')
          let payload
          if (isSseCt) {
            if (isSse) ss('busy', false)
            payload = res.body?.getReader ? await consumeSseStream(res.body, dKey, stat, sseHooks, host) : (ss('open', true), applySse(await res.text(), dKey, sseHooks), ss('open', false), ss('close', true))
          } else if (o.html !== false && ct.includes('text/html')) {
            payload = await res.text()
            if (!stale()) runPatchEls({ dmElements: payload, mode: o.mode || 'outer', selector: selector || '', vt: o.vt || false, safe: !!o.safe })
          } else if (res.status !== 204 && res.status !== 205) {
            payload = isJsonContentType(ct) ? await res.json() : await res.text()
            if (!stale()) o.onData?.(payload)
          }
          clearTimeout(toTm)
          if (stale()) return mkFetchRes(false, res.status || 0, payload, true, timedOut, srvCl)
          ab = null; tries = 0
          dmBatch(() => { ss('busy', false); ss('complete', true); ss('err', srvCl ? (cReason || null) : null); ss('code', Number.isFinite(res.status) ? res.status : null); ss('abort', null) })
          if (isSse && isSseCt && !srvCl && o.retry > 0) schedRetry()
          else cleanup()
          return mkFetchRes(true, res.status || 200, payload, false, false, srvCl)
        } catch (err) {
          clearTimeout(toTm)
          if (stale() || err?.name === 'AbortError') {
            if (!stale()) ab = null, settleStat(1)
            if (timedOut) cleanup()
            return mkFetchRes(false, 0, undefined, true, timedOut)
          }
          ab = null
          const st = +err?.status || 0
          dmBatch(() => { settleStat(1); ss('err', err?.message || '' + err); ss('code', st || null) })
          if (o.retry > 0 && (!o.retryMax || tries < o.retryMax) && !(st >= 400 && st < 500 && st !== 408 && st !== 429)) { o.onErr?.(err), schedRetry(err?.ra); return mkFetchRes(false, st, undefined, false, false, false, err) }
          cleanup()
          throw err
        }
      }
      if (isSse) { if (!o.openHidden) doc.addEventListener('visibilitychange', onVis); win.addEventListener?.('pagehide', onVis); win.addEventListener?.('pageshow', onVis) }
      if (hasR) win.addEventListener?.('online', onVis)
      const p = run()
      p.abort = stop
      return p
    }
    const dmFetch = (url, opts) => {
      opts ||= {}
      const method = (opts.method || 'GET').toUpperCase(), isGD = method === 'GET' || method === 'DELETE', key = opts.key || ''
      const stat = opts.stat ? mkActStats(mkMod(null, M_STAT, isStr(opts.stat) ? opts.stat : null), opts.host) : null
      return runReq({ ...opts, method, dKey: key ? 'dmFetch:' + key : 'dmFetch', stat }, () => {
        const data = collectSend(opts.send), hs = noProto()
        let u = isFn(url) ? url(DM) : '' + url, body = null
        if (opts.headers) forOwn(opts.headers, (hk, hv) => { if (hv != null) hs[hk] = '' + hv })
        if (data) {
          if (isGD) u = appendQuery(u, data)
          else { if (!hasHdr(hs, H_CONTENT_TYPE)) hs[H_CONTENT_TYPE] = 'application/json'; body = JSON.stringify(data) }
        } else if (opts.body != null && !isGD) body = opts.body
        return [u, hs, body, opts.selector]
      })
    }
    dmFetch.abort = abortFetchKey

    assign(globalThis, { dm: DM, dmJsos, wireNode, dmScan, dmSet, dmBatch, dmSub, dmSel, dmSelAll, dmEl, dmGetHost, dmSetHost, dmAct: dmActApi, dmFetch, dmWc, applyDmaxPatchElements: applyPatchEls, applyDmaxPatchSigs: applyPatchSigs, applyDmaxSse: applySse, consumeDmaxSseStream: consumeSseStream })

    const isDomRoot = (n) => n && (isEl(n) || n.nodeType === 11)
    const cleanupBoundSubsDeep = (rootNode) => {
      if (!isDomRoot(rootNode)) return
      const stack = [rootNode]
      while (stack.length) {
        const node = stack.pop(), boundSubs = _cleanupBoundSubs.get(node)
        if (boundSubs) { for (const sub of boundSubs) removeSubOrClearId(sub); _cleanupBoundSubs.delete(node) }
        _wired.delete(node)
        const sr = node.shadowRoot || _wcRoots.get(node)
        if (sr && sr !== node) stack.push(sr)
        for (let ch = node.firstElementChild; ch; ch = ch.nextElementSibling) stack.push(ch)
      }
    }
    const observer = new MutationObserver(records => {
      for (const rec of records) {
        let tRoot = null
        for (const node of rec.removedNodes) if (isDomRoot(node) && node.getRootNode() !== (tRoot ??= rec.target.getRootNode())) cleanupBoundSubsDeep(node)
      }
    })
    const observedCleanupRoots = new WeakSet()
    observeCleanupRoot = (root) => {
      if (!isDomRoot(root) || observedCleanupRoots.has(root)) return
      observedCleanupRoots.add(root)
      observer.observe(isEl(root) ? root : root === doc ? doc.body : root, { childList: true, subtree: true })
    }
    const dmInit = () => doc.body && (globalThis.dmNoAutoScan || dmScan(), observeCleanupRoot(doc.body))
    doc.readyState === 'loading' ? doc.addEventListener('DOMContentLoaded', dmInit, { once: true }) : dmInit()
