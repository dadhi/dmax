# dmax

A tiny declarative frontend runtime driven by `data-*` attributes.

- similar to: Datastar-like declarative runtime, but with a stronger client-side signal model and one coherent grammar
- better at: signal/property sync, two-way sync, list rendering, declarative actions, SSE, morphing, and small web-component hosting in one consistent attribute language
- no build step, no required backend SDK, runs in any modern browser

Links:
- Examples gallery (grouped with navigation): <https://dadhi.github.io/dmax/examples/>
- Notebook & live asserts: <https://dadhi.github.io/dmax/>
- `m-ex-cel` example: <https://dadhi.github.io/dmax/examples/m-ex-cel.html>
- `style-starter` example: <https://dadhi.github.io/dmax/examples/style-starter.html>
- `wc-standalone` example: <https://dadhi.github.io/dmax/examples/wc-standalone.html>
- `wc-synergy` example: <https://dadhi.github.io/dmax/examples/wc-synergy.html>
- `contacts-list` example (search, infinite scroll and bulk update): <https://dadhi.github.io/dmax/examples/contacts-list.html>
- `contact-edit` example (edit in a dialog with native and server validation): <https://dadhi.github.io/dmax/examples/contact-edit.html>
- `todos-live` example (todos live for every viewer over one stream): <https://dadhi.github.io/dmax/examples/todos-live.html>
- `job-progress` example (one POST, a stream of progress): <https://dadhi.github.io/dmax/examples/job-progress.html>
- `metrics-live` example (live metrics with a template chart): <https://dadhi.github.io/dmax/examples/metrics-live.html>
- `wc-inline-edit` example (inline edit as a template component): <https://dadhi.github.io/dmax/examples/wc-inline-edit.html>
- `form-upload` example (multipart `FormData`, multi-button submitter intent & form-associated Shadow WC): <https://dadhi.github.io/dmax/examples/form-upload.html>
- `table-query-vt` example (URL-synced filter/sort via `^query`, `^vt` View Transitions & stateful keyed reorder): <https://dadhi.github.io/dmax/examples/table-query-vt.html>
- `devtools-xray` example (interactive 2D/3D X-Ray DevTools playground with live traffic, routes & WC props): <https://dadhi.github.io/dmax/examples/devtools-xray.html>
- `kanban-dnd` example (pointer & keyboard drag-and-drop with View Transitions, server WIP limits & multi-tab SSE): <https://dadhi.github.io/dmax/examples/kanban-dnd.html>
- `ai-chat-stream` example (streaming AI token deltas over one POST, tool calls & instant abort): <https://dadhi.github.io/dmax/examples/ai-chat-stream.html>
- `command-palette` example (`Cmd+K` native `<dialog>`, server search, `CSS.highlights` & `CommandEvent`): <https://dadhi.github.io/dmax/examples/command-palette.html>
- `wizard-flow` example (zero-JS multi-step branching wizard with `^vt.forward`/`^vt.backward` directional View Transitions): <https://dadhi.github.io/dmax/examples/wizard-flow.html>
- `big-table` example (10,000-row live trading grid with 16-tick SVG sparklines, sparse SSE ticks & `commandfor` sorting): <https://dadhi.github.io/dmax/examples/big-table.html>
- `gpu-hud-island` example (sovereign `dmWc` WebGPU → WebGL2 → Canvas 2D swarm, OKLCH theme uniforms, HTML-in-Canvas / CSS-3D HUD & SSE `<svg>` radar): <https://dadhi.github.io/dmax/examples/gpu-hud-island.html>
- `ipfs-local-first` example (Helia-style SHA-256 verified `/ipfs/<cid>` fetch, offline Service Worker + mutation queue replay & `BroadcastChannel` SSE): <https://dadhi.github.io/dmax/examples/ipfs-local-first.html>

## Design

- tiny, HTML-first, signal-driven, batteries-included, no build step
- the server owns application state: when the server sends markup, morphing makes the DOM match it (including unfocused form controls); client signals hold local UI state (filters, dialogs, drafts, request status) and opt-in bindings
- working order: semantic HTML, then CSS, then dmax for dataflow, then imperative JS only at foreign-library boundaries
- few small orthogonal features over many special cases
- read-source mods compose as a pipeline (left-to-right): selectors (`^el`, `^sel`, `^sel-all`) pick a value source, transforms (`^attrs`) map it, `^` extracts a sub-path or array index
- write modes (`^replace`, `^merge`, `^append`, `^prepend`, `^inc`, `^dec`, `^toggle`) fall back to `^replace` when a mode does not fit the target values
- no backend SDK required; see `protocol.md` for the plain HTML/JSON/SSE contract

## Quick start

