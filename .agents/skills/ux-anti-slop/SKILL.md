---
name: ux-anti-slop
description: High-ROI human UX & Anti-UI-Slop engineering guardrails (synthesizing Impeccable, Vercel Web Interface Guidelines, NNg 10 Usability Heuristics, and mobile-first HUD/z-order contracts). Use alongside /ponytails, /modern-web-guidance, and /dm-style whenever designing, building, fixing, or reviewing any web UI, toolbar, overlay, modal, or mobile layout.
---

# UX Anti-Slop — Deterministic Human UX Guardrails

Use this skill on **every** UI change, overlay, toolbar, control bar, drawer, or responsive layout. Its goal is zero "obvious-to-a-human-on-a-phone" defects: no clipped close buttons, no overlapping toolbar controls, no sidebars covering moving/active cards, no lying toggle icons, and no AI visual slop.

Always pair with `/ponytails` (smallest complete fix), `/modern-web-guidance` (`legacy-scan`), and `/dm-style` (OKLCH/APCA/motion tokens).

---

## 1. The 8 Non-Negotiable Human UX Invariants

### 1. Sacred Escape, Close Controls & Guide-Don't-Block Ranges (NNg #3 — User Control & Freedom)
- **Never clip or scroll-hide dismiss controls.** In any horizontally scrollable toolbar, place essential controls (`Close ×`, mode exit) in a **non-shrinking pinned sibling container** (`flex: none`) *outside* the `overflow-x: auto` scroll wrapper.
- **Consistent top-row `×` placement.** Inside every dismissible box (inspector tray, drawer, modal, popover), pin `×` to the **top-right of Row 1** (`flex: none; align-self: flex-start` in a `flex-wrap: nowrap` header, outside any wrapping metadata/chips column) so narrow screens never push `×` onto row 2+.
- **Close in every regime.** Minimized docks, floating pills, 2D drawers, popovers, and fullscreen/3D stages MUST each expose a dedicated, obvious `×` close/hide control inside the viewport.
- **Layered `Escape` cascade.** `Escape` dismisses strictly one layer at a time (inline form → popover/modal → drawer → fullscreen/3D stage), never nuking the whole workspace unexpectedly.
- **Guide, don't block — never artificially cap user control ranges.** Give sliders and numeric controls their full physically/mathematically meaningful domain (e.g., `0%–100%` opacity, `50%–200%` text scale, generous zoom/orbit bounds) instead of paternalistic caps like `65%–98%` or `88%–122%`. Guide toward comfortable sweet spots via sensible defaults, native `<datalist>` tick marks, live diagnostics, and double-click/reset-to-default — never by locking users out of the rest of the range. And verify every surface controlled by a slider actually binds to its CSS variable (no hardcoded `.95`/`.96` alpha overrides secretly defeating the slider).

### 2. Honest Bi-Directional Toggle State & Icon Parity (NNg #1 — Visibility of System Status)
- **Never make an OFF button look disabled.** Do NOT use `opacity < 0.7` or `grayscale` on an inactive toggle button — humans read dimmed buttons as `disabled`. Use uniform monochrome `currentColor` iconography matching sibling nav icons in size, stroke, and color when OFF (avoid mismatched color emojis next to monochrome glyphs), and signal ON via accent border/soft fill/ring (`aria-pressed="true"`).
- **Single source of truth.** Always reflect state via `aria-pressed` / `aria-expanded` + dynamic `aria-label` / `title`, and subscribe to state-change events so closing from *inside* the tool immediately flips the external trigger back to OFF.

### 3. Progressive Disclosure & Zero Dead Space Over Functional Tracks
- Companion tools (DevTools, inspectors, sidecars) triggered from a compact header icon should open in their **least intrusive (minimized) regime** first; pressing the same trigger again hides them symmetrically.
- **Never let transient status pills carve full-height dead columns out of carousels/tracks.** Float occasional action pills (e.g. `Live ⏭`) cleanly over a corner (`position: absolute`) so the primary scrollable strip spans full width.

### 4. Z-Order Integrity (Transient Always Above Chrome)
- Define explicit stacking tiers (`lanes/grid < static sidebars/panels < active transient cards/packets < pinned toolbars/popovers < modals`).
- **Moving cards, tooltips, active selections, and floating indicators MUST always sit at a strictly higher `z-index` than side panels.** A static sidebar must never clip or swallow live content passing across the canvas.

