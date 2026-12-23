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

## 4-Level "Guided Freedom" Inspector Hierarchy

Real applications need domain controls (for example, heatmap color endpoints or treemap label sizes) without overwhelming everyday users with 18 raw CSS variables. The Shadow DOM drawer organizes customization into four progressive levels (at most 1 click deep inside the open drawer, zero duplicated controls):

- **Level 0 — Ambient OS Empathy (closed drawer, zero clicks)**: Automatically honors `prefers-color-scheme`, `prefers-contrast: more`, `prefers-reduced-motion: reduce`, `prefers-reduced-transparency: reduce`, `forced-colors`, and `pointer: coarse`.
- **Level 1 — Intent & Ergonomics (always visible when open)**:
  - Compact header with 1-click `Light → Dark → Auto` polarity cycle and live APCA/CVD contrast badges.
  - Optional **App Tier (`appDefs` / `appPresets` / `promote`)** pinned first when provided; its values survive every profile switch and harmonization intact.
  - **5 Empathetic Mood Cards** (`Balanced`, `Focus`, `Calm`, `Editorial`, `Clarity`) + **5 Profile-Aligned Color Schemes per Mood** (`PROFILE_SCHEMES`, 25 verified schemes) + custom color picker projected through `projectToProfile()` into the active Mood's OKLCH/APCA guardrails.
  - **Saved User Presets** (hidden until first save): stores compact Semantic Recipe DNA + sparse `overrides` (`extractRecipe()` / `applyPreset()`) in `localStorage` with cross-tab sync, inline save/update/rename (`F2`/double-click), and 1-step Undo on apply, overwrite, and delete.
  - **Guided Freedom Drift Bar** (quietly hidden when pure/healthy): surfaces custom pin count, profile drift, or perceptual advisories (dark halation, low contrast, CVD status collision) with **Save / Update**, **Fix / Fit**, and generalized 1-step **Undo** — never locking sliders.
- **Level 2 — Tune Feel (1 hop, sibling `<details>` with scent `Warmth · Crispness · Energy · Image`)**: **4+1 Coupled Mood-Spectrum Levers** (`Warmth`, `Crispness`, `Energy`, `Comfort`, `Softness`) coordinating neutral warmth, continuous APCA contrast with dark anti-halation ramp, chroma + motion pacing, spacing + reading ergonomics, and corner/surface tactility, plus discrete `Font` & `Harmony` pickers and Image-to-Theme extraction.
- **Level 3 — Tokens & CSS (1 hop, sibling `<details>` with scent `Overrides · OKLCH · CVD · Export`)**: Live CVD/diagnostic line, `copy styles` / `dual css` (embedding a trailing `/* dm-style:{...} */` recipe comment for lossless re-import) / `import` / `reset`, **Decouple axes** (`Neutral`, `Surface`, `Motion`, `Text size` with per-axis `↺` unpin), and raw OKLCH `Tones` + `Layout` ranges.

See [`docs/dm-style-mood-manifolds.md`](docs/dm-style-mood-manifolds.md) for the color-science, Kobayashi/Russell UX, and guardrail manifold specification.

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

### Preventing Dark-Mode Reload Flash (FOUC) with `persist`

When `dm-style.js` loads at the end of `<body>`, add a tiny inline script in `<head>` to apply the persisted `color-scheme` and canvas colors before first paint:

```html
<script>
  try {
    const s = JSON.parse(localStorage.getItem('viz-dashboard.style') || '{}')
    const dark = s.mode === 'dark' || (s.mode === 'auto' && matchMedia('(prefers-color-scheme:dark)').matches)
    if (dark) document.documentElement.style.colorScheme = 'dark'
  } catch (_) {}
</script>
```