```html
<script src="./dmax.js"></script>

<div data-m-si='{"count":0,"user":{"name":"Ada"},"theme":{"cellSize":4.5}}'></div>

<button data-m-ex:count^inc@.click>+1</button>
<span data-m-ex:.@count></span>

<input data-m-ex@.^rw@user.name>
<strong data-m-ex:.@user.name></strong>

<div data-m-ex:.style.size-cell@theme.cell-size="val + 'rem'"></div>

<ul data-m-it@items>
  <template><li data-m-ex:.="$it"></li></template>
</ul>

<button data-m-get^json^stat.req:result@.click="'/api/data'">Load</button>
<span data-m-sh@req.busy>Loading</span>
```

## Directives

| Directive | Purpose |
| --- | --- |
| `data-m-si` | initial signal state (`^persist` / `^persist.<key>` for `localStorage`, `^session` for `sessionStorage`, `^query` for URL query sync via `replaceState`, `^query.push` for `pushState` history entries) |
| `data-m-ex` | read/write signals and DOM props through expressions |
| `data-m-cl` | toggle classes from signals |
| `data-m-sh` | show/hide elements (`^hidden` toggles the native `hidden` attribute with zero inline style writes; `^until-found` sets `hidden="until-found"`) |
| `data-m-it` | render client-local array items from templates; add `^key.<prop>` (or `^key` for primitives) for keyed LIS reconciliation with `moveBefore` DOM/focus preservation (for server-backed lists, prefer server-rendered `dm-element` + `data-m-v`) |
| `data-m-wc` | declare web components from templates |
| `data-m-no` | skip scanning and/or morphing |
| `data-m-get` / `data-m-post` / `data-m-put` / `data-m-patch` / `data-m-delete` | declarative actions |
| `data-m-dbg` | debug-render current signal state |

## Grammar

```
data-m-<verb>[^mods][:target][@trigger][+input][=expression]
```

Tokens:
- `:target` -- signal/prop target
- `@trigger` -- signal/event/special trigger
- `+input` -- action input
- `^mod` -- modifier
- `!name` -- negation
- `$it` / `$ix` -- current item/index in `data-m-it` template

`data-m-ex:.@count` is shorthand for `data-m-ex:.@count="val"`.

On `data-m-ex`, `data-m-sh`, and `data-m-cl`, omitting `@...` auto-subscribes to every `dm.*` and `wc.*` signal path referenced in the expression (e.g. `data-m-ex:.="dm.a + dm.b"`, `data-m-ex:.="wc.price * wc.qty"`, or `data-m-sh="dm.open && !dm.err"`). Add `^once` to evaluate once without subscribing, or write explicit `@...` triggers for exact control.

## CSP & Trusted Types

Common expressions (`dm.rows[0].cells[1].v`, binary/chained `+` string concat, ternary with binary branches, `el.*`/`trig.*`/`wc.*`) run on a **zero-eval fast path** (`tryFastFn`) without calling `Function` or injecting scripts. For complex JS expressions under a Content-Security-Policy without `'unsafe-eval'`, put the page's script nonce on the root element (`<html data-nonce="...">`, matching `script-src 'nonce-...'`) so dmax compiles them once through a nonce'd `<script>` instead.

Under `require-trusted-types-for 'script'`, `dmax.js` and `dm-tools.js` route all HTML/script template writes through `globalThis.dmTrustedPolicy` if supplied, or automatically create `'dmax'` / `'dmax-tools'` policies (falling back to `trustedTypes.defaultPolicy`).

## No-build ESM & TypeScript

`dmax` is **no-build first**: `<script src="./dmax.js"></script>` works straight from disk or CDN. For native `<script type="module">`, Deno, Bun, or bundlers, zero-build ESM shims (`dmax.mjs`, `dm-style.mjs`, `dm-tools.mjs`) and hand-crafted `.d.ts` declarations are included with zero compilation step:

```html
<script type="module">
  import { dmSet, dmWc, dmFetch } from './dmax.mjs'
  import dmStyle from './dm-style.mjs'
</script>
```

## Helpers

dmax auto-scans `document.body` on page load. Call `dmScan(root)` for fresh markup (`root` may be an element or `ShadowRoot`).

Imperative helpers for dynamic code paths: `dmSet(...)`, `dmBatch(fn)`, `dmSub(...)`, `dmScan(...)`, `dmEl(id)`, `dmSel(...)`, `dmSelAll(...)`, `dmWc(...)`, `dmJsos(val)`, `dmAct(...)`, `dmFetch(url, opts)` / `dmFetch.abort(key)`. Multi-key `dmSet({...})`, `dm-signals` patches, and `^stat` lifecycle updates automatically run inside `dmBatch` so multi-signal bindings flush once with zero torn intermediate states.

