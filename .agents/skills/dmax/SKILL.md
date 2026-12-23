---
name: dmax
description: Build, review, optimize, and debug hypermedia/SSE apps, declarative Web Components, dm-style themes, and dm-tools with dmax. Encodes counter-intuitive hypermedia-first architecture, empirical performance truths, and 2026 Web Platform idioms that counteract default SPA/React/client-state agent bias. Use alongside /ponytails and /modern-web-guidance on any dmax or Datastar-style project.
---

# `dmax` — Hypermedia-First Engineering & Anti-Bias Guide

Agents trained on SPA/React corpora default to client routers, client state stores, optimistic mutations, virtual DOM grids, Shadow-first components, and JS overlay hacks. **Invert those defaults here.** `dmax` (~20 KB brotli, zero deps) lets the **server own application state** and lets **HTML/CSS + native Baseline Web Platform APIs** do the rendering, layout, transitions, and accessibility work.

Use this skill alongside **`/ponytails`** (smallest complete change) and **`/modern-web-guidance`** (`legacy-scan` = `0` findings + guide lookups).

---

## 1. De-Biasing Rules (What Default Agents Get Wrong)

| Default SPA Bias | `dmax` / Hypermedia Reality |
| --- | --- |
| *"Keep canonical app state in JS signals/stores & optimistically mutate UI."* | **Server owns app state.** Signals (`data-m-si`) hold only local UI projections (filter inputs, open panels, `_wc` local toggles). Let server validation / business rules (e.g. WIP limits, unique emails) return canonical HTML/SSE (`dm-element`, `dm-signals`) so UI never desyncs. |
| *"Complex UI (Kanban DnD, 10k trading grid, AI streaming chat, Cmd+K palette, branching wizard) needs React / AG Grid / cmdk / XState."* | **Disproved in `examples/`:** server-windowed 50-row slice + sparse `<tr>` SSE hits **0.30 ms morph** over 10k rows; streaming POST `mode append` streams AI tokens with instant `abort()`; `<dialog closedby>` + `CSS.highlights` + `CommandEvent` replaces `cmdk`; server steps + `^vt.forward`/`^vt.backward` replaces XState. |
| *"Wrap components in Shadow DOM by default."* | **Light DOM first** + CSS `@scope (<tag>) to (.slot-body)` ("donut scoping") keeps native `<form>`, global styles, and ARIA IDs working for free. Opt into `^dom.open` (`adoptedStyleSheets`) or `formAssociated` only when hard widget isolation genuinely pays off. |
| *"Wrap server-rendered table/list rows in Web Components."* | **Never** wrap large server lists in custom elements (upgrade + lifecycle tax per row). Use plain HTML rows + `data-m-si:_wc='{"open":false}'` for isolated per-row `wc.*` reactivity at zero CE cost. |
| *"Add `data-m-v` to every row to speed up morphing."* | **Empirical paradox:** Sending full row HTML + `data-m-v` can be *slower* than plain morph because C++ `isEqualNode()` already skips unchanged rows. `data-m-v` wins when the server sends **empty stubs** (`<tr id="r-1" data-m-v="7"></tr>` — skips HTML parsing!) or protects client-local edits inside a skipped subtree. |
| *"Hand-roll modals, dropdowns, accordions, highlight `<mark>` tags, or JS resize loops."* | **Use native platform primitives:** `<dialog closedby="any">` + `commandfor`, `popover="auto"` + CSS Anchor Positioning, `<details name>` + `interpolate-size: allow-keywords`, `CSS.highlights` + `StaticRange`, `field-sizing: content`, `content-visibility: auto`, `light-dark()`. |

### Honest Boundary (Where Client Islands Belong)
Do **not** force 60fps vector canvases, WebGL/maps, complex chart interactions, or CRDT rich-text editors through HTML morphing. Isolate them as dedicated client islands with `data-m-no^children` (or WC `^no-children` / `ignoreChildren: true`): server morphs still update host attributes (driving reactive `_wc` props) while leaving client-owned children completely untouched (see `examples/wc-synergy.html`).

---

## 2. Proven High-Leverage Patterns (Reference Recipes)

