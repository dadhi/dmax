# `dm-style` Mood Manifolds, Profile-Guarded Schemes, Saved Presets & Coupled Spectrum Levers

> Design & research specification for evolving [`dm-style.js`](../dm-style.js) while keeping zero runtime dependencies, OKLCH/APCA-W3/Machado CVD rigor, 4-level Guided Freedom, and compact brotli footprint.

---

## 1. Motivation & Audit Findings

An empirical audit of `dm-style.js` and `examples/nav.js` surfaced six subtle issues that directly constrained presets, multi-scheme profiles, and continuous mood sculpting:

1. **Chroma Hysteresis / Decay (`applyProfile` → `patchMeta` → `deriveTheme`)**: Passing derived `toneAccent` back as `seed` multiplied `seed.C * vivid` on every profile switch (`0.175 → 0.119 → 0.095 → 0.065` across `balanced → calm → editorial → calm → balanced`). **Resolution:** separate immutable chromatic `seed` from derived `toneAccent`.
2. **Silent Layout Override Clobbering (`deriveTheme`)**: Spreading `opts.overrides` before the `space1..6` and `radius1..3` computation loops erased pinned layout tokens. **Resolution:** spread `opts.overrides` after the loops.
3. **Cross-Page Seed & Pin Loss (`examples/nav.js`)**: Session snapshots read `vals.seed` (which was never populated) and omitted `tint`, `secondaryHue`, `tertiaryHue`, and `pinned`. **Resolution:** serialize and rehydrate via `dmStyle.extractRecipe()` / `dmStyle.applyPreset()`.
4. **No Per-Profile Chroma Cap (`solveAccent`)**: Only a global ceiling (`0.22` L / `0.185` D) existed, allowing neon seeds (`#ff00ff`) to reach `C = 0.219` inside `calm`. **Resolution:** per-profile soft-knee hyperbolic chroma projection (`projectToProfile()`).
5. **Dark-Mode Secondary/Tertiary APCA Dead-Zone (`deriveSemanticVars`)**: Hardcoded `secL = 0.72` / `terL = 0.76` produced `--secondary-on` contrast `Lc 53–59` (`< 60` UI floor) in dark mode. **Resolution:** run secondary and tertiary tokens through `solveAccent()`.
6. **Over-Broad `isHighLum` Hue Band (`solveAccent`)**: `H ∈ [55°, 125°]` jumped burnt-ochre (`58°`) to pale yellow (`L = 85%`). **Resolution:** narrow high-luminance yellow handling to `H ∈ [68°, 118°]`.

---

## 2. Profile Guardrail Manifolds & Aligned Multi-Color Schemes

### Theoretical Foundations
- **Material Design 3 / HCT (`DynamicScheme`)**: Separates chromatic seed hue from mood/variant constraints (`TonalSpot`, `Neutral`, `Vibrant`, `Expressive`, `Monochrome`).
- **Kobayashi's *Color Image Scale***: Maps human mood perception into 3D subspaces across **Warm–Cool (Hue)**, **Soft–Hard (Lightness/Contrast)**, and **Clear–Grayish (Chroma)**. Multiple distinct hues inhabit the same mood when `(L, C)` and neutral undertone stay inside that mood's perceptual envelope.
- **Adobe Leonardo**: Solves colors backward from target perceptual contrast rather than forward from static swatches.
- **Radix Colors**: Establishes 5 natural neutral undertones (`Sand 80°`, `Olive 115°`, `Sage 155°`, `Slate 255°`, `Mauve 295°`) plus pure `Gray`.
- **APCA-W3 (Myndex) & Machado (2009) CVD**: Polarity-aware `Lc` floors (`>= 75` body, `>= 60` UI/accent) paired with dark-mode anti-halation ceilings (`<= 94 Lc`, `<= 86` in Calm) and deuteranopia/protanopia/tritanopia OKLab `ΔE` separation floors.

### Separation of Concerns: **Profile** vs. **Scheme**
- **Mood Profile ($\mathcal{M}_p$)** = the **ergonomic & perceptual guardrail manifold** (*how the UI reads, spaces, contrasts, and moves*).
- **Color Scheme** = a **chromatic identity inside $\mathcal{M}_p$** (`{ id, label, seed, harmony, neutral }`). Switching scheme changes hue and harmony while preserving 100% of the profile's ergonomic and readability guardrails.

