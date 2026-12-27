# Agent skills in this repository

The `.agents/skills/` directory is committed with the application. A fresh clone
therefore includes the project-local skill instructions without a separate skill
installation step. Read `AGENTS.md` first, then the `SKILL.md` for the work at hand.

The local set contains the clean architecture and event-driven design expert,
agentic prototype and product packet skills, the Convex skill collection, and
the two design skills used for the interface: `design-taste-frontend` and
`impeccable`. Their scripts, references and asset libraries are included so
their project-local paths work on another machine.
`skills-lock.json` records the pinned source commit and content hashes for the
installed Convex collection. Keep that file with the skill folders when updating
them so another machine can reproduce the same guidance.

The design skills were copied from user-level installations. Their installed
versions are 2.5.1 (`design-taste-frontend`) and 4.13.8 (`impeccable`). The
application builds and runs without invoking any skill.

Skills are development instructions, not runtime dependencies. Run
`corepack pnpm install --frozen-lockfile` after cloning to install the app's
dependencies, and configure a Convex deployment as described in
`CONFIGURATION.md`.