`dmFetch(url, opts)` runs a programmatic HTTP or SSE request using the same signal/DOM patching pipeline as `data-m-get`/`data-m-post` (ideal for delegated handlers, `keydown`, `popstate`, `resize`, or `.then()`/`.finally()` flows). Options: `method`, `send` (`'all'` non-`_` signals | `string[]` | `RegExp` | plain object), `headers`, `body`, `sse`, `openHidden` (default `false`: pauses SSE while `document.hidden`), `retry` (ms; honors RFC 9110 `Retry-After` on `429`/`503` and wakes immediately on `online`), `retryMax`, `key` (cancels any prior in-flight request with the same key), `signal`, `timeout` (ms; resolves `{ ok: false, aborted: true, timedOut: true }`), `stat` (status signal root; a newer request with the same `stat` cancels the older one, as actions do), `mode`, `selector`, `vt`, `safe`, `priority`. Active SSE streams automatically pause on `pagehide` for **bfcache** eligibility and resume on `pageshow (persisted)` with `Last-Event-ID`. Same-origin requests automatically add `dm-request: 1`.

> Note on HTML attribute case: browsers lowercase attribute names before dmax reads them, so signal/status names embedded inside attribute keys (`^rw@my_input`, `^stat._btn`) should use lowercase or kebab-case (`^rw@my-input` -> `myInput`), not camelCase.

## Common patterns

```html
<!-- one-way signal -> element -->
<input data-m-ex:.@user.name>

<!-- one-way element -> signal -->
<input data-m-ex:user.name@.input="val">

<!-- two-way sync -->
<input data-m-ex@.^rw@user.name>

<!-- class toggling -->
<div data-m-cl+active+!inactive@is-active></div>

<!-- show/hide -->
<p data-m-sh@is-visible></p>
<p data-m-sh="dm.open && !dm.err"></p>
<p data-m-sh^hidden="dm.open"></p>
<p data-m-sh^until-found="dm.open"></p>

<!-- list rendering -->
<ul data-m-it@posts>
  <template><li data-m-ex:.="$it.title"></li></template>
</ul>

<!-- ^jsos for JSON-as-attr on custom elements -->
<game-board data-m-ex:.state^jsos@board-state></game-board>

<!-- ^raf: coalesce to next frame -->
<input data-m-ex:preview@.input^raf="val">
```

CSS custom property binding: any `style.*` target that doesn't match a known CSS prop falls through to `style.setProperty('--<kebab>', val)`.

For explicit custom property names, write the leading `--` in the dKey:

```html
<div data-m-ex:.style.--accent-color@accent></div>
<div data-m-ex:.style.--gap-2@theme.gap="val * 2"></div>
```

The leading `--` is preserved verbatim and not mangled by camel/kebab conversion.

## Read modifiers (pipeline)

Read mods compose left-to-right. The first selector picks a value source; transforms map it; `^` extracts a sub-path or array index.

| Mod | Source |
| --- | --- |
| `^.foo` | sub-path of trigger value (universal) |
| `^.[0]` / `^.[-1]` | array index after `^sel-all` or `^attrs` |
| `^ev.foo` | event detail (event triggers only) |
| `^si.root.path` | arbitrary signal (not just trigger) |
| `^el.id` | element selector (trigger element, or by id) |
| `^sel.x` | DOM query, first match |
| `^sel-all.x` | DOM query, all matches (array) |
| `^attrs.prefix` | attribute list (array; with `^sel-all`, array of arrays) |
| `^const.X` | constant: `^const.42`=42, `^const.hello`="hello", `^const.true`=true |
| `^is.X` / `^!is.X` | equality transform to boolean (`val == X` / `val != X`) |
| `^if.T` / `^!if.T` | truthy projection (`val ? T : null` / `!val ? T : null`) — composes as `^is.all^if.page` |
| `^else.F` | null/empty fallback (`val == null \|\| val === '' ? F : val`) — composes as `^if.yes^else.no` |
| `^null` / `^true` / `^false` / `^undefined` | shorthand constants |

Coercion mods (applied after pipeline): `^num`, `^str`, `^bool`, `^jsos`.

Default value source per trigger:
- signal trigger (`@foo`): signal value
- event trigger (`@.click`): trigger element (default prop)
- special trigger (`@_init`, `@_window.E`, etc.): trigger element or window/document/form

```html
<!-- sub-path of signal value -->
<span data-m-ex:.@user.name>

<!-- element prop via universal path -->
<span data-m-ex:.@.input^.target.value>

<!-- event detail sub-path -->
<span data-m-ex:.@.click^ev.detail.msg>

<!-- constants -->
<span data-m-ex:out@_init^const.42>
<span data-m-ex:out@_init^true>
<span data-m-ex:out@_init^const.null^bool>

<!-- pipeline: select element by id, read default prop -->
<span data-m-ex:out@.click^el.other>

<!-- pipeline: query all, get .length -->
<span data-m-ex:count@_init^sel-all..item^.length>

<!-- pipeline: query, get attrs, take first -->
<span data-m-ex:out@_init^sel-all..item^attrs.data-m-^.[0]>
```

