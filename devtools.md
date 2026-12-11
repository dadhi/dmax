# `dm-tools.js` — Universal DevTools & 3D X-Ray Traffic Visualizer

Drop `<script src="dm-tools.js"></script>` (or `dist/dm-tools.min.js`) onto **any** `dmax` page — zero configuration, zero dependencies, and zero changes to `dmax.js`.

```html
<script src="dmax.js"></script>
<script src="dm-tools.js"></script>
```

On the example pages, click the `⚡` button in the top navigation bar (or append `?devtools` to any example URL) to lazy-load `dm-tools.js` on demand, or open [examples/devtools-xray.html](examples/devtools-xray.html) for the full multi-endpoint showcase.

## What It Tracks
- **Traffic & SSE Timeline:** Non-invasively intercepts `fetch()` (including streaming `ReadableStream` SSE frames and fake in-page servers), direct `applyDmaxPatchElements`, and `applyDmaxPatchSigs`. Classifies every packet as `GET`, `WRITE` (`POST`/`PUT`/`PATCH`/`DELETE`), `SSE`, `MORPH`, or `SIGNAL`, with payload excerpts, byte counts, and morph/request timing.
- **Signals & `_wc` Scopes:** Inspects live `dm.*` signals and per-host `_wc` component scopes with live search and inline editing via `dmSet`.
- **DM Attributes Explorer:** Lists every `[data-m-*]` element on the page; click any entry to scroll to and pulse-highlight that element.
- **Metrics & Wire Efficiency:** Displays runtime transfer/compressed size, cumulative wire bytes, live `gzip` compression ratio (via `CompressionStream` when supported), wire bytes saved vs full-page reload, median morph duration, and dual FPS (`base` vs `3D stage`).

## 3D X-Ray Traffic Stage
Toggle **◫** (or press `Alt+Shift+3`; drawer is `Alt+Shift+D`):
- Entering **3D X-Ray** automatically **minimizes the drawer to a compact, fixed-width telemetry pill** (`⚡ 60fps · 19.3KB · 14`, with full breakdown in its tooltip) so the tilted 3D page + Server Ports + slow-mo packets own the viewport without distraction.
- The **DevTools HUD** stays subtle, icon-first (explanations live in tooltips), flat, and upright, with a direct **HUD opacity (`α`)** slider in the header so you can see right through the tool window while `<body>` stays 100% interactive in 3D.
- Underneath/beside the tilted page, a **Server Ports** plane reveals color-coded ports per normalized endpoint; click any port to filter both timeline and 3D traffic.
- Slow-mo **3D packet cards** fly along curved lanes between source/target elements and server ports, pulsing fading color-graded **morph impact outlines** on morphed targets.
- Use the **3D** tab's compact 2-column sliders (`Angle`, `Pitch`, `Shift`, `Depth`, `Scale`, `Page α`, `HUD α`, `Speed`), toggles (`Lanes`, `Rings`, `Labels`), or presets (`Side`, `Deep`, `Iso`, `Flip`, `Flat`).

## Programmatic API (`window.dmTools`)
- `dmTools.open()` / `close()` / `toggle()`
- `dmTools.set3d(on)` / `toggle3d()`
- `dmTools.setView({ ry, rx, tx, ty, tz, scale, opacity, hudOpacity, slowMo, showLanes, showOutlines, showExcerpts })`
- `dmTools.setFilter({ kind, endpoint, query })`
- `dmTools.replay(eventId?)`, `dmTools.highlight(elOrSel, kind?, label?)`, `dmTools.pause(on?)`, `dmTools.clear()`, `dmTools.getState()`, `dmTools.destroy()`
