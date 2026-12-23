---
name: dm-style
description: Design, build, integrate, and audit empathetic, accessible UI styling using perceptual color science (OKLCH, APCA-W3, Machado CVD), coupled spatial/typographic/motion ergonomics, 4-level Guided Freedom configuration, and dm-style.js. Complements /modern-web-guidance on consumer pages and repo internal examples; always combine with /ponytails.
---

# `dm-style` — Empathetic Styling, Spatial Ergonomics & Configuration Guide

Use this skill alongside **`/modern-web-guidance`** (Baseline platform APIs, a11y, `legacy-scan` = `0` findings) and **`/ponytails`** (smallest complete change). Where `/modern-web-guidance` covers browser mechanics (`color-scheme`, `light-dark()`, `forced-colors`, `prefers-reduced-motion`), **`dm-style`** governs **perceptual color contrast, coupled spacing/type/motion ergonomics, progressive-disclosure customization UX, and `dm-style.js` integration**.

---

## 1. Perceptual Color, Contrast & CVD Rules

- **OKLCH over HSL/RGB:** Derive ramps and accents in OKLCH (`clampChroma` gamut-locked) so rotating brand hue preserves perceived brightness and hierarchy.
- **Polarity-aware APCA-W3 (`Lc`) + anti-halation dark mode:**
  - Targets: light body copy `Lc >= 90` preferred (`>= 75` min), dark body copy `|Lc| 80–90` sweet spot (avoid dark glare `> 94`), links/UI labels `>= 60`, bold controls `>= 45`, subtle hairlines `15–28`.
  - Never pair pure `#000` backgrounds with `#fff` text in dark mode (causes astigmatic halation). Keep dark canvases at `L ~ 14–18%`, body ink `<= 92%`, and widen dark-mode `--tracking-body` (`+0.008em`) and `--leading-body` (`+0.04`).
- **`--accent-ink` vs `--accent` (mandatory split):**
  - Use `--accent` + `--accent-on` for **filled controls** (primary buttons, active pills, selection rings).
  - Use `var(--accent-ink, var(--accent))` for **colored text and links** on `--bg` / `--surface-1` (raw `--accent` fails APCA for yellow/gold/pastel seeds and dark cobalt).
- **Color-vision deficiency (CVD) safety:**
  - Never rely on red-vs-green hue alone. Keep positive (`--good`, blue-teal `H ~ 172°`) and negative (`--bad`, crimson `H ~ 20–24°`) separated by Machado `ΔE >= 0.085` across deuteranopia, protanopia, and tritanopia (verify with `dmStyle.cvdDeltaE()` / `diagnose()`), and stagger lightness across `--chart-1..6`.
  - Preserve real color swatches under Windows High Contrast with `forced-color-adjust: none` on swatch elements only, and outline active states with `2px solid Highlight`.
- **Profile Guardrail Manifolds & Soft-Knee Projection:**
  - Keep immutable chromatic input (`seed` + `seedSource`) separate from derived `toneAccent` so switching profiles has **zero chroma-decay hysteresis**.
  - Project arbitrary user colors and Image-to-Theme palettes into each profile's OKLCH chroma envelope via soft-knee `tanh` compression (`dmStyle.projectToProfile()`), narrow high-luminance yellow solving to `H ∈ [68°, 118°]` (keeping warm ochre rich), and solve `--secondary`/`--tertiary` lightness so dark-mode `--secondary-on` clears APCA `>= 60 Lc`.
- **Subtle brand-tinted neutrals:** Whisper brand chroma (`tint ~ 0.008–0.013`) into `--neutral-1..12` unless the user chooses `neutral: 'pure'` (`C = 0` for `clarity` / photo / medical / color-grading UIs).

---

## 2. Coupled Spatial, Typographic & Motion Ergonomics

Never treat density, font size, borders, and motion as disconnected knobs — bind component CSS to the coupled token layer so switching a Mood profile transforms the whole page harmoniously:

