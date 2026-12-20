# `dm-tools-sw.js` — Opt-In Service Worker DevTools Companion (`dmax` Dogfooded)

An optional, zero-dependency Service Worker (~4 KB raw) that captures HTTP & SSE traffic **off the main thread from frame 1** and serves a declarative **`dmax`-powered** DevTools UI at `/__dmt__/ui`.

## Why Use It (vs. Default `dm-tools.js`)
- **Near-zero observer effect:** On a 10,000-DOM-element `dmax` app receiving 30 Hz SSE bursts, running the SW + isolated `<iframe>` viewer measured **+1.6% total main-thread Task time** (`1,524 ms → 1,548 ms`), **`0` Long Animation Frames**, and **`18 ms` JS** (vs. `19 ms` baseline).
- **Frame-1 stream capture:** Captures streams opened on initial page load even before you open `/__dmt__/ui`, solving late-load stream blind spots.
- **Pure `dmax` dogfooding:** `/__dmt__/ui` renders exclusively through `dmax.js` (`data-m-get^sse@_init="/__dmt__/stream"`, `data-m-v` keyed `dm-element` rows, `dm-signals`, and pure CSS `[data-f]` attribute filtering) inside an isolated Document (`<iframe>`, separate tab, or Document Picture-in-Picture).

## Trade-Offs (Why It Is Opt-In)
- Requires HTTPS or `localhost` (does not run on `file://`).
- Captures real network `fetch()` / SSE traffic only — does **not** see in-page `window.fetch` mocks, `dm.*` signals, `_wc` props, `[data-m-*]` attrs, or `morphMs` (use `dm-tools.js` for those and for 3D X-Ray).
- One active Service Worker per scope — if your app already has a PWA Service Worker, compose it via `importScripts()` below instead of registering a second SW.

## Usage

### 1. Standalone Registration (Development / Apps Without an Existing SW)
Serve `dm-tools-sw.js` from your origin root (optional query params: `?prefix=/api/&dmax=/dmax.js`):

```js
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/dm-tools-sw.js?prefix=/api/')
}
```

Then open **`/__dmt__/ui`** in a separate tab, an isolated `<iframe>`, or a floating Document Picture-in-Picture window:

```html
<iframe src="/__dmt__/ui" title="dmax SW DevTools" style="position:fixed;right:14px;bottom:14px;width:440px;height:420px;border:1px solid #334155;border-radius:10px"></iframe>
```

### 2. Composing Inside an Existing PWA Service Worker
```js
self.DM_TOOLS_SW_MANUAL = true
importScripts('/dm-tools-sw.js')

self.addEventListener('fetch', (event) => {
  if (self.dmToolsSwHandle(event)) return
  // ...your existing PWA fetch handler...
})
```

### 3. Embedded Widgets, Multi-Tab Isolation & Browser Support
- **Never register a root-scoped SW from an embedded `dmax` widget inside a same-origin host dashboard:** a root Service Worker intercepts requests from the parent host app too. Use `dm-tools.js` (with `↗` pop-out) for embedded widgets, or restrict the SW to a dedicated subpath with `?prefix=/widget-api/` and open `/__dmt__/ui?client=<clientId>` to isolate traffic to a single window/frame (`FetchEvent.clientId`).
- **Browser support:** Chrome/Edge 111+, Firefox 113+, Safari 16.2+ (requires HTTPS or `localhost`, Service Workers, and `ReadableStream.tee()`).