Minified production bundles are generated by `npm run build:min` into `dist/dm-style.min.js` (`.gz` / `.br`).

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
| `promote` | `[]` | Theme controls (`'contrast'`, `'neutral'`, `'surface'`, `'motion'`, `'fontPair'`, `'density'`, `'radiusPreset'`, `'harmony'`) promoted from Level 2 into the App Tier without duplication |
| `anchor` | `'floating'` | `'floating'` (fixed top-right FAB) or `'inline'` (compact toolbar button, right-aligned dropdown; auto-dismisses on outside click or `Escape`) |
| `mount` | `root` | Container element where the panel custom element is appended when created |
| `target` | `root` | Element receiving the generated CSS variables and `color-scheme` (useful when `data-m-si` lives on `#app` while CSS tokens should apply to `document.documentElement`) |
| `triggerLabel` | `''` | Optional text label beside the icon on the trigger button |
| `icon` | `'◐'` | Icon glyph inside the trigger button; it turns its filled half down, toward the panel, while open |
| `tools` | `''` | URL of `dm-tools.js`: adds a `⚡` DevTools switch beside the trigger. On loads the tools and opens their drawer from the switch; off destroys them. Kept on for the tab (`sessionStorage`). Nothing loads until it is switched on |
| `persist` | `''` | `localStorage` key; hydrates merged defaults on `pin()` and saves on every change (`try/catch` guarded) |
| `onChange` | `null` | `(vals, vars) => void` invoked whenever `applyVars` runs from `pin` |
| `samples` | `dmStyle.sampleImages` (`[]`) | Optional array of `{ id, name, src, caption? }` image chips shown in Tier 2 (the 4 studio SVG scenes live in `examples/style-starter.html`) |
| `title` | `''` (inline) / `'Style studio'` | Drawer heading (`''` omits the heading and puts contrast badge + mode toggle on one compact row) |
| `note` | `''` | Optional subtitle line (`''` hides it) |

`pin()` subscribes directly via `dmSub` (no hidden DOM element), tracks `prefers-color-scheme` changes when `mode: 'auto'`, and returns `{ root, panel, signal, open, help, panelName, defs, anchor, off }` (`off()` unsubscribes both the signal and media query listener). `deriveSemanticVars()` caches color/APCA derivations separately from spacing, radius, font, and `appDefs` updates so layout drags skip contrast binary searches.

---

## Generated CSS Token Contract

When standard `dmStyle.defs` are present (alone or combined with `appDefs`), `valsToVars()` / `deriveSemanticVars()` / `exportCss()` emit:

- **Surfaces & Borders**: `color-scheme`, `--bg`, `--surface-1`, `--surface-2`, `--surface-3`, `--panel`, `--panel-2`, `--line`, `--line-strong`, `--surface-alpha`, `--surface-blur`
- **Foreground Ink**: `--ink`, `--ink-dim`, `--ink-muted`, `--muted`
- **Brand & Accent**: `--accent`, `--accent-ink`, `--accent-hover`, `--accent-soft`, `--accent-line`, `--accent-on`, `--accent-soft-on`, `--secondary`, `--secondary-soft`, `--secondary-on`, `--tertiary`, `--tertiary-soft`, `--tertiary-on`
- **Status Roles (CVD-resilient)**: `--good`, `--good-soft`, `--good-on`, `--good-soft-on`, `--warn`, `--warn-soft`, `--warn-on`, `--warn-soft-on`, `--bad`, `--bad-soft`, `--bad-on`, `--bad-soft-on`
- **12-Step Scales, Charts & Code Syntax**: `--neutral-1..12`, `--primary-1..12`, `--chart-1..6` (lightness-staggered for deuteranopia/protanopia separation), and `--syn-cmt`, `--syn-kw`, `--syn-str`, `--syn-num`, `--syn-fn`, `--syn-op` (APCA-calibrated `>= 62 Lc`, `>= 75 Lc` in High-Clarity, on `--surface-1` in both Light & Dark)
- **Spacing, Radius & Hit Targets**: `--space-1..6`, `--sp-1..6`, `--radius-1..3`, `--r`, `--line-1`, `--line-2`, `--size-cell`, `--size-wrap`, `--hit-min`
- **Typography & Ergonomics**: `--font-display`, `--font-sans`, `--font-serif`, `--font-mono`, `--tracking-display`, `--tracking-body`, `--text-scale`, `--leading-body`, `--leading-tight`, `--measure`, `--text-xs`, `--text-sm`, `--text-base`, `--text-lg`, `--text-xl`, `--text-2xl`, `--text-3xl`
- **Elevation & Motion**: `--shadow-in`, `--shadow-1`, `--shadow-2`, `--shadow-3`, `--motion-scale`, `--dur-fast`, `--dur-base`, `--dur-slow`, `--ease-standard`, `--ease-emphasized`
- **Raw Seed Tones & App Controls**: `--tone-bg`, `--tone-ink`, `--tone-accent`, `--tone-good`, `--tone-bad`, plus every `css` property from `appDefs`.
- **Automatic OS Empathy (`exportCss(..., { dual: true })` & live `pin()`)**: emits/tracks `@media (prefers-reduced-motion: reduce)`, `@media (prefers-reduced-transparency: reduce)`, `@media (prefers-contrast: more)`, and `@media (pointer: coarse)`.