1. **10,000+ Row Live Grids (No AG Grid / JS Virtualizer)** — `examples/big-table.html`
   - Server indexes/sorts/filters the full dataset and renders a fixed viewport window (e.g. 50 `<tr>` rows) with `table-layout: fixed` + `content-visibility: auto; contain-intrinsic-block-size: auto 36px`.
   - High-rate live updates stream **sparse single-`<tr>` `dm-element` SSE patches** only for visible rows that changed.
   - Rich cells need no JS renderers: inline `<svg viewBox="0 0 96 24">` sparklines (~60 B brotli), CSS `linear-gradient` volume bars via `--vp`, and alternating GPU tick-flash keyframes (`data-tick="up0|up1|dn0|dn1"` keyed on `rev & 1` so consecutive ticks replay with zero JS timers).
   - Column sorting: semantic `<th scope="col"><button type="button" aria-description="Sortable" commandfor="grid" command="--sort-price">` + declarative `data-m-ex:.aria-sort="dm.sort==='price'?(dm.dir==='asc'?'ascending':'descending'):null"` (never `aria-sort="none"`).

2. **Accessible Drag & Drop + Cross-Column State Preservation** — `examples/kanban-dnd.html`
   - Pointer Events (`setPointerCapture`, dedicated `.drag-handle` with `touch-action: none; -webkit-user-select: none; user-select: none`, column `getBoundingClientRect()` + sibling layout midpoints, fixed drop marker via CSS custom properties on `[data-drop]`, `Escape` FLIP cancel).
   - Keyboard grab–move–drop (`Space`/`Enter` toggles `aria-pressed`, `Arrow*` moves/switches column, `Escape` cancels) + polite `aria-live` announcements + DOM `.kbd-hint` on `:has(.drag-handle:focus-visible)`.
   - `dmax` performs **cross-parent keyed `moveBefore`** within the current morph root (`_morphRoot` + `_morphDetached`), preserving exact DOM nodes and `_wc` scopes across columns. Pair `<article id="card-1" data-m-si:_wc='{"open":false}'>` with `<details data-m-ex@.^rw@_wc.open>` so open checklists survive drags without sending `open` state to the server.

3. **Streaming AI / LLM Chat & Tool Calls** — `examples/ai-chat-stream.html`
   - Single streaming POST (`data-m-post^form^stat._gen@.submit^prevent="/api/chat"`).
   - Stream token deltas via `event: dm-elements` + `mode append` onto one target bubble (zero full-turn re-renders); batch word + space and throttle signal counter updates (e.g. every 4 tokens) to halve wire bytes.
   - Instant Stop via `dm._gen.abort()` (aborts `fetch` `AbortSignal`, stops server generator immediately).
   - IME-safe `Enter` submit (`!e.isComposing && e.keyCode !== 229`), smart sticky scroll yielding when user scrolls up, and `await navigator.clipboard.writeText()` with visible failure state.

4. **Global `Cmd+K` Command Palette** — `examples/command-palette.html`
   - Native `<dialog closedby="any" aria-labelledby="cmdk-title">` + `commandfor` (no `role="dialog"`, no `aria-modal`, no focus-trap JS; always set `dialog:modal { overscroll-behavior: contain }` and `dialog::backdrop { overflow: hidden; overscroll-behavior: contain }`, plus Safari `pointerdown`/`pointerup` outside-click fallback).
   - Debounced server search (`data-m-get^debounce.60`), `Arrow`/`Enter` navigation (`aria-activedescendant`), zero-DOM-mutation `CSS.highlights` + `StaticRange` highlighting (`::highlight(...)`, `Mark`/`MarkText` under `forced-colors`), and native `CommandEvent` actions (`data-m-ex:last-cmd@.command`, `^eq.--cmd`).

5. **Multi-Step Branching Wizards & Soft Navigation** — `examples/wizard-flow.html`, `wc.md`
   - Server owns draft, branching fields, and validation (0 lines of client state-machine JS).
   - Use `data-m-si^query.push='{"step":"1"}'` for real browser Back/Forward history entries (vs `^query` which uses `replaceState` for search/filters).
   - Use **typed View Transitions** (`data-m-post^form^vt.forward`, `data-m-post^form^vt.backward`) with `html:active-view-transition-type(forward)::view-transition-old/new(...)`. Multiple `dm-element` frames in one SSE batch/chunk automatically coalesce into **one** `startViewTransition`.
   - For SPA-like link swaps without a client router, use the ~10-line `navigation.addEventListener('navigate', e => e.intercept({ handler: () => dmFetch(...) }))` recipe in `wc.md` (with `@view-transition { navigation: auto; }` fallback).

---

## 3. `dmax`-Specific Syntax, Performance & Footgun Checklist

