# Superpowers for DeepSeek Harness

A DSH bundle carrying the Superpowers software-development methodology: 14 bundled
skills, a skill-discipline bootstrap injected as a system-prompt section, and the
「软件应用开发」 workspace in the left sidebar.

## What it ships

- `skills/` — 14 `SKILL.md` skills, served by a bundled provider at rank 600, so they
  need no files in `~/.dsh/skills` and survive reinstalls.
- `bootstrap.md` — the discipline text registered through `ctx.systemPrompt.section()`.
  Static and `interpolate: false`, so it survives compaction, unlike a user-role message.
- A workspace record (default directory `../software-dev` next to this package, or
  `config.workspacePath`) titled 「软件应用开发」.

## Install

```
plugin_manager action=install_bundle target=<absolute path to this directory>
```

or Plugins → Add plugin → this directory. A linked install is already registered in this
profile as `@local/dsh-superpowers`.

## Verify

- A session's skill catalog lists `brainstorming`, `writing-plans`, … (14 names).
- A fresh session that says “Let's make a react todo list” loads `brainstorming` before
  writing code.
- Disabling the bundle removes both the skills and the prompt section; enabling it brings
  them back without a restart.

## Test

```
node test/provider.test.js
node test/prompt.test.js
node test/workspace.test.js
```

Run the files one at a time: `node --test` spawns child processes, which the DSH
workspace sandbox blocks with `spawn EPERM`.

## Notes

- `config.assetRoot` must be absolute; it defaults to this package's `skills/`.
- The workspace is optional: hosts without `ctx.workspaceRegistry` (headless/CLI) still
  get the skills and the bootstrap, and log one warning.
- A malformed `SKILL.md` is omitted from the catalog (persistent, cached); an unreadable
  one marks the observation transient so the registry retries.
