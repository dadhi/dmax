# `dm-tools.js` — Universal DevTools & 3D X-Ray Traffic Visualizer

Drop `<script src="dm-tools.js"></script>` (or `dist/dm-tools.min.js`) onto **any** `dmax` page — zero configuration, zero dependencies, zero changes to `dmax.js`, and dogfooded `dm-style` dark OKLCH design tokens.

```html
<script src="dmax.js"></script>
<script src="dm-tools.js"></script>
```

On the example pages, click the `⚡` button in the top navigation bar (or append `?devtools` to any example URL) to lazy-load `dm-tools.js` on demand, or open [examples/devtools-xray.html](examples/devtools-xray.html) for the full multi-endpoint showcase.

The tools see traffic through `fetch` from the moment they load. Loaded on demand, they miss a stream that is already open: its frames and morphs show from its next reconnect. Load `dm-tools.js` before the page opens its streams to see them from the start.

## What It Tracks
- **Traffic, SSE, Errors & Orphaned Targets:** Non-invasively intercepts `fetch()` (including streaming `ReadableStream` SSE frames, network rejections, and fake in-page servers), direct `applyDmaxPatchElements`, and `applyDmaxPatchSigs`. Classifies every packet by semantic role using `dm-style` hues (`GET` cyan, `WRITE` amber, `MORPH` emerald, `SIG` warm gold, `SSE` violet dot for live streams, `ERR` crimson for `4xx`/`5xx`, fetch errors, and orphaned `#missing` morph targets).
- **Exception-First 2D Ambient Pill:** Quiet corner pill (`3D` + `⚡ count · wire`) that escalates only when something non-trivial happens (active `SSE` dot or crimson `ERR` indicator; full RUM/bundle/gzip breakdown in tooltip and `dmTools.snapshot().vitals`).
- **1-Click Inspectable Morph Tags & Overlays (2D & 3D):** Live `[data-dmt-ring]` native 3D-aligned outlines and clickable `#target · bytes` tags pause on hover and open the copyable inline inspector tray directly. `Heat` (morph churn `data-m-v` candidates) and `WCs` overlays work in both 2D and 3D.
- **Signals, Web Components & DM Attrs Drawer:** 4 deduplicated tabs with live counts (`Traffic`, `Signals`, `WC`, `Attrs`) featuring inline `dmSet` signal editing, live boolean/number/string WC prop controls, `[data-m-*]` element locate, native `popover="auto"` `⚙` settings, and a **`↗` Pop-out** button (Document Picture-in-Picture on Chrome/Edge 116+, `window.open` popup on Firefox/Safari) for embedded widgets and dual-monitor debugging.
- **Tiered Isolation & Automatic Fallback:** The HUD mounts on `<html>` in Shadow DOM so it works everywhere (including `sandbox="allow-scripts"` iframes and `file://`), while the open drawer body upgrades automatically to a zero-script `about:blank` `<iframe>` so live traffic lists never re-layout the host page — Trusted-Types and strict `script-src` CSP safe, falling back transparently to Shadow DOM when `frame-src 'none'` or opaque sandboxes block `contentDocument`.
- **Zero-Config Default + 2% Escape Hatches:** Customize via `<script>` attributes (`data-drawer="auto|iframe|shadow"`, `data-3d="false"`, `data-max-events="500"`) or `window.dmToolsConfig = { drawer, enable3d, maxEvents }` before loading. On engines lacking CSS 3D / `DOMMatrix` (or with `data-3d="false"`), 3D buttons and shortcuts strip out automatically while full 2D inspection remains active.