### 5. Viewport-Adaptive Spatial Geometry (390px Phone First)
- Never hardcode desktop panel widths (`196px`) or fixed 3D angles (`16deg`) that consume half a 390px phone screen.
- Use fluid `clamp(...)` sizing and viewport-adaptive angles (e.g. steeper `rotateY` on narrow screens via CSS custom property updated on open & `resize`) so primary content keeps generous horizontal breathing room while auxiliary panels remain legible.

### 6. Zero Collision, Zero Hidden Overflow & Zero Spill in Toolbars
- **Wrap visibly instead of silently hiding controls behind horizontal scroll:** Never clip trailing toolbar controls mid-word inside an unindicated `overflow-x: auto` strip. Prune redundant controls first, then allow primary toolbars to wrap cleanly onto a compact 2nd row (`flex-wrap: wrap`) on narrow viewports while keeping pinned exit/close controls anchored at Row 1 top-right (`align-self: flex-start`).
- **No floating / unconnected hairline dividers:** Never leave vertical or horizontal separator lines (`border-left`, `1px` spacer bars) floating mid-container disconnected from outer edges when a toolbar wraps — remove them and use spacing/grouping, or connect them cleanly edge-to-edge.
- **Concentric, non-clipping control geometry:** Never place grid or corner buttons inside a tightly-fitted circular (`border-radius: 50%`) or heavily-rounded container where hover/press/focus fills get sliced by the parent's curve. Match inner control radius concentrically (`R_inner <= R_outer - padding`) and keep every interactive state strictly inside the container's safe inner bounds.
- **No shrinking text into neighbors:** Inside any flex toolbar, give control groups `flex: 0 0 auto` so text/inputs never crush into siblings.
- **Single-line rails stay single-line:** Status/empty captions inside fixed-height rails (`32–36px`) MUST have `min-width: 0; flex: 0 1 auto; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%` so text never wraps vertically out of its pill.

### 7. Touch, Pointer & High-Frequency Ergonomics
- Enforce `>= 44×44px` hit targets on coarse touch pointers (or compact `>= 28–30px` in radial dials) and `>= 24×24px` minimum on compact desktop HUDs.
- **Prefer steady discrete controls over jittery touch void-gestures:** On mobile/touch 3D or canvas HUDs, replace erratic finger void-drag/pinch-zoom gestures, corner resize handles, and hint banners with a sleek narrow discrete control strip (pan/orbit/zoom + viewport size presets/steppers + single Reset) right under the navigation bar.
- Never hide core functionality behind hover-only interactions (touch devices have no hover).
- Freeze/hold live-streaming lists on pointer hover or active inspection so rows never jump out from under the user's cursor or tap.

### 8. Zero Redundant Repetition & Honest Metrics (First Sign of UI Slop)
- **Single indicator per fact:** Never repeat the same count, label, or view twice in the same viewport (e.g. `Routes 2` in the toolbar AND `ROUTES 2` on the panel; `Live · 300` above `Traffic 300`; opening a duplicate 2D events drawer on top of a 3D event carousel). Pruning repetition removes cognitive clutter AND immediately frees horizontal space on phones.
- **No confusing or bogus metrics:** Never display a persistent scary badge derived from an unrelated one-off event (e.g. dividing `1000 / coldBootLongFrameMs` and showing `13fps` from initial page load while the page sits at 60 fps). Keep raw RUM diagnostics in tooltips or programmatic snapshots; only show live, self-explanatory metrics in persistent HUD pills.
- **No decorative icon clutter on short text labels:** When a crisp 2-character label (`3D`) is already self-explanatory, don't prepend an arbitrary box glyph (`◫ 3D`).

### 9. Anti-AI-Slop Visual Restraint, Motion Budget & Causal Sequencing
- **Palette discipline:** Tinted neutrals (`oklch`), 1 primary accent + semantic roles; no generic purple-indigo neon gradients, no gratuitous glow/glassmorphism clutter, no pure `#000`/`#fff` harshness.
- **Data typography:** Apply `font-variant-numeric: tabular-nums` to all live counters, timings, byte counts, and FPS badges so numbers never jitter horizontally.
- **Motion discipline:** Compositor-only (`transform`, `opacity`, `clip-path`), `<= 300ms` micro-interactions, never `ease-in` on entrances (use `ease-out` or critically-damped `linear()` spring), zero decorative bounce on high-frequency controls, and strict `prefers-reduced-motion` / `--motion-scale: 0` compliance.
- **Causal / temporal sequencing:** Visualizations of request → server → response or multi-step workflows MUST preserve human-readable cause-and-effect order — never launch outbound requests and their fast local/mock responses simultaneously at `t = 0`. Hold downstream reactions hidden (`fill: 'both'`) until the upstream action arrives at its destination, stagger simultaneous sibling outputs cleanly (`+150–340ms`), scale pending delays with playback speed, and bypass artificial delay in high-frequency burst or real-time (`1×`) modes.

