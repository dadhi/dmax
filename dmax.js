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
      if (!s) return s
      const m = k ? _CAMELS : _KEBABS, cached = m.get(s)
      if (cached !== undefined) return cached
      const out = k ? s.replace(/-+([a-zA-Z]?)/g, (_, ch) => ch ? ch.toUpperCase() : '') : s.replace(/[A-Z]/g, ch => '-' + ch.toLowerCase())
      m.set(s, out)
      return out
    }

    const MOD = '^', TARG = ':', TRIG = '@', ADD = '+'
    const ALL = [MOD, TARG, TRIG, ADD]

    const DOT = '.', ID = '#', NOT = '!', BRACKET_OPEN = '[', BRACKET_CLOSE = ']'
    const NAME_DELIMS = [DOT, BRACKET_OPEN]
    const SEL_LEADS = '#.[*:', SSE_COMMENT = ':'
    const SI = 's', EP = DOT, SP = '_'

    const M_WITH_SHAPE = 'with_shape', M_SHAPE_ONLY = 'shape_only', M_DOM = 'dom'
    const WC_HOST_ROOT = '_wc'
    const M_IMMEDIATE = 'immediate', M_NOT_IMMEDIATE = 'notImmediate'
    const M_ONCE = 'once', M_ALWAYS = 'always', M_DEBOUNCE = 'debounce', M_THROTTLE = 'throttle', M_RAF = 'raf', M_PREVENT = 'prevent'
    const M_AND = 'and', M_EQ = 'eq', M_NE = 'ne', M_LT = 'lt', M_GT = 'gt', M_LE = 'le', M_GE = 'ge', M_UNIV = '', M_CONST = 'const', M_NULL = 'null', M_TRUE = 'true', M_FALSE = 'false', M_UNDEFINED = 'undefined', M_EL = 'el', M_ATTRS = 'attrs', M_SEL = 'sel', M_SEL_ALL = 'selAll', M_SI = 'si', M_EV = 'ev', M_RW = 'rw', M_NUM = 'num', M_STR = 'str', M_BOOL = 'bool', M_JSOS = 'jsos'
    const M_JSON = 'json', M_TEXT = 'text', M_HTML = 'html', M_FORM = 'form', M_SSE = 'sse'
    const M_BUSY = 'busy', M_COMPLETE = 'complete', M_ERR = 'err', M_CODE = 'code', M_STAT = 'stat'
    const M_NO_CACHE = 'noCache', M_HS = 'hs', M_HS_RAW = 'hsRaw', M_AUTH = 'auth'
    const M_REPLACE='replace', M_MERGE='merge', M_APPEND='append', M_PREPEND='prepend', M_INC='inc', M_DEC='dec'
    const M_BEFORE = 'before', M_AFTER = 'after', M_INNER = 'inner', M_REMOVE = 'remove', M_OUTER = 'outer'
    const M_SSE_OPEN = 'open', M_SSE_CLOSE = 'close', M_RETRY = 'retry', M_ABORT = 'abort', M_OPEN_HIDDEN = 'openHidden', M_VT = 'vt', M_PERSIST = 'persist', M_SESSION = 'session', M_QUERY = 'query'
    const M_URL = 'url', M_BODY = 'body', M_HDR = 'h'
    const M_SPREAD = 'spread', M_SEND_ALL = 'sendAll', M_PATCH_ALL = 'patchAll', M_SYNC_ALL = 'syncAll'
    const M_DEBOUNCE_MS = 500, M_THROTTLE_MS = 500, M_RETRY_MS = 1000
    const H_ACCEPT = 'accept', H_AUTHORIZATION = 'authorization', H_DM_REQUEST = 'dm-request'
    const H_CACHE_CONTROL = 'cache-control', H_CONTENT_TYPE = 'content-type', H_PRAGMA = 'pragma'
    const noProto = () => Object.create(null)
    const ACT_HS_EMPTY = noProto()
    const ACT_HS_JSON = { [H_CONTENT_TYPE]: 'application/json', [H_ACCEPT]: 'application/json' }
    const ACT_HS_HTML = { [H_ACCEPT]: 'text/html' }
    const ACT_HS_FORM = { [H_CONTENT_TYPE]: 'application/x-www-form-urlencoded' }
    const ACT_HS_TEXT = { [H_CONTENT_TYPE]: 'text/plain;charset=UTF-8' }
    const ACT_HS_NO_CACHE = { [H_CACHE_CONTROL]: 'no-cache', [H_PRAGMA]: 'no-cache' }
    const ACT_HS_SSE = { [H_ACCEPT]: 'text/event-stream', [H_CACHE_CONTROL]: 'no-cache', [H_PRAGMA]: 'no-cache' }
    const SP_WIN = 'window', SP_DOC = 'document', SP_HISTORY = 'history', SP_FORM = 'form', SP_INTERVAL = 'interval', SP_TIMEOUT = 'timeout', SP_VIEWED = 'viewed', SP_INIT = 'init', SP_MEDIA = 'media'
    const SPS = [SP_WIN, SP_DOC, SP_HISTORY, SP_FORM, SP_INTERVAL, SP_TIMEOUT, SP_VIEWED, SP_INIT, SP_MEDIA]
    const SP_WIN_EV = 'resize', SP_DOC_EV = 'visibilitychange', SP_INTERVAL_MS = 500, SP_TIMEOUT_MS = 500
    const SP_TA_WIN = 1, SP_TA_DOC = 2, SP_TA_FORM = 3
    const SP_DEFS = assign(noProto(), {
      [SP_WIN]: { ta: SP_TA_WIN, ev: SP_WIN_EV },
      [SP_DOC]: { ta: SP_TA_DOC, ev: SP_DOC_EV },
      [SP_HISTORY]: { ta: 'history' },
      [SP_FORM]: { ta: SP_TA_FORM, ev: 'submit', immediate: 1 },
      [SP_INTERVAL]: { ms: SP_INTERVAL_MS, repeat: 1 },
      [SP_TIMEOUT]: { ms: SP_TIMEOUT_MS },
      [SP_VIEWED]: { io: 1 },
      [SP_INIT]: { init: 1, act: 1 },
      [SP_MEDIA]: { mq: 1 }
    })
    const ACT_METHODS = { get: 'GET', post: 'POST', put: 'PUT', patch: 'PATCH', delete: 'DELETE' }, DM_KEY = 'data-m-'
    const DM_NO = DM_KEY + 'no', DM_NO_SCAN = DM_NO + '^scan', DM_NO_MORPH = DM_NO + '^morph', DM_NO_CHILDREN = DM_NO + '^children', NO_SCAN_SEL = '[data-m-no],[data-m-no\\^scan]'
    const inNoScan = (el) => !!el?.closest?.(NO_SCAN_SEL)
    const E_RW_REQ = `dmEx ${MOD}${M_RW} requires an element/property trigger in:`
    const E_RW_EL = `dmEx ${MOD}${M_RW} source element is not found in trigger:`
    const E_RW_EV = `dmEx ${MOD}${M_RW} event is not found in trigger:`
    const E_TRIG_EL = 'Element is not found in trigger:', E_TRIG_EV = 'Event is not found in trigger:', E_FORM_EL = 'Form element is not found for trigger:'
    const IT_STATES = new WeakMap(), IT_ATTRS = new WeakMap()
    const isSp = (n) => n.startsWith(SP) && hasOwn(SP_DEFS, n.slice(1))
    const mkIt = (kind, not, root, path, mods = NIL) => ({ kind, not, root, path, mods, sp: kind === SP ? SP_DEFS[root] || null : null, isSi: kind === SI, isEv: kind === EP, isSp: kind === SP, isImmediate: null })
    const mkSi = (root, path = null) => mkIt(SI, null, root, path)
    const mkMod = (not, root, path) => ({ not, root, path, isImmediate: root === M_IMMEDIATE ? true : root === M_NOT_IMMEDIATE ? false : null })
    const mkSub = (el, trig, fn = null, siChangeM = null, ev = null, clearId = null) => ({ el, trig, fn, siChangeM, ev, clearId, wch: null, view: 0, own: null, off: null })
    const spTarget = (r) => r === SP_WIN ? win : r === SP_DOC ? doc : r === SP_HISTORY ? win.history : null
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
          kind = id ? EP : SP
          root = root.slice(1)
          if (!root) { logErr('empty', kind + ':', n, dKey); return null }
        } else {
          kind = SI
          root = toName(root, 1)
        }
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
          if (!isDigitsOnly(part)) { logErr('non-const idx:', part, n, dKey); return null }
          path.push(part)
          p = d + 1
        } else {
          logErr('bad path token:', n, dKey)
          return null
        }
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
      if (root === M_CONST || root === M_PERSIST || root === M_SEL || root === M_SEL_ALL) return mkMod(not, root, tail)
      if (root === 'pr') return logErr('legacy ^pr removed, use ^ / ^ev / ^el / ^si:', name, dKey), null
      if (root === M_ATTRS) {
        if (!tail || tail[0] !== ID) return mkMod(not, root, { r: '', v: tail })
        const d2 = tail.indexOf(DOT, 1), r = tail.slice(1, d2 < 0 ? tail.length : d2)
        return r ? mkMod(not, root, { r, v: d2 < 0 ? '' : tail.slice(d2 + 1) }) : (logErr('empty attrs mod:', name, dKey), null)
      }
      return mkMod(not, root, !tail ? null : name.indexOf(DOT, p = d + 1) < 0 ? toName(tail, 1) : parseRef(dKey, name, p))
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
          if (items[MOD] === NIL) items[MOD] = [item]; else items[MOD].push(item)
          if (item.isImmediate !== null) items[MOD].isImmediate = item.isImmediate
          continue
        }
        let localMods = null
        while (p < n && dKey[p] == MOD) {
          const end = indexFirst(dKey, ALL, ++p), mod = parseMod(dKey, dKey.slice(p, p = end < 0 ? n : end))
          if (!mod) continue
          if (localMods) localMods.push(mod); else localMods = [mod]
          if (mod.isImmediate !== null) localMods.isImmediate = mod.isImmediate
        }
        const globalMods = items[MOD], ts = items[t]
        item.mods = localMods ? globalMods.length ? localMods.concat(globalMods) : localMods : globalMods
        item.isImmediate = localMods?.isImmediate ?? globalMods.isImmediate ?? null
        if (ts === NIL) items[t] = [item]; else ts.push(item)
      }
      if (p < n) warn('unparsed tail:', dKey.slice(p), dKey)
      return [items, p]
    }

    const _parseCache = new Map()
    const parseCached = (dKey) => { let r = _parseCache.get(dKey); if (!r) _parseCache.set(dKey, r = parse(dKey)[0]); return r }

    const FN_ARGS = ['dm', 'el', 'trig', 'val', 'detail', 'wc']

    // <html data-nonce="..">: compile through a nonce'd <script>, so a CSP without 'unsafe-eval' still runs expressions
    const NONCE = doc.documentElement.dataset.nonce
    const mkFn = (args, body) => {
      if (!NONCE) return Function(...args, body)
      const s = doc.createElement('script')
      s.setAttribute('nonce', NONCE), s.text = `document.currentScript.f=function(${args}){${body}}`
      doc.head.appendChild(s).remove()
      if (!s.f) throw new SyntaxError('not compiled (syntax error or CSP nonce mismatch)')
      return s.f
    }
    const _compiledFnCache = new Map()
    // bounded: morph rebinds changed values, so server-made expressions (ids, times) would grow it for the page's life
    const cacheFn = (key, fn) => { if (_compiledFnCache.set(key, fn).size > 1024) _compiledFnCache.delete(_compiledFnCache.keys().next().value) }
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
    const fnBody = (val, dKey) => {
      const end = exprEnd(val), body = end < 0 ? val : `return(${val.slice(0, end)}\n)`
      return `try{ ${body} }catch(e){ console.error('[dmax]',${JSON.stringify('eval ' + dKey + ':')},e.message,${JSON.stringify(val)}); return }`
    }
    const compileFn = (dVal, dKey, args = FN_ARGS) => {
      const cacheKey = args === FN_ARGS ? dVal + '\x00' + dKey : null
      if (cacheKey !== null && _compiledFnCache.has(cacheKey)) return _compiledFnCache.get(cacheKey)
      const val = '' + dVal
      let fn
      try { fn = mkFn(args, fnBody(val, dKey)) }
      catch (e) { logErr(`compile ${dKey}:`, e.message, val); return }
      if (cacheKey !== null) cacheFn(cacheKey, fn)
      return fn;
    }
    const isLitUrl = (s) => /^(?:\/|https?:\/\/)\S*$/.test(s) && !/['"`]/.test(s)
    // With a nonce every compile is a <script> insertion: compile the not yet seen expressions of these trees in one script.
    // A syntax error fails the whole script; each expression then takes the one-by-one path, which names the bad one.
    const precompile = (roots) => {
      if (!NONCE) return
      const keys = new Set(), bodies = []
      const visit = (el) => {
        for (const a of el.attributes) {
          const n = a.name
          if (n.charCodeAt(0) !== 100 || n.indexOf(DM_KEY) || !a.value) continue
          const c = n.charCodeAt(7)
          if (c === 119 || c === 110 || c === 105 || c === 100 && n.charCodeAt(8) === 98) continue // wc, no, it, dbg
          if ((c === 103 || c === 112 || c === 100) && /^data-m-(?:get|post|put|patch|delete)\b/.test(n) && isLitUrl(a.value)) continue
          const k = a.value + '\x00' + n
          if (!keys.has(k) && !_compiledFnCache.has(k)) keys.add(k), bodies.push(`function(${FN_ARGS}){${fnBody(a.value, n)}}`)
        }
      }
      const walk = (el) => { if (el.attributes) visit(el); for (let ch = el.firstElementChild; ch; ch = ch.nextElementSibling) walk(ch) }
      for (const r of roots) walk(r)
      if (!keys.size) return
      const s = doc.createElement('script')
      s.setAttribute('nonce', NONCE), s.text = `document.currentScript.f=[${bodies.join(',')}]`
      doc.head.appendChild(s).remove()
      if (s.f) { let i = 0; for (const k of keys) cacheFn(k, s.f[i++]) }
    }

    const _dm = new Map()
    const _wcSubs = new WeakMap(), _wcRoots = new WeakMap()
    const WC_SCOPES = new WeakSet(), WC_NO_CHILDREN = new WeakSet(), _wcLoose = new Set()
    let _wcCount = 0
    const isWcRoot = (root) => root === WC_HOST_ROOT
    // Walk up the DOM (including shadow host) to find the nearest ancestor
    // whose _wc has been initialized. Falls back to lazily creating one
    // on the binding's element when no scope owner is found.
    const resolveWcHost = (el) => {
      for (let c = el; c; c = c.parentNode || c.host) if (c._wc && typeof c._wc === 'object') return c
      return el || null
    }
    const getWcObj = (el) => _wcCount && el ? (resolveWcHost(el)?._wc ?? null) : null
    // Collect the host's _wc subscriptions: its own registry plus any unbound descendants registered before
    // the host got its _wc, skipping nested data-m-si:_wc scopes (WC_SCOPES). O(1) when all hosts are scoped.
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
      get: (_, key) => _dm.get(key),
      set: (_, key, val) => { _dm.set(key, val); return true; },
      has: (_, key) => _dm.has(key),
      ownKeys: () => Array.from(_dm.keys()),
      getOwnPropertyDescriptor: (_, key) =>
        _dm.has(key) ? { value: _dm.get(key), enumerable: true, configurable: true } : undefined
    });

    // - data-m-si='{foo: {bar: "hey"}, baz: 1}' // top level fields to signals
    // - data-m-si:foo='{bar: "hey"}' // foo signal
    // - data-m-si:foo:baz='`js expr ${42}`' // eval expr as Function body and set to all signals
    // - data-m-si:foo='el.Value * dm.bar' // you may use other signals and element props
    const ensureWcObj = (h) => h._wc && typeof h._wc === 'object' ? h._wc : (h._wc = noProto(), ++_wcCount, h._wc)
    const initWcStore = (host, path, val) => {
      WC_SCOPES.add(host)
      if (!path || !path.length) { if (!host._wc) ++_wcCount; host._wc = val && typeof val === 'object' ? val : noProto(); return }
      let parent = ensureWcObj(host)
      for (let i = 0; i < path.length - 1; ++i) parent = parent[path[i]] && typeof parent[path[i]] === 'object' ? parent[path[i]] : (parent[path[i]] = noProto())
      parent[path.at(-1)] = val
    }

    const coerceLike = (raw, sample) => typeof sample === 'number' ? (+raw === +raw ? +raw : sample) : typeof sample === 'boolean' ? raw !== 'false' && raw !== '0' && raw !== '' : raw
    const bindSiSync = (el, dKey, roots, persistMod, useSession, useQuery) => {
      if (!roots.length) return
      const elSubs = el ? upsert(_cleanupBoundSubs, el) : null
      const watchRoots = (fn) => { for (const r of roots) { const sub = mkSub(el, mkSi(r), fn, SI_CHANGED_ANY); upsert(_subs, r).push(sub), elSubs?.push(sub) } }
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
        const readQ = () => {
          const qs = new URLSearchParams(location.search)
          for (const r of roots) { const k = qs.has(r) ? r : qs.has(toName(r, 0)) ? toName(r, 0) : null; if (k) setSiAndNotifySubsNDeep(dKey, mkSi(r), coerceLike(qs.get(k), samples[r]), el) }
        }
        inPop = 1, readQ(), inPop = 0
        watchRoots(() => {
          if (inPop) return
          const qs = new URLSearchParams(location.search)
          for (const r of roots) { const v = _dm.get(r); isNil(v) || v === '' ? (qs.delete(r), qs.delete(toName(r, 0))) : qs.set(r, '' + v) }
          const q = qs.toString()
          try { history.replaceState(history.state, '', location.pathname + (q ? '?' + q : '') + location.hash) } catch (_) {}
        })
        const onPop = () => { inPop = 1; readQ(); inPop = 0 }
        win.addEventListener('popstate', onPop), elSubs?.push({ off: () => win.removeEventListener('popstate', onPop) })
      }
    }
    const dmSi = (el, dKey, dVal) => {
      const it = parseCached(dKey), tars = it[TARG]
      let persistMod = null, useSession = false, useQuery = false, badMod = false
      for (const m of it[MOD]) m.root === M_PERSIST ? (persistMod = m) : m.root === M_SESSION ? (useSession = true) : m.root === M_QUERY ? (useQuery = true) : (badMod = true)
      if (badMod || it[TRIG].length || it[ADD].length) warn('targets only:', dKey)
      let val = null
      if (dVal) {
        const tr = dVal.trim()
        if (tr[0] === '{' || tr[0] === '[') { try { val = JSON.parse(tr) } catch (_) { val = NIL } } else val = NIL
        if (val === NIL) {
          const fn = compileFn(dVal, dKey)
          if (!fn) return
          val = fn(DM, el, null, null, null, getWcObj(el))
        }
      }
      const roots = []
      if (!tars.length) {
        if (!(val && typeof val === 'object')) return logErr('object value expected:', dKey, dVal)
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
    const getDefaultPr = (el) => { const t = el.type, n = el.tagName; return t === 'checkbox' || t === 'radio' ? 'checked' : n === 'DETAILS' ? 'open' : n === 'INPUT' || n === 'SELECT' || n === 'TEXTAREA' || n && n.indexOf('-') >= 0 && 'value' in el ? 'value' : 'textContent' }
    const getDefaultEv = (el) => { const n = el.tagName; return n === 'FORM' ? 'submit' : n === 'DETAILS' ? 'toggle' : n === 'INPUT' || n === 'SELECT' || n === 'TEXTAREA' ? 'change' : 'click' }
    const getElPrVal = (el, prPath) => {
      if (!el) return null
      const prop = prPath && prPath.length ? prPath[0] : getDefaultPr(el)
      let val = el[prop]
      if (val === undefined && el.getAttribute) val = el.getAttribute(toName(prop, 0))
      return prPath && prPath.length > 1 ? getPrVal(val, prPath, -1, 1) : val
    }

    const isDefaultPrName = (el, prop) => prop === getDefaultPr(el) || prop === 'value' || prop === 'checked' || prop === 'textContent'
    const mkEv = (nam) => new Event(nam, { bubbles: true })
    const isNil = (v) => v === null || v === undefined
    const getPrValAndDepth = (obj, path, depth = -1, off = 0) => { let v = obj; if (isNil(v) || !path) return [v, 0]; const n = depth == -1 || depth > path.length - off ? path.length - off : depth; for (let i = 0; i < n; ++i) if (isNil(v = v[path[i + off]])) return [v, i + 1]; return [v, n] }

    const getPrVal = (obj, path, depth = -1, off = 0) => {
      if (isNil(obj) || !path) return obj
      let v = obj, n = depth == -1 || depth > path.length - off ? path.length - off : depth
      for (let i = 0; i < n; ++i) if (isNil(v = v[path[i + off]])) return v
      return v
    }

    const VAL_CHANGE_DEPTH_MAX = 32
    const valChangedDeep = (before, after, depth = 0) => {
      if (before === after) return false
      if (depth >= VAL_CHANGE_DEPTH_MAX) { console.warn('[dmax] Warning: too deep to compare for signal value change, consider it changed, stopped at:', VAL_CHANGE_DEPTH_MAX); return true }
      const b = before, a = after
      if (isArr(b)) { // means b is also an array
        if (!isArr(a) || b.length != a.length) return true
        for (let i = 0; i < b.length; ++i) if (valChangedDeep(b[i], a[i], depth + 1)) return true
      } else if (b && typeof b === 'object') {
        if (!a || typeof a !== 'object') return true
        for (const k in b) {
          if (!(k in a)) return true
          if (valChangedDeep(b[k], a[k], depth + 1)) return true
        }
        for (const k in a) if (!(k in b)) return true
      } else return true
      return false
    }

    const setPr = (el, dKey, tar, val) => {
      if (!(tar.isEv || tar.isSp)) return null
      let obj = tar._el || (tar.isSp ? spTarget(tar.root) : tar.root ? getElById(tar.root, dKey) : el)
      const path = tar.path; let prop = !path ? getDefaultPr(obj) : null
      if (path && path.length) (obj = getPrVal(obj, path, path.length - 1), prop = path.at(-1))
      if (!obj || !prop) return logErr('Error setting non existing property for:', tar, 'in', dKey)
      try {
        if (prop === 'textContent') {
          const s = val == null ? '' : '' + val, fc = obj.firstChild
          if (s && fc && !fc.nextSibling && fc.nodeType === TEXT_NODE) return fc.nodeValue !== s && (fc.nodeValue = s), s
          return obj.textContent !== s && (obj.textContent = s), s
        }
        const cur = obj[prop]
        if (typeof cur === 'function') return isArr(val) ? cur.apply(obj, val) : cur.call(obj, val)
        if (prop === 'style' && isPlainObj(val) && cur) for (const k in val) {
          const v = val[k], cssVar = k[0] === '-' ? k : '--' + toName(k, 0)
          if (k in cur) { if (valChangedDeep(cur[k], v)) cur[k] = v }
          else if (cur.getPropertyValue(cssVar) !== '' + v) cur.setProperty(cssVar, v)
        } else if (typeof obj.setProperty === 'function' && !(prop in obj)) {
          const cssVar = prop[0] === '-' ? prop : '--' + toName(prop, 0)
          if (obj.getPropertyValue(cssVar) !== '' + val) obj.setProperty(cssVar, val)
        } else if (valChangedDeep(cur, val)) obj[prop] = val
      } catch (e) { logErr('Error: Failed to set property:', e.message, '>>>', tar, 'on', el) }
      return obj[prop]
    }

    const applyClVal = (adds, taEl, val) => {
      for (const add of adds) {
        const name = add.kb || (add.kb = toName(add.root, 0))
        if (add.not ? !val : !!val) taEl.classList.add(name)
        else taEl.classList.remove(name)
      }
    }

    // Show restores the element's own inline display (or none at all); no getComputedStyle, which forced a style pass per bound element.
    // ^hidden / ^until-found toggle the native hidden attribute instead of inline style (CSP-clean + @starting-style compatible).
    const applyDisplayValue = (taEl, inline, val, mode) => {
      if (mode) {
        const want = val ? null : mode === 'untilFound' ? 'until-found' : ''
        if (taEl.getAttribute('hidden') !== want) want === null ? taEl.removeAttribute('hidden') : taEl.setAttribute('hidden', want)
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
      if (!b || typeof b != 'object') b = NIL
      if (!a || typeof a != 'object') a = NIL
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

    const samePath = (a, b) => a.length === b.length && a.every((v, i) => v === b[i])

    const SI_CHANGED_ANY = 0, SI_CHANGED_WITH_SHAPE = 1, SI_CHANGED_SHAPE_ONLY = 2
    const MV_UNIV = 0, MV_SI = 1, MV_EV = 2, MV_ATTRS = 3, MV_SEL = 4, MV_SEL_ALL = 5, MV_EL = 6, MV_CONST = 7
    const MF_ONCE = 1, MF_ALWAYS = 2, MF_PREVENT = 4, MF_NUM = 8, MF_RW = 16, MF_RAF = 32, MF_STR = 64, MF_BOOL = 128
    const compileTrMods = (tr, globMods) => compileMods(tr, tr.mods.length ? tr.mods : globMods)
    const modPath = (x) => x == null ? NIL : x.kind ? x.root ? x.path?.length ? [x.root, ...x.path] : [x.root] : x.path || NIL : isArr(x) ? x : [x]
    const M_FLAGS = assign(noProto(), { [M_ONCE]: MF_ONCE, [M_ALWAYS]: MF_ALWAYS, [M_PREVENT]: MF_PREVENT, [M_NUM]: MF_NUM, [M_STR]: MF_STR, [M_BOOL]: MF_BOOL, [M_RAF]: MF_RAF, [M_RW]: MF_RW })
    const M_CONSTS = assign(noProto(), { [M_NULL]: null, [M_TRUE]: true, [M_FALSE]: false, [M_UNDEFINED]: undefined })
    const compileMods = (tr, mods) => {
      const isTimer = tr.sp?.ms != null, rm = []
      let f = 0, d = 0, t = 0, p = null, c = SI_CHANGED_ANY, j = null
      for (const m of mods) {
        const r = m.root
        if (r in M_FLAGS) f |= M_FLAGS[r]
        else if (r in M_CONSTS) rm.push({ s: MV_CONST, v: M_CONSTS[r] })
        else if (r === M_WITH_SHAPE) c = SI_CHANGED_WITH_SHAPE
        else if (r === M_SHAPE_ONLY) c = SI_CHANGED_SHAPE_ONLY
        else if (r === M_EL) rm.push({ s: MV_EL, r: m.path?.root || '', v: m.path?.path || NIL })
        else if (r === M_ATTRS) rm.push({ s: MV_ATTRS, r: m.path?.r || '', v: m.path?.v || '' })
        else if (r === M_SEL || r === M_SEL_ALL) rm.push({ s: r === M_SEL ? MV_SEL : MV_SEL_ALL, v: m.path || '' })
        else if (r === M_SI || r === M_EV || r === M_UNIV) rm.push({ s: r === M_SI ? MV_SI : r === M_EV ? MV_EV : MV_UNIV, v: modPath(m.path) })
        else if (r === M_CONST) { const raw = m.path == null ? '' : '' + m.path; rm.push({ s: MV_CONST, v: raw in M_CONSTS ? M_CONSTS[raw] : /^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(raw) ? +raw : raw }) }
        else if (r === M_JSOS) j = m.path ?? 2
        else if (!isTimer && r === M_DEBOUNCE) d = +(resolveMPathVal(m.path) ?? M_DEBOUNCE_MS) || M_DEBOUNCE_MS
        else if (!isTimer && r === M_THROTTLE) t = +(resolveMPathVal(m.path) ?? M_THROTTLE_MS) || M_THROTTLE_MS
        else if (r in PERMIT_MODS) p = p ? p.push ? (p.push(m), p) : [p, m] : m
      }
      return { f, d, t, p, rm, c, j }
    }
    const getTrPrTa = (el, dKey, tr, mod, missElMsg, missEvMsg, usePrPath = true) => {
      const taEl = tr.root ? getElById(tr.root, dKey) : el
      if (!taEl) return logErr('Error:', missElMsg, tr, 'in:', dKey), null
      let ev = tr.path ? tr.path[0] : null, prPath = null
      if (ev && isDefaultPrName(taEl, ev)) prPath = tr.path, ev = getDefaultEv(taEl)
      const elRm = mod.rm.find(r => r.s === MV_EL && r.r), readEl = elRm ? (getElById(elRm.r, dKey) || taEl) : taEl
      const valRm = mod.rm.find(r => r.s === MV_UNIV && r.v.length), attrsRm = mod.rm.find(r => r.s === MV_ATTRS), selRm = mod.rm.find(r => r.s === MV_SEL || r.s === MV_SEL_ALL)
      const readPath = valRm ? valRm.v : attrsRm ? attrsRm.v : selRm ? selRm.v : prPath
      if (usePrPath && valRm && !elRm && valRm.v.length) prPath = valRm.v
      ev = ev ?? getDefaultEv(taEl)
      if (!ev) return logErr('Error:', missEvMsg, tr, 'in:', dKey), null
      return readEl ? { taEl, readEl, ev, prPath, readPath, tar: mkIt(EP, null, tr.root, prPath, NIL) } : logErr('Error:', missElMsg, tr, 'in:', dKey)
    }
    const addNonSiTrSub = (el, tr, mod, fn, elSubs, ran, prTa = null) => {
      const sp = tr.sp, isSp = !!sp
      if (!isSp && !expected(prTa, 'Expected non-SP trigger target in addNonSiTrSub:', tr, 'on:', el)) return null
      const modded = addTrSub(el, tr, mod, fn, elSubs, isSp ? null : prTa.taEl, isSp ? (tr.path?.[0] || sp?.ev || null) : prTa.ev, isSp ? null : prTa.prPath, isSp ? null : prTa.readPath, isSp ? null : prTa.readEl)
      if (sp?.init) return modded && !ran && invokeSub(modded, { type: SP_INIT }, mod.rm.length ? getReadVal(el, mod, null) : SP_INIT, el, tr), true
      if (modded && !ran && tr.isImmediate && (!sp || sp.immediate)) return invokeSub(modded, null, isSp ? null : getReadVal(prTa.readEl, mod, prTa.readPath), el, tr), true
      return ran
    }

    const PERMIT_MODS = assign(noProto(), { [M_AND]: 1, [M_EQ]: 1, [M_NE]: 1, [M_LT]: 1, [M_GT]: 1, [M_LE]: 1, [M_GE]: 1 })

    const getSiVal = (it, host) => {
      let sig
      if (isWcRoot(it.root)) { const h = resolveWcHost(host); sig = h ? (h._wc || (h._wc = noProto())) : null }
      else sig = _dm.get(it.root)
      const path = it.path
      return path ? getPrVal(sig, path) : sig
    }
    const getSiValOrIt = (it, host) => {
      if (!it.kind) return it
      const val = getSiVal(it, host)
      return it.not ? !val : val
    }

    const resolveMPathVal = (v, host) => {
      if (v && v.kind) return getSiValOrIt(v, host)
      if (typeof v !== 'string') return v
      if (!isWcRoot(v) && _dm.has(v)) return _dm.get(v)
      const parsed = parseRef('mod', v)
      if (!parsed || !parsed.kind) return v
      if (parsed.isSi && !parsed.path && !isWcRoot(parsed.root) && !_dm.has(parsed.root)) return v
      return getSiValOrIt(parsed, host)
    }

    const dmJsos = (v, sp = 2) => typeof v === 'string' ? v : JSON.stringify(v, null, +(resolveMPathVal(sp) ?? 2) || 0)
    const resolveHtmlSelector = (mPath) => {
      const v = resolveMPathVal(mPath)
      if (typeof v === 'string' && v) {
        const c = v[0]; return SEL_LEADS.includes(c) ? v : '#' + v
      }
      return ''
    }
    const mkOrStatSi = (mod, fallbackRoot) => {
      if (!mod) return null
      const p = mod.path
      return typeof p === 'string' ? mkSi(p || fallbackRoot) : p?.isSi ? p : mkSi(fallbackRoot)
    }
    const STAT_KEYS = [M_BUSY, M_COMPLETE, M_SSE_OPEN, M_SSE_CLOSE, M_ERR, M_CODE, M_ABORT]
    const defStatSi = (stat, host) => {
      if (!stat) return null
      const wc = isWcRoot(stat.root), h = wc ? resolveWcHost(host) : null
      if (wc && !h) return null
      let parent = wc ? ensureWcObj(h) : (_dm.get(stat.root) && typeof _dm.get(stat.root) === 'object' ? _dm.get(stat.root) : (_dm.set(stat.root, noProto()), _dm.get(stat.root)))
      for (const seg of stat.path || NIL) parent = parent[seg] && typeof parent[seg] === 'object' ? parent[seg] : (parent[seg] = noProto())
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
    const isPlainObj = (val) => !!val && typeof val === 'object' && !isArr(val)
    const hasOwn = Object.hasOwn || ((obj, key) => Object.prototype.hasOwnProperty.call(obj, key))
    const cloneOwnProps = (obj) => assign(noProto(), obj)
    const mergeActHs = (base, extra) => !base || base === ACT_HS_EMPTY ? extra || ACT_HS_EMPTY : !extra || extra === ACT_HS_EMPTY ? base : assign(noProto(), base, extra)

    const buildActBaseHs = (isJson, isText, isHtml, isForm, isSse, noCache) => {
      let hs = isJson ? ACT_HS_JSON : isForm ? ACT_HS_FORM : isText ? ACT_HS_TEXT : ACT_HS_EMPTY
      if (isHtml) hs = mergeActHs(hs, ACT_HS_HTML)
      return isSse ? mergeActHs(hs, ACT_HS_SSE) : noCache ? mergeActHs(hs, ACT_HS_NO_CACHE) : hs
    }

    const isDigitsOnly = (s) => typeof s == 'string' && RE_DIGITS.test(s)
    const buildItRefBase = (siRoot, siPath) => siPath ? siRoot + '.' + siPath.join('.') : siRoot
    const buildItExprBase = (siRoot, siPath) => { let out = isWcRoot(siRoot) ? 'wc' : 'dm.' + siRoot; if (siPath) for (const p of siPath) out += isDigitsOnly(p) ? '[' + p + ']' : '.' + p; return out }
    const buildItItemRef = (r, p, i) => buildItRefBase(r, p) + '.' + i
    const buildItItemExpr = (r, p, i) => buildItExprBase(r, p) + '[' + i + ']'

    const replaceItTokens = (s, itemToken, indexToken) => {
      if (typeof s !== 'string') return s
      let i = s.indexOf('$')
      if (i < 0) return s
      const parts = []; let p = 0
      while (i >= 0) {
        const next = s.startsWith('$it', i) ? itemToken : s.startsWith('$ix', i) ? indexToken : null
        if (!next) { i = s.indexOf('$', i + 1); continue }
        parts.push(s.slice(p, i), next); p = i + 3; i = s.indexOf('$', p)
      }
      return parts.length ? parts.join('') + s.slice(p) : s
    }

    const rewriteItBindings = (rootNode, itemRef, itemExpr, indexText) => {
      const stack = [rootNode]
      while (stack.length) {
        const node = stack.pop()
        const attrs = node.attributes
        let nextAttrs = null
        for (let i = attrs.length - 1; i >= 0; --i) {
          const attr = attrs[i]
          const nextName = replaceItTokens(attr.name, itemRef, indexText)
          const nextVal = replaceItTokens(attr.value, itemExpr, indexText)
          if (nextName !== attr.name || nextVal !== attr.value) {
            if (!nextAttrs) {
              // Keep a parallel attribute list for later wiring because HTML accepts
              // some static directive names that DOM setAttribute rejects when recreated.
              nextAttrs = []
              for (let j = attrs.length - 1; j > i; --j) nextAttrs.push([attrs[j].name, attrs[j].value])
            }
            if (nextName === attr.name) attr.value = nextVal
          }
          if (nextAttrs) nextAttrs.push([nextName, nextVal])
        }
        if (nextAttrs) IT_ATTRS.set(node, nextAttrs)
        const children = node.children
        for (let i = children.length - 1; i >= 0; --i) stack.push(children[i])
      }
    }

    const noScan = (el) => el && el.hasAttribute && (el.hasAttribute(DM_NO) || el.hasAttribute(DM_NO_SCAN))
    const noMorph = (el) => el && el.hasAttribute && (el.hasAttribute(DM_NO) || el.hasAttribute(DM_NO_MORPH))
    const noChildren = (el) => el?.hasAttribute?.(DM_NO_CHILDREN)
    const warn = (...a) => console.warn('[dmax]', ...a), logErr = (...a) => console.error('[dmax]', ...a)
    const wireElAttrs = (el, onlySi) => {
      const itAttrs = IT_ATTRS.get(el)
      if (itAttrs && itAttrs.length) {
        for (let i = 0; i < itAttrs.length; ++i) if (!onlySi || itAttrs[i][0].startsWith('data-m-si')) globalThis.wireNode(el, itAttrs[i][0], itAttrs[i][1])
      } else if (el.attributes) {
        const attrs = el.attributes
        for (let i = 0; i < attrs.length; ++i) if (!onlySi || attrs[i].name.startsWith('data-m-si')) globalThis.wireNode(el, attrs[i].name, attrs[i].value)
      }
    }
    const wireItClone = (node) => {
      const stack = [node]
      while (stack.length) {
        const el = stack.pop()
        if (!el || noScan(el)) continue
        wireElAttrs(el)
        const children = el.children
        for (let i = children.length - 1; i >= 0; --i) stack.push(children[i])
      }
    }
    const expected = (v, ...msg) => v || (warn(...msg), null)

    const renderItState = (el, tr, itState, tplFirst, itemRefBase, itemExprBase) => {
      const val = getSiValOrIt(tr, el)
      if (!expected(isArr(val), 'dmIt expected array value from:', tr, 'on:', el)) return
      const newLen = val.length, oldLen = itState.count || 0
      if (newLen < oldLen) {
        for (let i = 0; i < oldLen - newLen; i++) {
            const node = itState.nodes.pop()
          if (node && node.parentNode) node.parentNode.removeChild(node)
        }
        itState.count = newLen
      }
      if (newLen > oldLen) {
        const count = newLen - oldLen, dst = count === 1 ? el : doc.createDocumentFragment()
        for (let idx = oldLen; idx < newLen; idx++) {
          const node = tplFirst.cloneNode(true), idxText = '' + idx
          rewriteItBindings(node, itemRefBase + '.' + idxText, itemExprBase + '[' + idxText + ']', idxText)
          dst.appendChild(node), itState.nodes.push(node)
        }
        if (dst !== el) el.appendChild(dst)
        for (let i = itState.nodes.length - count; i < itState.nodes.length; ++i) wireItClone(itState.nodes[i])
        itState.count = newLen
      }
    }

    const mergeActVals = (prev, next) => {
      if (isArr(prev) && isArr(next)) return prev.concat(next)
      if (!isPlainObj(prev) || !isPlainObj(next)) return next
      const out = cloneOwnProps(prev)
      for (const k in next) if (hasOwn(next, k)) out[k] = hasOwn(out, k) ? mergeActVals(out[k], next[k]) : next[k]
      return out
    }

    const combineActResult = (prev, next, mode) => {
      if (mode === M_MERGE) return mergeActVals(prev, next)
      if (mode === M_INC || mode === M_DEC) return (+prev || 0) + (mode === M_INC ? 1 : -1)
      if (mode === M_APPEND || mode === M_PREPEND) {
        if (isArr(prev) && isArr(next)) return mode === M_APPEND ? prev.concat(next) : next.concat(prev)
        if (typeof prev === 'string' || typeof next === 'string') return mode === M_APPEND ? '' + (prev ?? '') + (next ?? '') : '' + (next ?? '') + (prev ?? '')
      }
      return next
    }
    const getWriteMode = (mods) => { for (const m of mods || NIL) if (m.root === M_REPLACE || m.root === M_MERGE || m.root === M_APPEND || m.root === M_PREPEND || m.root === M_INC || m.root === M_DEC) return m.root; return M_REPLACE }

    const patchMatchingSis = (dKey, payload, resultMode) => {
      if (!isPlainObj(payload)) return
      for (const key in payload) if (hasOwn(payload, key)) {
        const root = toName(key, 1)
        if (_dm.has(root)) setSiAndNotifySubsNDeep(dKey, mkSi(root), combineActResult(_dm.get(root), payload[key], resultMode))
      }
    }

    const applyActPayload = (dKey, resultTa, payload, resultMode, host) => {
      if (!resultTa) return
      const prev = getSiValOrIt(resultTa, host)
      setSiAndNotifySubsNDeep(dKey, resultTa, combineActResult(prev, payload, resultMode), host)
    }

    const permitVal = (m, val, n = m.root, v = resolveMPathVal(m.path)) => n === M_AND ? !!v != !!m.not : n == M_EQ ? val == v : n == M_NE ? val != v : n == M_GT ? +val > +v : n == M_LT ? +val < +v : n == M_GE ? +val >= +v : +val <= +v
    const modsPermitVal = (mods, val) => !mods.push ? permitVal(mods, val) : !mods.some((m) => !permitVal(m, val))

    const _subs = new Map()
    const _debugEls = new Set()
    let _debugQueued = false
    const upsert = (map, key) => { let list = map.get(key); if (!list) map.set(key, list = []); return list }
    const removeSiSub = (sub) => {
      _wcLoose.delete(sub)
      const subs = isWcRoot(sub.trig.root) ? (sub.wch && _wcSubs.get(sub.wch)) : _subs.get(sub.trig.root)
      if (subs) for (let i = 0; i < subs.length; ++i) if (subs[i] === sub) { subs.splice(i, 1); return }
    }
    const clearSubId = (sub) => {
      const sp = sub.trig.sp
      if (sp?.io) sub.clearId.disconnect()
      else (sp?.repeat ? clearInterval : clearTimeout)(sub.clearId)
      sub.clearId = null
    }
    const removeSubOrClearId = (sub) => {
      try {
        const ev = sub.ev
        if (sub.off) sub.off() // owner-bound work such as a dmAct request
        else if (ev) ev.taEl.removeEventListener(ev.evName, sub.fn, ev.opts)
        else if (sub.clearId != null) clearSubId(sub)
        else if (sub.trig) removeSiSub(sub)
      } catch (_) { }
    }
    const PASSIVE_LISTENER_OPTS = { passive: true }
    const isScrollEv = (ev) => ev === 'touchstart' || ev === 'touchmove' || ev === 'wheel' || ev === 'mousewheel'
    const listenerOpts = (mod, ev) => !(mod.f & MF_PREVENT) && isScrollEv(ev) ? PASSIVE_LISTENER_OPTS : false
    const ELEMENT_NODE = 1
    const invokeSub = (fn, detail, trVal, el, tr, host) => fn(DM, el, tr, tr.isSi ? getSiVal(tr, host || el) : trVal, detail, getWcObj(host || el))
    const invokeBoundSub = (sub, detail = null, host, val = NIL) => sub.fn(DM, sub.el, sub.trig, val !== NIL ? val : sub.trig?.isSi ? getSiVal(sub.trig, host || sub.el) : null, detail, getWcObj(host || sub.el))
    const onIntervalSub = (sub) => { try { invokeSub(sub.fn, { tick: sub.tick++, ms: sub.ms, type: SP_INTERVAL }, sub.ms, sub.el, sub.trig) } catch (e) { logErr(`Error: interval handler (${sub.ms}ms) failed:`, e?.message ?? e) } }
    const onTimeoutSub = (sub) => { try { invokeSub(sub.fn, { tick: 0, ms: sub.ms, type: SP_TIMEOUT }, sub.ms, sub.el, sub.trig) } catch (e) { logErr(`timeout ${sub.ms}ms:`, e?.message ?? e) } }
    const getAttrs = (el, pre = '') => { const out = []; for (const a of el?.attributes || NIL) if (a.name.indexOf(pre) === 0) out.push({ name: a.name, value: a.value }); return out }
    const getQueryRoot = (el) => { let r = el?.getRootNode?.(); if (!r || r === el) r = el?.ownerDocument || doc; return r && typeof r.querySelectorAll === 'function' ? r : doc }
    const escIdSel = (id, s = String(id || '')) => !s ? '' : typeof CSS !== 'undefined' && CSS?.escape ? CSS.escape(s) : s.replace(/["\\]/g, '\\$&')
    const dmSel = (sel, root = doc) => root.querySelector(sel || '')
    const dmSelAll = (sel, root = doc) => Array.from(root.querySelectorAll(sel || ''))
    const dmEl = (id, root = doc) => {
      const s = id ? String(id) : '', rid = s[0] === '#' ? s.slice(1) : s
      if (!rid) return null
      if (root?.getElementById) return root.getElementById(rid)
      const qRoot = root?.querySelector ? root : getQueryRoot(root)
      return qRoot?.querySelector ? qRoot.querySelector('#' + escIdSel(rid)) : null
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
        else if (rm.s === MV_UNIV && rm.v.length) { const first = getElPrVal(val, [rm.v[0]]); val = rm.v.length > 1 ? getPrVal(first, rm.v, rm.v.length - 1, 1) : first }
      }
      return val
    }
    const getReadVal = (readEl, mod, readPath) => mod.rm.length ? runRm(readEl, readEl, mod, null) : getElPrVal(readEl, readPath)
    const getTrVal = (detail, readEl, mod, readPath) => mod.rm.length ? runRm(readEl, readEl, mod, detail) : getElPrVal(readEl, readPath)
    const addSpSub = (el, tr, sp, mod, fn, elSubs, evName) => {
      if (sp.ms != null) {
        const ms = +evName || sp.ms, sub = mkSub(el, tr)
        sub.ms = ms, sub.tick = 0, sub.fn = applyTrMs(fn, tr, mod, sub, el)
        sub.clearId = (sp.repeat ? setInterval : setTimeout)(sp.repeat ? onIntervalSub : onTimeoutSub, ms, sub)
        elSubs.push(sub)
        return sub.fn
      }
      if (sp.io) {
        if (typeof IntersectionObserver === 'undefined') { warn('IntersectionObserver missing, skip _viewed:', el); return null }
        const sub = mkSub(el, tr)
        sub.fn = applyTrMs(fn, tr, mod, sub, el)
        const observer = new IntersectionObserver((entries) => {
          for (const entry of entries) if (entry.isIntersecting)
            try { invokeSub(sub.fn, { ratio: entry.intersectionRatio, type: SP_VIEWED }, entry.intersectionRatio, el, tr) }
            catch (e) { logErr('viewed handler:', e?.message ?? e) }
        })
        observer.observe(el), sub.clearId = observer, elSubs.push(sub)
        return sub.fn
      }
      if (sp.mq) {
        if (typeof win.matchMedia !== 'function' || !tr.path?.length) return null
        const q = `(${toName(tr.path[0], 0)}${tr.path.length > 1 ? ':' + tr.path.slice(1).map((p) => toName(p, 0)).join(' ') : ''})`
        const mql = win.matchMedia(q), sub = mkSub(el, tr), modded = applyTrMs(fn, tr, mod, sub, el)
        sub.fn = (e) => invokeSub(modded, e, mql.matches, el, tr)
        mql.addEventListener('change', sub.fn), sub.off = () => mql.removeEventListener('change', sub.fn), elSubs.push(sub)
        if (tr.isImmediate != false) sub.fn({ matches: mql.matches, media: q, type: SP_MEDIA })
        return modded
      }
      if (sp.init) return applyTrMs(fn, tr, mod, null, el)
      const taEl = sp.ta === SP_TA_WIN ? win : sp.ta === SP_TA_DOC ? doc : sp.ta === SP_TA_FORM ? el?.closest?.('form') : null
      const ev = tr.path?.[0] || sp.ev || null
      if (sp.ta === SP_TA_FORM && !taEl) return logErr('Error:', E_FORM_EL, tr, 'on:', el), null
      if (!expected(taEl && ev, 'Expected event target/name in addSpSub:', tr, 'on:', el)) return null
      const opts = listenerOpts(mod, ev), sub = mkSub(el, tr, null, null, { taEl, evName: ev, opts })
      const modded = applyTrMs(fn, tr, mod, sub, taEl)
      sub.fn = (detail) => invokeSub(modded, detail, mod.rm.length ? getTrVal(detail, taEl, mod, null) : detail?.type ?? null, el, tr)
      taEl.addEventListener(ev, sub.fn, opts), elSubs.push(sub)
      return modded
    }
    const addTrSub = (el, tr, mod, fn, elSubs, taEl, evName, prPath, readPath = prPath, readEl = taEl) => {
      if (tr.isSi) {
        const sub = mkSub(el, tr, fn, mod.c)
        sub.fn = applyTrMs(fn, tr, mod, sub, el)
        if (isWcRoot(tr.root)) {
          const actualHost = resolveWcHost(el) || el
          sub.wch = actualHost, upsert(_wcSubs, actualHost).push(sub)
          if (!WC_SCOPES.has(actualHost)) _wcLoose.add(sub)
        } else upsert(_subs, tr.root).push(sub)
        ;(elSubs || upsert(_cleanupBoundSubs, el)).push(sub)
        return sub
      }
      if (tr.sp) return addSpSub(el, tr, tr.sp, mod, fn, elSubs, evName)
      if (!expected(taEl && evName, 'Expected event target/name in addTrSub:', tr, 'on:', el)) return null
      const ev = taEl?.tagName?.indexOf('-') >= 0 ? toName(evName, 0) : evName, opts = listenerOpts(mod, ev)
      const sub = mkSub(el, tr, null, null, { taEl, evName: ev, opts }), modded = applyTrMs(fn, tr, mod, sub, taEl)
      sub.fn = (detail) => invokeSub(modded, detail, getTrVal(detail, readEl, mod, readPath), el, tr)
      taEl.addEventListener(ev, sub.fn, opts), elSubs.push(sub)
      return modded
    }
    const findFirstKind = (items, kind) => {
      for (let i = 0; i < items.length; ++i) if (items[i].kind === kind) return items[i]
      return null
    }
    const updateDebug = () => {
      if (!_debugEls.size || _debugQueued) return
      _debugQueued = true
      queueMicrotask(() => {
        _debugQueued = false
        const state = noProto()
        for (const [k, v] of _dm.entries()) state[k] = v
        const txt = JSON.stringify(state, null, 2)
        for (const el of _debugEls) el.textContent = txt
      })
    }

    const setSiAndNotifySubs = (dKey, tar, val, host) => {
      const root = tar?.root, path = tar?.path
      if (!root) return null
      const wc = isWcRoot(root), actualHost = wc ? resolveWcHost(host) : null
      if (wc && !actualHost) return null
      let siVal = wc ? ensureWcObj(actualHost) : _dm.get(root), curVal = siVal, parent = siVal, d = 0, last = null
      if (path) {
        if (!path.length) return null
        if (!parent || typeof parent !== 'object') parent = siVal = wc ? (actualHost._wc = noProto()) : (_dm.set(root, {}), _dm.get(root))
        for (; d < path.length - 1; ++d) parent = parent[path[d]] && typeof parent[path[d]] === 'object' ? parent[path[d]] : (parent[path[d]] = {})
        curVal = parent[last = path[d]]
      }
      if (!valChangedDeep(curVal, val)) return
      const handlers = wc ? getWcSubsFor(actualHost) : _subs.get(root) || NIL
      const writeVal = () => { if (!path) { if (wc) actualHost._wc = val && typeof val === 'object' ? val : noProto(); else _dm.set(root, val) } else parent[last] = val }
      if (!handlers || !handlers.length) return writeVal()

      let collected = [], colDiffs = null, colVals = null, diffed = false, diff = null, pathDiffs = null
      const collectExact = (h) => {
        const cm = h.siChangeM
        if (!diffed && cm !== SI_CHANGED_ANY) diffed = true, diff = diffShapeShallow(curVal, val)
        if (cm !== SI_CHANGED_SHAPE_ONLY || diff) { if (diff && cm !== SI_CHANGED_ANY) (colDiffs ??= [])[collected.length] = diff; collected.push(h) }
      }
      for (const h of handlers) {
        const hp = h.trig.path, cm = h.siChangeM
        if (!hp) { if (path) collected.push(h); else collectExact(h); continue }
        if (path) {
          const pl = path.length, hl = hp.length, minLen = hl < pl ? hl : pl
          let i = 0; for (; i < minLen && path[i] == hp[i]; ++i);
          if (i < minLen) continue
          if (hl < pl) { collected.push(h); continue }
          if (pl == hl) { collectExact(h); continue }
        }
        const pathCur = getPrVal(siVal, hp)
        let pathVal = undefined, pathDiff = null
        if (colVals) for (let i = 0; i < collected.length; ++i) { const p = collected[i].trig.path; if (p && samePath(p, hp)) { pathVal = colVals[i]; break } }
        if (pathVal === undefined) { pathVal = getPrVal(val, hp); if (!valChangedDeep(pathCur, pathVal)) continue }
        if (cm != SI_CHANGED_ANY) {
          const pd = pathDiffs?.find((x) => samePath(x[0], hp))
          pathDiff = pd ? pd[1] : ((pathDiffs ??= []).push([hp, diffShapeShallow(pathCur, pathVal)]), pathDiffs.at(-1)[1])
        }
        if (cm !== SI_CHANGED_SHAPE_ONLY || pathDiff) {
          if (pathDiff) (colDiffs ??= [])[collected.length] = pathDiff
          ;(colVals ??= [])[collected.length] = pathVal
          collected.push(h)
        }
      }
      writeVal()
      for (let i = 0; i < collected.length; ++i) {
        const h = collected[i], v = !path && !h.trig.path ? val : colVals && i in colVals ? colVals[i] : NIL
        invokeBoundSub(h, colDiffs ? (colDiffs[i] ?? null) : null, actualHost, v)
      }
      updateDebug()
    }

    let syncDepth=0,MAX_SYNC_DEPTH=32;
    const setSiAndNotifySubsNDeep = (dKey, tar, val, host) => {
      if (syncDepth > MAX_SYNC_DEPTH) return logErr(`Error: Infinite loop detected for signal: ${tar?.root} (depth > ${MAX_SYNC_DEPTH}) in ${dKey}`)
      try { ++syncDepth; return setSiAndNotifySubs(dKey, tar, val, host) } finally { syncDepth-- }
    }

    const onRaf = (fn) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame : setTimeout)(fn, 16)
    const getEvVal = (detail, dd = detail && detail.detail) => dd === undefined ? detail : dd && typeof dd === 'object' ? dd.value ?? dd.ms ?? dd : dd
    const applyTrMs = (fn, tr, mod, removeSub, readEl = null) => {
      const isSig = tr.isSi, deb = mod.d, thr = mod.t, permitMods = mod.p, f = mod.f, once = f & MF_ONCE && !(f & MF_ALWAYS) && removeSub, prevent = !isSig && f & MF_PREVENT, raf = f & MF_RAF, useNum = f & MF_NUM, useStr = f & MF_STR, useBool = f & MF_BOOL, jsos = mod.j
      const hasPipeline = mod.rm.length > 0
      if (!(once || prevent || deb || thr || raf || permitMods || tr.not || useNum || useStr || useBool || jsos != null || hasPipeline) && (isSig || removeSub || tr.sp?.init)) return fn
      let tm = 0, last = 0, inDebounce = false, inRaf = false, rafPending = false
      let debArgs = null, rafArgs = null, onDebounce = null, rafRun = null
      const h = function (dm, el, trIt, providedVal, detail, wc) {
        trIt = trIt || tr
        if (!inDebounce) {
          if (prevent) detail?.preventDefault?.()
          if (deb) {
            onDebounce ??= () => { inDebounce = true; try { h(...debArgs) } finally { inDebounce = false } }
            debArgs = [dm, el, null, providedVal, detail, wc]
            clearTimeout(tm), tm = setTimeout(onDebounce, deb)
            return
          }
          if (thr) { const now = Date.now(); if (now - last < thr) return; last = now }
          if (raf && !inRaf) {
            rafArgs = [dm, el, null, providedVal, detail, wc]
            if (rafPending) return
            rafPending = true
            rafRun ??= () => { rafPending = false; inRaf = true; try { h(...rafArgs) } finally { inRaf = false } }
            onRaf(rafRun)
            return
          }
        }
        let trVal
        if (isSig) {
          trVal = providedVal ?? getSiVal(trIt, el)
          if (hasPipeline) trVal = runRm(trVal, el, mod, null)
        } else {
          trVal = hasPipeline ? getTrVal(detail, readEl || el, mod, null) : (providedVal ?? getEvVal(detail))
        }
        if (useNum) trVal = trVal == null || trVal === '' ? null : +trVal
        if (f & MF_STR) trVal = trVal == null ? '' : '' + trVal
        if (f & MF_BOOL) trVal = !!trVal
        if (trIt.not) trVal = !trVal
        if (permitMods && !modsPermitVal(permitMods, trVal)) return
        if (jsos != null) trVal = dmJsos(trVal, jsos)
        try { fn(dm, el, trIt, trVal, detail, wc ?? getWcObj(el)) } catch (e) { logErr('handler:', e) }
        if (once) removeSubOrClearId(removeSub)
      }
      return h
    }
    const RE_DM_SIG = /'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|(?:^|[^\w$.])(dm|wc)((?:\??\.[A-Za-z_$][\w$]*|\[\s*(?:\d+|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")\s*\])+)(\s*\()?/g
    const RE_DM_SEG = /\??\.([A-Za-z_$][\w$]*)|\[\s*(?:(\d+)|'([^'\\]*)'|"([^"\\]*)")\s*\]/g
    const inferSiTrigs = (expr) => {
      if (!expr || !(expr.includes('dm') || expr.includes('wc'))) return NIL
      const seen = new Set(), out = []
      RE_DM_SIG.lastIndex = 0
      for (let m; (m = RE_DM_SIG.exec(expr)); ) {
        if (!m[2]) continue
        const segs = []
        for (const p of m[2].matchAll(RE_DM_SEG)) segs.push(p[1] ?? p[2] ?? p[3] ?? p[4])
        if (m[3] && segs.length > 1) segs.pop()
        const isW = m[1] === 'wc', key = (isW ? '_wc.' : '') + segs.join('.')
        if (segs.length && !seen.has(key)) seen.add(key), out.push(isW ? mkSi(WC_HOST_ROOT, segs) : mkSi(segs[0], segs.length > 1 ? segs.slice(1) : null))
      }
      return out.length ? out : NIL
    }
    const hasOnce = (mods) => mods.some((m) => m.root === M_ONCE)
    const _cleanupBoundSubs = new WeakMap() // Track all event boundSubs and signal handlers for cleanup
    const wireNonSiTr = (el, dKey, tr, mod, fn, elSubs, ran, missEl = E_TRIG_EL, missEv = E_TRIG_EV) => {
      const prTa = tr.isEv ? getTrPrTa(el, dKey, tr, mod, missEl, missEv, false) : null
      return tr.isEv && !prTa ? null : addNonSiTrSub(el, tr, mod, fn, elSubs, ran, prTa)
    }
    // - data-m-ex:.@user.name
    // - data-m-ex:user.name@.input="val"
    const dmEx = (el, dKey, dVal) => {
      const it = parseCached(dKey), tars = it[TARG], globMods = it[MOD]
      if (it[ADD].length) warn('targets/triggers/mods only:', dKey)
      const hasExpr = dVal != null && '' + dVal
      const trigs = it[TRIG].length || !hasExpr || hasOnce(globMods) ? it[TRIG] : inferSiTrigs(dVal)
      let fn = hasExpr ? compileFn(dVal, dKey) : ((a, b, c, v) => v)
      if (hasExpr && !fn) return
      const elSubs = el ? upsert(_cleanupBoundSubs, el) : null
      if (!tars.length && trigs.length) {
        const readTrs = [], writePrTrs = [], writeSiTrs = []
        for (const tr of trigs) {
          const mod = compileTrMods(tr, globMods)
          if (!mod) continue
          if(!(mod.f&MF_RW)){
            readTrs.push({ tr, mod })
            if (tr.isSi) writeSiTrs.push([tr, getWriteMode(tr.mods)])
            continue
          }
          if (!tr.isEv) return logErr('Error:', E_RW_REQ, dKey)
          const prTa = getTrPrTa(el, dKey, tr, mod, E_RW_EL, E_RW_EV)
          if (!prTa) return
          writePrTrs.push({ tr, mod, w: getWriteMode(tr.mods), taEl: prTa.taEl, readEl: prTa.readEl, ev: prTa.ev, prPath: prTa.prPath, readPath: prTa.readPath, tar: prTa.tar }) }
        if (writePrTrs.length && readTrs.length) {
          let ran = false
          const syncPrTas = (dm, syncTr, trigVal, detail, wc) => {
            const exprVal = fn(dm, el, syncTr, trigVal, detail, wc)
            for (const prTr of writePrTrs) setPr(el, dKey, prTr.tar, prTr.w === M_REPLACE ? exprVal : combineActResult(getElPrVal(prTr.taEl, prTr.prPath), exprVal, prTr.w))
          }
          for (const readTr of readTrs) {
            const tr = readTr.tr, mod = readTr.mod
            if (tr.isSi) {
              const sub = addTrSub(el, tr, mod, (dm, _el, syncTr, trigVal, detail, wc) => syncPrTas(dm, syncTr, trigVal, detail, wc), elSubs)
              sub.view = 1
              if (!ran && tr.isImmediate != false) ran = true, invokeBoundSub(sub)
            } else if (tr.isEv || tr.isSp) {
              if ((ran = wireNonSiTr(el, dKey, tr, mod, (dm, _el, syncTr, trigVal, detail, wc) => syncPrTas(dm, syncTr, trigVal, detail, wc), elSubs, ran, E_RW_EL, E_RW_EV)) == null) return
            } else return logErr('Error: unsupported trigger kind', tr.kind, 'in', dKey)
          }
          if (writeSiTrs.length) {
            for (const prTr of writePrTrs) {
              const writeSi = (dm, _el, syncTr, trigVal, detail, wc) => {
                const exprVal = fn(dm, el, syncTr, trigVal, detail, wc)
                for (const siTr of writeSiTrs) setSiAndNotifySubsNDeep(dKey, siTr[0], combineActResult(getSiVal(siTr[0], el), exprVal, siTr[1]), el)
              }
              const moddedHandler = addTrSub(el, prTr.tr, prTr.mod, writeSi, elSubs, prTr.taEl, prTr.ev, prTr.prPath, prTr.readPath, prTr.readEl)
              if (prTr.tr.isImmediate != false) invokeSub(moddedHandler, null, getReadVal(prTr.readEl, prTr.mod, prTr.readPath), el, prTr.tr)
            }
          }
          return
        }
      }
      if (tars.length) {
        const rawFn = fn
        for (const tar of tars) {
          tar._m = getWriteMode(tar.mods)
          tar._j = !!(tar.mods && tar.mods.some((m) => m.root === M_JSOS))
          if (!tar.isSi) tar._el = tar.isSp ? spTarget(tar.root) : tar.root ? getElById(tar.root, dKey) : null
        }
        fn = (dm, el, trig, trigVal, detail, wc) => {
          const exprVal = rawFn(dm, el, trig, trigVal, detail, wc)
          let failedTa = null
          try {
            for (const tar of tars) {
              failedTa = tar
              const outVal = tar._j ? dmJsos(exprVal) : exprVal
              const nextVal = tar._m === M_REPLACE ? outVal : combineActResult(tar.isSi ? getSiVal(tar, el) : getElPrVal(tar._el || el, tar.path), outVal, tar._m)
              if (tar.isSi) setSiAndNotifySubsNDeep(dKey, tar, nextVal, el)
              else setPr(el, dKey, tar, nextVal)
            }
          } catch (e) { logErr('Error: setting target', failedTa, 'in', dKey, 'ended with ex:', e) }
        }
      }
      const ownAttr = tars.length === 1 && tars[0].isEv && !tars[0].root ? ownedAttrOf(tars[0].path) : null
      if (!trigs.length) {
        if (!hasExpr) return
        if (elSubs && tars.length && tars.every((t) => t.isEv)) elSubs.push({ el, trig: null, fn, view: 1, own: ownAttr })
        fn(DM, el, null, null, null, getWcObj(el))
        return
      }
      let ran = false
      for (const tr of trigs) {
        const mod = compileTrMods(tr, globMods)
        if (!mod) continue
        if (tr.isSi) {
          const sub = addTrSub(el, tr, mod, fn, elSubs)
          sub.view = tars.length && tars.every((t) => t.isEv) // element props only: never replay history/window/document calls
          if (ownAttr) sub.own = ownAttr
          if (!ran && tr.isImmediate != false) ran = true, invokeBoundSub(sub)
          continue
        }
        if (!tr.isEv && !tr.isSp) return logErr('Error: unsupported trigger kind', tr.kind, 'in', dKey)
        if ((ran = wireNonSiTr(el, dKey, tr, mod, fn, elSubs, ran)) == null) return
      }
    }
    const ownedAttrOf = (p) => !p ? null : p[0] === 'style' ? 'style' : p.length === 1 && (p[0] === 'disabled' || p[0] === 'hidden' || p[0] === 'inert' || p[0] === 'title' || p[0].startsWith('aria')) ? toName(p[0], 0) : p.length === 2 && p[0] === 'dataset' ? 'data-' + toName(p[1], 0) : null
    const bindViewTrigs = (el, dKey, dVal, trigs, globMods, apply, own = null) => {
      const fn = dVal ? compileFn(dVal, dKey) : null
      if (dVal && !fn) return
      const elSubs = upsert(_cleanupBoundSubs, el)
      let ran = false
      for (const tr of trigs) {
        const mod = compileTrMods(tr, globMods)
        if (tr.isSi) {
          const sub = addTrSub(el, tr, mod, (dm, siEl, siTr, trigVal, detail, wc) => apply(fn ? fn(dm, siEl, siTr, trigVal, detail, wc) : trigVal), elSubs)
          sub.view = 1
          if (own) sub.own = own
          if (!ran && tr.isImmediate != false) ran = true, invokeBoundSub(sub)
        } else if ((ran = wireNonSiTr(el, dKey, tr, mod, (dm, _el, _trig, trigVal, detail, wc) => apply(fn ? fn(dm, el, tr, trigVal, detail, wc) : tr.sp?.mq ? trigVal : true), elSubs, ran)) == null) return
      }
    }
    const runOnceView = (el, dKey, dVal, apply) => { const fn = compileFn(dVal, dKey); if (fn) apply(fn(DM, el, null, null, null, getWcObj(el))) }
    // - data-m-cl+active@is-active / data-m-cl+active+!inactive="dm.isActive"
    const dmCl = (el, dKey, dVal) => {
      const it = parseCached(dKey), adds = it[ADD], mods = it[MOD], taEl = getTaFromTars(el, dKey, it[TARG])
      if (!adds.length) return logErr('Error: dmCl requires class names via + syntax in:', dKey)
      if (!taEl) return logErr('Error: dmCl target element not found in:', dKey)
      const trigs = it[TRIG].length || !dVal || hasOnce(mods) ? it[TRIG] : inferSiTrigs(dVal)
      if (!trigs.length) return dVal && hasOnce(mods) ? runOnceView(el, dKey, dVal, (v) => applyClVal(adds, taEl, v)) : logErr('Error: dmCl requires at least one trigger in:', dKey)
      bindViewTrigs(el, dKey, dVal, trigs, mods, (v) => applyClVal(adds, taEl, v))
    }
    // - data-m-sh@is-visible / data-m-sh^hidden="wc.open" / data-m-sh^until-found="wc.open"
    const dmSh = (el, dKey, dVal) => {
      const it = parseCached(dKey), mods = it[MOD], taEl = getTaFromTars(el, dKey, it[TARG])
      if (!taEl) return logErr('Error: dmSh target element not found in:', dKey)
      const trigs = it[TRIG].length || !dVal || hasOnce(mods) ? it[TRIG] : inferSiTrigs(dVal)
      const mode = mods.some((m) => m.root === 'untilFound') ? 'untilFound' : mods.some((m) => m.root === 'hidden') ? 'hidden' : null
      const inline = mode ? '' : (taEl.style.display !== 'none' && taEl.style.display || '') // an inline 'none' is the hidden state, not the one to restore
      if (!trigs.length) return dVal && hasOnce(mods) ? runOnceView(el, dKey, dVal, (v) => applyDisplayValue(taEl, inline, v, mode)) : logErr('Error: dmSh requires at least one trigger in:', dKey)
      bindViewTrigs(el, dKey, dVal, trigs, mods, (v) => applyDisplayValue(taEl, inline, v, mode), taEl === el ? (mode ? 'hidden' : 'style') : null)
    }
    const dataM = {}
    const _wired = new WeakMap() // el -> { attrName: [value, unbind] }
    const wireNode = (n, an, v) => {
      if (an.indexOf(DM_KEY) !== 0 || noScan(n)) return
      const rest = an.slice(DM_KEY.length), feEnd = indexFirst(rest, ALL, 0), fe = feEnd >= 0 ? rest.slice(0, feEnd) : rest
      const fn = dataM[fe]
      if (!fn) return
      let w = _wired.get(n), old
      if (!w) _wired.set(n, w = noProto())
      else if (old = w[an]) { if (old[0] === v) return; old[1]() }
      w[an] = [v, bindAddedSubs(n, () => fn(n, an, v))]
    }
    // after morph changed data-m attrs: unbind removed/changed, bind new
    const rewire = (el) => {
      const w = _wired.get(el)
      if (w) for (const an in w) if (el.getAttribute(an) !== w[an][0]) w[an][1](), delete w[an]
      for (const a of el.attributes) wireNode(el, a.name, a.value)
    }
    const noOp = () => {}
    let observeCleanupRoot = noOp
    const dmScan = (root = doc.body) => (observeCleanupRoot(root), precompile([root]), scanTree(root))
    const scanTree = (root) => {
      const nodes = [root], deferred = []
      for (let i = 0; i < nodes.length; ++i) {
        const n = nodes[i]
        if (n.nodeType === 1 && noScan(n)) continue
        const attrs = n.attributes || NIL
        for (let j = 0; j < attrs.length; ++j) {
          const a = attrs[j], an = a.name
          if (an.charCodeAt(0) !== 100 || an.indexOf(DM_KEY)) continue
          if (an.indexOf('data-m-si') === 0) wireNode(n, an, a.value)
          else deferred.push([n, an, a.value])
        }
        const kids = n.tagName === 'TEMPLATE' ? NIL : n.children || NIL
        for (let j = 0; j < kids.length; ++j) nodes.push(kids[j])
      }
      for (let i = 0; i < deferred.length; ++i) wireNode(deferred[i][0], deferred[i][1], deferred[i][2])
    }
    const getApiDKey = (dKey, head) => dKey.indexOf(DM_KEY) === 0 ? dKey : DM_KEY + head + dKey
    const bindAddedSubs = (el, bind) => {
      if (!el || el.nodeType !== ELEMENT_NODE) return logErr('dm element expected:', el), noOp
      const elSubs = upsert(_cleanupBoundSubs, el), n = elSubs.length
      bind(el, elSubs)
      if (n >= elSubs.length) return noOp
      const added = elSubs.slice(n)
      let on = 1
      return () => {
        if (!on) return
        on = 0
        for (let i = 0; i < added.length; ++i) removeSubOrClearId(added[i])
        const live = _cleanupBoundSubs.get(el)
        if (!live) return
        for (let i = live.length - 1; i >= 0; --i) if (added.includes(live[i])) live.splice(i, 1)
      }
    }
    const getTaFromTars = (el, dKey, tars) => { const p = findFirstKind(tars, EP); return p && p.root ? getElById(p.root, dKey) : el }
    // - dmSet('user.name', 'Ada')
    // - dmSet({ user: { name: 'Ada' }, count: 2 })
    const dmSet = (tar, val, dKey = 'dmSet') => {
      if (isPlainObj(tar)) {
        for (const k in tar) if (hasOwn(tar, k)) dmSet(k, tar[k], dKey)
        return tar
      }
      if (tar?.kind) { if (tar.kind !== SI) return logErr('dmSet signal target expected:', tar, dKey), null }
      else {
        if (typeof tar !== 'string' || !tar) return logErr('dmSet signal target expected:', tar, dKey), null
        tar = parseCached(getApiDKey(tar, tar[0] === ':' ? 'si' : 'si:'))[TARG][0]
        if (tar?.kind !== SI) return logErr('dmSet signal target expected:', tar, dKey), null
      }
      if (isWcRoot(tar.root)) return logErr('dmSet cannot target _wc (per-host) signal; use dmSetHost(host, path, val) in:', dKey), null
      setSiAndNotifySubsNDeep(dKey, tar, val)
      return val
    }
    // - const off = dmSub('user.name', (v) => console.log(v))
    // - const off = dmSub(btn, '.click^once', () => console.log('click'))
    const dmSub = (a, b, c, isStr = typeof a === 'string', el = isStr ? doc.body : a, dKey = getApiDKey(isStr ? a : b, 'ex@'), fn = isStr ? b : c) => {
      if (typeof fn !== 'function') return logErr('dmSub function expected:', dKey), noOp
      return bindAddedSubs(el, (host, elSubs) => {
        const it = parseCached(dKey), trigs = it[TRIG], globMods = it[MOD]
        if (!trigs.length || it[TARG].length || it[ADD].length) return logErr('dmSub triggers/mods only:', dKey)
        let ran = false
        for (const tr of trigs) {
          const mod = compileTrMods(tr, globMods)
          if (!mod) continue
          const cb = (dm, _el, trig, trigVal, detail) => fn(trigVal, detail, trig, dm, host)
          if (tr.isSi) {
            const sub = addTrSub(host, tr, mod, cb, elSubs)
            if (tr.isImmediate != false) invokeBoundSub(sub)
          } else if ((ran = wireNonSiTr(host, dKey, tr, mod, cb, elSubs, ran)) == null) return
        }
      })
    }
    const splitHostPath = (p) => String(p).split('.').map(s => RE_DIGITS.test(s) ? s : toName(s, 1))
    // - dmGetHost(host, 'x')  / dmSetHost(host, 'x', 1)
    //   Per-host (per-element) state under the special _wc signal root.
    //   Stored on host._wc. Writes notify bindings scoped to that host.
    const dmGetHost = (host, path) => {
      if (!host) return undefined
      const sig = host._wc
      if (!path) return sig
      const parts = splitHostPath(path)
      return parts.length ? getPrVal(sig, parts) : sig
    }
    const dmSetHost = (host, path, val) => {
      if (!host) return logErr('dmSetHost: host required'), null
      setSiAndNotifySubsNDeep('dmSetHost', mkSi(WC_HOST_ROOT, path ? splitHostPath(path) : null), val, host)
      return val
    }

    // - data-m-it@posts
    // - data-m-it+#tpl-post@posts
    const dmIt = (el, dKey) => {
      const it = parseCached(dKey), trigs = it[TRIG], adds = it[ADD], globMods = it[MOD]
      if (!trigs.length) return logErr('Error: dmIt requires a signal trigger in:', dKey)
      const tr = trigs[0]
      if (!tr.isSi) return logErr('Error: dmIt trigger must be a signal in:', dKey)
      const mod = compileTrMods(tr, globMods)
      let tpl = null
      if (adds.length && adds[0].isEv && adds[0].root) tpl = getElById(adds[0].root, dKey)
      if (!tpl) tpl = el.querySelector('template')
      if (tpl && tpl.parentNode === el) tpl.parentNode.removeChild(tpl)
      if (!tpl) return logErr('Error: dmIt template not found for:', dKey)
      const tplFirst = tpl.content && tpl.content.firstElementChild
      if (!tplFirst) return logErr('Error: dmIt template root not found for:', dKey)
      let itState = IT_STATES.get(el)
      if (!itState) IT_STATES.set(el, itState = { nodes: [], count: 0 })
      const itemRefBase = buildItRefBase(tr.root, tr.path)
      const itemExprBase = buildItExprBase(tr.root, tr.path)
      addTrSub(el, tr, mod, () => renderItState(el, tr, itState, tplFirst, itemRefBase, itemExprBase), upsert(_cleanupBoundSubs, el))
      if (tr.isImmediate ?? true) renderItState(el, tr, itState, tplFirst, itemRefBase, itemExprBase)
    }
    const ACT_MODES = assign(noProto(), { [M_REPLACE]: 1, [M_MERGE]: 1, [M_APPEND]: 1, [M_PREPEND]: 1, [M_BEFORE]: 1, [M_AFTER]: 1, [M_INNER]: 1, [M_REMOVE]: 1 })
    const hasHdr = (hs, low) => { for (const k in hs) if (hasOwn(hs, k) && k.toLowerCase() === low) return true; return false }
    const appendQuery = (url, obj) => {
      let out = url, hasQ = out.includes('?')
      for (const k in obj) out += (hasQ ? '&' : '?') + encodeURIComponent(k) + '=' + encodeURIComponent(typeof obj[k] === 'object' && obj[k] ? JSON.stringify(obj[k]) : '' + (obj[k] ?? '')), hasQ = true
      return out
    }
    const isRetryableHttp = (st) => !(st >= 400 && st < 500 && st !== 408 && st !== 429)
    const readSseRes = async (res, dKey, actStats, sseHooks, host, isSse, ss) => {
      if (isSse) ss(M_BUSY, false) // an open ^sse stream is not pending; a command's SSE answer stays busy until it ends
      return res.body?.getReader ? await consumeSseStream(res.body, dKey, actStats, sseHooks, host) : (ss(M_SSE_OPEN, true), applySse(await res.text(), dKey, sseHooks), ss(M_SSE_OPEN, false), ss(M_SSE_CLOSE, true))
    }
    const bindSseVis = (fn) => {
      if (typeof doc === 'undefined') return null
      doc.addEventListener('visibilitychange', fn)
      return () => doc.removeEventListener('visibilitychange', fn)
    }

    const dmAct = (el, dKey, dVal) => {
      const afterData = dKey.slice(DM_KEY.length), methodEnd = indexFirst(afterData, ALL, 0)
      const method = ACT_METHODS[methodEnd >= 0 ? afterData.slice(0, methodEnd) : afterData]
      if (!method) return logErr('Error: dmAct: unrecognised method prefix in:', dKey)
      const it = parseCached(dKey), tars = it[TARG], trigs = it[TRIG], adds = it[ADD], globMods = it[MOD]
      const urlFn = !dVal ? null : isLitUrl(dVal) ? () => dVal : compileFn(dVal, dKey)
      if (dVal && !urlFn) return
      const resultTa = findFirstKind(tars, SI), f = noProto(), actRouteMods = [], actHdrMods = []
      let statMod = null, hdrsMod = null, authMod = null, resultMode = M_REPLACE, htmlDomMod = null, retryMod = null
      for (const m of globMods) {
        const mr = m.root, p = m.path
        f[mr] = 1
        if (mr === M_HS && !hdrsMod) hdrsMod = m
        else if (mr === M_AUTH && !authMod) authMod = m
        else if (mr === M_STAT && !statMod) statMod = m
        else if (mr === M_RETRY && !retryMod) retryMod = m
        else if (mr === M_URL || mr === M_BODY) {
          if (typeof p === 'string') actRouteMods.push([mr === M_BODY, p, p, null])
          else if (p?.isSi) actRouteMods.push([mr === M_BODY, p.path ? p.path.at(-1) : p.root, null, p])
        } else if (mr === M_HDR) {
          if (typeof p === 'string') actHdrMods.push([toName(p, 0), p, null])
          else if (p?.isSi) actHdrMods.push([toName(p.path ? p.path.at(-1) : p.root, 0), null, p])
        } else if (mr in ACT_MODES) (resultMode = mr, mr !== M_MERGE && (htmlDomMod = m))
      }
      const isJson = !!f[M_JSON], isHtml = !!f[M_HTML], isForm = !!f[M_FORM], isSse = !!f[M_SSE], useVt = !!f[M_VT], openHidden = !!f[M_OPEN_HIDDEN], hsNoKebab = !!f[M_HS_RAW], sendAll = !!(f[M_SYNC_ALL] || f[M_SEND_ALL]), patchAll = !!(f[M_SYNC_ALL] || f[M_PATCH_ALL])
      if (resultTa?.mods) resultMode = getWriteMode(resultTa.mods)
      const actStats = mkActStats(statMod, el), hdrsPath = hdrsMod?.path, authPath = authMod?.path
      let retryDelay = retryMod ? (+(resolveMPathVal(retryMod.path) ?? M_RETRY_MS) || M_RETRY_MS) : 0, lastEvId = '', closedByServer = false, closeReason = ''
      const sseHooks = isSse || retryMod || useVt ? { onRetry: (ms) => { if (isSse || retryMod) retryDelay = ms }, onId: (id) => { lastEvId = id }, onClose: (r) => { closedByServer = true, closeReason = r || '' }, vt: useVt } : null
      const baseHs = buildActBaseHs(isJson, !!f[M_TEXT], isHtml, isForm, isSse, !!(f[M_NO_CACHE] || isSse))
      const isGetOrDelete = method === 'GET' || method === 'DELETE'
      let activeAbort = null, gen = 0, retryTm = 0, dead = false // gen: latest request wins; dead: element removed
      for (const add of adds) {
        add.key = (add.path ? add.path.at(-1) : add.root) || 'value'
        if (add.isEv && add.root) add.taEl = getElById(add.root, dKey)
        if (add.mods.some((m) => m.root === M_SPREAD)) add.spread = true
      }
      const ss = (k, v) => actStats && setSiAndNotifySubsNDeep(dKey, actStats[k], v, el)
      const schedRetry = () => { retryTm = setTimeout(doRequest, retryDelay * (0.5 + Math.random())) }
      const doRequest = async () => {
        if (dead || (isSse && !openHidden && typeof doc !== 'undefined' && doc.hidden)) return
        closedByServer = false, closeReason = ''
        const url = urlFn ? urlFn(DM, el, null, null, null, getWcObj(el)) : ''
        if (!url) return logErr('Error: dmAct: URL is empty in:', dKey)
        const my = ++gen; clearTimeout(retryTm); activeAbort?.()
        const ac = typeof AbortController !== 'undefined' ? new AbortController() : null
        const prevAbort = actStats && getSiVal(actStats[M_ABORT], el)
        if (prevAbort && prevAbort !== activeAbort) prevAbort()
        activeAbort = ac ? () => ac.abort() : null
        const stale = () => my !== gen || (actStats && activeAbort && getSiVal(actStats[M_ABORT], el) !== activeAbort)
        ss(M_BUSY, true), ss(M_COMPLETE, false), ss(M_ERR, null), ss(M_CODE, null), ss(M_ABORT, activeAbort)
        try {
          const queryParams = noProto(), bodyFields = noProto(), addDst = isGetOrDelete ? queryParams : bodyFields
          if (sendAll) for (const [siName, siVal] of _dm.entries()) if (siName[0] !== SP) addDst[siName] = siVal
          for (const add of adds) {
            const val = add.isEv ? getElPrVal(add.taEl || el, add.path) : getSiValOrIt(add, el)
            if (add.spread) {
              if (val && typeof val === 'object') for (const k in val) if (hasOwn(val, k)) addDst[k] = val[k]
              else addDst.value = val
            } else addDst[add.key] = val
          }
          for (const [isBody, key, path, ref] of actRouteMods) (isBody ? bodyFields : queryParams)[key] = ref ? getSiValOrIt(ref, el) : _dm.get(path)
          const finalUrl = appendQuery(url, queryParams)
          let hs = ACT_HS_EMPTY, sharedHs = 1
          const setH = (k, v) => (sharedHs && (hs = cloneOwnProps(hs), sharedHs = 0), hs[k] = v)
          if (hdrsPath) {
            const hdrObj = resolveMPathVal(hdrsPath)
            if (isPlainObj(hdrObj)) { hs = noProto(), sharedHs = 0; for (const hk in hdrObj) if (hasOwn(hdrObj, hk)) hs[hsNoKebab ? hk : toName(hk, 0)] = '' + hdrObj[hk] }
          }
          if (baseHs !== ACT_HS_EMPTY) { if (hs === ACT_HS_EMPTY) hs = baseHs; else for (const hk in baseHs) hs[hk] = baseHs[hk] }
          if (authPath != null) { const v = resolveMPathVal(authPath); if (v != null) setH(H_AUTHORIZATION, '' + v) }
          for (const [kebabKey, path, ref] of actHdrMods) { const v = ref ? getSiValOrIt(ref, el) : _dm.get(path); setH(kebabKey, v != null ? '' + v : '') }
          if (isSameOrigin(finalUrl) && !hasHdr(hs, H_DM_REQUEST)) setH(H_DM_REQUEST, '1')
          if (isSse && lastEvId) setH('Last-Event-ID', lastEvId)
          const bKeys = Object.keys(bodyFields)
          let body = null
          if (bKeys.length) {
            const raw = bKeys.length === 1 ? bodyFields[bKeys[0]] : bodyFields
            if (isForm && (isPlainObj(raw) || isArr(raw))) {
              const p = new URLSearchParams()
              if (isArr(raw)) for (let i = 0; i < raw.length; i++) p.append('' + i, '' + (raw[i] ?? ''))
              else for (const k in raw) if (hasOwn(raw, k)) p.append(k, '' + (raw[k] ?? ''))
              body = p.toString()
            } else body = isJson || isPlainObj(raw) || isArr(raw) ? JSON.stringify(raw) : '' + raw
          } else if (isForm && !isGetOrDelete && typeof FormData !== 'undefined') {
            const form = el.tagName === 'FORM' ? el : el.closest?.('form')
            if (form) { const p = new URLSearchParams(); for (const [k, v] of new FormData(form)) if (typeof v === 'string') p.append(k, v); body = p.toString() }
          }
          const init = { method, headers: hs }; if (body != null) init.body = body; if (ac) init.signal = ac.signal
          const res = await win.fetch(finalUrl, init)
          if (stale()) return
          if (res.ok === false) throw assign(new Error('HTTP ' + res.status), { status: res.status })
          const ct = res.headers?.get('content-type') || '', isSseCt = ct.includes('text/event-stream')
          let payload
          if (isSseCt) payload = await readSseRes(res, dKey, actStats, sseHooks, el, isSse, ss)
          else if ((isHtml || (isSse && !resultTa)) && ct.includes('text/html')) {
            payload = await res.text()
            if (stale()) return
            const mode = htmlDomMod?.root || M_OUTER, hp = htmlDomMod?.path, elTaRoot = hp ? '' : (findFirstKind(tars, EP)?.root ?? '')
            const selector = hp ? resolveHtmlSelector(hp) : (mode === M_BEFORE || mode === M_AFTER) ? (el.id ? '#' + el.id : '') : (mode === M_APPEND || mode === M_PREPEND) ? (elTaRoot ? '#' + elTaRoot : '') : ''
            applyPatchEls({ [SSE_ELS]: payload, selector, mode, vt: useVt })
          } else {
            payload = isJsonContentType(ct) ? await res.json() : await res.text()
            if (stale()) return
            applyActPayload(dKey, resultTa, payload, resultMode, el)
            if (patchAll) patchMatchingSis(dKey, payload, resultMode)
          }
          if (stale()) return
          ss(M_BUSY, false), ss(M_COMPLETE, true), ss(M_ERR, closedByServer ? (closeReason || null) : null), ss(M_CODE, Number.isFinite(res.status) ? res.status : null), ss(M_ABORT, null)
          activeAbort = null
          if (isSse && retryDelay > 0 && isSseCt && !closedByServer && !(ac && ac.signal.aborted)) schedRetry()
        } catch (err) {
          if (stale()) return
          activeAbort = null
          ss(M_ABORT, null), ss(M_SSE_OPEN, false), ss(M_BUSY, false), ss(M_COMPLETE, true)
          if (!err || err.name !== 'AbortError') {
            const st = err?.status
            ss(M_ERR, err?.message || '' + err), ss(M_CODE, Number.isFinite(st) ? st : null), logErr('dmAct fail:', err)
            if (retryDelay > 0 && isRetryableHttp(st)) schedRetry()
          }
        }
      }
      const elSubs = upsert(_cleanupBoundSubs, el)
      elSubs.push({ off: () => { dead = true, clearTimeout(retryTm), isSse && (++gen, activeAbort?.()) } })
      if (isSse && !openHidden) {
        const off = bindSseVis(() => { if (!dead && !closedByServer) doc.hidden ? (clearTimeout(retryTm), ++gen, activeAbort?.(), activeAbort = null) : !activeAbort && doRequest() })
        if (off) elSubs.push({ off })
      }
      if (!trigs.length) return doRequest()
      let ran = false
      for (const tr of trigs) {
        if (!tr.isSi && !tr.isEv && !tr.isSp) return logErr('dmAct bad trigger:', tr.kind, dKey)
        if (tr.isSp) { if (!tr.sp?.act) return logErr('Error: dmAct unsupported SP trigger', tr.root, 'in', dKey); if (!ran) ran = true, doRequest(); continue }
        const mod = compileTrMods(tr, globMods)
        if (tr.isSi) { addTrSub(el, tr, mod, doRequest, elSubs); if (!ran && tr.isImmediate) ran = true, doRequest(); continue }
        const evTaEl = tr.root ? getElById(tr.root, dKey) : el
        if (!evTaEl) return logErr('Error: dmAct element not found in trigger:', tr, 'in:', dKey)
        const ev = tr.path?.[0] ?? getDefaultEv(evTaEl)
        if (!ev) return logErr('Error: dmAct event not found in trigger:', tr, 'in:', dKey)
        const moddedHandler = addTrSub(el, tr, mod, doRequest, elSubs, evTaEl, ev, null, null, evTaEl)
        if (!ran && tr.isImmediate) ran = true, invokeSub(moddedHandler, null, getElPrVal(evTaEl, null), el, tr)
      }
    }
    // - const off = dmAct(btn, 'get^stat.req:data@go^not-immediate', "'/api/data'")
    // - dmSet('go', 1)
    const dmActApi = (el, dKey, dVal) => bindAddedSubs(el, (host) => dmAct(host, getApiDKey(dKey, ''), dVal))
    const WC_TMPLS = new WeakSet(), WC_INITS = new WeakSet(), WC_MOUNTED = new WeakSet(), WC_CLEANUPS = new WeakMap(), WC_PROP_RE = /[^,\s]+/g
    const WC_FORM_CBS = ['Associated', 'Reset', 'Disabled', 'StateRestore']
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
      for (const ch of Array.from(host.children)) { const sn = ch.getAttribute?.('slot'); (sn ? (named[sn] ??= []) : def).push(ch) }
      for (const slot of slots) {
        const list = slot.getAttribute('name') ? named[slot.getAttribute('name')] : def
        if (list?.length && slot.parentNode) { for (const c of list) slot.parentNode.insertBefore(c, slot); slot.remove() }
      }
    }
    const defWc = (tpl, name, mods, opts = null) => {
      if (!name || name.indexOf('-') < 0) return logErr('dmWc template expects custom-element name value:', name)
      if (customElements.get(name) || WC_TMPLS.has(tpl)) return tpl
      WC_TMPLS.add(tpl)
      const rawProps = opts?.props != null ? (isArr(opts.props) ? opts.props.join(' ') : '' + opts.props) : (tpl.getAttribute(DM_KEY + 'wc-props') || '')
      const propByAttr = noProto(), propSpecs = (rawProps.match(WC_PROP_RE) || NIL).map((tok) => {
        const ci = tok.indexOf(':'), r = ci < 0 ? tok : tok.slice(0, ci), s = [toName(r, 1), toName(r, 0), ci < 0 ? '' : tok.slice(ci + 1)]
        return propByAttr[s[1]] = s
      })
      const optMode = opts?.mode || opts?.shadow
      let shadowMode = optMode === 'open' || optMode === 'closed' ? optMode : null, ignoreKids = !!opts?.ignoreChildren
      for (const m of mods || NIL) {
        if (m.root === M_DOM) { const p = isArr(m.path) ? m.path[0] : m.path; shadowMode = p === 'closed' ? 'closed' : (!p || p === 'open') ? 'open' : null }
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
          if (sharedSheet && target.adoptedStyleSheets && !target.adoptedStyleSheets.includes(sharedSheet)) target.adoptedStyleSheets = [...target.adoptedStyleSheets, sharedSheet]
          const preSet = []
          for (const [p, attr, type] of propSpecs) {
            if (hasOwn(this, p)) { const v = this[p]; delete this[p]; this._wc[p] = this['$' + p] = v; preSet.push([p, v]) }
            else if (this['$' + p] !== undefined) { this._wc[p] = this['$' + p]; preSet.push([p, this['$' + p]]) }
            else if (this.hasAttribute(attr)) { const v = coerceProp(this.getAttribute(attr), type); this._wc[p] = this['$' + p] = v; if (p === 'value' && syncForm) syncForm(this, v) }
          }
          if (!hadShadow && !mounted && tpl.content) { const frag = tpl.content.cloneNode(true); if (!shadowMode) projectSlots(this, frag); target.appendChild(frag) }
          WC_MOUNTED.add(this)
          if (!noScan(this)) wireElAttrs(this, 1)
          if (shadowMode) wireItClone(target), wireItClone(this)
          else if (!noScan(this)) { for (let i = 0; i < this.children.length; ++i) wireItClone(this.children[i]); wireElAttrs(this) }
          for (const [p, v] of preSet) this[p] = v
          if (typeof opts?.setup === 'function') {
            const off = opts.setup(this, {
              root: target, wc: this._wc, internals: this._internals || null,
              get: (p) => dmGetHost(this, p), set: (p, v) => dmSetHost(this, p, v), emit: (ev, d) => fireWcEv(this, ev, d),
              state: (k, on) => { try { const s = (this._internals ??= this.attachInternals?.())?.states; if (s) on ? s.add(k) : s.delete(k) } catch (_) {} }
            })
            if (typeof off === 'function') WC_CLEANUPS.set(this, off)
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
      if (opts?.formAssociated) for (const k of WC_FORM_CBS) if (opts['onForm' + k]) WC.prototype['form' + k + 'Callback'] = function (...a) { opts['onForm' + k](this, ...a) }
      if (typeof opts?.onMove === 'function') WC.prototype.connectedMoveCallback = function () { opts.onMove(this) }
      for (const [p] of propSpecs) Object.defineProperty(WC.prototype, p, {
        get() { return this._wc && p in this._wc ? this._wc[p] : this['$' + p] },
        set(v) {
          this['$' + p] = v
          if (this._wc) setSiAndNotifySubsNDeep(name, mkSi(WC_HOST_ROOT, [p]), v, this)
          if (p === 'value' && syncForm) syncForm(this, v)
          fireWcEv(this, p, v)
          for (let ch = (_wcRoots.get(this) || this).firstElementChild; ch; ch = ch.nextElementSibling) fireWcEv(ch, p, v)
        }
      })
      if (ignoreKids) WC_NO_CHILDREN.add(WC)
      return customElements.define(name, WC), tpl
    }
    const toWcTpl = (html, props, tpl = doc.createElement('template')) => (props != null && tpl.setAttribute(DM_KEY + 'wc-props', isArr(props) ? props.join(' ') : '' + props), tpl.innerHTML = html, tpl)
    const dmWc = (a, b, c, d) => a?.tagName === 'TEMPLATE' ? defWc(a, b?.trim(), isPlainObj(c) ? d : c, isPlainObj(c) ? c : null)
      : typeof b === 'string' ? (c = isPlainObj(c) ? c : { props: c }, defWc(typeof a === 'string' ? toWcTpl(b, c.props) : a, a?.trim(), d, c))
      : logErr('dmWc expects (name, html[, props|opts, mods]) or (templateEl, name[, mods|opts]):', a)
    const dmWcAttr = (el, dKey, dVal) => el.tagName !== 'TEMPLATE' ? logErr('Error: dmWc is template-only; use data-m-ex for WC host props in:', dKey) : dmWc(el, dVal, parseCached(dKey)[MOD])
    const dmNo = () => {}
    dataM.si = dmSi; dataM.ex = dmEx; dataM.it = dmIt; dataM.wc = dmWcAttr; dataM.cl = dmCl; dataM.sh = dmSh; dataM.dbg = dmDbg; dataM.no = dmNo
    dataM.get = dataM.post = dataM.put = dataM.patch = dataM.delete = dmAct
    const sameSlot = (a, b) => a.nodeType !== b.nodeType ? false : a.nodeType !== ELEMENT_NODE ? true : a.id || b.id ? a.id === b.id : a.tagName === b.tagName

    const _HTML_PARSE_TEMPLATE = doc.createElement('template')
    const TEXT_NODE = 3
    const _siSelCache = new Map()
    const SI_BAD_SYMS = ' \t\r\n#>+~:.[],|'
    const getSimpleIdSelector = (sel) => {
      if (!sel || sel[0] !== '#') return null
      const cached = _siSelCache.get(sel)
      if (cached !== undefined) return cached
      for (let i = 1; i < sel.length; ++i)
        if (SI_BAD_SYMS.includes(sel[i])) return null
      const r = sel.length > 1 ? sel.slice(1) : null
      return _siSelCache.set(sel, r), r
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
    const updateAttrs = (from, to) => {
      const toAttrs = to.attributes, fromAttrs = from.attributes, tl = toAttrs.length, fl = fromAttrs.length
      if (!fl && !tl) return 0
      if (fl === tl) {
        let i = 0
        for (; i < tl && fromAttrs[i].name === toAttrs[i].name && fromAttrs[i].value === toAttrs[i].value; i++);
        if (i === tl) return 0
      }
      let ch = 0
      for (let i = 0; i < tl; i++) {
        const ta = toAttrs[i], n = ta.name
        if (from.getAttribute(n) !== ta.value) {
          const isDm = n.indexOf(DM_KEY) === 0
          if (isDm) from.setAttributeNode(ta.cloneNode())
          else try { from.setAttribute(n, ta.value) } catch (_) { from.setAttributeNode(ta.cloneNode()) }
          ch |= isDm ? 3 : 1
        }
      }
      let subs = !(ch & 2) ? _cleanupBoundSubs.get(from) : null
      if (subs) for (let i = 0; i < fl; i++) { const n = fromAttrs[i].name; if (n.indexOf(DM_KEY) === 0 && !to.hasAttribute(n)) { subs = null; break } }
      for (let i = fl - 1; i >= 0; i--) {
        const n = fromAttrs[i].name
        if (to.hasAttribute(n) || subs && subs.some((s) => s.own === n)) continue
        from.removeAttribute(n), ch |= n.indexOf(DM_KEY) === 0 ? 3 : 1
      }
      return ch
    }
    const insertScanned = (parent, node, before, skipScan) => (parent.insertBefore(node, before), node.nodeType === ELEMENT_NODE && !(skipScan ?? inNoScan(parent)) && scanTree(node))

    // Reconcile from children to match to children with one forward pass.
    const morphChildren = (from, to, reuse = false, skipScan) => {
      let cur = from.firstChild, toChild = to.firstChild
      const ins = (n, before) => insertScanned(from, reuse ? n : n.cloneNode(true), before, skipScan)
      while (cur && toChild) {
        const nextTo = toChild.nextSibling
        if (sameSlot(cur, toChild)) { const next = cur.nextSibling; morph(cur, toChild, reuse, skipScan); cur = next; toChild = nextTo; continue }
        // Pure prepend/insert fast-path: if toChild is a new node whose nextSibling matches cur, insert without building ids map.
        if (nextTo && sameSlot(cur, nextTo) && !(toChild.nodeType === ELEMENT_NODE && toChild.id && (!from.isConnected || byId(toChild.id)))) {
          ins(toChild, cur); toChild = nextTo; continue
        }
        break
      }
      if (!cur) { while (toChild) { const nextTo = toChild.nextSibling; ins(toChild, null); toChild = nextTo } return }
      if (!toChild) { while (cur) { const next = cur.nextSibling; from.removeChild(cur); cur = next } return }

      let ids = null, keyed = 0
      for (let n = cur; n; n = n.nextSibling)
        if (n.nodeType === ELEMENT_NODE && n.id) ((ids ??= noProto())[n.id] = n, keyed = 1)
      while (toChild) {
        const nextTo = toChild.nextSibling
        let match = null, toId = toChild.nodeType === ELEMENT_NODE ? toChild.id : ''
        if (toId) { if (ids && (match = ids[toId])) delete ids[toId] }
        else {
          while (keyed && cur && cur.nodeType === ELEMENT_NODE && cur.id && ids[cur.id]) cur = cur.nextSibling
          if (cur && sameSlot(cur, toChild)) match = cur // an id only ever matches the same id
        }
        if (match) {
          if (match !== cur) moveNode(from, match, cur || null)
          else cur = cur.nextSibling
          morph(match, toChild, reuse, skipScan)
        } else ins(toChild, cur || null)
        toChild = nextTo
      }
      while (cur) { const next = cur.nextSibling; from.removeChild(cur); cur = next }
      if (ids) for (const id in ids) if (ids[id].parentNode === from) from.removeChild(ids[id])
    }

    let _morphActiveEl = null
    const doneMorph = (root) => root && (_morphActiveEl = null)
    // Update from in place without disturbing matched-node listeners or cleanup state.
    // Preserve caret, selection, and scroll across streamed updates.
    const morph = (from, to, reuse = false, skipScan) => {
      const root = _morphActiveEl === null
      if (root) _morphActiveEl = doc.activeElement
      if (from.nodeType === TEXT_NODE && to.nodeType === TEXT_NODE) {
        if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue
        return doneMorph(root)
      }
      if (from.nodeType !== ELEMENT_NODE || to.nodeType !== ELEMENT_NODE) return doneMorph(root)
      const fa = from.hasAttributes(), ta = to.hasAttributes()
      if ((fa && noMorph(from)) || (ta && noMorph(to))) return doneMorph(root)
      const tag = from.tagName
      if (tag !== to.tagName) {
        if (skipScan === undefined) skipScan = inNoScan(from.parentNode)
        if (from.parentNode) insertScanned(from.parentNode, reuse ? to : to.cloneNode(true), from, skipScan), from.remove()
        return doneMorph(root)
      }
      if (fa && ta) { const fv = from.getAttribute('data-m-v'); if (fv && fv === to.getAttribute('data-m-v')) return doneMorph(root) }
      if (tag !== 'TEMPLATE' && from.isEqualNode(to)) return doneMorph(root)
      if (skipScan === undefined) skipScan = inNoScan(from.parentNode)
      const fromFirst = from.firstChild, toFirst = to.firstChild, textOnly = fromFirst && toFirst && !fromFirst.nextSibling && !toFirst.nextSibling && fromFirst.nodeType === TEXT_NODE && toFirst.nodeType === TEXT_NODE
      const isFocused = from === _morphActiveEl // no scroll capture: a scrollTop read per node forces layout
      let selStart = -1, selEnd = -1, selDir = 'none', selVal = null, selIdx = -1
      if (isFocused && (tag === 'INPUT' || tag === 'TEXTAREA')) {
        try { selStart = from.selectionStart; selEnd = from.selectionEnd; selDir = from.selectionDirection || 'none' } catch (_) {}
      } else if (isFocused && tag === 'SELECT') selVal = from.value, selIdx = from.selectedIndex
      const ch = fa || ta ? updateAttrs(from, to) : 0, skipKids = (fa && noChildren(from)) || (ta && noChildren(to)) || WC_NO_CHILDREN.has(from.constructor)
      if (!ch && (skipKids || (!fromFirst && !toFirst))) return doneMorph(root)
      if (!ch && !skipKids && textOnly && (!isFocused || fromFirst.nodeValue === toFirst.nodeValue)) {
        if (fromFirst.nodeValue !== toFirst.nodeValue) fromFirst.nodeValue = toFirst.nodeValue
        return doneMorph(root)
      }
      if (ch & 2) rewire(from)
      if (!skipKids) {
        if (textOnly) { if (fromFirst.nodeValue !== toFirst.nodeValue) fromFirst.nodeValue = toFirst.nodeValue }
        else if (fromFirst || toFirst) morphChildren(from, to, reuse, skipScan || (fa && noScan(from)))
      }
      // the server markup lacks what bindings wrote (a bound class, title, style, textContent): replay the element's view bindings now, in this task
      if (ch) for (const sub of _cleanupBoundSubs.get(from) || NIL) if (sub.view) invokeBoundSub(sub)
      if (isFocused && selStart >= 0) { try { from.setSelectionRange(selStart, selEnd, selDir) } catch (_) {} }
      else if (isFocused && tag === 'SELECT') {
        from.value = selVal
        if (from.value !== selVal && selIdx >= 0 && selIdx < from.options.length) from.selectedIndex = selIdx
      }
      doneMorph(root)
    }

    const JSON_MERGE_DELETE = Symbol('json_merge_delete')
    const SSE_EVT_EL = 'dm-element', SSE_EVT_ELS = 'dm-elements', SSE_EVT_SIS = 'dm-signals', SSE_EVT_CLOSE = 'dm-close'
    const SSE_EL = 'dmElement', SSE_ELS = 'dmElements', SSE_SIS = 'dmSignals'
    const HTML_ID_RE = /^\s*<[^>]*\sid\s*=\s*(?:"([^"]+)"|'([^']+)')/i, ERR_NO_ID = 'patch-elements needs ids without selector'

    const parseSseEls = (html, ns) => {
      if (!html) return NIL
      const namespace = (ns || 'html').toLowerCase()
      if (namespace === 'html') {
        _HTML_PARSE_TEMPLATE.innerHTML = html
        const first = _HTML_PARSE_TEMPLATE.content.firstElementChild
        return !first ? NIL : !first.nextElementSibling ? [first] : Array.from(_HTML_PARSE_TEMPLATE.content.children)
      }
      const isSvg = namespace === 'svg', tag = isSvg ? 'svg' : 'math'
      const d = new DOMParser().parseFromString(`<${tag} xmlns="http://www.w3.org/${isSvg ? '2000/svg' : '1998/Math/MathML'}">${html}</${tag}>`, isSvg ? 'image/svg+xml' : 'application/xml')
      return d.documentElement ? Array.from(d.documentElement.children) : []
    }

    const insertFragRelative = (taEl, srcEls, mode, reuse = false) => {
      if (!taEl || !srcEls?.length) return
      const parent = mode === M_APPEND || mode === M_PREPEND ? taEl : taEl.parentNode, before = mode === M_APPEND ? null : mode === M_PREPEND ? taEl.firstChild : mode === M_BEFORE ? taEl : taEl.nextSibling
      if (parent) { const skipScan = inNoScan(parent); for (const src of srcEls) insertScanned(parent, reuse ? src : src.cloneNode(true), before, skipScan) }
    }
    const applyPatchPair = (taEl, srcEl, mode, reuse = false) => {
      if (!taEl || !srcEl) return
      if (mode === M_REPLACE) taEl.parentNode && (insertScanned(taEl.parentNode, reuse ? srcEl : srcEl.cloneNode(true), taEl), taEl.remove())
      else if (mode === M_INNER) morphChildren(taEl, srcEl, reuse, inNoScan(taEl))
      else morph(taEl, srcEl, reuse)
    }
    const isRelMode = (m) => m === M_APPEND || m === M_PREPEND || m === M_BEFORE || m === M_AFTER
    const isSameOrigin = (u) => {
      if (!/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(u)) return true
      try { return typeof location !== 'undefined' && new URL(u, location.href).origin === location.origin } catch (_) { return false }
    }
    const withVt = (vt, fn) => vt && typeof doc.startViewTransition === 'function' && !win.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? doc.startViewTransition(fn) : fn()
    const applyPatchEls = (args) => withVt(args.vt || (args.useViewTransition || '').toLowerCase() === 'true', () => {
      const mode = (args.mode || M_OUTER).toLowerCase(), ns = args.namespace ? '' + args.namespace : 'html'
      const rawEls = args.html || args[SSE_ELS] || args[SSE_EL] || args.elements || '', userSel = args.selector ? '' + args.selector : ''
      const srcEls = parseSseEls(rawEls, ns)
      try {
        precompile(srcEls)
        if (mode === M_REMOVE || isRelMode(mode)) {
          const m = !userSel && ns === 'html' && rawEls && HTML_ID_RE.exec(rawEls), sel = userSel || (m ? '#' + (m[1] || m[2] || '') : '')
          if (mode === M_REMOVE) {
            if (sel) for (const t of doc.querySelectorAll(sel)) t.remove()
            else for (const src of srcEls) src.id ? byId(src.id)?.remove() : warn('patch-elements remove needs ids without selector')
            return
          }
          if (!sel || !srcEls.length) return
          const tars = doc.querySelectorAll(sel), reuse = tars.length === 1
          for (const t of tars) insertFragRelative(t, srcEls, mode, reuse)
          return
        }
        if (!srcEls.length) return
        if (userSel) {
          const tars = getPatchTars(userSel)
          if (tars.length === 1 && srcEls.length === 1) return applyPatchPair(tars[0], srcEls[0], mode, true)
          for (let i = 0; i < tars.length; i++) applyPatchPair(tars[i], srcEls[i] || srcEls[0], mode)
          return
        }
        for (const src of srcEls) {
          const dmMode = src.getAttribute('data-m-mode'), tSel = src.getAttribute('data-m-target')
          if (dmMode) src.removeAttribute('data-m-mode')
          if (tSel) src.removeAttribute('data-m-target')
          const m2 = dmMode ? dmMode.toLowerCase() : mode
          if (!tSel && m2 !== M_REMOVE && !isRelMode(m2)) {
            const t = src.id && byId(src.id)
            if (t) applyPatchPair(t, src, m2, true); else warn(ERR_NO_ID)
            continue
          }
          const tars = tSel ? getPatchTars(tSel) : src.id ? [byId(src.id)] : NIL
          if (m2 === M_REMOVE) { for (const t of tars) t?.remove(); continue }
          if (isRelMode(m2)) { for (const t of tars) if (t) insertFragRelative(t, [src], m2, tars.length === 1); continue }
          if (tars[0]) applyPatchPair(tars[0], src, m2, true); else warn(ERR_NO_ID)
        }
      } finally { _HTML_PARSE_TEMPLATE.content.replaceChildren() }
    })

    const applyJsonMergePatch = (prev, patch) => {
      if (patch === null) return JSON_MERGE_DELETE
      if (!isPlainObj(patch)) return patch
      const out = isPlainObj(prev) ? cloneOwnProps(prev) : noProto()
      for (const k in patch) if (hasOwn(patch, k)) {
        const next = applyJsonMergePatch(out[k], patch[k])
        if (next === JSON_MERGE_DELETE) delete out[k]
        else out[k] = next
      }
      return out
    }

    const applyPatchSigs = (dKey, args) => {
      const raw = args[SSE_SIS]
      if (!raw) return
      let patchObj = null
      try { patchObj = JSON.parse(raw) } catch (_) { return logErr('Error: patch sigs in', dKey, 'expect JSON but found invalid format') }
      if (!isPlainObj(patchObj)) return
      const onlyIfMissing = (args.onlyIfMissing || '').toLowerCase() === 'true'
      for (const root in patchObj) if (hasOwn(patchObj, root)) {
        if (onlyIfMissing && _dm.has(root)) continue
        const next = applyJsonMergePatch(_dm.get(root), patchObj[root]), it = mkSi(root)
        if (next !== JSON_MERGE_DELETE) setSiAndNotifySubsNDeep(dKey, it, next)
        else if (_dm.has(root)) setSiAndNotifySubsNDeep(dKey, it, undefined), _dm.delete(root), updateDebug()
      }
    }

    const mkSseSt = (hooks) => ['message', null, false, '', 0, hooks, 0]
    const flushSse = (st, dKey) => { // st: [event, args, hasData, rawData, applied count, sseHooks, closed]
      const args = st[1], ev = st[0]
      if (ev === SSE_EVT_CLOSE) st[4]++, st[6] = 1, st[5]?.onClose?.(st[3])
      else if (st[2] && args) {
        if (ev === SSE_EVT_EL || ev === SSE_EVT_ELS) (st[5]?.vt && (args.vt = true), applyPatchEls(args)), st[4]++
        else if (ev === SSE_EVT_SIS) applyPatchSigs(dKey, args), st[4]++
      }
      st[0] = 'message', st[1] = null, st[2] = false, st[3] = ''
    }
    const consumeSseLine = (raw, st, dKey) => {
      const line = raw[raw.length - 1] === '\r' ? raw.slice(0, -1) : raw
      if (!line) return flushSse(st, dKey)
      if (line[0] === SSE_COMMENT) return
      const ci = line.indexOf(':'), field = ci < 0 ? line : line.slice(0, ci)
      let val = ci < 0 ? '' : line.slice(ci + 1)
      if (val[0] === ' ') val = val.slice(1)
      if (field === 'event') st[0] = val || 'message'
      else if (field === 'retry') { if (isDigitsOnly(val)) st[5]?.onRetry?.(+val) }
      else if (field === 'id') { if (!val.includes('\0')) st[5]?.onId?.(val) }
      else if (field === 'data') {
        st[2] = true
        const ev = st[0] // dm-element is raw HTML; dm-signals is raw JSON or legacy `dmSignals {...}` / `onlyIfMissing true` fields
        if (ev === SSE_EVT_CLOSE) { st[3] = st[3] ? st[3] + '\n' + val : val; return }
        if (ev === SSE_EVT_EL || ev === SSE_EVT_SIS && (st[3] || val[0] === '{')) {
          const args = st[1] || (st[1] = noProto())
          args[ev === SSE_EVT_EL ? SSE_EL : SSE_SIS] = st[3] = st[3] ? st[3] + '\n' + val : val
          return
        }
        const si = val.indexOf(' ')
        if (si < 0) return
        const key = val.slice(0, si), value = val.slice(si + 1), args = st[1] || (st[1] = noProto())
        args[key] = args[key] ? args[key] + '\n' + value : value
      }
    }
    const feedSse = (text, st, dKey) => {
      let start = 0, nl
      while ((nl = text.indexOf('\n', start)) >= 0) { consumeSseLine(text.slice(start, nl), st, dKey); start = nl + 1; if (st[6]) return '' }
      return start ? text.slice(start) : text
    }
    const applySse = (raw, dKey = 'dmax-sse', sseHooks) => {
      if (!raw) return 0
      const st = mkSseSt(sseHooks), tail = feedSse('' + raw, st, dKey)
      if (!st[6]) { if (tail) consumeSseLine(tail, st, dKey); flushSse(st, dKey) }
      return st[4]
    }

    // Apply a text/event-stream body event by event as chunks arrive; returns the applied event count.
    const consumeSseStream = async (body, dKey, actStats, sseHooks, host) => {
      if (!body || typeof body.getReader !== 'function') return 0
      const ss = (k, v) => actStats && setSiAndNotifySubsNDeep(dKey, actStats[k], v, host)
      const reader = body.getReader(), decoder = new TextDecoder(), st = mkSseSt(sseHooks)
      let buf = '', opened = false
      try {
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          if (!opened) opened = true, ss(M_SSE_OPEN, true), ss(M_SSE_CLOSE, false)
          buf = feedSse(buf + decoder.decode(value, { stream: true }), st, dKey)
          if (st[6]) { reader.cancel?.().catch?.(noOp); break }
        }
        if (!st[6]) {
          const tail = buf + decoder.decode()
          if (tail) consumeSseLine(tail, st, dKey)
          flushSse(st, dKey)
        }
      } catch (e) {
        ss(M_SSE_OPEN, false)
        throw e // the caller's error path keeps err/code and retries; an abort stays silent there
      }
      ss(M_SSE_OPEN, false), ss(M_SSE_CLOSE, true)
      return st[4]
    }

    const _fetchKeys = new Map()
    const abortFetchKey = (key) => { const stop = _fetchKeys.get(key); if (stop) _fetchKeys.delete(key), stop() }
    const collectSend = (send) => {
      if (!send) return null
      const out = noProto()
      if (send === 'all' || send === true) {
        for (const [k, v] of _dm.entries()) if (k[0] !== SP) out[k] = v
      } else if (isArr(send)) {
        for (const k of send) if (_dm.has(k)) out[k] = _dm.get(k)
      } else if (send instanceof RegExp || Object.prototype.toString.call(send) === '[object RegExp]') {
        for (const [k, v] of _dm.entries()) if (send.test(k)) out[k] = v
      } else if (isPlainObj(send)) {
        for (const k in send) if (hasOwn(send, k)) out[k] = send[k]
      }
      return out
    }
    const dmFetch = (url, opts) => {
      opts = opts || {}
      const method = (opts.method || 'GET').toUpperCase(), isSse = !!opts.sse, openHidden = !!opts.openHidden
      const isGetOrDelete = method === 'GET' || method === 'DELETE', key = opts.key || '', dKey = key ? 'dmFetch:' + key : 'dmFetch'
      const actStats = opts.stat ? mkActStats(mkMod(null, M_STAT, typeof opts.stat === 'string' ? opts.stat : null), opts.host) : null
      const ss = (k, v) => actStats && setSiAndNotifySubsNDeep(dKey, actStats[k], v, opts.host)
      if (key) abortFetchKey(key)
      let activeAbort = null, retryTm = 0, dead = false, gen = 0, retryDelay = +opts.retry || 0, lastEvId = '', closedByServer = false, closeReason = '', visOff = null
      const cleanup = () => { visOff?.(), visOff = null, opts.signal?.removeEventListener?.('abort', stop); if (key && _fetchKeys.get(key) === stop) _fetchKeys.delete(key) }
      const stop = () => { if (dead) return; dead = true, ++gen, clearTimeout(retryTm), activeAbort?.(), activeAbort = null, cleanup(), ss(M_ABORT, null), ss(M_SSE_OPEN, false), ss(M_BUSY, false) }
      if (key) _fetchKeys.set(key, stop)
      if (opts.signal) {
        if (opts.signal.aborted) { stop(); const r = Promise.resolve({ ok: false, status: 0, payload: undefined, aborted: true, timedOut: false, closed: false }); r.abort = stop; return r }
        opts.signal.addEventListener('abort', stop, { once: true })
      }
      const sseHooks = isSse || retryDelay > 0 || opts.vt ? { onRetry: (ms) => { if (isSse || opts.retry > 0) retryDelay = ms }, onId: (id) => { lastEvId = id }, onClose: (r) => { closedByServer = true, closeReason = r || '' }, vt: !!opts.vt } : null
      const schedRetry = () => { if (!dead && retryDelay > 0) retryTm = setTimeout(() => { run().catch(noOp) }, retryDelay * (0.5 + Math.random())) }
      const run = async () => {
        if (dead || (isSse && !openHidden && typeof doc !== 'undefined' && doc.hidden)) return { ok: false, status: 0, payload: undefined, aborted: false, timedOut: false, closed: false }
        closedByServer = false, closeReason = ''
        const my = ++gen; clearTimeout(retryTm); activeAbort?.()
        const ac = typeof AbortController !== 'undefined' ? new AbortController() : null
        let toTm = 0, timedOut = false
        if (ac && opts.timeout > 0) toTm = setTimeout(() => { timedOut = true; ac.abort() }, opts.timeout)
        activeAbort = ac ? () => { clearTimeout(toTm); ac.abort() } : null
        const stale = () => dead || my !== gen
        ss(M_BUSY, true), ss(M_COMPLETE, false), ss(M_ERR, null), ss(M_CODE, null), ss(M_ABORT, stop)
        try {
          const data = collectSend(opts.send)
          let finalUrl = typeof url === 'function' ? url(DM) : '' + url, body = null
          const hs = noProto()
          if (opts.headers) for (const hk in opts.headers) if (hasOwn(opts.headers, hk) && opts.headers[hk] != null) hs[hk] = '' + opts.headers[hk]
          if (isSse && !hasHdr(hs, 'accept')) assign(hs, ACT_HS_SSE)
          if (isSameOrigin(finalUrl) && !hasHdr(hs, H_DM_REQUEST)) hs[H_DM_REQUEST] = '1'
          if (isSse && lastEvId) hs['Last-Event-ID'] = lastEvId
          if (data) {
            if (isGetOrDelete) finalUrl = appendQuery(finalUrl, data)
            else { if (!hasHdr(hs, H_CONTENT_TYPE)) hs[H_CONTENT_TYPE] = 'application/json'; body = JSON.stringify(data) }
          } else if (opts.body != null && !isGetOrDelete) body = opts.body
          const init = { method, headers: hs }; if (body != null) init.body = body; if (ac) init.signal = ac.signal
          const res = await win.fetch(finalUrl, init)
          if (isSse) clearTimeout(toTm)
          if (stale()) { clearTimeout(toTm); return { ok: false, status: res.status || 0, payload: undefined, aborted: true, timedOut, closed: false } }
          if (res.ok === false) throw assign(new Error('HTTP ' + res.status), { status: res.status })
          const ct = res.headers?.get('content-type') || '', isSseCt = ct.includes('text/event-stream')
          let payload
          if (isSseCt) payload = await readSseRes(res, dKey, actStats, sseHooks, opts.host, isSse, ss)
          else if (ct.includes('text/html')) {
            payload = await res.text()
            if (!stale()) applyPatchEls({ [SSE_ELS]: payload, mode: opts.mode || M_OUTER, selector: opts.selector || '', vt: !!opts.vt })
          } else payload = isJsonContentType(ct) ? await res.json() : await res.text()
          clearTimeout(toTm)
          if (stale()) return { ok: false, status: res.status || 0, payload, aborted: true, timedOut, closed: closedByServer }
          activeAbort = null
          ss(M_BUSY, false), ss(M_COMPLETE, true), ss(M_ERR, closedByServer ? (closeReason || null) : null), ss(M_CODE, Number.isFinite(res.status) ? res.status : null), ss(M_ABORT, null)
          if (isSse && retryDelay > 0 && isSseCt && !closedByServer && !(ac && ac.signal.aborted)) schedRetry()
          else if (closedByServer || !isSse || retryDelay <= 0 || !isSseCt) cleanup()
          return { ok: true, status: res.status || 200, payload, aborted: false, timedOut: false, closed: closedByServer }
        } catch (err) {
          clearTimeout(toTm)
          if (stale() || err?.name === 'AbortError') {
            if (!stale()) activeAbort = null, ss(M_ABORT, null), ss(M_SSE_OPEN, false), ss(M_BUSY, false), ss(M_COMPLETE, true)
            if (timedOut) cleanup()
            return { ok: false, status: 0, payload: undefined, aborted: true, timedOut, closed: false }
          }
          activeAbort = null
          const st = err?.status
          ss(M_ABORT, null), ss(M_SSE_OPEN, false), ss(M_BUSY, false), ss(M_COMPLETE, true), ss(M_ERR, err?.message || '' + err), ss(M_CODE, Number.isFinite(st) ? st : null)
          if (retryDelay > 0 && isRetryableHttp(st)) { schedRetry(); return { ok: false, status: st || 0, payload: undefined, aborted: false, timedOut: false, closed: false, error: err } }
          cleanup()
          throw err
        }
      }
      if (isSse && !openHidden) visOff = bindSseVis(() => { if (!dead && !closedByServer) doc.hidden ? (clearTimeout(retryTm), ++gen, activeAbort?.(), activeAbort = null, ss(M_SSE_OPEN, false), ss(M_BUSY, false)) : !activeAbort && run().catch(noOp) })
      const p = run()
      p.abort = stop
      return p
    }
    dmFetch.abort = abortFetchKey

    assign(globalThis, { dm: DM, dmJsos, wireNode, dmScan, dmSet, dmSub, dmSel, dmSelAll, dmEl, dmGetHost, dmSetHost, dmAct: dmActApi, dmFetch, dmWc, applyDmaxPatchElements: applyPatchEls, applyDmaxPatchSigs: applyPatchSigs, applyDmaxSse: applySse, consumeDmaxSseStream: consumeSseStream })

    // Detach listeners and signal subscriptions for a removed subtree.
    const cleanupBoundSubsDeep = (rootNode) => {
      if (!rootNode || (rootNode.nodeType !== ELEMENT_NODE && rootNode.nodeType !== 11)) return
      const stack = [rootNode]
      while (stack.length) {
        const node = stack.pop()
        const boundSubs = _cleanupBoundSubs.get(node)
        if (boundSubs) {
          for (const sub of boundSubs) removeSubOrClearId(sub)
          _cleanupBoundSubs.delete(node)
        }
        _wired.delete(node)
        const sr = node.shadowRoot || _wcRoots.get(node)
        if (sr && sr !== node) stack.push(sr)
        const children = node.children || NIL
        for (let i = 0; i < children.length; ++i) stack.push(children[i])
      }
    }
    const observer = new MutationObserver(records => {
      for (const rec of records)
        for (const node of rec.removedNodes) // moved (still in the tree) keeps bindings
          if (node.getRootNode() !== rec.target.getRootNode()) cleanupBoundSubsDeep(node)
    })
    const observedCleanupRoots = new WeakSet()
    observeCleanupRoot = (root) => {
      if (!root || observedCleanupRoots.has(root) || (root.nodeType !== ELEMENT_NODE && root.nodeType !== 11)) return
      observedCleanupRoots.add(root)
      observer.observe(root.nodeType === ELEMENT_NODE ? root : root === doc ? doc.body : root, { childList: true, subtree: true })
    }
    const dmInit = () => doc.body && (globalThis.dmNoAutoScan || dmScan(), observeCleanupRoot(doc.body))
    doc.readyState === 'loading' ? addEventListener('load', dmInit, { once: true }) : dmInit()
