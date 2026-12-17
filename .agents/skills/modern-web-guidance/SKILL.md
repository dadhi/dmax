---
name: modern-web-guidance
description: Audit, build, and review HTML, CSS, DOM, and Web UI code against Chrome/Edge/Firefox/MDN Modern Web Guidance v1 (Baseline web platform APIs, accessibility, interaction performance, and legacy-pattern elimination). Use on every frontend/UI review alongside /ponytails.
---

# Modern Web Guidance (v1)

Apply the cross-browser **Modern Web Guidance v1** corpus (Chrome, Edge, Firefox, MDN — <https://developer.chrome.com/blog/modern-web-guidance-v1>) to replace legacy JS/CSS hacks with native Baseline web platform features, catch a11y/UX regressions, and keep interaction latency tight.

## 1. Run the CLI First (Zero Install)

Always pass `--telemetry=false`.

1. **Deterministic legacy scan (38 guides — target `0` findings on touched files):**
   ```sh
   npx --yes modern-web-guidance@latest legacy-scan <changed-paths...> --telemetry=false
   ```
2. **Query the remaining 178 guides** for every UI/CSS/HTML/a11y/perf/security area touched:
   ```sh
   npx --yes modern-web-guidance@latest search "<topic>" --telemetry=false
   npx --yes modern-web-guidance@latest retrieve <guide-id> --telemetry=false
   npx --yes modern-web-guidance@latest list --categories --telemetry=false
   ```
   Key categories: `ui-behaviors`, `ui-components`, `ui-atoms`, `css`, `html`, `js`, `accessibility`, `performance`, `forms`, `visual-design`, `security`, `user-experience`.

## 2. High-Signal Baseline Checklist

Apply what fits the change; skip anything not applicable:

- **Native UI primitives over hand-rolled JS:**
  - Use `popover="auto"` (light-dismiss + top-layer + `Escape`) or `<dialog>` (`showModal()`) instead of custom z-index/outside-click/focus-trap backdrops. Feature-guard `hasPopover` when tests run in jsdom.
  - Prefer native `<details>`, `<button>`, `<label>`, `FormData`, `URLSearchParams`, and `AbortController` over custom reimplementations.
- **Modern JS & DOM:**
  - Prefer `.toReversed()`, `.toSorted()`, `structuredClone()`, `replaceChildren()`, `Object.hasOwn()`, and `queueMicrotask()` over mutating copies or `innerHTML = ''` loops.
  - Guard `navigator.clipboard.writeText()` with `await` + visible failure/fallback state (never fire-and-forget).
- **Keyboard, Focus & Semantics:**
  - Interactive controls must be real `<button type="button">` / `<a>` / `<input>` (never clickable `<div>`/`<span>` without full keyboard + role parity).
  - Never strip focus rings with bare `outline: none`; style `:focus-visible` cleanly.
  - Support `Escape` to close transient layers, arrow keys + `aria-selected`/`aria-pressed` on `tablist`/`listbox`/toggles, `aria-live="polite"` for status updates, and `e.composedPath()[0]` before reading `activeElement` inside Shadow DOM shortcuts.
- **Responsive, Motion & Contrast Resilience:**
  - Honor `@media (prefers-reduced-motion: reduce)` and `@media (forced-colors: active)`.
  - Keep interactive targets `>= 24×24px` (prefer `28px+` on dense toolbars) and avoid layout-shifting text/number widths (`font-variant-numeric: tabular-nums`).
  - Use `dvh`/`dvw`, `overscroll-behavior: contain`, `scrollbar-gutter: stable`, and scoped `scrollbar-color` (never `* { scrollbar-color: ... }`, which breaks `forced-colors`).
- **Rendering & Interaction Performance:**
  - Batch DOM reads before DOM writes inside `requestAnimationFrame` (zero read-write layout thrashing per frame).
  - Pause `rAF` / timers when idle or `document.hidden`; avoid per-event `outerHTML` serialization or deep DOM cloning on hot paths.
  - Keep `scroll-behavior` instant for wheel-driven horizontal timelines so rapid wheel ticks never fight smooth animations.
- **Baseline Discipline:**
  - Adopt **Baseline Widely / Newly Available** features that delete code or improve UX.
  - Treat **Limited Availability** features as optional progressive enhancement only — never add polyfills or heavy fallbacks.

## 3. Combined Review Protocol (with `/ponytails`)

When reviewing code, UI, or a PR, run **Modern Web Guidance v1** and **`/ponytails`** together:

1. Run `legacy-scan` on all touched files + targeted `search`/`retrieve` for the changed UI patterns.
2. **Loop 3 passes** (per `/ponytails` review mode):
   - **Find:** list real Baseline, a11y, perf, UX, duplication, and dead-code issues (skip style nits).
   - **Fix:** apply the smallest complete fix — prefer native platform features that *shrink* code and remove hacks.
   - **Verify:** re-run `legacy-scan` (`0` findings), tests, and check rendered/min sizes where relevant.
3. End with a 1–2 line footer noting what was **skipped / not checked** and any remaining **risks**.
