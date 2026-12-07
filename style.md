# Style WC notes

This file is a hands-off memory for the current `dm-style.js` direction, what is now done, and what should stay intentionally small.

## Current shape

There are two layers:

1. page tokens and token application live in page HTML via normal dmax
2. the floating editor UI lives in a tiny WC registered with `dmWc(...)`

The WC is only a host for controls and markup.
The page still owns state.
That keeps the rule consistent with the rest of dmax:

- HTML/CSS first
- dmax for dataflow
- imperative JS only for setup/helpers

## 5 minute path

1. load `dmax.js`
2. load `dm-style.js`
3. put one `style` signal object on the page root
4. place `<dm-style-panel></dm-style-panel>` on the page
5. call one `pin`:

```html
<script>dmStyle.pin(document.getElementById('app'))</script>
```

`pin(root, opts?)` does the wiring for you:
- subscribes to the style signal
- applies CSS vars to the root
- finds or creates the panel element
- binds the panel open/help signals

Defaults are designed for the common case:
- `signal: 'style'`
- `open: 'style-panel.open'`
- `help: 'oklch-help'`
- `panelName: 'dm-style-panel'` (`panel` is accepted as an alias)
- `defs: dmStyle.defs`

If your signal lives under a nested path, pass it:

```html
<script>dmStyle.pin(document.getElementById('app'), {
  signal: 'mx.style',
  open: 'mx.style-panel.open',
  help: 'mx.oklch-help',
  panelName: 'mx-style-panel',
})</script>
```

If the page already uses CSS vars, that is enough to make the live editor work.

### Multiple style roots on one page

`pin` is per-root. Call it once per root:

```js
dmStyle.pin(document.getElementById('a'), { signal: 'a.style' })
dmStyle.pin(document.getElementById('b'), { signal: 'b.style' })
```

The page still owns state.
`pin` just wires the dataflow.

### Lower-level: `dmStyle.panel(...)`

If you want to keep wiring fully declarative, you can still use `dmStyle.panel(...)` plus an explicit root binding. `pin` exists for the simpler case.

## Current recipe

### 1. Put signal state on the page root

Example shape:

```html
<div
  id="demo"
  data-m-si='{"mx":{"oklchHelp":"...","style":{"toneBg":"oklch(...)"}}}'
  data-m-ex:.style@mx.style="({ '--tone-bg': val.toneBg })">
```

The important part is:

- one signal object owns the style tokens
- one `data-m-ex:.style@...` binding applies them to root CSS vars

### 2. Keep CSS derived from vars

```css
#demo {
  --tone-bg: oklch(98% .008 250);
  --bg: color-mix(in oklab, var(--tone-bg) 96%, white);
  background: var(--bg);
}
```

If a token does not visibly change the page, first check that the token is actually consumed by CSS.

### 3. Register the style panel with `dmStyle.panel(...)`

`dm-style.js` does this on top of public `dmWc(...)`.

The WC is intentionally narrow:

- renders controls
- emits normal DOM events through dmax bindings
- does not own a parallel store
- does not try to become a styling framework runtime

### 4. Bind controls directly to page signals

Example pattern used now:

```html
<input data-m-ex:.value@mx.style.tone-bg data-m-ex:mx.style.tone-bg@.input>
```

and for color inputs:

```html
<input
  type="color"
  data-m-ex:.value@mx.style.tone-bg="dmStyle.oklchToHex(val) || '#ffffff'"
  data-m-ex:mx.style.tone-bg@.input="dmStyle.hexToOklch(val)">
```

So:

- text input shows OKLCH
- color input shows a familiar picker
- both write the same token

## What the current example proves

`m-ex-cel` now proves:

- a page can expose a small live token system with plain dmax
- one tiny shared helper can host the controls cleanly
- OKLCH text and native color pickers can round-trip through the same signal
- root CSS vars can be applied from one signal object
- spacing/radius/line/tone tokens can all flow through the same mechanism

## Why this shape is good

It matches the main dmax rule:

- if you know one thing, you mostly know the rest

The style panel is not a special mini-framework.
It is just:

- `dmStyle.panel(...)` / `dmWc(...)` for packaging UI
- `data-m-ex` for reads/writes
- CSS vars for presentation

That is better than introducing a separate styling DSL too early.

## Current status