## Web components

Two ways to define a custom element:

```html
<!-- in-page template -->
<template data-m-wc="my-card">
  <article><slot></slot></article>
</template>
```

```js
// separate file
dmWc('my-card', '<article>...</article>')
// or with a template element
dmWc(tplElement, 'my-card')
```

Drive host props with normal `data-m-ex`:

```html
<my-style-panel
  data-m-ex:.open@panel.open
  data-m-ex:.root-selector@panel.root-selector>
</my-style-panel>

<mx-uplot data-m-ex:chart-last^merge@.point="{ from: 'chart-1', ...val }"></mx-uplot>
```

### Shadow DOM, typed attributes, `wc.*` scope & morph islands

Declare shadow DOM (`^dom` / `^dom.open` / `^dom.closed`), morph-protected children (`^no-children`), and typed reactive attributes (`data-m-wc-props="count:num open:bool cfg:json label"`) directly on `<template>` or via `dmWc(name, html, opts)`:

```html
<template data-m-wc^dom.open="dm-copy-btn" data-m-wc-props="text reset-ms:num">
  <style>:host { display: inline-block; }</style>
  <button data-m-cl+copied="wc.copied" data-m-ex:_wc.copied@.click="true"><slot>Copy</slot></button>
</template>
```

- Shadow `<style>` blocks are compiled once into a shared `CSSStyleSheet` (`adoptedStyleSheets`) across all instances; pre-rendered Declarative Shadow DOM (`<template shadowrootmode="open">`) hydrates without duplicating content.
- `wc` is passed into expressions alongside `dm` (`(dm, el, trig, val, detail, wc)`), and triggerless `data-m-ex`/`data-m-sh`/`data-m-cl` auto-subscribe to `wc.*` paths on both custom elements and plain `<div data-m-si:_wc='...'>` scopes.
- Per-instance async actions (`^stat._wc.req:_wc.hits`) and lists (`data-m-it@_wc.hits`) stay isolated per host.
- `data-m-no^children` (or `^no-children` / `ignoreChildren: true`) lets server morphs update host attributes without wiping client-owned children (canvas/SVG/chart islands).
- Optional JS config on `dmWc`: `{ props, mode, delegatesFocus, formAssociated, ignoreChildren, setup(host, { root, wc, internals, get, set, emit, state }), onMove, onFormReset, onFormDisabled }`. See [`wc.md`](wc.md), [`examples/wc-standalone.html`](examples/wc-standalone.html), and [`examples/wc-synergy.html`](examples/wc-synergy.html) for details and why Tier 3 features (JS `render()` VDOM, Shadow-first defaults, reflection DSLs) are intentionally left out.

Use `:_wc` as a signal root to keep state on the host instead of
the page-level store. Each host gets its own `_wc`; siblings do not
share it.

```html
<my-counter data-m-ex:.text-content@_wc.count>
  <button data-m-ex:_wc.count^dec@.click>-1</button>
  <button data-m-ex:_wc.count^inc@.click>+1</button>
</my-counter>
```

The helpers `dmGetHost(host, path)` and `dmSetHost(host, path, val)`
read and write per-host state. `dmSet` refuses `:_wc` targets to
keep page-level and per-host signals distinct.

## Actions and SSE

### Actions

```html
<button data-m-post^json:result@.click+title="/api/posts">Save</button>
```

All five verbs (`get`, `post`, `put`, `patch`, `delete`) share the grammar above. Literal URL paths (`/api/...`, `https://...`) work unquoted (and compile zero script under a CSP nonce); dynamic URLs use a JS expression (`'/api/items/' + dm.id`). Same-origin requests automatically include `Dm-Request: 1` (override with `^hs` / `^h`; cross-origin requests omit it to stay CORS simple requests).

Request body / content-type:
- `^json` -- `Content-Type: application/json`
- `^text` -- `Content-Type: text/plain`
- `^html` -- `Accept: text/html` (patches DOM by root `id` or mode modifier; add `^vt` to wrap in `document.startViewTransition`)
- `^form` -- `Content-Type: application/x-www-form-urlencoded` (serializes the enclosing `<form>` via `FormData(form, submitter)` when no explicit `+fields` are given; sends raw `FormData` without manual `Content-Type` when `enctype="multipart/form-data"` for file uploads)
- default -- body-less GET/DELETE, or raw body for POST/PUT/PATCH

Response handling:
- `^replace` (default) -- replace signal value
- `^merge` -- merge (objects merge, arrays/strings concat)
- `^append` / `^prepend` -- append/prepend to signal value
- `^inc` / `^dec` -- increment/decrement numeric by `1`, or by an optional numeric/signal step (`^inc.5`, `^dec.0.5`, `^inc.step`, `^inc._wc.step`)
- `^toggle` / `^toggle.a.b[.c...]` -- flip a boolean target value (`!prev`), or cycle typed values (`^toggle.10.30`, `^toggle.compact.comfortable`) without an expression

