<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

<!-- prettier-ignore -->
If your user has no Convex account, `npx convex dev` runs a backend on this
machine only. To put the app online without an account, follow
`node_modules/convex/docs/auth.md`.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->

## Project skills

Project-local agent skills are committed under `.agents/skills/`; their source
versions are recorded in `skills-lock.json`. Read the relevant `SKILL.md` before
working on a feature. For Convex changes, start with `.agents/skills/convex/SKILL.md`
and follow its routing guidance. For architecture changes, use
`.agents/skills/clean-architecture-event-driven-expert/SKILL.md`.
For frontend design work, use `.agents/skills/design-taste-frontend/SKILL.md`
and `.agents/skills/impeccable/SKILL.md` where relevant.

See `docs/AGENT_SKILLS.md` for the skill inventory and fresh-clone notes.
