# Style Studio (`dm-style.js`)

`dm-style.js` is a zero-dependency OKLCH + APCA + Image-to-Theme design token engine and Shadow DOM inspector built on `dmax.js` (`dmWc`, `data-m-ex`, and plain CSS custom properties).

It follows the core dmax rule:

- HTML and CSS custom properties first
- dmax signals own live token state
- the Shadow DOM panel is a thin declarative view, not a parallel store

---

## Why This Architecture

1. **OKLCH perceptual uniformity** — Unlike HSL (where yellow at 50% lightness glows far brighter than blue at 50% lightness), equal lightness steps in OKLCH look equally bright. Rotating brand hues preserves hierarchy, contrast, and chart balance.
2. **APCA-W3 Lc contrast calibration** — WCAG 2.1 ratios ignore light/dark polarity and under-predict dark-mode glare or low-luminance legibility loss. `bestOn()` calibrates foreground ink (`--ink-dim`, `--accent-on`, status foregrounds) against polarity-aware APCA-W3 Lc targets while still reporting WCAG ratios in `contrastInfo()`.
3. **Subtly brand-tinted neutrals** — `deriveSemanticVars()` blends a gentle hue whisper (`tint`, default `0.009`) across `--neutral-1..12` so surfaces, hairlines, and elevation shadows harmonize with the brand accent without turning muddy.
4. **Image-to-Theme seed extraction** — `extractPaletteFromImage()` / `extractPaletteFromPixels()` run deterministic OKLab k-means++ clustering in-browser, rank salient swatches, suggest Light/Dark polarity, and derive a complete token set from any chosen anchor swatch.

---

## 3-Tier Hierarchical Inspector Pattern

Real applications need domain controls (for example, heatmap color endpoints or treemap label sizes) without burying them under 16 raw token sliders. The Shadow DOM drawer organizes controls into three tiers:

- **Header (always visible)**: title, 1-click `Light / Dark` polarity toggle (plus `mode: 'auto'` following `prefers-color-scheme`), and live APCA contrast badge.
- **Tier 1 (`appDefs`, open at top when provided)**: high-frequency app controls (`kind: 'color' | 'tone' | 'range' | 'select'`). Their values are preserved intact whenever `patchMeta()`, `themeFromPalette()`, or palette swatch clicks update theme tokens.
- **Tier 2 (`Theme & Image Studio`)**: harmony, typography pairing, density, radius preset, and Image-to-Theme upload/sample chips/swatches. Open by default on standalone studio pages; collapsed by default when `appDefs` puts Tier 1 first.
- **Tier 3 (`Fine-Grain Tokens & Export`)**: raw OKLCH `Tones`, numeric `Layout` ranges (`^raf`-coalesced on drag), and `copy styles` / `import` / `reset`. Collapsed by default to keep the drawer calm and uncluttered.

---

## Quick Start Recipes

### Recipe A — 5-Minute Zero-Config Drop-In

```html
<div id="app">...</div>
<script src="dmax.js"></script>
<script src="dm-style.js"></script>
<script>
  dmStyle.pin(document.getElementById('app'))
</script>
```

### Recipe B — Real App with `appDefs`, Inline Toolbar Anchor, `persist`, and `onChange`

```js
dmStyle.pin(document.documentElement, {
  panelName: 'viz-style-panel',
  title: 'Workspace Style',
  appTitle: 'Heatmap & Treemap',
  anchor: 'inline',
  mount: document.getElementById('toolbar-actions'),
  triggerLabel: 'Style',
  icon: '◐',
  persist: 'viz-dashboard.style',
  appDefs: [
    { key: 'heatLow',   css: '--heat-low',   label: 'Heatmap low',  kind: 'color', def: '#e0f2fe' },
    { key: 'heatHigh',  css: '--heat-high',  label: 'Heatmap high', kind: 'color', def: '#0284c7' },
    { key: 'tileLabel', css: '--tile-label', label: 'Label size',   kind: 'range', min: 10, max: 18, step: 1, unit: 'px', def: 13 }
  ],
  onChange(vals, vars) {
    // Optional: debounce-save vals to server preferences or trigger canvas repaint
  }
})
```

### Multiple Style Roots on One Page

`pin` is per-root:

```js
dmStyle.pin(document.getElementById('a'), { signal: 'a.style', panelName: 'a-style-panel' })
dmStyle.pin(document.getElementById('b'), { signal: 'b.style', panelName: 'b-style-panel' })
```

---

## `dmStyle.pin(root, opts?)` Options

