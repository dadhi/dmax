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
- **Web Components (`WC` tab):** Lists every custom element and `data-m-si:_wc` host (`Light`, `Shadow`, `Scope`), lets you live-edit boolean/number/string props directly on the host, and offers a **3D WC Tags** overlay to highlight WC islands on the tilted page.
- **DM Attributes (`Attrs` tab):** Lists every `[data-m-*]` element on the page; click any entry to scroll to and pulse-highlight that element.
- **Metrics & Wire Efficiency:** Fixed-height, zero-jitter `tabular-nums` strip displaying FPS (`3D` vs `base` in tooltip), cumulative wire bytes + live `gzip` compression ratio (`CompressionStream`), wire bytes saved vs full-page reload, runtime bundle size, and morph count/ms.

## 3D X-Ray Traffic Stage
Toggle **◫** (or press `Alt+Shift+3`; drawer is `Alt+Shift+D`):
- Entering **3D X-Ray** automatically **minimizes the drawer to a compact, fixed-width telemetry pill** (`⚡ 60fps · 19.3KB · 14`, full breakdown in tooltip) alongside quick **Solo (`◉`)** and **Speed (`0.25×`)** pills so the tilted 3D page + Routes plane own the viewport.
- **First-class HUD Opacity (`α`) & Packet Speed (`⏱`):** Both sit directly in the drawer header (`0.05×` ultra-slow up to `1.2×`, rescaling in-flight packets live). Toggle **Solo (`◉`)** to drop competing non-frozen packets whenever new traffic launches.
- **Click any flying packet mid-air to freeze & inspect it** right where it is (`▶ Go` releases it to finish flying, `⌖ Target` scrolls to its morphed element, `×` drops it) while all other traffic and page interactions keep running around it.
- **Zero off-screen mystery packets:** Target anchors and bezier lanes stay strictly clamped inside the visible viewport; targets scrolled above/below view show a clickable `↑` / `↓` edge indicator to scroll straight to them.
- **Signal → DOM Synapses:** Incoming `dm-signals` packets automatically resolve and fly straight to every `[data-m-*]` element bound to those signal keys.
- **Morph Churn Heatmap (`Heat`) & 3D Exploded Layers (`Layers`):** Toggle `Heat` to show cool-to-hot `🔥 #id ×N` churn badges on frequently morphed targets (highlighting where `data-m-v` pays off), and `Layers` to lift cards, WC islands, and open `<dialog>`s along the 3D Z-axis.
- **Direct 3D orbit & spatial depth stage:** A receding perspective grid floor and recessed Z-backplane sit behind the tilted page and orbit in sync as you drag the dark void; a subtle top depth horizon (`SERVER · WIRE · DOM`) and bottom-left clickable traffic sparkline + wire-savings strip fill the open 3D space with useful live telemetry. Use the **3D** tab's compact 2-column sliders (`Angle`, `Pitch`, `Shift`, `Depth`, `Scale`, `Page α`, `HUD α`, `Speed`), toggles (`Solo`, `Lanes`, `Rings`, `Labels`, `WCs`, `Heat`, `Layers`), and presets (`Side`, `Deep`, `Iso`, `Flip`, `Flat`).
- Underneath/beside the tilted page, the **Routes** plane lists color-coded backend routes; click any route to filter both the timeline and 3D traffic.

## Programmatic API (`window.dmTools`)
- `dmTools.open()` / `close()` / `toggle()`
- `dmTools.set3d(on)` / `toggle3d()`
- `dmTools.setView({ ry, rx, tx, ty, tz, scale, opacity, hudOpacity, slowMo, solo, showLanes, showOutlines, showExcerpts, showWcs, showHeat, showLayers })`
- `dmTools.setFilter({ kind, endpoint, query })`
- `dmTools.replay(eventId?)`, `dmTools.highlight(elOrSel, kind?, label?)`, `dmTools.pause(on?)`, `dmTools.clear()`, `dmTools.getState()`, `dmTools.destroy()`
