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
Toggle **◫ 3D** (or press `Alt+Shift+3`; drawer is `Alt+Shift+D`):
- The **DevTools HUD stays flat and upright** while the live page viewport (`<body>`) tilts smoothly in 3D space — remaining **100% interactive** so clicks, typing, and form submits keep working directly on the tilted surface.
- Underneath/beside the tilted page, a **Server Ports plane** reveals color-coded ports for every unique backend endpoint (`/api/catalog`, `/api/deploy`, `/api/telemetry/stream`, etc.). Click any port to filter both the timeline and 3D flight paths to that endpoint.
- Slow-mo **3D packet cards** (excerpts + byte badges) fly along curved trails between the source/target element on the tilted page and the matching server port. When response/SSE packets land, a fading color-graded **morph impact outline** illuminates the exact morphed element.
- Use the **3D Stage** tab to tune Reveal Angle (`rotateY`), Pitch (`rotateX`), Horizontal Shift, 3D Depth (`Z`), Scale, Page Transparency, Slow-Mo speed (`0.15×`–`1.5×`), lane/outline/excerpt toggles, or camera presets (`Side X-Ray`, `Deep 3D`, `Isometric`, `Mirror Flip`, `Flat`).

## Programmatic API (`window.dmTools`)
- `dmTools.open()` / `close()` / `toggle()`
- `dmTools.set3d(on)` / `toggle3d()`
- `dmTools.setView({ ry, rx, tx, ty, tz, scale, opacity, slowMo, showLanes, showOutlines, showExcerpts })`
- `dmTools.setFilter({ kind, endpoint, query })`
- `dmTools.replay(eventId?)`, `dmTools.highlight(elOrSel, kind?, label?)`, `dmTools.pause(on?)`, `dmTools.clear()`, `dmTools.getState()`, `dmTools.destroy()`
