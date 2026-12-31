# AGENTS.md — `dmax` Engineering & Review Instructions

## Automatic Review Rule (Always On)
On every code, UI/UX, or PR review — and **always when creating, editing, or reviewing repo internal examples (`examples/*`)** — automatically apply **all five**:
1. **[`dmax`](.agents/skills/dmax/SKILL.md)** — hypermedia-first architecture, anti-SPA-bias patterns, empirical `dmax` perf truths (`data-m-v`, `tryFastFn`, cross-parent `moveBefore`, SSE `^vt` coalescing, `^query.push`), and `dmax`-specific footguns.
2. **[`dm-style`](.agents/skills/dm-style/SKILL.md)** — perceptual color science (OKLCH, APCA-W3 `Lc`, Machado CVD, `--accent-ink` vs `--accent`), coupled spatial/typographic/motion ergonomics (`--line-1`, `--text-*`, `--hit-min`, `--dur-*`, `minmax(0, 1fr)` mobile safety), 4-level Guided Freedom UX, and `dm-style.js` / `examples/theme.css` / `examples/nav.js` tie-in.
3. **[`modern-web-guidance`](.agents/skills/modern-web-guidance/SKILL.md)** — Chrome/Edge/Firefox/MDN Modern Web Guidance v1 (`npx --yes modern-web-guidance@latest legacy-scan <changed-files> --telemetry=false` targeting `0` findings, plus targeted `search`/`retrieve` for touched UI/CSS/a11y/perf patterns).
4. **[`ux-anti-slop`](.agents/skills/ux-anti-slop/SKILL.md)** — deterministic human UX & mobile-first HUD guardrails (pinned close controls in every regime, honest bi-directional toggle state, progressive disclosure, transient-above-chrome z-order, viewport-adaptive 390px geometry, zero toolbar overlap/rail spill, anti-slop motion/visual restraint, and mandatory 1280px + 390px automated verification).
5. **`/ponytails`** — smallest complete change, zero bloat/duplication, semantic compression, denoise, and a 3-pass find → fix → verify review loop. End review replies with 1–2 lines noting what was skipped/not checked and any remaining risks.

## Architecture Guardrails
- **Zero dependencies & tiny footprint:** `dmax.js`, `dm-style.js`, and `dm-tools.js` are zero-dependency vanilla JS. Protect `dmax.js` size and naming invariants (`npm run test:size`, `npm run test:naming`).
- **Server owns application state:** Hypermedia/SSE patches (`dm-element`, `dm-signals`) drive app state; signals (`data-m-si`) are for local UI state and projections.
- **Dogfood `dm-style` across all internal examples:** Every example in `examples/` must link `./theme.css`, include `./nav.js`, follow [`.agents/skills/dm-style/SKILL.md`](.agents/skills/dm-style/SKILL.md) (no hardcoded `1px` borders, `--accent-ink` for accent text, `--dur-*` motion, `--text-*`/`--hit-min` ergonomics, `0px` mobile overflow under `High-Clarity`), and reuse `dm-style` tokens rather than ad-hoc duplicate palettes.
- **Non-invasive DevTools:** `dm-tools.js` must work on any `dmax` page with zero changes to `dmax.js`.
- **Baseline discipline:** Prefer Baseline Widely/Newly Available web platform APIs (`popover`, `<dialog>`, `.toReversed()`, `:focus-visible`, `prefers-reduced-motion`, `forced-colors`) that delete JS; feature-guard browser-only APIs that jsdom lacks (e.g., `hasPopover`).

## Build & Verify Before Pushing
1. If `dmax.js`, `dm-style.js`, or `dm-tools.js` changed: run `npm run build:min` and stage built outputs with `git add -f dist/<updated-files>` (`dist/` is gitignored).
2. Run full test suite: `npm test` (all 14 suites must pass).
3. Run Modern Web Guidance legacy scan on touched frontend files:
   ```sh
   npx --yes modern-web-guidance@latest legacy-scan <changed-files...> --telemetry=false
   ```
4. Verify clean UTF-8 encoding (no mojibake) in code, docs, and PR descriptions (use `--body-file` with UTF-8 files when invoking `gh pr`).