| Manifold Dimension | `balanced` | `focused` | `calm` | `editorial` | `clarity` |
|---|---|---|---|---|---|
| **Kobayashi Subspace** | Clear–Moderate | Cool–Hard Instrumental | Soft–Grayish Sanctuary | Warm Ink-on-Paper | Achromatic High-Contrast |
| **Canvas $L_{\text{bg}}$ (L / D)** | `0.976` / `0.155` | `0.976` / `0.155` | `0.962` / `0.215` | `0.976` / `0.155` | `0.995` / `0.125` |
| **Neutral Policy & `tint`** | `auto`/any (`0.008`) | `cool 258°` / `pure` (`0.006`) | `warm` / `auto` (`0.013`) | `warm 85°/75°` (`0.013`) | **`pure` (`C = 0`) strictly** |
| **Accent Chroma $C$ (L / D)** | `0.08–0.19` / `0.07–0.175` | `0.08–0.16` / `0.07–0.15` | **`0.055–0.115` / `0.05–0.105`** | `0.075–0.145` / `0.07–0.135` | `0` (mono) or `0.12–0.22` |
| **Allowed Harmonies** | All 6 | `analogous`, `mono`, `split`, `complementary` | **`analogous`, `mono`** | `analogous`, `split`, `complementary` | `mono`, `complementary`, `split` |
| **APCA Floors (`body` / `btn` / `ink`)** | `98L,86D` / `>=75` / `>=65` | `98L,90D` / `>=75` / `>=65` | `82L,80D` / `>=75` / `>=65` | `98L,86D` / `>=75` / `>=65` | **`105L,98D` / `>=75` / `>=75`** |
| **Dark Glare Ceiling** | `<= 94 Lc` | `<= 94 Lc` | **`<= 86 Lc`** | `<= 92 Lc` | Exempt (`<= 104 Lc`) |
| **CVD `ΔE` Floor** | `>= 0.085` | `>= 0.085` | `>= 0.085` | `>= 0.085` | `>= 0.12` |

### 25 Curated Profile-Aligned Schemes (5 Per Profile)

| Profile | 1. Signature | 2. Scheme | 3. Scheme | 4. Scheme | 5. Scheme |
|---|---|---|---|---|---|
| **Balanced** | Cobalt Studio (`257°`, `analogous`, `auto`) | Nordic Pine (`158°`, `analogous`, `auto`) | Vermilion Craft (`34°`, `split`, `warm`) | Iris Atelier (`282°`, `complementary`, `auto`) | Lagoon Drift (`205°`, `triadic`, `auto`) |
| **Focus** | Arctic Terminal (`245°`, `analogous`, `cool`) | Cyan Telemetry (`202°`, `analogous`, `cool`) | Graphite Signal (`275°`, `mono`, `cool`) | Phosphor Mint (`162°`, `split`, `cool`) | Amber Instrument (`78°`, `complementary`, `cool`) |
| **Calm** | Eucalyptus Mist (`162°`, `analogous`, `warm`) | Terracotta Linen (`42°`, `analogous`, `warm`) | Dusk Lavender (`292°`, `analogous`, `auto`) | Fjord Clay (`222°`, `mono`, `warm`) | Matcha Stone (`130°`, `analogous`, `warm`) |
| **Editorial** | Ochre Press (`50°`, `analogous`, `warm`) | Oxblood Folio (`18°`, `split`, `warm`) | Prussian Ink (`252°`, `complementary`, `warm`) | Botanical Plate (`148°`, `analogous`, `warm`) | Plum Broadsheet (`322°`, `analogous`, `warm`) |
| **High-Clarity** | Carbon Ink (`0° mono`, `mono`, `pure`) | Signal Cobalt (`260°`, `complementary`, `pure`) | Beacon Teal (`190°`, `split`, `pure`) | Royal Ultraviolet (`292°`, `complementary`, `pure`) | Crimson Signal (`16°`, `split`, `pure`) |

