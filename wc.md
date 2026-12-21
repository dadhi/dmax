# `data-m-wc`

Keep this narrow, HTML-first, and aligned with the core `dmax` dataflow model.

## Scope

`data-m-wc` declares a custom element from a `<template>` (or via `dmWc(...)`).
`data-m-ex` drives host props, attributes, and events.

This keeps the split clear:
- `data-m-wc` defines the element boundary (shadow mode, typed attributes, optional `setup` lifecycle)
- `data-m-ex` / `data-m-sh` / `data-m-cl` / `data-m-it` / `data-m-get` drive everything inside and around it

Examples:
- [Standalone Web Components](examples/wc-standalone.html) — zero-JS counter, Shadow DOM copy button (`adoptedStyleSheets`), Declarative Shadow DOM hydration, form-associated Shadow input, and Tier 3 design boundaries.
- [WC + Hypermedia Synergy](examples/wc-synergy.html) — live server morph + `ignoreChildren` SVG graph island, server-patched HTML binding into host `wc.*`, isolated per-instance async search (`^stat._wc.req` + `data-m-it@_wc.hits`), and `setup()` drag/cleanup lifecycle.

## Template declaration & typed attributes

```html
<template data-m-wc="dm-counter" data-m-wc-props="count:num step:num label">
  <strong data-m-ex:.="wc.label || 'Counter'"></strong>
  <button data-m-ex:_wc.count@.click="wc.count - wc.step">-</button>
  <span data-m-ex:.="wc.count"></span>
  <button data-m-ex:_wc.count@.click="wc.count + wc.step">+</button>
  <slot></slot>
</template>

<dm-counter count="3" step="1" label="Apples"><span>Caption</span></dm-counter>
```

Behavior:
- registers the custom element if not already defined
- parses `data-m-wc-props` (`name[:type]`, kebab-case attributes map to camelCase JS props and `_wc` keys):
  - default: string
  - `:num`: numeric (`''`/`null` -> `0`)
  - `:bool`: HTML boolean (`null`/`'false'`/`'0'` -> `false`, present/`''`/`'true'` -> `true`)
  - `:json`: `JSON.parse` (null-safe)
- observes listed attributes via `observedAttributes` + `attributeChangedCallback`; mutating the HTML attribute (including via server morph!) or setting the JS prop updates `_wc.<prop>` reactively and dispatches a `CustomEvent`
- clones template content into each instance once on connect (unless Declarative Shadow DOM already populated `shadowRoot`)
- scans and wires the content with dmax

Default stance:
- light DOM first (native `<form>`, global styles, accessible ID references work for free)
- use CSS `@scope (<tag>) to (.slot-body)` ("donut scoping") when a Light-DOM WC needs local style boundaries without bleeding into projected slot children — no Shadow DOM required
- shadow DOM only when hard style or widget isolation is genuinely needed

## Shadow modes, shared CSS & DSD hydration

Opt a WC into shadow DOM declaratively or via `dmWc(...)`:

```html
<template data-m-wc^dom.open="dm-copy-btn" data-m-wc-props="text reset-ms:num">
  <style>:host { display: inline-block; } button.copied { background: var(--accent, green); }</style>
  <button data-m-cl+copied="wc.copied" data-m-ex:_wc.copied@.click="true"><slot>Copy</slot></button>
</template>
```

- `^dom` or `^dom.open` attaches an open shadow root; `^dom.closed` attaches a closed shadow root.
- **Constructable Stylesheets (`adoptedStyleSheets`)**: in shadow mode, `<style>` tags inside the `<template>` are compiled once at definition time into a single shared `CSSStyleSheet` adopted by every instance (zero per-instance CSS parsing; falls back cleanly to `<style>` in environments without `adoptedStyleSheets`).
- **Declarative Shadow DOM (DSD)**: if an instance already has an SSR `<template shadowrootmode="open">` shadow root on connect, `dmax` skips cloning the client template (no duplication, no FOUC) and wires the server-rendered shadow tree in place.
- **Closed shadow cleanup**: `disconnectedCallback` tears down signal subscriptions and listeners inside both open and closed shadow roots.

## Per-host state (`:_wc`) and `wc.*` expression scope

Use `:_wc` as a signal root to keep state on the nearest host (custom element or any element initialized with `data-m-si:_wc='...'`) instead of the page-level signal store.

Inside expressions (`data-m-ex`, `data-m-sh`, `data-m-cl`, `data-m-si`, action URLs), `wc` is passed as the 6th argument (`(dm, el, trig, val, detail, wc)`), and triggerless `data-m-ex`/`data-m-sh`/`data-m-cl` automatically infer `@_wc.*` subscriptions from `wc.*` references — just like `dm.*`:

```html
<span data-m-ex:.="wc.price * wc.qty"></span>
<span data-m-sh="wc.open"></span>
```

Per-host state works across the entire directive set:
- `data-m-ex:_wc.count^inc@.click`
- `data-m-get^debounce.200^stat._wc.req:_wc.hits@.input="'/search?q=' + encodeURIComponent(wc.q)"`
- `<ul data-m-it@_wc.hits><template><li data-m-ex:.="$it.name"></li></template></ul>`
- plain HTML rows without any custom element: `<li data-m-si:_wc='{"open":false}'><button data-m-ex:_wc.open@.click="!wc.open">Toggle</button><div data-m-sh="wc.open">...</div></li>`
- public helpers `dmGetHost(host, path)` and `dmSetHost(host, path, val)` (while `dmSet` intentionally refuses `:_wc` targets).

