# AGENTS.md — `dmax` Engineering & Review Instructions

## Automatic Review Rule (Always On)
On every code, UI/UX, or PR review (and before opening/updating a PR), automatically apply **all three**:
1. **[`dmax`](.agents/skills/dmax/SKILL.md)** — hypermedia-first architecture, anti-SPA-bias patterns, empirical `dmax` perf truths (`data-m-v`, `tryFastFn`, cross-parent `moveBefore`, SSE `^vt` coalescing, `^query.push`), and `dmax`-specific footguns.
2. **[`modern-web-guidance`](.agents/skills/modern-web-guidance/SKILL.md)** — Chrome/Edge/Firefox/MDN Modern Web Guidance v1 (`npx --yes modern-web-guidance@latest legacy-scan <changed-files> --telemetry=false` targeting `0` findings, plus targeted `search`/`retrieve` for touched UI/CSS/a11y/perf patterns).
3. **`/ponytails`** — smallest complete change, zero bloat/duplication, semantic compression, denoise, and a 3-pass find → fix → verify review loop. End review replies with 1–2 lines noting what was skipped/not checked and any remaining risks.

## Architecture Guardrails
- **Zero dependencies & tiny footprint:** `dmax.js`, `dm-style.js`, and `dm-tools.js` are zero-dependency vanilla JS. Protect `dmax.js` size and naming invariants (`npm run test:size`, `npm run test:naming`).
- **Server owns application state:** Hypermedia/SSE patches (`dm-element`, `dm-signals`) drive app state; signals (`data-m-si`) are for local UI state and projections.
- **Dogfood `dm-style`:** Examples and tools reuse `dm-style` / `examples/theme.css` OKLCH design tokens (`light-dark()`) rather than ad-hoc duplicate palettes.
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