### Soft-Knee Chroma Projection (`projectToProfile`)
For arbitrary user seeds and Image-to-Theme swatches, chroma above $C_{\text{knee}} = 0.80\,C_{\max}$ compresses smoothly via $\tanh$:

$$C_{\text{proj}} = C_{\text{knee}} + (C_{\max} - C_{\text{knee}})\tanh\!\left(\frac{C_{\text{scaled}} - C_{\text{knee}}}{C_{\max} - C_{\text{knee}}}\right)$$

This preserves subtle distinctions between vivid seeds while guaranteeing strict compliance with the active profile's chroma ceiling.

### Two-Way Profile ↔ Scheme Contract
- **Untouched seed (`seedSource === 'profile'`)**: switching Mood adopts that Mood's signature scheme automatically.
- **Customized seed (`seedSource === 'scheme' | 'custom' | 'image'`)**: switching Mood preserves the user's hue and re-projects `(L, C, neutral, contrast, ergonomics)` into the new manifold without hysteresis.

### Tiered Hybrid Guardrails
- **Level 0 (OS Empathy)**: **Hard** (automatic media-query compliance).
- **Level 1 (Moods, 5 Profile Schemes, Custom Color, Image Swatches)**: **Hard Envelope Projection** — every Level 1 click is guaranteed APCA- & profile-compliant.
- **Level 2 (Coupled Spectrum Levers)**: **Elastic** — free scrubbing with subtle profile sweet-spot cues, neutral drift status (`Calm · custom energy`), and 1-click `Fit to <Profile>`.
- **Level 3 (Raw Tokens & CSS)**: **Pure Soft** — 3-tier `diagnose()` separating Red (A11y break), Amber (Ergonomic/Glare/CVD across deutan/protan/tritan), and Info (`drift[]`: mood envelope drift), with distinct `Fix` vs `Fit` actions and 1-step `Undo`.

---

## 3. Saving Hand-Tuned User Presets (Semantic Recipe DNA)

Saved presets store ~240–340 bytes of **Semantic Recipe DNA** + sparse `overrides` (`pinned` tokens only) rather than 75 frozen CSS custom properties:

```json
{
  "id": "u_m5k9a",
  "name": "Terracotta Calm",
  "dna": {
    "profile": "calm",
    "scheme": "terracotta-linen",
    "mode": "light",
    "seed": "oklch(58% 0.145 42)",
    "seedSource": "scheme",
    "harmony": "analogous",
    "warmth": 0.85,
    "crispness": 0.15,
    "energy": 0.22,
    "comfort": 0.95,
    "softness": 0.8,
    "fontPair": "humanist"
  },
  "overrides": { "radius2": 1.125 }
}
```

**Why Recipe DNA wins:**
1. Survives `Light ↔ Dark ↔ Auto` polarity flips with intact APCA calibration and `light-dark()` dual CSS export.
2. Keeps unpinned axes responsive to Level-0 OS empathy (`prefers-contrast`, `prefers-reduced-motion`, `prefers-reduced-transparency`, `pointer: coarse`).
3. Compact enough for `localStorage['dm-style.presets']`, cross-tab `storage` sync, and optional trailing `/* dm-style:{...} */` CSS comment export/import.
4. Zero-friction inline save/rename form (pre-filled via `suggestPresetName()`, `F2`/double-click rename, `Escape` cancels form without closing popover) + generalized 1-step `Undo` covering preset apply, overwrite, and delete.

---

## 4. Coupled "Mood Spectrum" Macro-Levers

Inspired by **Kobayashi's 3 semantic axes**, **Russell's Circumplex (Arousal)**, **Linear's continuous LCH contrast engine**, and **Teenage Engineering OP-1 / Ableton Macro Racks**, Level 2 replaces 8 disconnected dropdowns (`69,120` combinations) with **4+1 native `<input type="range">` coupled macro-levers** aligned with `dm-style.js`'s `lastColorKey` dirty-axis cache:

