@AGENTS.md

# CLAUDE.md — `dmax` Quick Reference

Follow [`AGENTS.md`](AGENTS.md) as the single source of truth for this repo.

- **Automatic Review Rule:** Always combine [`.agents/skills/dmax/SKILL.md`](.agents/skills/dmax/SKILL.md), [`.agents/skills/modern-web-guidance/SKILL.md`](.agents/skills/modern-web-guidance/SKILL.md) (Modern Web Guidance v1), **and** `/ponytails` on every code/UI/UX review and PR pass.
- **Required Checks:** `npm run build:min` (when runtime/style/tools JS changes, `git add -f dist/...`), `npm test`, and `npx --yes modern-web-guidance@latest legacy-scan <changed-files...> --telemetry=false` (`0` findings).