| Axis | Required Token(s) | Common Bug to Avoid |
| --- | --- | --- |
| **Borders** | `var(--line-1, 1px)`, `var(--line-2, 2px)` | Hardcoding `1px` breaks `High-Clarity` & `@media (prefers-contrast: more)` (`--line-1: 2px`). |
| **Typography** | `--text-xs..3xl`, `--leading-body`, `--leading-tight`, `--tracking-body`, `--measure` (`60–72ch`) | Hardcoding `px` or unscaled `rem` on `h1`–`h3`, `pre`, or table cells breaks `--text-scale` (`0.94×`–`1.12×`). |
| **Hit Targets** | `min-block-size: var(--hit-min, 34px)` | Hardcoding `24px` buttons breaks `Calm`/`High-Clarity` (`44px`) and `@media (pointer: coarse)`. |
| **Radii** | `--radius-1..3` (or `calc(var(--radius-1) * .6)`) | Hardcoding `5px`/`6px` leaves widgets rounded under `radiusPreset: 'sharp'` or square under `'pill'`. |
| **Motion** | `--dur-fast`, `--dur-base`, `--dur-slow`, `--ease-standard`, `--ease-emphasized` | Hardcoding `150ms`/`420ms`/`.8s` ignores `motion: 'still'` (`0ms`) and `prefers-reduced-motion: reduce`. |
| **Translucency** | `@media (prefers-reduced-transparency: reduce)` (`backdrop-filter: none; background: var(--surface-1)`) | Never apply `backdrop-filter` unconditionally to regular `.card` panels (traps `position: fixed` & hurts GPU). Restrict blur to sticky bars/overlays. |
| **Mobile Grid Safety** | `grid-template-columns: minmax(0, 1fr)` in collapsed `@media` rules, `min-inline-size: 0` on grid/flex parents, `max-inline-size: 100%` on proportional bars | Bare `1fr` overflows `390px` viewports when `High-Clarity` (`1.12×` scale + spacious) widens typography or bars. |

---

## 3. 4-Level "Guided Freedom" Configuration UX

When building or embedding a theme/settings UI (via `<dm-style-panel>` or a custom consumer settings view), prevent cognitive overload while preserving full user control:

1. **Level 0 — Ambient OS Empathy (0 clicks, Hard):** Automatically honor `prefers-color-scheme`, `prefers-contrast: more`, `prefers-reduced-motion: reduce`, `prefers-reduced-transparency: reduce`, `forced-colors: active`, and `pointer: coarse`.
2. **Level 1 — Intent, Profile-Guarded Schemes & Saved Presets (open by default, Hard Envelope Projection):** Lead with 5 whole-system **Mood profiles** (`balanced`, `focused`, `calm`, `editorial`, `clarity`), **5 curated profile-aligned schemes per Mood** (`PROFILE_SCHEMES`, 25 verified schemes) + custom color picker projected via `projectToProfile()`, optional domain controls (`appDefs` / `appPresets` / `promote`), and a **Saved User Presets** strip (hidden until first save, folds at `> 4`, inline Save/Update/`F2`-Rename, Semantic Recipe DNA + sparse `overrides` that survives Light/Dark/Auto flips & OS empathy).
3. **Level 2 — Tune Feel (collapsed, Elastic; scent `Warmth · Crispness · Energy · Image`):** **4+1 Coupled Mood-Spectrum Levers** (`warmth`, `crispness` with dark anti-halation ramp `<= 91 Lc` below `0.85`, `energy` coupling chroma + motion pacing `1.5× / 1.0× / 0.65×`, `comfort` coupling spacing + `textScale` + reading ergonomics, `softness` coupling radii + elevation/glass) + discrete `Font` & `Harmony` pickers + Image-to-Theme.
4. **Level 3 — Tokens & CSS (collapsed, Pure Soft; scent `Overrides · OKLCH · CVD · Export`):** **Decouple axes** (`Neutral`, `Surface`, `Motion`, `Text size` with per-axis `↺` unpin), raw OKLCH `Tones` & `Layout` sliders with `↺` micro-reset (`unpinToken()`), live APCA/CVD diagnostics, and CSS export (trailing `/* dm-style:{...} */` recipe comment via `{ recipe: true }` for lossless re-import).
5. **Never lock sliders:** Track manual edits as `pinned` via `setToken()`, separate 3-tier `diagnose()` into Red/Amber A11y+CVD `issues` vs non-blocking informational `drift[]`, and provide equal-status **Save / Update**, **Fix (`harmonize`) / Fit (`fitToProfile`)**, and generalized 1-step **Undo** (covering Mood, Scheme, Preset apply/overwrite/delete, Fit/Fix, and Reset). See `docs/dm-style-mood-manifolds.md` for full manifold math.

---

## 4. `dm-style.js` Integration Recipes (Consumer & Internal Pages)

> **Prerequisite:** Load `dmax.js` before `dm-style.js` (`dm-style.js` mounts its inspector via `dmWc`).

1. **Zero-JS Static Consumer Page (98% case):**
   - Generate a static dual-mode stylesheet once via `dmStyle.exportCss(dmStyle.initVals(), dmStyle.defs, { dual: true, scope, layer, empathy, recipe })` — emits `light-dark()` color tokens (including APCA-calibrated `--syn-cmt`, `--syn-kw`, `--syn-str`, `--syn-num`, `--syn-fn`, `--syn-op` code-syntax tokens), `@media (prefers-color-scheme: dark)` non-color overrides (shadows/leading/tracking/measure), and 4 OS empathy `@media` blocks (optional `scope: '.app'` wraps in `@scope`; `layer: 'tokens'` wraps in `@layer tokens`; `recipe: true` appends a lossless `/* dm-style:{...} */` comment).
   - If offering a manual Light/Dark toggle, pair `[data-theme="light"|"dark"]` + `localStorage` with updating `<meta name="color-scheme" content="light|dark|light dark">`, and mirror the dark non-color overrides under `:root[data-theme="dark"]` (see `examples/theme.css`).
