# Agent skills in this repository

The `.agents/skills/` directory is committed with the application. A fresh clone
therefore includes the project-local skill instructions without a separate skill
installation step. Read `AGENTS.md` first, then the `SKILL.md` for the work at hand.

The local set contains the clean architecture and event-driven design expert,
agentic prototype and product packet skills, and the Convex skill collection.
`skills-lock.json` records the pinned source commit and content hashes for the
installed Convex collection. Keep that file with the skill folders when updating
them so another machine can reproduce the same guidance.

The frontend was also developed with `design-taste-frontend` and `impeccable`
from a user-level skill installation. Those global tools are not part of the
project-local collection; their scripts and large asset libraries are not copied
into this application repository. Install them separately if you want their
design checks on another machine. The app builds and runs without them.

Skills are development instructions, not runtime dependencies. Run
`corepack pnpm install --frozen-lockfile` after cloning to install the app's
dependencies, and configure a Convex deployment as described in
`CONFIGURATION.md`.