Because `_wc` resolves lexically up the DOM at runtime (including across open/closed shadow boundaries), HTML fragments patched later by SSE/morph into a WC host can immediately bind `wc.*` with zero compile-time variable rewriting.

## Morph cooperation (`data-m-no^children` / `ignoreChildren`)

When a server morph updates a region containing an interactive client island (canvas, SVG graph, chart, editor), you usually want server-driven **attributes** on the host to update while preserving the **client-owned children** inside it:

- On any element: `<div id="map" data-m-no^children data-focus="auth"><canvas></canvas></div>`
- On a declarative WC: `<template data-m-wc^no-children="dm-map" data-m-wc-props="focus">...</template>`
- On an imperative WC: `dmWc('dm-map', html, { props: 'focus', ignoreChildren: true, setup(...) { ... } })`

During `morph`, host attributes are still diffed (triggering `attributeChangedCallback` -> reactive `_wc` updates), while the element's child tree is left completely untouched.

## JS options, `setup()` lifecycle & form-associated Shadow inputs

When a component needs imperative hooks (canvas/SVG/pointer/ResizeObserver/third-party widget or form-associated Shadow input), pass an options object to `dmWc`:

```js
dmWc('dm-tag-input', '<input data-m-ex:.value="wc.value || \'\'">', {
  props: 'value',
  mode: 'open',           // 'open' | 'closed' (or omit for Light DOM)
  delegatesFocus: true,
  formAssociated: true,   // attaches ElementInternals, auto-syncs `value` via setFormValue
  ignoreChildren: false,  // true => morph updates host attrs only, preserves children
  setup(host, { root, wc, internals, get, set, sub, emit, state }) {
    // sub(path, fn) watches _wc.<path> (or '' for any _wc change) and auto-cleans on disconnect
    // state(name, on) toggles CustomStateSet (:state(name)) via ElementInternals
    // runs on connect; return a cleanup fn called on real disconnect
    return () => { /* dispose listeners/observers */ }
  },
  onMove(host) { /* connectedMoveCallback for Node.moveBefore() */ },
  onFormReset(host) { host.value = host.getAttribute('value') || '' },
  onFormDisabled(host, disabled) { /* toggle inner input */ }
})
```

Lifecycle semantics:
- `disconnectedCallback` defers cleanup via `queueMicrotask` and checks `this.isConnected`: synchronous DOM moves (`parent.appendChild(el)` / morph reorders) keep live state and do **not** run teardown.
- Real removal invokes the `setup` cleanup function and unbinds all listeners and signal subscriptions (including inside closed shadow roots).
- Re-attaching a removed instance re-wires bindings and re-runs `setup` without duplicating the cloned template DOM.

## Intentionally out of scope (Tier 3)

Evaluated against Lit, Datastar Rocket, and Enhance and deliberately excluded from `dmax` core:
- **JS `render()` / VDOM / tagged template engine**: duplicates HTML parsing and fights server-rendered hypermedia + strict CSP nonces. Use server HTML + `dmax` morph, or `data-m-it` for local client arrays.
- **11-type attribute reflection/serialization DSL**: reflecting internal state back to DOM attributes causes attribute thrashing during morphs. Four coercers (`string`, `:num`, `:bool`, `:json`) cover HTML attributes; pass complex objects via JS properties (`data-m-ex:.cfg@chart`).
- **Shadow DOM by default**: breaks page CSS, native `<form>` submission, and cross-element ARIA ID references. Default to Light DOM; opt into `^dom.open` / `^dom.closed` only where isolation pays off.
- **Wrapping server-rendered list rows in WCs**: adds custom-element upgrade and lifecycle overhead per row. Use plain HTML with `data-m-si:_wc='...'` and `wc.*` instead.

## Soft navigation recipe (Navigation API + `dmFetch`)

Now that the `Navigation` API and `@view-transition { navigation: auto; }` are cross-browser Baseline (2026), apps that want SPA-like partial page swaps without a client router can wire `navigation` directly to `dmFetch` (~10 lines; degrades to plain MPA navigation on older browsers):

```js
if ('navigation' in window) {
  navigation.addEventListener('navigate', (e) => {
    if (!e.canIntercept || e.hashChange || e.downloadRequest || e.formData) return
    const url = new URL(e.destination.url)
    if (url.origin !== location.origin) return
    e.intercept({
      async handler() {
        await dmFetch(url.pathname + url.search, { signal: e.signal, headers: { 'x-dm-partial': '1' } })
      }
    })
  })
}
```

> **Scoped Custom Element Registries** (Baseline Oct 2026: Safari 26+, Chrome 146+, Firefox 159+): when embedding versioned `dmax` widgets in multi-team or micro-frontend hosts, isolate tag names inside `host.attachShadow({ mode: 'open', customElementRegistry: new CustomElementRegistry() })` rather than polluting global `window.customElements`. Keep Light DOM + CSS `@scope` as the default for normal app components.