---

## 2. The 97/3 Anti-Slop Workflow (Deterministic Machine Gate First, Human Taste Second)

**Never ask an agent to blindly self-critique its own screenshots first** — confirmation bias causes VLMs to hallucinate "looks great!" over clipped buttons, low contrast, or wide prose. Always split UI verification **97/3**:

### The 97% Machine-Checked Gate (0 Flake, 0 Tokens, Run First)
1. **Runtime UX & Motion Audits (`dmTools.auditUx()` + `dmTools.auditMotion()` / WebMCP `dmax_devtools_snapshot({ ux: true, motion: true })`)**:
   - **High-severity blockers (must be `0`)**: `horizontal-overflow`, `hidden-hscroll-nav`, `nested-interactive` (WCAG 4.1.2), `unlabeled-input`, `unnamed-interactive`, `clipped-fixed`, `sibling-overlap`, `layout-transition`.
   - **Warn-level slop checks**: `tiny-target`, `disabled-looking-toggle`, `clipped-text`, `clipped-by-curve`, `duplicate-indicator`, `measure-too-wide` (`> 52 × fontSize`), `transition-all`, `ease-in-entrance`, `slow-micro`.
2. **Color & Contrast by Construction (`dmStyle.diagnose()`)**: Solve `--ink-dim` and `--ink-muted` against `--surface-2` (not only `--surface-1`) so every pill, table header, and label clears WCAG AA (`>= 4.5:1`) AND APCA in both Light & Dark modes.
3. **Platform Hygiene (`modern-web-guidance legacy-scan`)**: `0` findings on touched files.
4. **Dual-Viewport Automated Geometry Gate (`1280×800` Desktop + `390×844` Mobile)**:

Every Playwright/CDP verification run MUST assert these 7 geometric & behavioral invariants at **both `1280×800` and `390×844`**:

1. **Zero horizontal page overflow:** `document.documentElement.scrollWidth <= window.innerWidth + 1`.
2. **Zero sibling overlap in toolbars:** For every pair of visible sibling controls inside a header/toolbar, assert their bounding rects do not intersect (`!(a.right > b.left + 1 && b.right > a.left + 1 && a.bottom > b.top + 1 && b.bottom > a.top + 1)`).
3. **Pinned & top-row close controls always in viewport:** Every close (`×`) and mode-exit button has `rect.width >= 20`, `rect.left >= 0`, `rect.right <= vw + 1` **without scrolling**, and inside open trays/cards `×` stays on Row 1 top-right (`close.top <= box.top + 16`).
4. **Z-order & full-width track integrity:** `parseInt(getComputedStyle(transientLayer).zIndex) > parseInt(getComputedStyle(sidebarPanel).zIndex)`, and transient pills float (`position: absolute`) rather than shrinking scrollable carousels/tracks.
5. **No text spill out of fixed-height rails:** Caption `rect.top >= rail.top - 1` and `rect.bottom <= rail.bottom + 1`.
6. **Honest toggle parity & round-trip:** Inactive trigger matches sibling nav icons (`opacity === 1`, `filter === 'none'`, never looks disabled); click trigger → opens minimized & `aria-pressed="true"` → click internal `×` → hidden & `aria-pressed="false"` → click trigger → visible → click trigger again → hidden.
7. **Causal temporal order (data-flow / request-response UIs):** Outbound action launches immediately (`delay === 0`), first inbound response waits for outbound arrival, and sibling inbound responses stagger monotonically (`delay[i] > delay[i-1]`).

---

## 3. The 3% Irreducible Human Taste & Visual-Crop Review (After 97% Passes)

- [ ] **No AI aesthetic clichés:** Avoid unmotivated purple/blue mesh gradients, uniform 3-card-with-icon feature grids, unnecessary card-in-card nesting (outside live preview sandboxes), and decorative emoji clutter on buttons/headers.
- [ ] **Domain personality & single dominant CTA:** One clear `.primary` action per form/section; visual density matches surface type (dense for tools/tables, airy for editorial).
- [ ] **Real cropped screenshots (`390×844` mobile + `1280×800` desktop, Light + Dark):** Inspect actual rendered screenshots *only after* the 97% deterministic gate reports 0 high-severity issues.
- [ ] **All states designed:** Empty, loading, error, offline, and reduced-motion states have real UI—not just the happy path.