Completed in the principled 80/20 style engine:

- pure OKLCH <-> sRGB conversion with perceptual chroma gamut clamping (`oklchToRgb`, `rgbToOklch`, `oklchToHex`, `hexToOklch`, `parseOklch`, `formatOklch`)
- real APCA-W3 (0.0.98G-4g) + WCAG 2.1 contrast calculation (`apcaLc`, `wcagRatio`, `contrastInfo`, `bestOn`) for automatic `-on` / `-dim` foreground calibration
- Stellar-inspired 12-step neutral (subtly brand-tinted) and primary ramps, harmony derivation (`auto`, `analogous`, `complementary`, `split`, `triadic`, `mono`), light/dark polarity, status roles, qualitative `--chart-1..6`, typography pairings, density & radius scales, layered OKLCH shadows, and motion tokens (`deriveTheme`, `deriveSemanticVars`, `patchMeta`)
- in-browser Image-to-Theme extraction (`extractPaletteFromPixels`, `extractPaletteFromImage`, `themeFromPalette`, plus 4 zero-dependency studio SVG product cards in `dmStyle.sampleImages`)
- right-anchored floating Shadow DOM inspector (`dmStyle.panel(...)` / `dmStyle.pin(...)`) aligned directly above its right-anchored drawer on desktop and mobile
- `examples/style-starter.html` studio workbench with drag-and-drop/upload/paste image extraction, clickable swatch anchors, live APCA scorecard, UI specimen, token ramps, and 1-click `:root` CSS export
- `examples/m-ex-cel.html` dogfoods the same helper with light/dark support

Still intentionally missing:

- no extra runtime features in `dmax.js`
- no big styling DSL
- no widget-owned style store
- no pre-themed design system beyond the token defaults

Recommended house token shape is now:

- `--space-*`
- `--radius-*`
- `--line-*`
- `--size-*`
- `--tone-*`

## Compare with Datastar Stellar CSS and Rocket

## Stellar CSS

Good parts:

- stronger opinionated styling story
- can help users move faster when they want a ready-made design language

Tradeoff:

- can become its own parallel abstraction layer
- can blur where CSS ends and framework magic begins

Dmax direction should stay simpler:

- prefer plain CSS vars and modern CSS features
- keep runtime involvement minimal
- avoid turning styling into a second framework vocabulary

## Rocket

Good parts:

- component packaging pressure-testing
- encourages ergonomic composition

Tradeoff:

- more mechanical framework surface
- can push users away from plain platform-first HTML/CSS

Dmax direction should keep only the high-value parts:

- small declarative packaging
- DOM-native composition
- no large styling runtime contract

## Best simple DX plan for dmax user styling

Goal:

A customer should be able to style a page with dmax using mostly existing web platform knowledge.

### Phase 1: document the pattern better

Done.

### Phase 2: extract a copy-paste starter

Done.

### Phase 3: only then consider tiny helpers

Done at the small end only:

- token-object to CSS-var-object helper
- small reusable style-panel package
- import/export helpers
- OKLCH bridge helpers

Still not a full styling subsystem.

## Compared to Datastar Stellar CSS and Rocket

### Where dmax is intentionally different

- CSS-first, not style-system-first
- normal CSS vars and modern CSS features first
- dmax as dataflow glue, not a parallel styling DSL
- thin WC packaging, not a larger component runtime
- page-owned state, not widget-owned shadow state by default

### What Stellar / Rocket likely give sooner

- a more pre-shaped styling system
- stronger defaults and ready-made design language
- faster drop-in theming
- more packaged reusable interactive pieces
- less manual glue between token state, UI controls, and page application

### What dmax is still missing relative to that

- stronger pre-baked design defaults
- more packaged component skins
- more opinionated ready-made themes

Those are intentionally out of scope for now.

### Dmax direction

Do the smallest 20% that gives 80% of the value:

1. document one recommended token schema
2. provide one tiny style starter
3. provide one generic style panel package
4. provide one tiny helper layer for export/import and token->CSS-var application

That slice is now complete.

Stop before turning this into a second framework.

## Recommended rule

Keep style support in this order:

1. semantic HTML
2. CSS vars and selectors
3. dmax signal bindings
4. optional WC packaging
5. tiny helper JS
6. only then consider new runtime features

That keeps dmax small and consistent.