---

## Programmatic API Summary

- **Color, Contrast & CVD**: `oklchToRgb`, `rgbToOklch`, `clampChroma`, `oklchToHex`, `hexToOklch`, `parseOklch`, `formatOklch`, `apcaLc`, `wcagRatio`, `contrastInfo`, `bestOn`, `cvdDeltaE`, `contrastBadge`, `contrastPart`, `contrastLevel`, `contrastHelp`
- **Empathetic Profiles, Guarded Schemes & Coupled Levers**: `PROFILES` (`balanced`, `focused`, `calm`, `editorial`, `clarity`), `PROFILE_SCHEMES` (5 curated schemes per profile), `NEUTRALS`, `CONTRASTS`, `SURFACES`, `MOTIONS`, `deriveTheme(opts)`, `deriveSemanticVars(vals)`, `patchMeta(vals, patch)` (dirty-axis scoped; expands coupled levers `warmth`/`crispness`/`energy`/`comfort`/`softness`; preserves `appDefs` and `pinned` overrides), `setToken(vals, key, val)`, `unpinToken(vals, key)`, `applyProfile(vals, id, { keepPins, useSignature }?)`, `applyScheme(vals, schemeId)`, `fitToProfile(vals)`, `projectToProfile(seed, profileId, mode, opts?)`, `leverLabel(key, val)`, `diagnose(vals)` (returns `issues` + non-blocking `drift[]` + deutan/protan/tritan CVD), `harmonize(vals, ids?)`
- **Saved User Presets (Semantic Recipe DNA)**: `extractRecipe(vals, appDefs?)`, `applyPreset(vals, preset, { keepMode }?)`, `diffProfile(vals)`, `suggestPresetName(vals, existingNames?)` — persisted via `opts.presetsKey` (default `'dm-style.presets'`, or `false` to disable) and round-tripped via `exportCss(..., { recipe: true })` / `importVals()`.
- **Image-to-Theme**: `extractPaletteFromPixels(rgba, w, h, k?)`, `extractPaletteFromImage(img, k?)`, `themeFromPalette(palette, idx?, overrides?)` (preserves extra/app keys), `loadImageSrc(src, cb)`, `loadImageFile(file, cb)`, `sampleImages`
- **Tokens & I/O**: `defs`, `panels`, `FONT_PAIRS`, `HARMONIES`, `initVals(list?)`, `valsToVars(vals, list?)`, `reconcileVars(root, vals, list?)`, `applyVars(root, vars)`, `exportCss(vals, list?, { dual, scope, layer, empathy, recipe }?)` (`dual: true` emits `color-scheme: light dark` with `light-dark(...)` color tokens, `@media (prefers-color-scheme: dark)` shadow/leading/tracking/measure overrides, and OS empathy `@media` blocks; `scope` wraps in `@scope`; `layer` wraps in `@layer <name>`; `recipe: true` appends a lossless `/* dm-style:{...} */` comment), `importVals(prev, txt, list?)`, `copy(vals, list?, opts?)`, `promptImport(prev, list?, promptFn?)`
- **Panel & Wiring**: `panel(name, list?, opts?)`, `pin(root, opts?)`

---

## Interactive Studio & Examples

- `examples/style-starter.html` — interactive Image-to-Theme studio, live APCA scorecard, UI specimen, tonal ramps, Design Guide & copyable recipes, and `:root` / dual `light-dark()` CSS export.
- `examples/theme.css` — static dual-mode stylesheet generated directly from `dmStyle.exportCss(dmStyle.initVals(), dmStyle.defs, { dual: true })` and shared across the example pages (zero runtime JS, automatic Light/Dark mode).
- `examples/m-ex-cel.html` — live streaming spreadsheet dogfooding `dmStyle.pin(...)`.