## 3D X-Ray Stage & Card-Catalog (*Kartoteka*) Timeline
Toggle **3D** (or press `Alt+Shift+3`; drawer is `Alt+Shift+D`):
- **Single Wrapping Actionable Top Bar (no hidden scroll, no duplicate indicators):** `Routes` toggle (single count lives on the Routes panel), contextual filter pill, wire bytes + `% saved`, live `🔍 Search`, `Real / 5G / 4G / 3G` network simulator, `0.15× → 1×` speed cycle, `⏸`, `⌫`, `⚙` native popover, plus pinned `3D` and `×` on Row 1 top-right. On narrow screens, secondary controls wrap cleanly to Row 2 so every button stays visible without horizontal scrolling.
- **Full-Width `-45°` Card-Catalog Timeline (`300` events):** Angled cards with right-side-up perpendicular root badges (`GET`/`POST`/`MORPH`/`SIG`) let you read targets, signal previews, and byte sizes before clicking. Hovering slides a card gently along its `-45°` axis right under your cursor for an instant click; clicking opens/keeps open the persistent copyable inline payload tray (`📋 Copy`, `↻ 3D`, `⌖ #target` pills) as you scrub via wheel, scrollbar drag, `◀`/`▶`/`Live ⏭`, or `[`/`]`.
- **Real-Time Ghosts & Mid-Air Lock:** In slow-mo, fast ghost comets show true real-time speed while bold readable plates glide behind (and filtered-out routes appear as muted ghosts). Clicking any flying plate locks it mid-air in the same unified tray (`▶ Go` releases).
- **Morph Highlights & Compact 3D Compass:** Morphed/signaled elements light up with a colored outline and shadow on the page plane, above a receding perspective floor grid, recessed Z-backplane, and draggable `Routes` panel. A compact circular compass directly above `Routes` provides steady discrete pan (`← ↑ ↓ →`), turn (`↶ ↷`), zoom (`− +`), and a single center **`↺`** Reset-to-Default button (plus `Alt+Arrows` / `Alt+=/-` keyboard nudges) with zero jittery touch void-drag hijacking. 3D opens with the page laid out at the window size, scaled to fit between the bars; drag the plane's `⇲` corner (or focus it and use the arrows) to resize it, double-click it for the window size again. A camera move writes only the body's inline style and the stage behind it, so it restyles no other element of the page.
- **Modern Web & Low-Tax Runtime:** Passes `modern-web-guidance legacy-scan` with `0` findings; uses WAAPI compositor motion (`0 Hz` idle `rAF`), append-only keyed timeline & traffic DOM with `content-visibility: auto`, active-tab-only cached DOM scans, coalesced burst renders, and guarded `PerformanceObserver('long-animation-frame')` jank detection. Supports `prefers-reduced-motion`, `forced-colors`, keyboard navigation, and `aria-live`. Benchmark via `npm run bench:devtools`.

## Programmatic API (`window.dmTools`)
- `dmTools.show()` / `hide()` / `toggleVisible()`: show/hide the entire DevTools HUD (starts minimized when launched from the example nav button)
- `dmTools.open(from?)` / `close()` / `toggle(from?)` / `popout()`: the drawer grows out of `from` (the element that opened it) and shrinks back into it on close; `popout()` detaches or re-docks the drawer window
- On a page with the Style Studio, `dmStyle.pin(root, { tools: '/dm-tools.js', ... })` puts a `⚡` DevTools switch beside the style icon: nothing loads until it is switched on
- `dmTools.set3d(on)` / `toggle3d()`
- `dmTools.setView({ ry, rx, tx, ty, tz, scale, vw, vh, opacity, hudOpacity, slowMo, net, solo, showGhosts, showLanes, showOutlines, showExcerpts, showWcs, showHeat })` (`tx`, `ty`, `vw`, `vh` in px; `vw`/`vh` 0 follow the window; a `tx`, `ty` or `scale` given here wins over the fit on entering 3D)
- `dmTools.setFilter({ kind, endpoint, query })`
- `dmTools.auditMotion(root?)` / `dmTools.auditUx(root?)`: live runtime audits for compositor/motion ergonomics and UX anti-slop invariants (overflow, unnamed controls, tiny touch targets, clipped pinned controls, toolbar sibling overlaps)
- `dmTools.snapshot({ limit?, motion?, ux? })`: structured JSON telemetry (signals, routes, morphs, no-ops, `Server-Timing`, Core Web Vitals, optional motion/UX audits); auto-registered with WebMCP (`document.modelContext ?? navigator.modelContext`) as `dmax_devtools_snapshot`
- `dmTools.replay(eventId?)`, `dmTools.highlight(elOrSel, kind?, label?)`, `dmTools.pause(on?)`, `dmTools.clear()`, `dmTools.getState()`, `dmTools.destroy()`