2. **Live Drop-In Studio (`dmStyle.pin`):**
   - `dmStyle.pin(root, { target: document.documentElement, persist: 'app.style', presetsKey: 'dm-style.presets', appDefs, appPresets, promote, anchor: 'inline'|'floating', dock: 'right', mount, onChange })`
   - Minimal `appDefs` item: `{ key, css, label, kind: 'color'|'tone'|'range'|'select', def, min?, max?, step?, unit?, options? }`.
   - Prevent dark-mode reload flash (FOUC) with a 3-line `<head>` script when `persist` is set:
     ```html
     <script>try{const s=JSON.parse(localStorage.getItem('app.style')||'{}');if(s.mode==='dark'||(s.mode==='auto'&&matchMedia('(prefers-color-scheme:dark)').matches))document.documentElement.style.colorScheme='dark'}catch(_){}</script>
     ```
3. **Headless / Lazy Studio (Zero Upfront JS):**
   - **Headless:** Call `dmStyle.applyVars(el, dmStyle.valsToVars(dmStyle.deriveTheme({ seed, mode, profile })))` without mounting a panel.
   - **Lazy (`examples/nav.js` pattern):** Render a lightweight `◐` trigger; load `dmax.js` + `dm-style.js` only on click, pin `<dm-style-panel>` with `anchor: 'inline'`, persist Semantic Recipe DNA via `dmStyle.extractRecipe(vals)` / `dmStyle.applyPreset()` in `sessionStorage`, and support Shift+click to reset/unload.
4. **State Mutation & Preset Discipline:**
   - Use `dmStyle.patchMeta(vals, patch)` for Mood/lever/feel/mode changes (accepts `warmth`, `crispness`, `energy`, `comfort`, `softness` or discrete axes; dirty-axis scoped so layout/softness drags skip APCA binary search and preserve `appDefs` + `pinned` overrides).
   - Use `dmStyle.applyProfile(vals, id)`, `dmStyle.applyScheme(vals, schemeId)`, `dmStyle.fitToProfile(vals)`, and `dmStyle.projectToProfile(seed, profile, mode)` for profile/scheme transitions (untouched seeds adopt the Mood's signature scheme; custom/image seeds preserve hue and re-project without hysteresis).
   - Use `dmStyle.extractRecipe(vals, appDefs?)`, `dmStyle.applyPreset(vals, preset, { keepMode }?)`, `dmStyle.diffProfile(vals)`, `dmStyle.suggestPresetName(vals, existing?)`, and `exportCss(..., { dual, recipe: true })` / `importVals()` for polarity-safe preset saving & sharing.
   - Use `dmStyle.setToken(vals, key, val)` for direct token or Level-3 axis overrides (records pin for drift bar + `↺` unpin) and `dmStyle.unpinToken(vals, key)` to revert one pin.

---

## 5. Styling Audit & Verification Protocol

Run alongside `/modern-web-guidance` (`legacy-scan` = `0` findings) and `/ponytails` on every consumer UI or repo `examples/*` change:

1. **Token hygiene check:** Zero hardcoded `1px` structural borders (including inline WC `<template>` styles — use `var(--line-1, 1px)`), zero `color: var(--accent)` on body/label text (use `var(--accent-ink, var(--accent))`), zero unscaled transition/animation durations (`--dur-*`), zero raw hex colors outside fallbacks/SVG art.
2. **Shadowing check:** Page `<style>` overrides only page-specific vars (e.g. `--ex-max`) and does not redeclare `--line-1`, `--text-*`, or `body { font: .../1.55 }` after `theme.css` (which clobbers `prefers-contrast: more` and profile leading).
3. **Multi-profile & viewport stress check:** Test Light + Dark across `balanced`, `focused`, `calm`, `editorial`, `clarity` at desktop (`1280×800`) and mobile (`390×844`) — verify `0px` horizontal overflow, `0` console errors, legible APCA/CVD pairs, and `>= 24px` (ideally `--hit-min`) interactive targets.
4. **Internal `dmax` examples parity:** Every page in `examples/` must link `./theme.css`, include `./nav.js` (giving uniform nav, pager, theme toggle, lazy `⚡` DevTools, and lazy `◐` Style Studio unless it mounts its own studio panel), and pass `npm run test:examples`.