| Option | Default | Purpose |
| --- | --- | --- |
| `signal` | `'style'` | Signal path storing token values |
| `open` | `'style-panel.open'` | Boolean signal path controlling drawer open state |
| `help` | `'oklch-help'` | Tooltip signal path for OKLCH inputs |
| `panelName` (`panel`) | `'dm-style-panel'` | Custom element tag name |
| `defs` | `dmStyle.defs` | Base token definitions |
| `appDefs` | `[]` | Tier 1 app controls: `{ key, css, label, kind: 'color'\|'tone'\|'range'\|'select', min?, max?, step?, options?, unit?, def, format?: 'hex'\|'oklch' }` |
| `appTitle` | `'App'` | Heading for the Tier 1 section |
| `appPresets` | `[]` | Tier 1 quick-switch presets: `{ name, vals: { key: val, ... } }` rendered with dual/single gradient swatches plus a `+ New` custom preset button (saved under `${persist}.presets` when `persist` is set) |
| `promote` | `[]` | Theme controls (`'fontPair'`, `'harmony'`, `'density'`, `'radiusPreset'`) promoted from Tier 2 into Tier 1 without duplication |
| `anchor` | `'floating'` | `'floating'` (fixed top-right FAB) or `'inline'` (compact toolbar button, right-aligned dropdown; auto-dismisses on outside click or `Escape`) |
| `mount` | `root` | Container element where the panel custom element is appended when created |
| `target` | `root` | Element receiving the generated CSS variables and `color-scheme` (useful when `data-m-si` lives on `#app` while CSS tokens should apply to `document.documentElement`) |
| `triggerLabel` | `''` | Optional text label beside the icon on the trigger button |
| `icon` | `'◐'` | Icon glyph inside the trigger button |
| `persist` | `''` | `localStorage` key; hydrates merged defaults on `pin()` and saves on every change (`try/catch` guarded) |
| `onChange` | `null` | `(vals, vars) => void` invoked whenever `applyVars` runs from `pin` |
| `samples` | `dmStyle.sampleImages` (`[]`) | Optional array of `{ id, name, src, caption? }` image chips shown in Tier 2 (the 4 studio SVG scenes live in `examples/style-starter.html`) |
| `title` | `''` (inline) / `'Style studio'` | Drawer heading (`''` omits the heading and puts contrast badge + mode toggle on one compact row) |
| `note` | `''` | Optional subtitle line (`''` hides it) |

`pin()` subscribes directly via `dmSub` (no hidden DOM element), tracks `prefers-color-scheme` changes when `mode: 'auto'`, and returns `{ root, panel, signal, open, help, panelName, defs, anchor, off }` (`off()` unsubscribes both the signal and media query listener). `deriveSemanticVars()` caches color/APCA derivations separately from spacing, radius, font, and `appDefs` updates so layout drags skip contrast binary searches.

---

## Generated CSS Token Contract

When standard `dmStyle.defs` are present (alone or combined with `appDefs`), `valsToVars()` / `deriveSemanticVars()` / `exportCss()` emit:

- **Surfaces & Borders**: `color-scheme`, `--bg`, `--surface-1`, `--surface-2`, `--surface-3`, `--panel`, `--panel-2`, `--line`, `--line-strong`
- **Foreground Ink**: `--ink`, `--ink-dim`, `--ink-muted`, `--muted`
- **Brand & Accent**: `--accent`, `--accent-hover`, `--accent-soft`, `--accent-line`, `--accent-on`, `--accent-soft-on`, `--secondary`, `--secondary-soft`, `--secondary-on`, `--tertiary`, `--tertiary-soft`, `--tertiary-on`
- **Status Roles**: `--good`, `--good-soft`, `--good-on`, `--good-soft-on`, `--warn`, `--warn-soft`, `--warn-on`, `--warn-soft-on`, `--bad`, `--bad-soft`, `--bad-on`, `--bad-soft-on`
- **12-Step Scales & Charts**: `--neutral-1..12`, `--primary-1..12`, `--chart-1..6`
- **Spacing, Radius & Lines**: `--space-1..6`, `--sp-1..6`, `--radius-1..3`, `--r`, `--line-1`, `--line-2`, `--size-cell`, `--size-wrap`
- **Typography**: `--font-display`, `--font-sans`, `--font-serif`, `--font-mono`, `--tracking-display`, `--text-xs`, `--text-sm`, `--text-base`, `--text-lg`, `--text-xl`, `--text-2xl`, `--text-3xl`
- **Elevation & Motion**: `--shadow-in`, `--shadow-1`, `--shadow-2`, `--shadow-3`, `--dur-fast`, `--dur-base`, `--dur-slow`, `--ease-standard`, `--ease-emphasized`
- **Raw Seed Tones & App Controls**: `--tone-bg`, `--tone-ink`, `--tone-accent`, `--tone-good`, `--tone-bad`, plus every `css` property from `appDefs`.

---

## Programmatic API Summary

- **Color & Contrast**: `oklchToRgb`, `rgbToOklch`, `oklchToHex`, `hexToOklch`, `parseOklch`, `formatOklch`, `apcaLc`, `wcagRatio`, `contrastInfo`, `bestOn`, `contrastBadge`
- **Theme Derivation**: `deriveTheme(opts)`, `deriveSemanticVars(vals)`, `patchMeta(vals, patch)` (preserves extra/app keys)
- **Image-to-Theme**: `extractPaletteFromPixels(rgba, w, h, k?)`, `extractPaletteFromImage(img, k?)`, `themeFromPalette(palette, idx?, overrides?)` (preserves extra/app keys), `loadImageSrc(src, cb)`, `loadImageFile(file, cb)`, `sampleImages`
- **Tokens & I/O**: `defs`, `panels`, `FONT_PAIRS`, `HARMONIES`, `initVals(list?)`, `valsToVars(vals, list?)`, `reconcileVars(root, vals, list?)`, `applyVars(root, vars)`, `exportCss(vals, list?)`, `importVals(prev, txt, list?)`, `copy(vals, list?)`, `promptImport(prev, list?, promptFn?)`
- **Panel & Wiring**: `panel(name, list?, opts?)`, `pin(root, opts?)`

---

## Interactive Studio & Examples

- `examples/style-starter.html` — interactive Image-to-Theme studio, live APCA scorecard, UI specimen, tonal ramps, Design Guide & copyable recipes, and `:root` CSS export.
- `examples/m-ex-cel.html` — live streaming spreadsheet dogfooding `dmStyle.pin(...)`.