- **Zero-eval fast path & declarative modifiers (`tryFastFn`):** Prefer composable zero-eval modifiers over inline `?:` ternaries — `^is.<val>` / `^!is.<val>` (equality), `^if.<val>` / `^!if.<val>` / `^else.<val>` (conditional value + fallback), value-cycling `^toggle.a.b[.c...]` (and boolean `^toggle`), `^str`, `^inc.N` / `^dec.N`, and `@_stat.busy` (e.g., `data-m-ex:.aria-pressed@filter^is.active^str`, `data-m-ex:mode^toggle.light.dark@.click`). Simple `dm.*` / `wc.*` expressions also compile with **zero `eval` / zero `new Function` / strict CSP safe**.
- **`^stat._foo` expression trap:** Triggers accept `@_foo.busy` and `@!_foo.busy` directly, **but** inside JS expressions `_foo` lives on `dm._foo`. Write `data-m-ex:.inert@_foo.busy` or `data-m-ex:.disabled@!_foo.busy` (preferred, zero-eval), or `dm._foo.busy` — never bare `"_foo.busy"`.
- **Avoid `^query` + `@signal` echo loops:** If a server `POST` response returns `dm-signals {"step":"2"}` and `<main>` also has `data-m-get@step`, the signal write will fire a redundant `GET`. Use `@_init+step` on `<main>` instead of `@_init@step+step` when POST responses render the next step.
- **SSE multiline HTML (`<pre><code>`):** In `event: dm-element`, raw `\n` splits SSE fields unless every line starts with `data: ` or newlines inside `<pre><code>` are escaped as `&#10;`.
- **Streamed Declarative Shadow DOM (DSD):** `dmax` parses HTML fragments via `template.setHTMLUnsafe()` when available, scans `shadowRoot`, and morphs existing shadow roots in place.
- **ARIA & boolean attributes:** `data-m-ex:.aria-pressed`, `.aria-sort`, `.aria-busy`, `.inert`, `.hidden`, and `data-m-sh^hidden` / `^until-found` map cleanly to native attributes (return `null` to remove, e.g. `aria-sort`).
- **Perf instrumentation:** Internal SSE and HTML morphs route through `globalThis.applyDmaxPatchElements`, so `dm-tools.js` and user perf HUDs can measure real SSE morph latency directly without `MutationObserver` hacks.
- **Styling (`dm-style.js`) & `examples/theme.css`:** Dogfood OKLCH `light-dark()` tokens (`dmStyle.exportCss(vals, defs, { dual: true, scope })`); avoid duplicating `@media (prefers-color-scheme: dark)` blocks when `light-dark()` color tokens cover both OS and `[data-theme]` switching.

---

## 4. Mandatory Modern Web Guidance v1 CSS/DOM Guards

Always check these (caught repeatedly in real audits):
1. **Separate `transition-behavior: allow-discrete`:** Never put `allow-discrete` inside the `transition` shorthand (older browsers discard the entire `transition` declaration). Always place `transition-behavior: allow-discrete` as its own property after `transition`.
2. **`field-sizing: content` needs `width: auto`:** Explicit `width` overrides `field-sizing: content`. Gate `width: auto; field-sizing: content; min-width: ...; max-width: ...` inside `@supports (field-sizing: content)` while keeping fixed `width` as fallback.
3. **`details::details-content` height animation:** Requires `interpolate-size: allow-keywords` on ancestor + `details::details-content { block-size: 0; overflow: clip }` + `details[open]::details-content { block-size: auto }`.
4. **Popover + Anchor Positioning:** Use logical `position-area` keywords only, include 3-tactic `position-try-fallbacks: flip-block, flip-inline, flip-block flip-inline`, and match specificity on `inset: auto` inside `@supports (anchor-name: --a)` / `@supports (position-area: ...)` (e.g., `.panel[popover]:not(.in3d):popover-open`) so fallback `[popover]:popover-open` offsets never override `inset: auto` and shift anchored popovers sideways.
5. **Motion, High Contrast & IME:** Gate `@view-transition` and entry transforms inside `@media (prefers-reduced-motion: no-preference)`; kill `::view-transition-*` animations under `prefers-reduced-motion: reduce`; style `::highlight(...)` (`Mark`/`MarkText`), active states (`Highlight`), and status dots (`CanvasText`) under `@media (forced-colors: active)`; always check `!e.isComposing && e.keyCode !== 229` on `Enter` keydown handlers.
6. **JSDOM test hygiene:** Guard browser-only CSS/DOM APIs (`'popover' in HTMLElement.prototype`, `'onpagereveal' in window` for `@view-transition`, `/jsdom/i.test(navigator.userAgent)` before `canvas.getContext('2d')`) so JSDOM e2e suites stay 100% error-free.