| Lever | Range | Semantic Readout | Coupled Underlying Variables | Dirty Scope |
|---|---|---|---|---|
| **Warmth** | `[-1, +1]` | `Cool · Auto · Warm` | Neutral hue (`258° ↔ auto ↔ 85°/75°`), `tint`, light-mode recessed paper `s1L`, shadow hue | Color only (0 reflow) |
| **Crispness** | `[0, 1]` | `Soft · Balanced · Crisp` | Continuous canvas `L`, APCA `bodyLc` with **dark anti-halation ramp** (`80→91` for `t < 0.85`, `91→98` for `t >= 0.85`), `dim`/`line`, `--line-1` (`1px→2px` at `>=0.82`), high-clarity shadow/blur/tint drain | Color only (APCA-solved) |
| **Energy** | `[0, 1]` | `Serene · Balanced · Vibrant` | Chroma `vividness` (`0.48→1.35`), secondary/tertiary chroma spread, coupled `--motion-scale` (`1.55×→0.60×`, serene→snappy; `0` at `crispness>=0.94` or reduced-motion) | Color + motion (0 reflow) |
| **Comfort** | `[0, 1]` | `Compact · Comfy · Airy` | Coupled `space1..6` (`0.84×→1.20×`), `textScale` (`0.92×→1.12×`), `--hit-min` (`28→44px`), `--leading-body` (`1.42→1.66`), `--measure` (`72→60ch`), `--size-cell`/`--size-wrap` | Layout/type (skips APCA) |
| **Softness** | `[0, 1]` | `Sharp · Refined · Soft · Glass` | Piecewise corner radii (`0→0.72→1.0→1.45`), `shadowScale`, top-zone frosted glass (`t > 0.85`, gated by clarity & reduced-transparency) | Radii/surface (skips APCA) |

**Discrete orthogonal controls** stay cleanly separate so scrubbing never causes jarring font reflows or mode jumps:
- **Mode** (`Light / Dark / Auto`) in Level 1 header.
- **Typeface** (`fontPair`) and **Harmony** (`harmony`) as a 2-column row in Level 2.
- **Decouple Overrides** (`Neutral`, `Surface`, `Motion`, `Text size`) in Level 3 with per-axis `↺` unpin.
- **2D Mood Map** (*Warm↔Cool* × *Soft↔Hard*) lives on the full-page [`examples/style-starter.html`](../examples/style-starter.html) workbench rather than crowding the `22.5rem` popover.

### Profile Anchor Coordinates

| Profile | `warmth` | `crispness` | `energy` | `comfort` | `softness` | `fontPair` |
|---|---:|---:|---:|---:|---:|---|
| **Balanced** | `0.00` | `0.50` | `0.55` | `0.45` | `0.65` | `studio` |
| **Focus** | `-0.85` | `0.58` | `0.72` | `0.05` | `0.15` | `technical` |
| **Calm** | `+0.85` | `0.15` | `0.22` | `0.95` | `0.80` | `humanist` |
| **Editorial** | `+0.90` | `0.52` | `0.42` | `0.55` | `0.38` | `editorial` |
| **High-Clarity** | `0.00` | `1.00` | `0.60` | `0.95` | `0.35` | `studio` |

---

## 5. References
- Material Design 3 / Material Color Utilities (`DynamicScheme`, HCT): https://m3.material.io/styles/color/system/overview & https://github.com/material-foundation/material-color-utilities
- Adobe Leonardo Contrast-Target Color Engine: https://leonardocolor.io/
- APCA-W3 & Dark Mode Halation (`#106`/`#221`): https://github.com/Myndex/SAPC-APCA
- OKLab / OKLCH (Björn Ottosson): https://bottosson.github.io/posts/oklab/
- Machado, Oliveira & Fernandes (2009), *A Physiologically-based Model for Simulation of Color Vision Deficiency*, IEEE TVCG 15(6)
- Shigenobu Kobayashi (NCD), *Color Image Scale* (Kodansha International, 1991)
- James A. Russell (1980), *A Circumplex Model of Affect*
- Mark Weiser & Amber Case, *Calm Technology* (O'Reilly, 2015)
- Linear UI Redesign Part II (LCH 3-variable theme engine): https://linear.app/
- Radix Colors & Radix Themes: https://www.radix-ui.com/colors & https://www.radix-ui.com/themes/docs/theme/overview
- Nielsen Norman Group (Progressive Disclosure, Hick's Law, Direct Manipulation, Slider Design): https://www.nngroup.com/