Headers:
- `^h.<name>` -- set header from named signal (kebab to header-canonical)
- `^hs.<signal>` -- spread a signal object as headers (kebab-cased)
- `^hs-raw` -- paired with `^hs`, preserves exact header key names
- `^auth.<signal>` -- set `Authorization` from signal

URL / body routing:
- `^url.<path>` -- send named signal as query string
- `^body.<path>` -- send named signal as body

Payload:
- `^send-all` -- include all public root signals (`_` prefixed client-local signals are skipped) in body (or query string on GET/DELETE)
- `^patch-all` -- apply matching root signals from response
- `^sync-all` -- combine both
- `+path` + `^spread` -- spread a signal object into payload

Status:
- `^stat.<signal>` -- group lifecycle into `{busy, complete, err, code, open, close, abort}`; actions sharing a `^stat` name cancel each other

Trigger mods: `^once`, `^always`, `^debounce`, `^throttle`, `^raf`, `^prevent`. Actions take every trigger, the special ones below included: `data-m-get:feed@_interval.5000="'/feed'"` polls.

### SSE

Add `^sse` to switch an action into SSE mode. See `protocol.md` for wire shapes.

```html
<div data-m-get^sse^stat.feed@_init="/stream"></div>
<pre data-m-ex:.@feed^jsos.2></pre>
```

SSE events:
- `dm-element` -- raw HTML, default mode `outer`, target from root `id` (multi-root patches may carry per-element `data-m-mode` / `data-m-target`; multiple `dm-element` frames in one SSE batch coalesce into a single `^vt` View Transition; multiline HTML such as `<pre><code>` must prefix each line with `data: ` or escape `\n` as `&#10;`)
- `dm-elements` -- named `data:` fields (`html` / `dmElements` / `elements`, `selector`, `mode`, `useViewTransition`)
- `dm-signals` -- raw JSON signal patch (JSON Merge Patch; `null` deletes)
- `dm-close` -- closes the stream cleanly without triggering reconnects

SSE lifecycle:
- `^stat.<signal>` tracks `open`/`close` (on a `^sse` binding `busy` turns false once the stream is open; a command whose answer is SSE stays busy until it ends).
- `^sse` pauses while `document.hidden` and reopens on `visibilitychange` by default; add `^open-hidden` when background updates must stay live.
- `^retry.N` sets the reconnect delay (jittered 0.5N to 1.5N ms, overridable by SSE `retry:`). Final `4xx` responses (except `408` and `429`) and `dm-close` stop retrying. Standard SSE `id:` is sent back as `Last-Event-ID` on reconnect.
- `data-m-v` on a server-rendered element skips subtree diffing when live and incoming tokens match.

Uses `fetch` + `ReadableStream`: custom headers, request bodies, non-GET, explicit reconnect.

### CQRS pattern: SSE on load, POST for commands

A clean CQRS split where the read model arrives over SSE and writes are POSTed as commands:

```html
<!-- read: full state stream on page load, morphs via dm-element -->
<div data-m-get^sse@_init="/api/state"></div>

<!-- write: forms and buttons POST commands -->
<form data-m-post^form@.submit^prevent="/api/cmd">
  <input name="title">
  <button>Save</button>
</form>
<button data-m-post@.click+id="/api/cmd/delete">Delete</button>
```

Works for dashboards refreshed via SSE, collaborative editors, and hypermedia apps where the server is the source of truth: commands ask the server, and the server's render decides the new state (no speculative client mutations fighting server updates). Local-only UI state (filters, dialogs, drafts) lives in `data-m-si` / `_wc` and never touches the server unless explicitly sent.

## Special triggers and targets

| Trigger | Meaning |
| --- | --- |
| `@_init` | fire once at wire-up |
| `@_window.<event>` | listen on `window` |
| `@_document.<event>` | listen on `document` |
| `@_form.<event>` | listen on nearest ancestor form |
| `@_interval.<ms>` | repeated timer |
| `@_timeout.<ms>` | one-shot timer |
| `@_viewed` | fire when element enters viewport |
| `@_media.<feature>[.<value>]` | `matchMedia` trigger (e.g. `@_media.max-width.640px`, `@_media.prefers-reduced-motion`) |

| Target | Meaning |
| --- | --- |
| `:_history.push-state` | call `history.pushState(...)` with expression result |
| `:_history.replace-state` | call `history.replaceState(...)` with expression result |

```html
<button data-m-ex:_history.push-state@.click="[null, '', '#demo']">Push</button>
<span data-m-ex:.@_init@_window.hashchange^.location.hash="val || '#'"></span>
```

Ignore controls: `data-m-no` (skip scan + morph), `data-m-no^scan` (scan only), `data-m-no^morph` (morph only).

