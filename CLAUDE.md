@AGENTS.md

# CLAUDE.md — `dmax` Quick Reference

Follow [`AGENTS.md`](AGENTS.md) as the single source of truth for this repo.

- **Automatic Review Rule (including all repo `examples/*`):** Always combine [`.agents/skills/dmax/SKILL.md`](.agents/skills/dmax/SKILL.md), [`.agents/skills/dm-style/SKILL.md`](.agents/skills/dm-style/SKILL.md), [`.agents/skills/modern-web-guidance/SKILL.md`](.agents/skills/modern-web-guidance/SKILL.md) (Modern Web Guidance v1), [`.agents/skills/ux-anti-slop/SKILL.md`](.agents/skills/ux-anti-slop/SKILL.md), **and** `/ponytails` on every code/UI/UX edit, internal example change, and PR review.
- **Required Checks:** `npm run build:min` (when runtime/style/tools JS changes, `git add -f dist/...`), `npm test`, and `npx --yes modern-web-guidance@latest legacy-scan <changed-files...> --telemetry=false` (`0` findings).
