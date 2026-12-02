// @js-check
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
    const ACT_HS_EMPTY = Object.freeze(noProto())
    const ACT_HS_JSON = Object.freeze({ [H_CONTENT_TYPE]: 'application/json', [H_ACCEPT]: 'application/json' })
    const ACT_HS_HTML = Object.freeze({ [H_ACCEPT]: 'text/html' })
    const ACT_HS_FORM = Object.freeze({ [H_CONTENT_TYPE]: 'application/x-www-form-urlencoded' })
    const ACT_HS_TEXT = Object.freeze({ [H_CONTENT_TYPE]: 'text/plain;charset=UTF-8' })
    const ACT_HS_NO_CACHE = Object.freeze({ [H_CACHE_CONTROL]: 'no-cache', [H_PRAGMA]: 'no-cache' })
    const ACT_HS_SSE = Object.freeze({ [H_ACCEPT]: 'text/event-stream', [H_CACHE_CONTROL]: 'no-cache', [H_PRAGMA]: 'no-cache' })
    const SP_WIN = 'window', SP_DOC = 'document', SP_HISTORY = 'history', SP_FORM = 'form', SP_INTERVAL = 'interval', SP_TIMEOUT = 'timeout', SP_VIEWED = 'viewed', SP_INIT = 'init', SP_MEDIA = 'media'
    const SPS = [SP_WIN, SP_DOC, SP_HISTORY, SP_FORM, SP_INTERVAL, SP_TIMEOUT, SP_VIEWED, SP_INIT, SP_MEDIA]
    const SP_WIN_EV = 'resize', SP_DOC_EV = 'visibilitychange', SP_INTERVAL_MS = 500, SP_TIMEOUT_MS = 500
    const SP_TA_WIN = 1, SP_TA_DOC = 2, SP_TA_FORM = 3
    const SP_DEFS = Object.assign(noProto(), {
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
    const ACT_METHODS = Object.freeze({ get: 'GET', post: 'POST', put: 'PUT', patch: 'PATCH', delete: 'DELETE' }), DM_KEY = 'data-m-'
    const DM_NO = DM_KEY + 'no', DM_NO_SCAN = DM_NO + '^scan', DM_NO_MORPH = DM_NO + '^morph'
    const E_RW_REQ = `dmEx ${MOD}${M_RW} requires an element/property trigger in:`
    const E_RW_EL = `dmEx ${MOD}${M_RW} source element is not found in trigger:`
    const E_RW_EV = `dmEx ${MOD}${M_RW} event is not found in trigger:`
    const E_TRIG_EL = 'Element is not found in trigger:', E_TRIG_EV = 'Event is not found in trigger:', E_FORM_EL = 'Form element is not found for trigger:'
    const IT_STATES = new WeakMap(), IT_ATTRS = new WeakMap()
    const isSp = (n) => { if (n.startsWith(SP)) for (const s of SPS) if (n.startsWith(s, 1)) return true; return false }
    const mkIt = (kind, not, root, path, mods = NIL) => ({ kind, not, root, path, mods, sp: kind === SP ? SP_DEFS[root] || null : null, isSi: kind === SI, isEv: kind === EP, isSp: kind === SP, isImmediate: null })
    const mkMod = (not, root, path) => ({ not, root, path, isImmediate: root === M_IMMEDIATE ? true : root === M_NOT_IMMEDIATE ? false : null })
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
      let not = p == 0 ? null : p % 2 != 0
      const d = indexFirst(name, NAME_DELIMS, p)
      let root = d < 0 ? (p == 0 ? name : name.slice(p)) : name.slice(p, d)
      if (root) root = toName(root, 1)
      if (root === M_CONST || root === M_PERSIST) return mkMod(not, root, d < 0 || d + 1 >= l ? '' : name.slice(d + 1))
      if (root === 'pr') return logErr('legacy ^pr removed, use ^ / ^ev / ^el / ^si:', name, dKey), null
      if (root === M_ATTRS) {
        if (d < 0 || d + 1 >= l) return mkMod(not, root, { r: '', v: '' })
        const rest = name.slice(d + 1)
        if (rest[0] !== ID) return mkMod(not, root, { r: '', v: rest })
        const d2 = rest.indexOf(DOT, 1), r = rest.slice(1, d2 < 0 ? rest.length : d2)
        if (!r) return logErr('empty attrs mod:', name, dKey), null
        return mkMod(not, root, { r, v: d2 < 0 ? '' : rest.slice(d2 + 1) })
      }
      if (root === M_SEL || root === M_SEL_ALL) return mkMod(not, root, d < 0 || d + 1 >= l ? '' : name.slice(d + 1))
      return mkMod(not, root, d < 0 || d + 1 >= l ? null : name.indexOf(DOT, p = d + 1) < 0 ? toName(name.slice(p), 1) : parseRef(dKey, name, p))
    }
    const parse = (dKey, p) => { p ??= 'data-'.length
      const n = dKey.length, items = noProto(); items[MOD] = items[TARG] = items[TRIG] = items[ADD] = NIL
      while (p >= 0 && p < n) {
        if ((p = indexFirst(dKey, ALL, p)) < 0) { p = n; break }
        const t=dKey[p];let item = null
        if (++p < n) {
          const end = indexFirst(dKey, ALL, p)
          const name = dKey.slice(p, p = end < 0 ? n : end)
          if (name) item = t == MOD ? parseMod(dKey, name) : parseRef(dKey, name)
        }
        if (!item) continue
        if (t == MOD) {
          const ts = items[MOD]
          if (ts === NIL) items[MOD] = [item]
          else ts.push(item)
          if (item.isImmediate !== null) items[MOD].isImmediate = item.isImmediate
          continue
        }
        let localMods = null
        while (p < n && dKey[p] == MOD) {
          const end = indexFirst(dKey, ALL, ++p)
          const name = dKey.slice(p, p = end < 0 ? n : end)
          const mod = parseMod(dKey, name)
          if (!mod) continue
          if (localMods) localMods.push(mod)
          else localMods = [mod]
          if (mod.isImmediate !== null) localMods.isImmediate = mod.isImmediate
        }
        const globalMods = items[MOD], ts = items[t]
        item.mods = localMods ? globalMods.length ? localMods.concat(globalMods) : localMods : globalMods
        item.isImmediate = localMods?.isImmediate ?? globalMods.isImmediate ?? null
        if (ts === NIL) items[t] = [item]
        else ts.push(item)
      }
      if (p < n) warn('unparsed tail:', dKey.slice(p), dKey)
      return [items, p]
    }

    const _parseCache = new Map()
    const parseCached = (dKey) => { let r = _parseCache.get(dKey); if (!r) _parseCache.set(dKey, r = parse(dKey)[0]); return r }

    const RETURN_THEN = [' ', '(', '{', ';', '[', '"', '\'', '\n', '\r', '\t']

    const FN_ARGS = ['dm', 'el', 'trig', 'val', 'detail']

    // <html data-nonce="..">: compile through a nonce'd <script>, so a CSP without 'unsafe-eval' still runs expressions
    const NONCE = document.documentElement.dataset.nonce
    const mkFn = (args, body) => {
      if (!NONCE) return Function(...args, body)
      const s = document.createElement('script')
      s.setAttribute('nonce', NONCE), s.text = `document.currentScript.f=function(${args}){${body}}`
      document.head.appendChild(s).remove()
      if (!s.f) throw new SyntaxError('not compiled (syntax error or CSP nonce mismatch)')
      return s.f
    }
    const _compiledFnCache = new Map()
    // bounded: morph rebinds changed values, so server-made expressions (ids, times) would grow it for the page's life
    const cacheFn = (key, fn) => { if (_compiledFnCache.set(key, fn).size > 1024) _compiledFnCache.delete(_compiledFnCache.keys().next().value) }
    const fnBody = (val, dKey) => {
      const returnPos = val.indexOf('return')
      const body = returnPos >= 0 && (returnPos + 6 >= val.length || indexFirst(val, RETURN_THEN, returnPos + 6) == returnPos + 6) ? val : `return(${val})`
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
      const s = document.createElement('script')
      s.setAttribute('nonce', NONCE), s.text = `document.currentScript.f=[${bodies.join(',')}]`
      document.head.appendChild(s).remove()
      if (s.f) { let i = 0; for (const k of keys) cacheFn(k, s.f[i++]) }
    }

    const _dm = new Map()
    const _wcSubs = new WeakMap()
    const isWcRoot = (root) => root === WC_HOST_ROOT
    // Walk up the DOM (including shadow host) to find the nearest ancestor
    // whose _wc has been initialized. Falls back to lazily creating one
    // on the binding's element when no scope owner is found.
    const resolveWcHost = (el) => {
      for (let c = el; c; c = c.parentNode || c.host) if (c._wc && typeof c._wc === 'object') return c
      return el || null
    }
    // Collect the host's _wc subscriptions: its own registry plus any unbound descendants registered before
    // the host got its _wc, skipping nested data-m-si:_wc scopes (WC_SCOPES). O(1) when all hosts are scoped.
    const WC_SCOPES = new WeakSet(), _wcLoose = new Set()
    const isDescOf = (el, anc) => { for (let c = el; c; c = c.parentNode || c.host) if (c === anc) return true; return false }
    const getWcSubsFor = (host) => {
      const out = (_wcSubs.get(host) || NIL).slice()
      if (_wcLoose.size) for (const sub of _wcLoose) {
        if (sub.wcHost === host || !isDescOf(sub.el, host)) continue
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
    const initWcStore = (host, path, val) => {
      WC_SCOPES.add(host)
      if (!path || !path.length) { host._wc = val && typeof val === 'object' ? val : noProto(); return }
      if (!host._wc || typeof host._wc !== 'object') host._wc = noProto()
      let parent = host._wc
      for (let i = 0; i < path.length - 1; ++i) parent = parent[path[i]] && typeof parent[path[i]] === 'object' ? parent[path[i]] : (parent[path[i]] = noProto())
      parent[path.at(-1)] = val
    }

    const coerceLike = (raw, sample) => typeof sample === 'number' ? (+raw === +raw ? +raw : sample) : typeof sample === 'boolean' ? raw !== 'false' && raw !== '0' && raw !== '' : raw
    const bindSiSync = (el, dKey, roots, persistMod, useSession, useQuery) => {
      if (!roots.length) return
      const elSubs = el ? upsert(_cleanupBoundSubs, el) : null
      const watchRoots = (fn) => { for (const r of roots) { const sub = { el, trig: mkIt(SI, null, r, null), fn, siChangeM: SI_CHANGED_ANY, ev: null, clearId: null }; upsert(_subs, r).push(sub), elSubs?.push(sub) } }
      if (persistMod || useSession) {
        let st = null
        try { st = useSession ? sessionStorage : localStorage } catch (_) {}
        const sk = persistMod?.path || 'dmax'
        if (st) {
          try {
            const saved = JSON.parse(st.getItem(sk) || 'null')
            if (isPlainObj(saved)) for (const r of roots) if (hasOwn(saved, r)) setSiAndNotifySubsNDeep(dKey, mkIt(SI, null, r, null), saved[r], el)
          } catch (_) {}
          watchRoots(() => {
            try {
              const cur = JSON.parse(st.getItem(sk) || '{}'), out = isPlainObj(cur) ? cur : {}
              for (const r of roots) out[r] = _dm.get(r)
              st.setItem(sk, JSON.stringify(out))
            } catch (_) {}
          })
        }
      }
      if (useQuery && typeof location !== 'undefined') {
        const samples = noProto()
        for (const r of roots) samples[r] = _dm.get(r)
        let inPop = 0
        const readQ = () => {
          const qs = new URLSearchParams(location.search)
          for (const r of roots) {
            const k = qs.has(r) ? r : qs.has(toName(r, 0)) ? toName(r, 0) : null
            if (k) setSiAndNotifySubsNDeep(dKey, mkIt(SI, null, r, null), coerceLike(qs.get(k), samples[r]), el)
          }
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
        window.addEventListener('popstate', onPop), elSubs?.push({ off: () => window.removeEventListener('popstate', onPop) })
      }
    }
    const dmSi = (el, dKey, dVal) => {
      const it = parseCached(dKey), tars = it[TARG]
      let persistMod = null, useSession = false, useQuery = false, badMod = false
      for (const m of it[MOD]) m.root === M_PERSIST ? (persistMod = m) : m.root === M_SESSION ? (useSession = true) : m.root === M_QUERY ? (useQuery = true) : (badMod = true)
      if (badMod || it[TRIG].length || it[ADD].length) warn('targets only:', dKey)
      const fn = compileFn(dVal, dKey)
      if (!fn) return
      const val = dVal ? fn(DM, el, null) : null, roots = []
      if (!tars.length) {
        if (!(val && typeof val === 'object')) return logErr('object value expected:', dKey, dVal)
        for (const t in val) { const r = toName(t, 1); setSiAndNotifySubsNDeep(dKey, mkIt(SI, null, r, null), val[t], el); roots.push(r) }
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
    const getElById = (id, dKey) => {
      const el = document.getElementById(id)
      if (!el) logErr(`no #${id}:`, dKey)
      return el
    }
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
      if (depth >= VAL_CHANGE_DEPTH_MAX) { console.warn('[dmax] Warning: too deep to compare for signal value change, consider it changed, stopped at:', VAL_CHANGE_DEPTH_MAX); return true }
      const b = before, a = after
      if (Array.isArray(b)) { // means b is also an array
        if (!Array.isArray(a) || b.length != a.length) return true
        for (let i = 0; i < b.length; ++i) if (valChangedDeep(b[i], a[i], depth + 1)) return true
      } else if (b && typeof b === 'object') {
        if (!a || typeof a !== 'object') return true
        for (const k in b) {
          if (!(k in a)) return true
          if (valChangedDeep(b[k], a[k], depth + 1)) return true
        }
        for (const k in a) if (!(k in b)) return true
      } else if (a !== b) return true
      return false
    }

    const setPr = (el, dKey, tar, val) => {
      if (!(tar.isEv || tar.isSp)) return null
      let obj = tar.isSp ? tar.root === SP_WIN ? window : tar.root === SP_DOC ? document : tar.root === SP_HISTORY ? window.history : null : tar.root ? getElById(tar.root, dKey) : el
      const path = tar.path; let prop = !path ? getDefaultPr(obj) : null
      if (path && path.length) (obj = getPrVal(obj, path, path.length - 1), prop = path.at(-1))
      if (!obj || !prop) return logErr('Error setting non existing property for:', tar, 'in', dKey)
      try {
        if (typeof obj[prop] === 'function') return Array.isArray(val) ? obj[prop](...val) : obj[prop](val)
        if (prop === 'style' && isPlainObj(val) && obj[prop]) for (const k in val) {
          const st = obj[prop], v = val[k], cssVar = k[0] === '-' ? k : '--' + toName(k, 0)
          if (k in st) { if (valChangedDeep(st[k], v)) st[k] = v }
          else if (st.getPropertyValue(cssVar) !== '' + v) st.setProperty(cssVar, v)
        } else if (obj && typeof obj.setProperty === 'function' && !(prop in obj)) {
          const cssVar = prop[0] === '-' ? prop : '--' + toName(prop, 0)
          if (obj.getPropertyValue(cssVar) !== '' + val) obj.setProperty(cssVar, val)
        } else if (valChangedDeep(obj[prop], val)) obj[prop] = val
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
    // shortcut: an element hidden only by a stylesheet is not forced visible; use data-m-cl for that
    const applyDisplayValue = (taEl, inline, val) => {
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
      if (Array.isArray(b)) {
        if (Array.isArray(a)) {
          const al = a.length, bl = b.length
          return al == bl ? null : al > bl ? { addedRange: [bl, al - bl] } : { removedRange: [al, bl - al] }
        }
        return { added: Object.keys(a), removedRange: [0, b.length] }
      }
      if (Array.isArray(a)) return { removed: Object.keys(b), addedRange: [0, a.length] }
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
    const modPath = (x) => x == null ? NIL : x.kind ? x.root ? x.path?.length ? [x.root, ...x.path] : [x.root] : x.path || NIL : Array.isArray(x) ? x : typeof x == 'string' ? [x] : [x]
    const compileMods = (tr, mods) => {
      const isTimer = tr.sp?.ms != null
      let f = 0, d = 0, t = 0, p = null, c = SI_CHANGED_ANY, j = null
      const rm = []
      for (const m of mods) {
        const r = m.root
        if (r === M_WITH_SHAPE) c = SI_CHANGED_WITH_SHAPE
        else if (r === M_SHAPE_ONLY) c = SI_CHANGED_SHAPE_ONLY
        else if (r === M_EL) {
          const x = m.path
          rm.push({ s: MV_EL, r: x?.root || '', v: x?.path || NIL })
        } else if (r === M_ATTRS) rm.push({ s: MV_ATTRS, r: m.path?.r || '', v: m.path?.v || '' })
        else if (r === M_SEL) rm.push({ s: MV_SEL, v: m.path || '' })
        else if (r === M_SEL_ALL) rm.push({ s: MV_SEL_ALL, v: m.path || '' })
        else if (r === M_SI) rm.push({ s: MV_SI, v: modPath(m.path) })
        else if (r === M_EV) rm.push({ s: MV_EV, v: modPath(m.path) })
        else if (r === M_UNIV) rm.push({ s: MV_UNIV, v: modPath(m.path) })
        else if (r === M_CONST) { const raw = m.path == null ? '' : (typeof m.path === 'string' ? m.path : String(m.path)); let val; if (raw === '') val = ''; else if (raw === 'true') val = true; else if (raw === 'false') val = false; else if (raw === 'null') val = null; else if (raw === 'undefined') val = undefined; else if (/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(raw)) val = +raw; else val = String(raw); rm.push({ s: MV_CONST, v: val }) }
        else if (r === M_NULL) rm.push({ s: MV_CONST, v: null })
        else if (r === M_TRUE) rm.push({ s: MV_CONST, v: true })
        else if (r === M_FALSE) rm.push({ s: MV_CONST, v: false })
        else if (r === M_UNDEFINED) rm.push({ s: MV_CONST, v: undefined })
        else if (r === M_ONCE) f |= MF_ONCE
        else if (r === M_ALWAYS) f |= MF_ALWAYS
        else if (r === M_PREVENT) f |= MF_PREVENT
        else if (r === M_NUM) f |= MF_NUM
        else if (r === M_STR) f |= MF_STR
        else if (r === M_BOOL) f |= MF_BOOL
        else if (r === M_RAF) f |= MF_RAF
        else if (r === M_JSOS) j = m.path ?? 2
        else if (r === M_RW) f |= MF_RW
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
      const elRm = mod.rm.find(r => r.s === MV_EL && r.r)
      const readEl = elRm ? (getElById(elRm.r, dKey) || taEl) : taEl
      const valRm = mod.rm.find(r => r.s === MV_UNIV && r.v.length)
      const attrsRm = mod.rm.find(r => r.s === MV_ATTRS)
      const selRm = mod.rm.find(r => r.s === MV_SEL || r.s === MV_SEL_ALL)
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

    const PERMIT_MODS = Object.assign(noProto(), { [M_AND]: 1, [M_EQ]: 1, [M_NE]: 1, [M_LT]: 1, [M_GT]: 1, [M_LE]: 1, [M_GE]: 1 })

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
      return typeof p === 'string' ? mkIt(SI, null, p || fallbackRoot, null) : p?.isSi ? p : mkIt(SI, null, fallbackRoot, null)
    }
    const STAT_KEYS = [M_BUSY, M_COMPLETE, M_SSE_OPEN, M_SSE_CLOSE, M_ERR, M_CODE, M_ABORT]
    const defStatSi = (stat) => {
      if (!stat) return null
      let cur = _dm.get(stat.root)
      if (!cur || typeof cur !== 'object') _dm.set(stat.root, cur = noProto())
      let parent = cur
      for (const seg of stat.path || NIL) parent = parent[seg] && typeof parent[seg] === 'object' ? parent[seg] : (parent[seg] = noProto())
      for (let i = 0; i < STAT_KEYS.length; ++i) if (!hasOwn(parent, STAT_KEYS[i])) parent[STAT_KEYS[i]] = i < 4 ? false : null
      return stat
    }
    const mkActStats = (mod) => {
      const stat = defStatSi(mkOrStatSi(mod, M_STAT))
      if (!stat) return null
      const { root, path } = stat, out = noProto()
      for (const k of STAT_KEYS) out[k] = { root, path: path ? path.concat(k) : [k] }
      return out
    }

    const isJsonContentType = (ct) => /application\/json|\+json(?:[;\s]|$)/i.test(ct || '')
    const isPlainObj = (val) => !!val && typeof val === 'object' && !Array.isArray(val)
    const hasOwn = Object.hasOwn || ((obj, key) => Object.prototype.hasOwnProperty.call(obj, key))
    const cloneOwnProps = (obj) => Object.assign(noProto(), obj)
    const mergeActHs = (base, extra) => !base || base === ACT_HS_EMPTY ? extra || ACT_HS_EMPTY : !extra || extra === ACT_HS_EMPTY ? base : Object.freeze(Object.assign(noProto(), base, extra))

    const buildActBaseHs = (isJson, isText, isHtml, isForm, isSse, noCache) => {
      let hs = isJson ? ACT_HS_JSON : isForm ? ACT_HS_FORM : isText ? ACT_HS_TEXT : ACT_HS_EMPTY
      if (isHtml) hs = mergeActHs(hs, ACT_HS_HTML)
      return isSse ? mergeActHs(hs, ACT_HS_SSE) : noCache ? mergeActHs(hs, ACT_HS_NO_CACHE) : hs
    }

    const isDigitsOnly = (s) => typeof s == 'string' && RE_DIGITS.test(s)
    const buildItRefBase = (siRoot, siPath) => siPath ? siRoot + '.' + siPath.join('.') : siRoot
    const buildItExprBase = (siRoot, siPath) => { let out = 'dm.' + siRoot; if (siPath) for (const p of siPath) out += isDigitsOnly(p) ? '[' + p + ']' : '.' + p; return out }
    const buildItItemRef = (siRoot, siPath, idx) => buildItRefBase(siRoot, siPath) + '.' + idx
    const buildItItemExpr = (siRoot, siPath, idx) => buildItExprBase(siRoot, siPath) + '[' + idx + ']'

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
    const warn = (...a) => console.warn('[dmax]', ...a), logErr = (...a) => console.error('[dmax]', ...a)
    const wireItClone = (node) => {
      const stack = [node]
      while (stack.length) {
        const el = stack.pop()
        if (!el || noScan(el)) continue
        const itAttrs = IT_ATTRS.get(el)
        if (itAttrs && itAttrs.length) {
          for (let i = 0; i < itAttrs.length; ++i) globalThis.wireNode(el, itAttrs[i][0], itAttrs[i][1])
        } else if (el.attributes) {
          const attrs = el.attributes
          for (let i = 0; i < attrs.length; ++i) {
            const attr = attrs[i]
            globalThis.wireNode(el, attr.name, attr.value)
          }
        }
        const children = el.children
        for (let i = children.length - 1; i >= 0; --i) stack.push(children[i])
      }
    }
    const expected = (v, ...msg) => v || (warn(...msg), null)

    const renderItState = (el, tr, itState, tplFirst, itemRefBase, itemExprBase) => {
      const val = getSiValOrIt(tr)
      if (!expected(Array.isArray(val), 'dmIt expected array value from:', tr, 'on:', el)) return
      const newLen = val.length, oldLen = itState.count || 0
      if (newLen < oldLen) {
        for (let i = 0; i < oldLen - newLen; i++) {
            const node = itState.nodes.pop()
          if (node && node.parentNode) node.parentNode.removeChild(node)
        }
        itState.count = newLen
      }
      if (newLen > oldLen) {
        const count = newLen - oldLen, dst = count === 1 ? el : document.createDocumentFragment()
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
      if (Array.isArray(prev) && Array.isArray(next)) return prev.concat(next)
      if (!isPlainObj(prev) || !isPlainObj(next)) return next
      const out = cloneOwnProps(prev)
      for (const k in next) if (hasOwn(next, k)) out[k] = hasOwn(out, k) ? mergeActVals(out[k], next[k]) : next[k]
      return out
    }

    const combineActResult = (prev, next, mode) => {
      if (mode === M_MERGE) return mergeActVals(prev, next)
      if (mode === M_INC || mode === M_DEC) return (+prev || 0) + (mode === M_INC ? 1 : -1)
      if (mode === M_APPEND || mode === M_PREPEND) {
        if (Array.isArray(prev) && Array.isArray(next)) return mode === M_APPEND ? prev.concat(next) : next.concat(prev)
        if (typeof prev === 'string' || typeof next === 'string') return mode === M_APPEND ? '' + (prev ?? '') + (next ?? '') : '' + (next ?? '') + (prev ?? '')
      }
      return next
    }
    const getWriteMode = (mods) => { for (const m of mods || NIL) if (m.root === M_REPLACE || m.root === M_MERGE || m.root === M_APPEND || m.root === M_PREPEND || m.root === M_INC || m.root === M_DEC) return m.root; return M_REPLACE }

    const patchMatchingSis = (dKey, payload, resultMode) => {
      if (!isPlainObj(payload)) return
      for (const key in payload) if (hasOwn(payload, key)) {
        const root = toName(key, 1)
        if (!_dm.has(root)) continue
        setSiAndNotifySubsNDeep(dKey, mkIt(SI, null, root, null), combineActResult(_dm.get(root), payload[key], resultMode))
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
      const subs = isWcRoot(sub.trig.root) ? (sub.wcHost && _wcSubs.get(sub.wcHost)) : _subs.get(sub.trig.root)
      if (subs) for (let i = 0; i < subs.length; ++i) if (subs[i] === sub) { subs.splice(i, 1); return }
    }
    const clearSubId = (sub) => {
      const sp = sub.trig.sp
      if (sp?.io) sub.clearId.disconnect()
      else if (sp?.repeat) clearInterval(sub.clearId)
      else clearTimeout(sub.clearId)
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
    const PASSIVE_LISTENER_OPTS = Object.freeze({ passive: true })
    const ELEMENT_NODE = 1
    const invokeSub = (fn, detail, trVal, el, tr, host) => fn(DM, el, tr, tr.isSi ? getSiVal(tr, host || el) : trVal, detail)
    const invokeBoundSub = (sub, detail = null, host) => sub.fn(DM, sub.el, sub.trig, sub.trig?.isSi ? getSiVal(sub.trig, host || sub.el) : null, detail)
    const onIntervalSub = (sub) => { try { invokeSub(sub.fn, { tick: sub.tick++, ms: sub.ms, type: SP_INTERVAL }, sub.ms, sub.el, sub.trig) } catch (e) { logErr(`Error: interval handler (${sub.ms}ms) failed:`, e?.message ?? e) } }
    const onTimeoutSub = (sub) => { try { invokeSub(sub.fn, { tick: 0, ms: sub.ms, type: SP_TIMEOUT }, sub.ms, sub.el, sub.trig) } catch (e) { logErr(`timeout ${sub.ms}ms:`, e?.message ?? e) } }
    const getAttrs = (el, pre = '') => { const out = []; for (const a of el?.attributes || NIL) if (a.name.indexOf(pre) === 0) out.push({ name: a.name, value: a.value }); return out }
    const getQueryRoot = (el) => { let r = el?.getRootNode?.(); if (!r || r === el) r = el?.ownerDocument || document; return r && typeof r.querySelectorAll === 'function' ? r : document }
    const escIdSel = (id, s = String(id || '')) => !s ? '' : typeof CSS !== 'undefined' && CSS?.escape ? CSS.escape(s) : s.replace(/["\\]/g, '\\$&')
    const dmSel = (sel, root = document) => root.querySelector(sel || '')
    const dmSelAll = (sel, root = document) => Array.from(root.querySelectorAll(sel || ''))
    const dmEl = (id, root = document) => {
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
        else if (rm.s === MV_ATTRS) val = Array.isArray(val) ? val.map(e => getAttrs(e, rm.v)) : getAttrs(val, rm.v)
        else if (rm.s === MV_UNIV && rm.v.length) { const first = getElPrVal(val, [rm.v[0]]); val = rm.v.length > 1 ? getPrVal(first, rm.v, rm.v.length - 1, 1) : first }
      }
      return val
    }
    const getReadVal = (readEl, mod, readPath) => mod.rm.length ? runRm(readEl, readEl, mod, null) : getElPrVal(readEl, readPath)
    const getTrVal = (detail, readEl, mod, readPath) => mod.rm.length ? runRm(readEl, readEl, mod, detail) : getElPrVal(readEl, readPath)
    const addSpSub = (el, tr, sp, mod, fn, elSubs, evName) => {
      if (sp.ms != null) {
        const ms = +evName || sp.ms
        const sub = { el, trig: tr, fn: null, siChangeM: null, ev: null, clearId: null, ms, tick: 0 }
        sub.fn = applyTrMs(fn, tr, mod, sub, el)
        if (sp.repeat) sub.clearId = setInterval(onIntervalSub, ms, sub)
        else sub.clearId = setTimeout(onTimeoutSub, ms, sub)
        elSubs.push(sub)
        return sub.fn
      }
      if (sp.io) {
        if (typeof IntersectionObserver === 'undefined') { warn('IntersectionObserver missing, skip _viewed:', el); return null }
        const sub = { el, trig: tr, fn: null, siChangeM: null, ev: null, clearId: null }
        sub.fn = applyTrMs(fn, tr, mod, sub, el)
        const observer = new IntersectionObserver((entries) => {
          for (const entry of entries) if (entry.isIntersecting)
            try { invokeSub(sub.fn, { ratio: entry.intersectionRatio, type: SP_VIEWED }, entry.intersectionRatio, el, tr) }
            catch (e) { logErr('viewed handler:', e?.message ?? e) }
        })
        observer.observe(el)
        sub.clearId = observer
        elSubs.push(sub)
        return sub.fn
      }
      if (sp.mq) {
        if (typeof window.matchMedia !== 'function' || !tr.path?.length) return null
        const q = `(${toName(tr.path[0], 0)}${tr.path.length > 1 ? ':' + tr.path.slice(1).map((p) => toName(p, 0)).join(' ') : ''})`
        const mql = window.matchMedia(q)
        const sub = { el, trig: tr, fn: null, siChangeM: null, ev: null, clearId: null }
        const modded = applyTrMs(fn, tr, mod, sub, el)
        sub.fn = (e) => invokeSub(modded, e, mql.matches, el, tr)
        mql.addEventListener('change', sub.fn)
        sub.off = () => mql.removeEventListener('change', sub.fn)
        elSubs.push(sub)
        if (tr.isImmediate != false) sub.fn({ matches: mql.matches, media: q, type: SP_MEDIA })
        return modded
      }
      if (sp.init) return applyTrMs(fn, tr, mod, null, el)
      const taEl = sp.ta === SP_TA_WIN ? window : sp.ta === SP_TA_DOC ? document : sp.ta === SP_TA_FORM ? (el && el.closest ? el.closest('form') : null) : null
      const ev = tr.path?.[0] || sp.ev || null
      if (sp.ta === SP_TA_FORM && !taEl) return logErr('Error:', E_FORM_EL, tr, 'on:', el), null
      if (!expected(taEl && ev, 'Expected event target/name in addSpSub:', tr, 'on:', el)) return null
      const opts = mod.f & MF_PREVENT ? false : PASSIVE_LISTENER_OPTS
      const sub = { el, trig: tr, fn: null, siChangeM: null, ev: { taEl, evName: ev, opts }, clearId: null }
      const modded = applyTrMs(fn, tr, mod, sub, taEl)
      sub.fn = (detail) => invokeSub(modded, detail, mod.rm.length ? getTrVal(detail, taEl, mod, null) : detail?.type ?? null, el, tr)
      taEl.addEventListener(ev, sub.fn, opts)
      elSubs.push(sub)
      return modded
    }
    const addTrSub = (el, tr, mod, fn, elSubs, taEl, evName, prPath, readPath = prPath, readEl = taEl) => {
      if (tr.isSi) {
        const sub = { el, trig: tr, fn, siChangeM: mod.c, ev: null, clearId: null }
        sub.fn = applyTrMs(fn, tr, mod, sub, el)
        if (isWcRoot(tr.root)) {
          const actualHost = resolveWcHost(el) || el
          sub.wcHost = actualHost
          upsert(_wcSubs, actualHost).push(sub)
          if (!WC_SCOPES.has(actualHost)) _wcLoose.add(sub)
        }
        else upsert(_subs, tr.root).push(sub)
        ;(elSubs || upsert(_cleanupBoundSubs, el)).push(sub)
        return sub
      }
      const sp = tr.sp
      if (sp) return addSpSub(el, tr, sp, mod, fn, elSubs, evName)
      if (!expected(taEl && evName, 'Expected event target/name in addTrSub:', tr, 'on:', el)) return null
      const opts = mod.f & MF_PREVENT ? false : PASSIVE_LISTENER_OPTS, customEv = taEl?.tagName && taEl.tagName.indexOf('-') >= 0, ev = customEv ? toName(evName, 0) : evName
      const sub = { el, trig: tr, fn: null, siChangeM: null, ev: { taEl, evName: ev, opts }, clearId: null }
      const modded = applyTrMs(fn, tr, mod, sub, taEl)
      sub.fn = (detail) => invokeSub(modded, detail, getTrVal(detail, readEl, mod, readPath), el, tr)
      taEl.addEventListener(ev, sub.fn, opts)
      elSubs.push(sub)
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
      const wc = isWcRoot(root)
      let actualHost, siVal
      if (wc) {
        actualHost = resolveWcHost(host)
        if (!actualHost) return null
        if (!actualHost._wc || typeof actualHost._wc !== 'object') actualHost._wc = noProto()
        siVal = actualHost._wc
      } else {
        siVal = _dm.get(root)
      }
      let curVal = siVal, parent = siVal, d = 0, last = null
      if (path) {
        if (!path.length) return null
        if (!parent || typeof parent !== 'object') {
          if (wc) actualHost._wc = siVal = parent = noProto()
          else _dm.set(root, parent = siVal = {})
        }
        for (; d < path.length - 1; ++d) parent = parent[path[d]] && typeof parent[path[d]] === 'object' ? parent[path[d]] : (parent[path[d]] = {})
        curVal = parent[last = path[d]]
      }

      // if change detected it means ALL parents of cur  and SOME of children changed
      if (!valChangedDeep(curVal, val)) return;

      const handlers = wc ? getWcSubsFor(actualHost) : _subs.get(root) || NIL
      const writeVal = () => { if (!path) { if (wc) actualHost._wc = val && typeof val === 'object' ? val : noProto(); else _dm.set(root, val) } else parent[last] = val }
      if (!handlers || !handlers.length) { writeVal(); return }

      let collected = [], diffed = false, diff = null, pathDiffs = []
      for (const h of handlers) {
        const hp = h.trig.path, changeMod = h.siChangeM
        if (!hp) {
          if (!path && !diffed && changeMod !== SI_CHANGED_ANY) diffed = true, diff = diffShapeShallow(curVal, val)
          if (path || changeMod !== SI_CHANGED_SHAPE_ONLY || diff) collected.push([h, path ? null : diff])
          continue
        }
        if (path) {
          const pl = path.length, hl = hp.length, minLen = hl < pl ? hl : pl
          let i = 0
          for (; i < minLen && path[i] == hp[i]; ++i);
          if (i < minLen) continue
          if (hl < pl) { collected.push([h, null]); continue }
          if (pl == hl) {
            if (!diffed && changeMod !== SI_CHANGED_ANY) diffed = true, diff = diffShapeShallow(curVal, val)
            if (changeMod !== SI_CHANGED_SHAPE_ONLY || diff) collected.push([h, diff])
            continue
          }
        }
        const pathCur = getPrVal(siVal, hp)
        let pathVal = undefined, pathDiff = null
        for (const col of collected) { const p = col[0].trig.path; if (p && samePath(p, hp)) { pathVal = col[2]; break } }
        if (pathVal === undefined) { pathVal = getPrVal(val, hp); if (!valChangedDeep(pathCur, pathVal)) continue }
        if (changeMod != SI_CHANGED_ANY) {
          const pd = pathDiffs.find((x) => samePath(x[0], hp))
          pathDiff = pd ? pd[1] : (pathDiffs.push([hp, diffShapeShallow(pathCur, pathVal)]), pathDiffs.at(-1)[1])
        }
        if (changeMod !== SI_CHANGED_SHAPE_ONLY || pathDiff) collected.push([h, pathDiff, pathVal])
      }

      writeVal()
      for (const col of collected) invokeBoundSub(col[0], col[0].siChangeM === SI_CHANGED_ANY ? null : col[1], actualHost)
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
      const h = function (dm, el, trIt, providedVal, detail) {
        trIt = trIt || tr
        if (!inDebounce) {
          if (prevent) detail?.preventDefault?.()
          if (deb) {
            onDebounce ??= () => { inDebounce = true; try { h(...debArgs) } finally { inDebounce = false } }
            debArgs = [dm, el, null, providedVal, detail]
            clearTimeout(tm), tm = setTimeout(onDebounce, deb)
            return
          }
          if (thr) { const now = Date.now(); if (now - last < thr) return; last = now }
          if (raf && !inRaf) {
            rafArgs = [dm, el, null, providedVal, detail]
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
        try { fn(dm, el, trIt, trVal, detail) } catch (e) { logErr('handler:', e) }
        if (once) removeSubOrClearId(removeSub)
      }
      return h
    }
    const RE_DM_SIG = /'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|(?:^|[^\w$.])dm((?:\??\.[A-Za-z_$][\w$]*|\[\s*(?:\d+|'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")\s*\])+)(\s*\()?/g
    const RE_DM_SEG = /\??\.([A-Za-z_$][\w$]*)|\[\s*(?:(\d+)|'([^'\\]*)'|"([^"\\]*)")\s*\]/g
    const inferSiTrigs = (expr) => {
      if (!expr || !expr.includes('dm')) return NIL
      const seen = new Set(), out = []
      RE_DM_SIG.lastIndex = 0
      for (let m; (m = RE_DM_SIG.exec(expr)); ) {
        if (!m[1]) continue
        const segs = []
        for (const p of m[1].matchAll(RE_DM_SEG)) segs.push(p[1] ?? p[2] ?? p[3] ?? p[4])
        if (m[2] && segs.length > 1) segs.pop()
        const key = segs.join('.')
        if (segs.length && !seen.has(key)) seen.add(key), out.push(mkIt(SI, null, segs[0], segs.length > 1 ? segs.slice(1) : null))
      }
      return out.length ? out : NIL
    }
    const hasOnce = (mods) => mods.some((m) => m.root === M_ONCE)
    const _cleanupBoundSubs = new WeakMap() // Track all event boundSubs and signal handlers for cleanup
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
          const syncPrTas = (dm, syncTr, trigVal, detail) => {
            const exprVal = fn(dm, el, syncTr, trigVal, detail)
            for (const prTr of writePrTrs) setPr(el, dKey, prTr.tar, combineActResult(getElPrVal(prTr.taEl, prTr.prPath), exprVal, prTr.w))
          }
          for (const readTr of readTrs) {
            const tr = readTr.tr, mod = readTr.mod
            if (tr.isSi) {
              const sub = addTrSub(el, tr, mod, (dm, _el, syncTr, trigVal, detail) => syncPrTas(dm, syncTr, trigVal, detail), elSubs)
              if (!ran && tr.isImmediate != false) ran = true, invokeBoundSub(sub)
            } else if (tr.isEv || tr.isSp) {
              const prTa = tr.isEv ? getTrPrTa(el, dKey, tr, mod, E_RW_EL, E_RW_EV) : null
              if (tr.isEv && !prTa) return
              if ((ran = addNonSiTrSub(el, tr, mod, (dm, _el, syncTr, trigVal, detail) => syncPrTas(dm, syncTr, trigVal, detail), elSubs, ran, prTa)) == null) return
            } else return logErr('Error: unsupported trigger kind', tr.kind, 'in', dKey)
          }
          if (writeSiTrs.length) {
            for (const prTr of writePrTrs) {
              const writeSi = (dm, _el, syncTr, trigVal, detail) => {
                const exprVal = fn(dm, el, syncTr, trigVal, detail)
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
          if (!tar.isSi) tar._el = tar.isSp ? tar.root === SP_WIN ? window : tar.root === SP_DOC ? document : tar.root === SP_HISTORY ? window.history : null : tar.root ? getElById(tar.root, dKey) : null
        }
        fn = (dm, el, trig, trigVal, detail) => {
          const exprVal = rawFn(dm, el, trig, trigVal, detail)
          let failedTa = null
          try {
            for (const tar of tars) {
              failedTa = tar
              const outVal = tar._j ? dmJsos(exprVal) : exprVal
              const nextVal = tar.isSi ? combineActResult(getSiVal(tar, el), outVal, tar._m) : combineActResult(getElPrVal(tar._el || el, tar.path), outVal, tar._m)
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
        fn(DM, el, null, null, null)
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
        const prTa = tr.isEv && getTrPrTa(el, dKey, tr, mod, E_TRIG_EL, E_TRIG_EV, false)
        if (tr.isEv && !prTa) return
        if ((ran = addNonSiTrSub(el, tr, mod, fn, elSubs, ran, prTa)) == null) return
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
          const sub = addTrSub(el, tr, mod, (dm, siEl, siTr, trigVal, detail) => apply(fn ? fn(dm, siEl, siTr, trigVal, detail) : trigVal), elSubs)
          sub.view = true
          if (own) sub.own = own
          if (!ran && tr.isImmediate != false) ran = true, invokeBoundSub(sub)
        } else {
          const prTa = tr.isEv ? getTrPrTa(el, dKey, tr, mod, E_TRIG_EL, E_TRIG_EV, false) : null
          if (tr.isEv && !prTa) return
          if ((ran = addNonSiTrSub(el, tr, mod, (dm, _el, _trig, trigVal, detail) => apply(fn ? fn(dm, el, tr, trigVal, detail) : tr.sp?.mq ? trigVal : true), elSubs, ran, prTa)) == null) return
        }
      }
    }
    const runOnceView = (el, dKey, dVal, apply) => { const fn = compileFn(dVal, dKey); if (fn) apply(fn(DM, el, null, null, null)) }
    // - data-m-cl+active@is-active / data-m-cl+active+!inactive="dm.isActive"
    const dmCl = (el, dKey, dVal) => {
      const it = parseCached(dKey), adds = it[ADD], mods = it[MOD], taEl = getTaFromTars(el, dKey, it[TARG])
      if (!adds.length) return logErr('Error: dmCl requires class names via + syntax in:', dKey)
      if (!taEl) return logErr('Error: dmCl target element not found in:', dKey)
      const trigs = it[TRIG].length || !dVal || hasOnce(mods) ? it[TRIG] : inferSiTrigs(dVal)
      if (!trigs.length) return dVal && hasOnce(mods) ? runOnceView(el, dKey, dVal, (v) => applyClVal(adds, taEl, v)) : logErr('Error: dmCl requires at least one trigger in:', dKey)
      bindViewTrigs(el, dKey, dVal, trigs, mods, (v) => applyClVal(adds, taEl, v))
    }
    // - data-m-sh@is-visible / data-m-sh="!dm.isVisible"
    const dmSh = (el, dKey, dVal) => {
      const it = parseCached(dKey), mods = it[MOD], taEl = getTaFromTars(el, dKey, it[TARG])
      if (!taEl) return logErr('Error: dmSh target element not found in:', dKey)
      const trigs = it[TRIG].length || !dVal || hasOnce(mods) ? it[TRIG] : inferSiTrigs(dVal)
      const inline = taEl.style.display !== 'none' && taEl.style.display || '' // an inline 'none' is the hidden state, not the one to restore
      if (!trigs.length) return dVal && hasOnce(mods) ? runOnceView(el, dKey, dVal, (v) => applyDisplayValue(taEl, inline, v)) : logErr('Error: dmSh requires at least one trigger in:', dKey)
      bindViewTrigs(el, dKey, dVal, trigs, mods, (v) => applyDisplayValue(taEl, inline, v), taEl === el ? 'style' : null)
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
    const dmScan = (root = document.body) => (observeCleanupRoot(root), precompile([root]), scanTree(root))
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
    const dmSub = (a, b, c, isStr = typeof a === 'string', el = isStr ? document.body : a, dKey = getApiDKey(isStr ? a : b, 'ex@'), fn = isStr ? b : c) => {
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
          } else {
            const prTa = tr.isEv ? getTrPrTa(host, dKey, tr, mod, E_TRIG_EL, E_TRIG_EV, false) : null
            if (tr.isEv && !prTa) return
            if ((ran = addNonSiTrSub(host, tr, mod, cb, elSubs, ran, prTa)) == null) return
          }
        }
      })
    }
    globalThis.dm = DM
    globalThis.dmJsos = dmJsos
    globalThis.wireNode = wireNode
    globalThis.dmScan = dmScan
    globalThis.dmSet = dmSet
    globalThis.dmSub = dmSub
    globalThis.dmSel = dmSel, globalThis.dmSelAll = dmSelAll, globalThis.dmEl = dmEl
    // - dmGetHost(host, 'x')  / dmSetHost(host, 'x', 1)
    //   Per-host (per-element) state under the special _wc signal root.
    //   Stored on host._wc. Writes notify bindings scoped to that host.
    const dmGetHost = (host, path) => {
      if (!host) return undefined
      const sig = host._wc
      if (!path) return sig
      const parts = String(path).split('.').map(p => /^\d+$/.test(p) ? p : toName(p, 1))
      return parts.length ? getPrVal(sig, parts) : sig
    }
    const dmSetHost = (host, path, val) => {
      if (!host) return logErr('dmSetHost: host required'), null
      const parts = path ? String(path).split('.').map(p => /^\d+$/.test(p) ? p : toName(p, 1)) : null
      setSiAndNotifySubsNDeep('dmSetHost', mkIt(SI, null, WC_HOST_ROOT, parts), val, host)
      return val
    }
    globalThis.dmGetHost = dmGetHost
    globalThis.dmSetHost = dmSetHost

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
    // - data-m-get:result@.click="'/api/items'"
    // - data-m-post^json:result@.click+title="'/api/posts'"
    // - data-m-get^html^outer@.click="'/fragment'"
    const dmAct = (el, dKey, dVal) => {
      const afterData = dKey.slice(DM_KEY.length), methodEnd = indexFirst(afterData, ALL, 0)
      const method = ACT_METHODS[methodEnd >= 0 ? afterData.slice(0, methodEnd) : afterData]
      if (!method) return logErr('Error: dmAct: unrecognised method prefix in:', dKey)
      const it = parseCached(dKey), tars = it[TARG], trigs = it[TRIG], adds = it[ADD], globMods = it[MOD]
      const urlFn = !dVal ? null : isLitUrl(dVal) ? () => dVal : compileFn(dVal, dKey)
      if (dVal && !urlFn) return
      const resultTa = findFirstKind(tars, SI)
      let statMod = null
      let isJson = false, isText = false, isHtml = false, isForm = false, isSse = false, openHidden = false, useVt = false, noCache = false
      let hdrsMod = null, authMod = null
      let hsNoKebab = false
      let sendAll = false, patchAll = false
      let resultMode = M_REPLACE, htmlDomMod = null
      let retryMod = null
      const urlMods = [], bodyMods = [], hdrMods = []
      for (const m of globMods) {
        const mr = m.root
        if (mr === M_JSON) isJson = true
        else if (mr === M_TEXT) isText = true
        else if (mr === M_HTML) isHtml = true
        else if (mr === M_FORM) isForm = true
        else if (mr === M_SSE) noCache = isSse = true
        else if (mr === M_OPEN_HIDDEN) openHidden = true
        else if (mr === M_VT) useVt = true
        else if (mr === M_NO_CACHE) noCache = true
        else if (mr === M_HS && !hdrsMod) hdrsMod = m
        else if (mr === M_HS_RAW) hsNoKebab = true
        else if (mr === M_AUTH && !authMod) authMod = m
        else if (mr === M_REPLACE || mr === M_MERGE || mr === M_APPEND || mr === M_PREPEND || mr === M_BEFORE || mr === M_AFTER || mr === M_INNER || mr === M_REMOVE) {
          resultMode = mr
          if (mr !== M_MERGE) htmlDomMod = m
        } else if (mr === M_STAT && !statMod) statMod = m
        else if (mr === M_RETRY && !retryMod) retryMod = m
        else if (mr === M_URL) urlMods.push(m)
        else if (mr === M_BODY) bodyMods.push(m)
        else if (mr === M_HDR) hdrMods.push(m)
        else if (mr === M_SYNC_ALL) sendAll = patchAll = true
        else if (!sendAll && mr === M_SEND_ALL) sendAll = true
        else if (!patchAll && mr === M_PATCH_ALL) patchAll = true
      }
      if (resultTa && resultTa.mods) resultMode = getWriteMode(resultTa.mods)
      const actStats = mkActStats(statMod)
      const hdrsPath = hdrsMod?.path, authPath = authMod?.path
      let retryDelay = retryMod ? (+(resolveMPathVal(retryMod.path) ?? M_RETRY_MS) || M_RETRY_MS) : 0
      let lastEvId = '', closedByServer = false, closeReason = ''
      const sseHooks = isSse || retryMod || useVt ? { onRetry: (ms) => { retryDelay = ms }, onId: (id) => { lastEvId = id }, onClose: (r) => { closedByServer = true, closeReason = r || '' }, vt: useVt } : null
      const baseHs = buildActBaseHs(isJson, isText, isHtml, isForm, isSse, noCache)
      const isGetOrDelete = method === 'GET' || method === 'DELETE'
      let activeAbort = null, gen = 0, retryTm = 0, dead = false // gen: latest request wins; dead: element removed
      for (const add of adds) {
        const ap = add.path
        add.key = (ap ? ap.at(-1) : add.root) || 'value'
        if (add.isEv && add.root) add.taEl = getElById(add.root, dKey)
        for (let i = 0; i < add.mods.length; ++i) if (add.mods[i].root === M_SPREAD) { add.spread = true; break }
      }
      const actRouteMods = []
      for (const ms of [urlMods, bodyMods]) for (const m of ms) { const p = m.path, b = ms === bodyMods
        if (typeof p === 'string') actRouteMods.push([b, p, p, null])
        else if (p && p.isSi) actRouteMods.push([b, p.path ? p.path.at(-1) : p.root, null, p])
      }
      const actHdrMods = []
      for (const m of hdrMods) { const p = m.path
        if (typeof p === 'string') actHdrMods.push([toName(p, 0), p, null])
        else if (p && p.isSi) actHdrMods.push([toName(p.path ? p.path.at(-1) : p.root, 0), null, p])
      }
      const ss = (k, v) => actStats && setSiAndNotifySubsNDeep(dKey, actStats[k], v)
      const schedRetry = () => { retryTm = setTimeout(doRequest, retryDelay * (0.5 + Math.random())) }
      const doRequest = async () => {
        if (dead || (isSse && !openHidden && typeof document !== 'undefined' && document.hidden)) return
        closedByServer = false, closeReason = ''
        const url = urlFn ? urlFn(DM, el, null, null, null) : ''
        if (!url) return logErr('Error: dmAct: URL is empty in:', dKey)
        const my = ++gen; clearTimeout(retryTm); activeAbort?.()
        const ac = typeof AbortController !== 'undefined' ? new AbortController() : null
        const prevAbort = actStats && getSiVal(actStats[M_ABORT])
        if (prevAbort && prevAbort !== activeAbort) prevAbort()
        activeAbort = ac ? () => ac.abort() : null
        const stale = () => my !== gen || (actStats && activeAbort && getSiVal(actStats[M_ABORT]) !== activeAbort)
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
          let finalUrl = url, hasQ = finalUrl.includes('?')
          for (const k in queryParams) finalUrl += (hasQ ? '&' : '?') + encodeURIComponent(k) + '=' + encodeURIComponent(typeof queryParams[k] === 'object' && queryParams[k] ? JSON.stringify(queryParams[k]) : '' + (queryParams[k] ?? '')), hasQ = true
          let hs = ACT_HS_EMPTY, sharedHs = 1
          const setH = (k, v) => (sharedHs && (hs = cloneOwnProps(hs), sharedHs = 0), hs[k] = v)
          if (hdrsPath) {
            const hdrObj = resolveMPathVal(hdrsPath)
            if (isPlainObj(hdrObj)) { hs = noProto(), sharedHs = 0; for (const hk in hdrObj) if (hasOwn(hdrObj, hk)) hs[hsNoKebab ? hk : toName(hk, 0)] = '' + hdrObj[hk] }
          }
          if (baseHs !== ACT_HS_EMPTY) { if (hs === ACT_HS_EMPTY) hs = baseHs; else for (const hk in baseHs) hs[hk] = baseHs[hk] }
          if (authPath != null) { const v = resolveMPathVal(authPath); if (v != null) setH(H_AUTHORIZATION, '' + v) }
          for (const [kebabKey, path, ref] of actHdrMods) { const v = ref ? getSiValOrIt(ref, el) : _dm.get(path); setH(kebabKey, v != null ? '' + v : '') }
          if (isSameOrigin(finalUrl) && !hasOwn(hs, H_DM_REQUEST) && !hasOwn(hs, 'Dm-Request')) setH(H_DM_REQUEST, '1')
          if (isSse && lastEvId) setH('Last-Event-ID', lastEvId)
          const bKeys = Object.keys(bodyFields)
          let body = null
          if (bKeys.length) {
            const raw = bKeys.length === 1 ? bodyFields[bKeys[0]] : bodyFields
            if (isForm && (isPlainObj(raw) || Array.isArray(raw))) {
              const params = new URLSearchParams()
              if (Array.isArray(raw)) for (let i = 0; i < raw.length; i++) params.append('' + i, '' + (raw[i] ?? ''))
              else for (const k in raw) if (hasOwn(raw, k)) params.append(k, '' + (raw[k] ?? ''))
              body = params.toString()
            } else body = isJson || isPlainObj(raw) || Array.isArray(raw) ? JSON.stringify(raw) : '' + raw
          } else if (isForm && !isGetOrDelete && typeof FormData !== 'undefined') {
            const form = el.tagName === 'FORM' ? el : el.closest?.('form')
            if (form) {
              const params = new URLSearchParams()
              for (const [k, v] of new FormData(form)) if (typeof v === 'string') params.append(k, v)
              body = params.toString()
            }
          }
          const init = { method, headers: hs }
          if (body != null) init.body = body
          if (ac) init.signal = ac.signal
          const res = await window.fetch(finalUrl, init)
          if (stale()) return
          if (res.ok === false) throw Object.assign(new Error('HTTP ' + res.status), { status: res.status })
          const ct = res.headers?.get('content-type') || '', isSseCt = ct.includes('text/event-stream')
          let payload
          if (isSseCt) {
            if (isSse) ss(M_BUSY, false) // an open ^sse stream is not pending; a command's SSE answer stays busy until it ends
            if (res.body && typeof res.body.getReader === 'function') payload = await consumeSseStream(res.body, dKey, actStats, sseHooks)
            else ss(M_SSE_OPEN, true), payload = applySse(await res.text(), dKey, sseHooks), ss(M_SSE_OPEN, false), ss(M_SSE_CLOSE, true)
          } else if ((isHtml || (isSse && !resultTa)) && ct.includes('text/html')) {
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
          if (retryDelay > 0 && isSseCt && !closedByServer && !(ac && ac.signal.aborted)) schedRetry()
        } catch (err) {
          if (stale()) return
          activeAbort = null
          ss(M_ABORT, null), ss(M_SSE_OPEN, false), ss(M_BUSY, false), ss(M_COMPLETE, true)
          if (!err || err.name !== 'AbortError') {
            const st = err?.status
            ss(M_ERR, err?.message || '' + err), ss(M_CODE, Number.isFinite(st) ? st : null), logErr('dmAct fail:', err)
            if (retryDelay > 0 && !(st >= 400 && st < 500 && st !== 408 && st !== 429)) schedRetry() // jitter spreads reconnects; final 4xx stops
          }
        }
      }
      const elSubs = upsert(_cleanupBoundSubs, el)
      // removal ends retries and a ^sse stream; a one-shot request finishes: a command's answer often re-renders its own button
      elSubs.push({ off: () => { dead = true, clearTimeout(retryTm), isSse && (++gen, activeAbort?.()) } })
      if (isSse && !openHidden && typeof document !== 'undefined') {
        const onVis = () => {
          if (dead || closedByServer) return
          if (document.hidden) clearTimeout(retryTm), ++gen, activeAbort?.(), activeAbort = null
          else if (!activeAbort) doRequest()
        }
        document.addEventListener('visibilitychange', onVis)
        elSubs.push({ off: () => document.removeEventListener('visibilitychange', onVis) })
      }
      if (!trigs.length) { doRequest(); return }
      let ran = false
      for (const tr of trigs) {
        if (!tr.isSi && !tr.isEv && !tr.isSp) return logErr('dmAct bad trigger:', tr.kind, dKey)
        if (tr.isSp) {
          if (!tr.sp?.act) return logErr('Error: dmAct unsupported SP trigger', tr.root, 'in', dKey)
          if (!ran) ran = true, doRequest()
          continue
        }
        const mod = compileTrMods(tr, globMods)
        if (tr.isSi) {
          addTrSub(el, tr, mod, doRequest, elSubs)
          if (!ran && tr.isImmediate) ran = true, doRequest()
          continue
        }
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
    const WC_TMPLS = new WeakSet(), WC_INITS = new WeakSet(), WC_PROP_RE = /[^,\s]+/g
    const projectSlots = (host, contentFrag) => {
      const slots = contentFrag.querySelectorAll('slot')
      if (!slots.length) return
      const children = Array.from(host.children)
      const defaultSlot = [], namedSlots = noProto()
      for (const ch of children) {
        const sn = ch.getAttribute && ch.getAttribute('slot')
        if (sn) (namedSlots[sn] || (namedSlots[sn] = [])).push(ch)
        else defaultSlot.push(ch)
      }
      for (const slot of slots) {
        const sn = slot.getAttribute('name') || ''
        const projected = sn ? namedSlots[sn] : defaultSlot
        if (projected && projected.length) {
          const parent = slot.parentNode
          if (!parent) continue
          for (const child of projected) parent.insertBefore(child, slot)
          parent.removeChild(slot)
        }
      }
    }
    const defWc = (tpl, name, mods) => {
      if (!name || name.indexOf('-') < 0) return logErr('dmWc template expects custom-element name value:', name)
      if (customElements.get(name) || WC_TMPLS.has(tpl)) return tpl
      WC_TMPLS.add(tpl)
      const props = (tpl.getAttribute(DM_KEY + 'wc-props') || '').match(WC_PROP_RE) || NIL
      let shadowMode = null
      if (mods) for (const m of mods) {
        if (m.root === M_DOM && m.path) shadowMode = m.path[0] === 'open' ? 'open' : m.path[0] === 'closed' ? 'closed' : null
      }
      const WC = class extends HTMLElement { connectedCallback() {
        if (WC_INITS.has(this)) return
        WC_INITS.add(this)
        let target
        if (shadowMode) target = this.shadowRoot || this.attachShadow({ mode: shadowMode })
        else target = this
        if (tpl.content) {
          const frag = tpl.content.cloneNode(true)
          if (!shadowMode) projectSlots(this, frag)
          target.appendChild(frag)
          wireItClone(target)
        }
        if (shadowMode) wireItClone(this)
        for (const p of props) {
          let v = this['$' + p]
          if (hasOwn(this, p)) v = this[p], delete this[p]
          v !== undefined && (this[p] = v)
        }
      } }
      for (const p of props) Object.defineProperty(WC.prototype, p, { get() { return this['$' + p] }, set(v) { this['$' + p] = v, this.dispatchEvent(new CustomEvent(p, { detail: v, bubbles: true, composed: true })); for (let ch = this.firstElementChild; ch; ch = ch.nextElementSibling) ch.dispatchEvent(new CustomEvent(p, { detail: v, bubbles: true, composed: true })) } })
      customElements.define(name, WC)
      return tpl
    }
    const toWcTpl = (html, props, tpl = document.createElement('template')) => (props != null && tpl.setAttribute(DM_KEY + 'wc-props', Array.isArray(props) ? props.join(' ') : '' + props), tpl.innerHTML = html, tpl)
    // - dmWc('my-card','<article><slot></slot></article>'), dmWc(tplEl,'my-card')
    const dmWc = (nameOrTpl, htmlOrName, props, mods) => nameOrTpl && nameOrTpl.tagName === 'TEMPLATE' ? defWc(nameOrTpl, htmlOrName && htmlOrName.trim(), mods) : typeof htmlOrName === 'string' ? defWc(typeof nameOrTpl === 'string' ? toWcTpl(htmlOrName, props) : nameOrTpl, nameOrTpl && nameOrTpl.trim(), mods) : logErr('dmWc expects (name, html[, props, mods]) or (templateEl, name[, mods]):', nameOrTpl)
    // - <template data-m-wc="my-card">...</template>
    // - <template data-m-wc^dom.open="my-card">...</template>
    const dmWcAttr = (el, dKey, dVal) => {
      if (el.tagName !== 'TEMPLATE') return logErr('Error: dmWc is template-only; use data-m-ex for WC host props in:', dKey)
      const it = parseCached(dKey), mods = it[MOD]
      return dmWc(el, dVal, undefined, mods)
    }
    const dmNo = () => {}
    globalThis.dmAct = dmActApi
    globalThis.dmWc = dmWc
    dataM.si = dmSi; dataM.ex = dmEx; dataM.it = dmIt; dataM.wc = dmWcAttr; dataM.cl = dmCl; dataM.sh = dmSh; dataM.dbg = dmDbg; dataM.no = dmNo
    dataM.get = dataM.post = dataM.put = dataM.patch = dataM.delete = dmAct
    const sameSlot = (a, b) => a.nodeType !== b.nodeType ? false : a.nodeType !== ELEMENT_NODE ? true : a.id || b.id ? a.id === b.id : a.tagName === b.tagName

    const _HTML_PARSE_TEMPLATE = document.createElement('template')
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

    const getPatchTars = (selector, simpleId = selector && getSimpleIdSelector(selector), el = simpleId && document.getElementById(simpleId)) => !selector ? NIL : simpleId ? el ? [el] : NIL : document.querySelectorAll(selector)

    // 0/false: same; 1: changed; 3: a data-m attr changed. setAttribute would reject names like data-m-ex:x@.click
    const updateAttrs = (from, to) => {
      const toAttrs = to.attributes, fromAttrs = from.attributes, tl = toAttrs.length, fl = fromAttrs.length
      if (!fl && !tl) return 0
      if (fl === tl) {
        let same = true, re = false
        for (let i = 0; i < tl; i++) {
          const fa = fromAttrs[i], ta = toAttrs[i]
          if (fa.name !== ta.name) { same = false; re = true; break }
          if (fa.value !== ta.value) { same = false; break }
        }
        if (same) return 0
        if (re) {
          let same = true
          for (let i = 0; i < tl; i++) {
            const ta = toAttrs[i], fa = fromAttrs.getNamedItem(ta.name)
            if (!fa || fa.value !== ta.value) { same = false; break }
          }
          if (same) return 0
        }
      }
      let ch = 0
      for (let i = 0; i < tl; i++) {
        const ta = toAttrs[i], fa = fromAttrs.getNamedItem(ta.name)
        if (!fa || fa.value !== ta.value) from.setAttributeNode(ta.cloneNode()), ch |= ta.name.indexOf(DM_KEY) === 0 ? 3 : 1
      }
      let subs = !(ch & 2) ? _cleanupBoundSubs.get(from) : null
      if (subs) for (let i = 0; i < fl; i++) { const n = fromAttrs[i].name; if (n.indexOf(DM_KEY) === 0 && !to.hasAttribute(n)) { subs = null; break } }
      for (let i = fl - 1; i >= 0; i--) {
        const n = fromAttrs[i].name
        if (to.hasAttribute(n)) continue
        if (subs && subs.some((s) => s.own === n)) continue
        from.removeAttribute(n), ch |= n.indexOf(DM_KEY) === 0 ? 3 : 1
      }
      return ch
    }
    const insertScanned = (parent, node, before, skipScan) => (parent.insertBefore(node, before), node.nodeType === ELEMENT_NODE && !(skipScan ?? parent.closest?.('[data-m-no],[data-m-no\\^scan]')) && scanTree(node))

    // Reconcile from children to match to children with one forward pass.
    const morphChildren = (from, to, reuse = false, skipScan) => {
      let cur = from.firstChild, toChild = to.firstChild

      while (cur && toChild && sameSlot(cur, toChild)) {
        const next = cur.nextSibling, nextTo = toChild.nextSibling
        morph(cur, toChild, reuse, skipScan)
        cur = next
        toChild = nextTo
      }

      if (!cur) {
        for (; toChild; ) { const nextTo = toChild.nextSibling; insertScanned(from, reuse ? toChild : toChild.cloneNode(true), null, skipScan); toChild = nextTo }
        return
      }
      if (!toChild) {
        while (cur) { const next = cur.nextSibling; from.removeChild(cur); cur = next }
        return
      }

      let ids = null, keyed = 0
      for (let n = cur; n; n = n.nextSibling)
        if (n.nodeType === ELEMENT_NODE && n.id) ((ids ??= noProto())[n.id] = n, keyed = 1)

      for (; toChild; ) {
        const nextTo = toChild.nextSibling
        let match = null, toId = toChild.nodeType === ELEMENT_NODE ? toChild.id : ''
        if (toId) { if (ids && (match = ids[toId])) delete ids[toId] }
        else {
          while (keyed && cur && cur.nodeType === ELEMENT_NODE && cur.id && ids[cur.id]) cur = cur.nextSibling
          if (cur && sameSlot(cur, toChild)) match = cur // an id only ever matches the same id
        }
        if (match) {
          if (match !== cur) from.insertBefore(match, cur || null)
          else cur = cur.nextSibling
          morph(match, toChild, reuse, skipScan)
        } else insertScanned(from, reuse ? toChild : toChild.cloneNode(true), cur || null, skipScan)
        toChild = nextTo
      }

      while (cur) { const next = cur.nextSibling; from.removeChild(cur); cur = next }
      if (ids) for (const id in ids) { const n = ids[id]; if (n.parentNode === from) from.removeChild(n) }
    }

    let _morphActiveEl = null
    const doneMorph = (root) => root && (_morphActiveEl = null)
    // Update from in place without disturbing matched-node listeners or cleanup state.
    // Preserve caret, selection, and scroll across streamed updates.
    const morph = (from, to, reuse = false, skipScan) => {
      const root = _morphActiveEl === null
      if (root) _morphActiveEl = document.activeElement
      if (from.nodeType === 3 && to.nodeType === 3) {
        if (from.nodeValue !== to.nodeValue) from.nodeValue = to.nodeValue
        return doneMorph(root)
      }
      if (from.nodeType !== ELEMENT_NODE || to.nodeType !== ELEMENT_NODE || noMorph(from) || noMorph(to)) return doneMorph(root)
      if (skipScan === undefined) skipScan = !!from.parentNode?.closest?.('[data-m-no],[data-m-no\\^scan]')
      if (from.tagName !== to.tagName) {
        if (from.parentNode) insertScanned(from.parentNode, reuse ? to : to.cloneNode(true), from, skipScan), from.remove()
        return doneMorph(root)
      }
      const fv = from.getAttribute('data-m-v')
      if (fv && fv === to.getAttribute('data-m-v')) return doneMorph(root)
      const fromFirst = from.firstChild, toFirst = to.firstChild, textOnly = fromFirst && toFirst && !fromFirst.nextSibling && !toFirst.nextSibling && fromFirst.nodeType === TEXT_NODE && toFirst.nodeType === TEXT_NODE
      const isFocused = from === _morphActiveEl, tag = from.tagName // no scroll capture: a scrollTop read per node forces layout
      let selStart = -1, selEnd = -1, selDir = 'none', selVal = null, selIdx = -1
      if (isFocused && (tag === 'INPUT' || tag === 'TEXTAREA')) {
        try { selStart = from.selectionStart; selEnd = from.selectionEnd; selDir = from.selectionDirection || 'none' } catch (_) {}
      } else if (isFocused && tag === 'SELECT') selVal = from.value, selIdx = from.selectedIndex
      const ch = updateAttrs(from, to)
      if (!ch && !fromFirst && !toFirst) return doneMorph(root)
      if (!ch && textOnly && (!isFocused || fromFirst.nodeValue === toFirst.nodeValue)) {
        if (fromFirst.nodeValue !== toFirst.nodeValue) fromFirst.nodeValue = toFirst.nodeValue
        return doneMorph(root)
      }
      if (ch & 2) rewire(from)
      // the server markup lacks what bindings wrote (a bound class, title, style): replay the element's view bindings now, in this task
      if (ch) for (const sub of _cleanupBoundSubs.get(from) || NIL) if (sub.view) invokeBoundSub(sub)
      if (textOnly) {
        if (fromFirst.nodeValue !== toFirst.nodeValue) fromFirst.nodeValue = toFirst.nodeValue
      } else if (fromFirst || toFirst) morphChildren(from, to, reuse, skipScan || noScan(from))
      if (isFocused && selStart >= 0) {
        try { from.setSelectionRange(selStart, selEnd, selDir) } catch (_) {}
      } else if (isFocused && tag === 'SELECT') {
        from.value = selVal
        if (from.value !== selVal && selIdx >= 0 && selIdx < from.options.length) from.selectedIndex = selIdx
      }
      doneMorph(root)
    }

    const JSON_MERGE_DELETE = Symbol('json_merge_delete')
    const SSE_EVT_EL = 'dm-element', SSE_EVT_ELS = 'dm-elements', SSE_EVT_SIS = 'dm-signals', SSE_EVT_CLOSE = 'dm-close'
    const SSE_EL = 'dmElement', SSE_ELS = 'dmElements', SSE_SIS = 'dmSignals'
    const HTML_ID_RE = /^\s*<[^>]*\sid\s*=\s*(?:"([^"]+)"|'([^']+)')/i

    const parseSseEls = (html, ns) => {
      if (!html) return NIL
      const namespace = (ns || 'html').toLowerCase()
      if (namespace === 'html') {
        _HTML_PARSE_TEMPLATE.innerHTML = html
        const first = _HTML_PARSE_TEMPLATE.content.firstElementChild
        return !first ? NIL : !first.nextElementSibling ? [first] : Array.from(_HTML_PARSE_TEMPLATE.content.children)
      }
      const isSvg = namespace === 'svg', tag = isSvg ? 'svg' : 'math'
      const doc = new DOMParser().parseFromString(`<${tag} xmlns="http://www.w3.org/${isSvg ? '2000/svg' : '1998/Math/MathML'}">${html}</${tag}>`, isSvg ? 'image/svg+xml' : 'application/xml')
      return doc.documentElement ? Array.from(doc.documentElement.children) : []
    }

    const insertFragRelative = (taEl, srcEls, mode, reuse = false) => {
      if (!taEl || !srcEls || !srcEls.length) return
      const parent = mode === M_APPEND || mode === M_PREPEND ? taEl : taEl.parentNode, before = mode === M_APPEND ? null : mode === M_PREPEND ? taEl.firstChild : mode === M_BEFORE ? taEl : taEl.nextSibling
      if (parent) {
        const skipScan = !!parent.closest?.('[data-m-no],[data-m-no\\^scan]')
        for (const src of srcEls) insertScanned(parent, reuse ? src : src.cloneNode(true), before, skipScan)
      }
    }
    const applyPatchPair = (taEl, srcEl, mode, reuse = false) => {
      if (!taEl || !srcEl) return
      if (mode === M_REPLACE) taEl.parentNode && (insertScanned(taEl.parentNode, reuse ? srcEl : srcEl.cloneNode(true), taEl), taEl.remove())
      else if (mode === M_INNER) morphChildren(taEl, srcEl, reuse, !!taEl.closest?.('[data-m-no],[data-m-no\\^scan]'))
      else morph(taEl, srcEl, reuse)
    }
    const isRelMode = (m) => m === M_APPEND || m === M_PREPEND || m === M_BEFORE || m === M_AFTER
    const isSameOrigin = (u) => {
      if (!/^(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(u)) return true
      try { return typeof location !== 'undefined' && new URL(u, location.href).origin === location.origin } catch (_) { return false }
    }
    const withVt = (vt, fn) => vt && typeof document.startViewTransition === 'function' && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? document.startViewTransition(fn) : fn()
    const applyPatchEls = (args) => withVt(args.vt || (args.useViewTransition || '').toLowerCase() === 'true', () => {
      const mode = (args.mode || M_OUTER).toLowerCase(), ns = args.namespace ? '' + args.namespace : 'html'
      const rawEls = args.html || args[SSE_ELS] || args[SSE_EL] || args.elements || '', userSel = args.selector ? '' + args.selector : ''
      const m = !userSel && ns === 'html' && rawEls && HTML_ID_RE.exec(rawEls), sel = userSel || (m ? '#' + (m[1] || m[2] || '') : '')
      const srcEls = parseSseEls(rawEls, ns)
      precompile(srcEls)
      if (mode === M_REMOVE) {
        if (sel) for (const t of document.querySelectorAll(sel)) t.remove()
        else for (const src of srcEls) src.id ? document.getElementById(src.id)?.remove() : warn('patch-elements remove needs ids without selector')
        return
      }
      if (isRelMode(mode)) {
        if (!sel || !srcEls.length) return
        const tars = document.querySelectorAll(sel), reuse = tars.length === 1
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
        const m2 = (src.getAttribute('data-m-mode') || mode).toLowerCase(), tSel = src.getAttribute('data-m-target')
        src.removeAttribute('data-m-mode'), src.removeAttribute('data-m-target')
        const tars = tSel ? getPatchTars(tSel) : src.id ? [document.getElementById(src.id)] : NIL
        if (m2 === M_REMOVE) { for (const t of tars) t?.remove(); continue }
        if (isRelMode(m2)) { for (const t of tars) if (t) insertFragRelative(t, [src], m2, tars.length === 1); continue }
        if (tars[0]) applyPatchPair(tars[0], src, m2, true)
        else warn('patch-elements needs ids without selector')
      }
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
        const next = applyJsonMergePatch(_dm.get(root), patchObj[root]), it = mkIt(SI, null, root, null)
        if (next !== JSON_MERGE_DELETE) setSiAndNotifySubsNDeep(dKey, it, next)
        else if (_dm.has(root)) {
          setSiAndNotifySubsNDeep(dKey, it, undefined)
          _dm.delete(root)
          updateDebug()
        }
      }
    }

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
      else if (field === 'retry') { if (/^\d+$/.test(val)) st[5]?.onRetry?.(+val) }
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
        if (!args[key]) args[key] = value
        else args[key] += '\n' + value
      }
    }
    const applySse = (raw, dKey = 'dmax-sse', sseHooks) => {
      if (!raw) return 0
      const text = '' + raw, st = ['message', null, false, '', 0, sseHooks, 0]
      let start = 0, nl
      while ((nl = text.indexOf('\n', start)) >= 0) {
        consumeSseLine(text.slice(start, nl), st, dKey)
        start = nl + 1
        if (st[6]) return st[4]
      }
      if (start < text.length) consumeSseLine(text.slice(start), st, dKey)
      if (!st[6]) flushSse(st, dKey)
      return st[4]
    }

    // Apply a text/event-stream body event by event as chunks arrive; returns the applied event count.
    const consumeSseStream = async (body, dKey, actStats, sseHooks) => {
      if (!body || typeof body.getReader !== 'function') return 0
      const ss = (k, v) => actStats && setSiAndNotifySubsNDeep(dKey, actStats[k], v)
      const reader = body.getReader(), decoder = new TextDecoder(), st = ['message', null, false, '', 0, sseHooks, 0]
      let buf = '', opened = false
      try {
        for (;;) {
          const { done, value } = await reader.read()
          if (done) break
          if (!opened) opened = true, ss(M_SSE_OPEN, true), ss(M_SSE_CLOSE, false)
          buf += decoder.decode(value, { stream: true })
          let start = 0, nl
          while ((nl = buf.indexOf('\n', start)) >= 0) {
            consumeSseLine(buf.slice(start, nl), st, dKey), start = nl + 1
            if (st[6]) break
          }
          if (st[6]) { reader.cancel?.().catch?.(noOp); break }
          if (start) buf = buf.slice(start)
        }
        if (!st[6]) {
          const trailing = decoder.decode()
          if (trailing) buf += trailing
          if (buf) consumeSseLine(buf, st, dKey)
          flushSse(st, dKey)
        }
      } catch (e) {
        ss(M_SSE_OPEN, false)
        throw e // the caller's error path keeps err/code and retries; an abort stays silent there
      }
      ss(M_SSE_OPEN, false)
      ss(M_SSE_CLOSE, true)
      return st[4]
    }

    var applyDmaxPatchElements = applyPatchEls
    var applyDmaxPatchSigs = applyPatchSigs
    var applyDmaxSse = applySse
    var consumeDmaxSseStream = consumeSseStream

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
        const sr = node.shadowRoot
        if (sr) stack.push(sr)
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
      observer.observe(root.nodeType === ELEMENT_NODE ? root : root === document ? document.body : root, { childList: true, subtree: true })
    }
    const dmInit = () => document.body && (globalThis.dmNoAutoScan || dmScan(), observeCleanupRoot(document.body))
    document.readyState === 'loading' ? addEventListener('load', dmInit, { once: true }) : dmInit()