The server owns form state: a morph sets every unfocused form control it covers to what the markup states, including a field the user edited. See [form state](protocol.md#form-state-belongs-to-the-server).

## Style helper (`dm-style.js`)

`dm-style.js` is an optional companion for editable design tokens. It wires a single signal to CSS custom properties and provides a reusable panel with range/color inputs, copy/import/reset tools, and help binding.

```html
<script src="./dm-style.js"></script>
<dm-style-panel data-m-si='{"style":{},"stylePanel":{},"oklchHelp":{}}'></dm-style-panel>
<script>
  dmStyle.pin(document.getElementById('app'), {
    signal: 'style',            // signal path for token values
    open: 'style-panel.open',   // html-facing path (maps to dm.stylePanel.open)
    help: 'oklch-help',         // html-facing path (maps to dm.oklchHelp)
    panelName: 'dm-style-panel' // js-facing option name for custom element tag
  })
</script>
```

`pin(root, opts?)` adds declarative `data-m-ex` style wiring on `root`, applies reconciled CSS vars via the style signal, finds or creates the panel, and binds open/help. Defaults: `signal: 'style'`, `open: 'style-panel.open'`, `help: 'oklch-help'`, `panelName: 'dm-style-panel'`.

See `style.md` for the full API and `examples/style-starter.html` for a 5-minute setup.

## Comparison

How `dmax` compares against the smallest and fastest hypermedia and declarative HTML runtimes (zero-dep single bundle vs. multi-plugin stacks):

| Capability | `dmax` | Datastar `1.0.5` | `htmx 4` + `hx-sse` | `htmx 2` + `idiomorph` + `sse` | Alpine `3` + `ajax` + `morph` | `fixi` + `paxi` + `ssexi` |
| --- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Brotli (`-11`)** | **19.9 KB** | 12.5 KB | 13.5 KB | 19.9 KB | ~21 KB *(17.6 KB core)* | 2.8 KB |
| **Signals / local state** | ✅ (`data-m-si`, `_wc`) | ✅ | ❌ | ❌ | ✅ (`x-data`) | ❌ |
| **Inline expressions & 2-way sync** | ✅ (`data-m-ex`, `^rw`) | ✅ | ❌ | ❌ | ✅ | ❌ |
| **Client keyed lists** | ✅ (`data-m-it`) | ❌ *(server)* | ❌ *(server)* | ❌ *(server)* | ✅ (`x-for`) | ❌ *(server)* |
| **Web Components** | ✅ (`data-m-wc`, DSD) | Interop | Manual | Manual | Manual | Manual |
| **HTTP actions & SSE** | ✅ (`fetch` + stream) | ✅ (`fetch` + stream) | ✅ (`fetch` + `hx-sse`) | ✅ (XHR + `EventSource`) | Plugin (`alpine-ajax`) | ✅ (`fixi` + `ssexi`) |
| **DOM morph + form ownership** | ✅ (**4/4** controls) | ✅ *(3/4: keeps checkbox)* | ✅ *(3/4: keeps checkbox)* | ✅ (**4/4** controls) | Plugin (`@alpinejs/morph`) | ✅ *(1/4)* |
| **Strict CSP (`no unsafe-eval`)** | ✅ (`data-nonce`, 0-script fast-path) | ❌ *(eval)* | ✅ *(no exprs)* | ✅ *(no exprs)* | Separate CSP build | ✅ *(no exprs)* |

*Other notable reference points:* **VanJS** (~1.0 KB br) and **petite-vue** (~5.4 KB br) cover tiny client reactivity without HTTP/SSE/morphing; **Hotwire Turbo** (~21 KB br, needs Stimulus for local state) and **Unpoly** (~35–42 KB br) target heavier server-driven stacks.

## Benchmarks

Measured with `npm run bench:browser` (zero-dependency loopback HTTP + SSE harness driving real headless Chrome over CDP — no JSDOM emulation). Following Alex Russell's P75 mobile baseline budgets (`infrequently.org`, targeting ~$300 Android / Celeron hardware where total first-load JS must stay well under ~350 KiB compressed and synchronous frames under 50 ms), we report both **CPU `4x` mobile-throttled** and **CPU `1x` desktop** numbers alongside cold-start parse+scan boot latency.

### Bundle size

Exact deterministic byte counts (`tools/vendor/manifest.json` pinned bundles):

| Library | Raw | Gzip (`-9`) | Brotli (`-11`) | Included in bundle |
| --- | ---: | ---: | ---: | --- |
| `dmax` (`dist/dmax.min.js`) | 53.2 KB | 21.9 KB | **19.9 KB** | signals, expressions (0-eval fast-path), `data-m-it` lists, `data-m-wc` WCs + streamed DSD, actions, SSE, morph |
| `dmax` (`dmax.js` source) | 112.4 KB | 34.0 KB | 29.6 KB | unminified source |
| Datastar `1.0.5` | 34.8 KB | 13.8 KB | 12.5 KB | signals, expressions, actions, SSE, morph (no client lists / WC DSL) |
| `htmx 4.0.2` + `hx-sse` | 42.4 KB | 15.0 KB | 13.5 KB | `fetch()` actions, built-in morph, `hx-sse` (no signals / lists / WCs) |
| `htmx 2.0.11` + `idiomorph` + `sse` | 70.4 KB | 22.2 KB | 19.9 KB | XHR actions, `idiomorph` morph, `EventSource` SSE (no signals / lists / WCs) |
| Alpine `3.17.6` *(core only)* | 54.7 KB | 19.4 KB | 17.6 KB | reactive directives & lists (no HTTP actions, SSE, or morph) |
| `fixi` + `paxi` + `ssexi` | 9.2 KB | 3.2 KB | 2.8 KB | minimal actions, SSE, morph (no signals, lists, WCs, or form sync) |

### Runtime latency & cold-start boot (real headless Chrome)

Environment: Chrome `159.0.8154.108`, Node `v24.18.0`, Intel Core i9-8950HK (`win32 x64`).  
Method: `3` interleaved rounds (Latin-square framework rotation to cancel CPU boost drift) × (`5` warmup + `20` measured) = `60` samples per cell in fresh tabs (`5` fresh uncached tabs for `cold-boot-1000`). Every iteration verifies exact DOM sums/row counts and measures event arrival (`ReadableStream` or `EventSource`) through DOM update + forced Blink style/layout flush (`p50` ms, lower is better).

#### CPU `4x` (Alex Russell P75 mobile-throttled baseline)

| Scenario | `dmax` | Datastar `1.0.5` | `htmx 4.0.2` + `sse` | `htmx 2.0.11` + `idio` | `fixi+paxi+ssexi` | Alpine `3.17.6` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `cold-boot-1000` *(1k bound + 500 static)* | **364.6 ms** *(163 ms JS)* | 651.9 ms *(430 ms JS)* | — | — | — | 983.7 ms *(658 ms JS)* |
| `full-morph-small` *(32×32 grid, 1 cell)* | **24.6 ms** *(4/4 form)* | 45.4 ms *(3/4)* | 49.4 ms *(3/4)* | 64.5 ms *(4/4)* | 51.8 ms *(1/4)* | — |
| `full-morph-small (data-m-v stubs)` *(opt-in)* | **18.5 ms** *(6.0 ms DOM)* | — | — | — | — | — |
| `full-morph-large` *(32×32 grid, 220 cells)* | **66.0 ms** *(28.3 ms DOM)* | 96.2 ms | 107.4 ms | 89.5 ms | 80.3 ms *(1/4)* | — |
| `keyed-prepend-100` *(prepend 1, drop tail)* | **6.5 ms** | 10.1 ms | 11.4 ms | 16.2 ms | 11.0 ms | — |
| `keyed-delete-first-100` *(drop head, append 1)* | **6.3 ms** | 10.3 ms | 11.1 ms | 16.2 ms | 25.3 ms | — |
| `keyed-filter-100` *(100 ↔ 50 rows)* | **10.7 ms** | 16.8 ms | 15.8 ms | 20.1 ms | 15.4 ms | — |
| `pointed-oob-4` *(4 targeted SSE fragments)* | **5.3 ms** *(1.0 ms DOM)* | 6.1 ms | 9.7 ms | 10.1 ms | 6.3 ms | — |
| `signals-fanout-200` *(1 click → 200 spans)* | **8.7 ms** *(1.8 ms DOM)* | 13.4 ms *(5.7 ms DOM)* | — | — | — | 21.0 ms *(13.0 ms DOM)* |

#### CPU `1x` (desktop)

| Scenario | `dmax` p50 (p95) | Datastar `1.0.5` | `htmx 4.0.2` + `sse` | `htmx 2.0.11` + `idio` | `fixi+paxi+ssexi` | Alpine `3.17.6` |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `cold-boot-1000` *(1k bound + 500 static)* | **46.7 (61.0) ms** *(17.6 ms JS)* | 65.0 ms *(36.4 ms JS)* | — | — | — | 84.4 ms *(50.1 ms JS)* |
| `full-morph-small` *(32×32 grid, 1 cell)* | **4.1 (5.6) ms** | 7.3 ms | 7.9 ms | 10.9 ms | 9.0 ms | — |
| `full-morph-small (data-m-v stubs)` *(opt-in)* | **2.7 (3.0) ms** | — | — | — | — | — |
| `full-morph-large` *(32×32 grid, 220 cells)* | **8.9 (16.0) ms** | 16.4 ms | 19.0 ms | 15.6 ms | 15.4 ms | — |
| `keyed-prepend-100` *(prepend 1, drop tail)* | **1.0 (1.4) ms** | 1.7 ms | 1.9 ms | 2.9 ms | 2.0 ms | — |
| `keyed-delete-first-100` *(drop head, append 1)* | **1.1 (1.4) ms** | 1.8 ms | 1.9 ms | 3.0 ms | 4.6 ms | — |
| `keyed-filter-100` *(100 ↔ 50 rows)* | **1.2 (2.1) ms** | 2.4 ms | 2.5 ms | 3.3 ms | 2.7 ms | — |
| `pointed-oob-4` *(4 targeted SSE fragments)* | **0.9 (1.1) ms** | 1.2 ms | 1.4 ms | 1.9 ms | 1.0 ms | — |
| `signals-fanout-200` *(1 click → 200 spans)* | **1.5 (2.1) ms** *(0.4 ms DOM)* | 2.4 ms *(0.9 ms DOM)* | — | — | — | 3.5 ms *(2.1 ms DOM)* |

Reproduce locally:

```sh
npm run bench:browser                            # default: 3 interleaved rounds x 30 iters
node tools/bench-browser.js --rounds=5 --cpu=4   # 5 rounds with 4x Chrome CPU throttling
npm run bench:tarpits                            # real-Chrome SSE reconnect & worst-case tarpit suite
npm run bench:morph-sse                          # jsdom micro-bench (no browser needed)
```

## Browser support

`dmax` targets evergreen desktop and mobile browsers with zero polyfills and automatic progressive degradation:

| Bundle | Chrome / Edge | Firefox | Safari | Progressive enhancements & graceful fallbacks |
| --- | --- | --- | --- | --- |
| `dmax.js` | 92+ | 90+ | 15.4+ | `Element.moveBefore()` (Chrome 133+ / Firefox 144+), scoped `el.startViewTransition()` (Chrome 147+, falling back to `document.startViewTransition`), `scheduler.yield()` on heavy SSE bursts (Chrome 129+ / Firefox 142+), and Declarative Shadow DOM hydrate when supported; plain DOM morph and `attachShadow()` otherwise |
| `dm-style.js` | 92+ | 90+ | 15.4+ | Wide-gamut `oklch()` / `color-mix()` on Chrome 111+ / Firefox 113+ / Safari 16.2+, falling back automatically to gamut-mapped sRGB `#hex`/`rgba()` on older browsers; opt-in `exportCss(..., { dual: true })` emits `light-dark()` (Chrome 123+ / Firefox 120+ / Safari 17.5+) |
| `dm-tools.js` | 111+ | 115+ | 16.2+ | Drawer body isolates into a zero-script `about:blank` `<iframe>` and falls back to Shadow DOM automatically under `sandbox="allow-scripts"` or strict `frame-src` CSP; `popover="auto"`, `@starting-style`, `content-visibility: auto`, `long-animation-frame` (Chrome/Edge 123+), `container` timing (`containertiming` attr) & `interaction-contentful-paint` (when supported by `PerformanceObserver`), and Document Picture-in-Picture `↗` pop-out (Chrome/Edge 116+, falling back to `window.open`) all degrade cleanly; 3D stage controls hide automatically when CSS 3D/`DOMMatrix` are unavailable or `data-3d="false"` is set |

## Files

| File | Purpose |
| --- | --- |
| `dmax.js`, `dmax.mjs`, `dmax.d.ts` | main runtime, zero-build native ESM shim & TypeScript declarations |
| `dm-style.js`, `dm-style.mjs`, `dm-style.d.ts` | OKLCH/APCA style engine + floating/inline inspector panel |
| `dm-tools.js`, `dm-tools.mjs`, `dm-tools.d.ts` | 2D/3D X-Ray DevTools overlay (traffic, `Server-Timing`, `/ipfs/:cid` routes, `auditUx()`, `auditMotion()`, WebMCP `document.modelContext`, WC props, RUM) |
| `dist/dmax.min.js`, `dist/dm-style.min.js`, `dist/dm-tools.min.js` | minified builds |
| `index.html` | notebook + live examples |
| `examples/index.html`, `examples/nav.js`, `examples/theme.css`, `examples/sw-offline.js` | grouped examples gallery, shared navigation/theme chrome, token stylesheet & zero-build offline Service Worker |
| `examples/*.html` (20 examples) | core hypermedia patterns, showcases, GPU/HTML-in-Canvas island, IPFS local-first, Web Components, Style Studio, and DevTools X-Ray (offline-ready; `tests/examples.e2e.js` runs them) |
| `asserts.js` | inline assert helpers for notebook tests |
| `protocol.md` | backend wire contract |
| `wc.md` | `data-m-wc` design sketch |
| `style.md` | style-system principles |
| `devtools.md` | `dm-tools.js` design & browser-support notes |

## Development

```sh
npm run build:min
npm run test
npm run bench:browser
```
