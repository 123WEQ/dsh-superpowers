![Superpowers: skills, bootstrap, and the software-app workspace](preview.svg)

Superpowers gives a coding agent a complete software-development methodology:
brainstorming before building, a written plan, test-driven implementation,
systematic debugging, code review, and an honest finish.

**What this plugin adds**

- **14 skills** bundled with the plugin, so they survive reinstalls and appear in the
  skill catalog of every session — `brainstorming`, `writing-plans`,
  `executing-plans`, `subagent-driven-development`, `test-driven-development`,
  `systematic-debugging`, `verification-before-completion`, `requesting-code-review`,
  `receiving-code-review`, `using-git-worktrees`, `finishing-a-development-branch`,
  `dispatching-parallel-agents`, `writing-skills`, and `using-superpowers`.
- **A bootstrap** in the system prompt: the rule that a matching skill is loaded before
  any response, the one-percent test, the priority order, the red-flag table, and the
  mapping from skill actions to DSH tools.
- **软件应用开发** — a workspace (project directory) in the left sidebar, created once
  when the plugin is ready, where methodology-driven sessions live.

Nothing is installed into your own configuration: skills come from the plugin, and
disabling the plugin removes every part of it after a restart.
