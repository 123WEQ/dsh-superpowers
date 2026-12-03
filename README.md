# dsh-superpowers

A [DeepSeek Harness](https://github.com/deepseek-ai) bundle that brings the
[Superpowers](https://github.com/obra/superpowers) software-development
methodology to DSH: 14 behaviour-shaping skills, one bootstrap section in the
system prompt, and a "开发模式" (dev) Agent preset that scopes all of it to
development sessions.

Built and tested against DSH `0.2.2-rc.5` on Windows. Requires DSH
`>=0.2.2-rc.5 <0.3.0` — see [DSH version compatibility](#dsh-version-compatibility).

Repository: <https://github.com/123WEQ/dsh-superpowers>

## What it ships

| Piece | How it is delivered |
| --- | --- |
| 14 skills | A bundled `SkillProvider` at rank 600 — no files in `~/.dsh/skills`, survives reinstalls and profile resets |
| Bootstrap discipline | `ctx.systemPrompt.section()` (`order: 9000`, `interpolate: false`) — static, so it survives compaction; a user-role message would not |
| 「软件应用开发」 workspace | `ctx.workspaceRegistry.create()` on activation, idempotent (path + case-insensitive match) |
| 开发模式 preset | A `@deepseek-ai/dsh-agent-preset` declaration that mounts superpowers *inside* the preset scope |

Skills included: `brainstorming`, `writing-plans`, `executing-plans`,
`subagent-driven-development`, `test-driven-development`,
`systematic-debugging`, `verification-before-completion`,
`requesting-code-review`, `receiving-code-review`, `using-git-worktrees`,
`finishing-a-development-branch`, `dispatching-parallel-agents`,
`writing-skills`, `using-superpowers`.

## Requirements

- DSH with the `skills`, `systemPrompt` and (optionally) `workspace` services.
  `workspaceRegistry` is **not** a hard dependency: on a headless profile the
  workspace step is skipped with one warning and the skills still load.
- Windows + PowerShell 5.1 is what this was tested on. Nothing is
  Windows-only in the plugin, but the bootstrap text and the bundled SDD
  helper scripts assume a PowerShell/bash environment.

## DSH version compatibility

`package.json` declares `"engines": { "dsh": ">=0.2.2-rc.5 <0.3.0" }`. DSH
evaluates that range before installing or enabling the bundle and answers
`incompatible-version` when it does not match; an exemption can be granted for
one exact plugin/version/runtime triplet, at the cost of untested combinations.

| DSH | Status | Reason |
| --- | --- | --- |
| `0.2.2-rc.5` | supported, verified | the preset is a copy of this release's `standard.patch.yml` and every referenced plugin ships |
| `0.2.2-rc.1` … `0.2.1-rc.5` | blocked | one preset row, `@deepseek-ai/dsh-tool-office`, first ships in `0.2.2-rc.5` |
| `0.2.0-*`, `0.1.7-*` | blocked, untested | additionally `dsh-tool-schedule` and `dsh-plugin-market` first ship in `0.2.1-rc.5`; the plugin's own API use is satisfied back to `0.1.7-rc.2` |
| `< 0.1.7` | unsupported | no `@deepseek-ai/dsh-agent-preset` package exists, so a preset cannot be declared |

The lower rows are blocked by **preset rows**, not by the plugin code: the
`skills` / `systemPrompt` / `workspaceRegistry` calls this bundle makes all
exist in `0.1.7-rc.2`. To run on an older release, delete the `tool-office` row
from `cordis.patch.yml` (and, below `0.2.1-rc.5`, the `tool-schedule` and
`plugin-market` rows too) and relax `engines.dsh`; `test/patch.test.js` will
still require the rest of the standard tool set. Only `0.2.2-rc.5` has been run
end to end here — the older rows are read from published manifests, not tested.

The upper bound exists because the preset is a **copy** of one release's
composition. After upgrading DSH past `0.3.0`, re-sync the list from
`node_modules/@deepseek-ai/dsh-web-app/presets/standard.patch.yml`, re-run the
tests, and widen the range.

## Install

```
git clone https://github.com/123WEQ/dsh-superpowers.git
plugin_manager action=install_bundle target=<absolute path to the clone>
```

or: **Plugins → Add plugin → this directory**. Restart or reload the app once
so the preset shows up in **Settings → Agent 预设 → 自定义**.

Uninstall with `plugin_manager action=set_bundle target=@local/dsh-superpowers
enabled=false`, or remove the bundle from the profile.

## The 开发模式 preset

`cordis.patch.yml` inserts one `@deepseek-ai/dsh-agent-preset` row whose
`plugins` list is a **full copy of DSH's standard preset**, with superpowers
appended as the last row:

```yaml
- id: superpowers
  name: '@local/dsh-superpowers'
  # optional:
  # config:
  #   workspacePath: 'D:\code\software-dev'
  #   workspaceTitle: 软件应用开发
```

Two consequences worth knowing:

1. **A preset declaration replaces the whole plugin list.** A preset that
   lists only superpowers gives you a session with no shell, no file tools and
   no `skill` tool — brainstorming can never fire. `test/patch.test.js` guards
   against that regression.
2. **The copy drifts when DSH is upgraded.** Re-sync from
   `node_modules/@deepseek-ai/dsh-web-app/presets/standard.patch.yml` after an
   upgrade; the test asserts the tool rows that matter, not the whole file.

Sessions that were created before the preset existed keep their old
composition. Presets apply to new sessions.

## Configuration

| Key | Default | Meaning |
| --- | --- | --- |
| `assetRoot` | this package's `skills/` | Directory holding `<name>/SKILL.md` bundles |
| `workspacePath` | `../software-dev` next to the package | Directory registered as the 「软件应用开发」 workspace |
| `workspaceTitle` | `软件应用开发` | Workspace title; an existing workspace at that path is reused and keeps its own title |

## Tests

```
node test/provider.test.js
node test/prompt.test.js
node test/workspace.test.js
node test/patch.test.js
```

Plain `node:test`, no dependencies, no network. Run the files directly:
`node --test` spawns child processes, which some sandboxes block.

## Verify by hand

1. Open a **开发模式** session and ask: `Let's make a react todo list`.
   `brainstorming` must load and ask questions *before* any code is written.
2. Open a **标准模式** session: the 14 skills must not appear in the skill
   catalog and the bootstrap section must not be in the system prompt.
3. Disable the bundle: skills and prompt section disappear together.

## Known limitations

- The workspace record exists from the moment the preset first activates, but
  a third-party sidebar (`dsh-better-sidebar`) lists workspaces by session, so
  an empty workspace has no row until a session runs in it.
- The workspace does not become the session's working directory; DSH decides
  that per session.
- `locale/*.json` still titles the plugin "Superpowers"; only the workspace is
  named 「软件应用开发」.

## License

MIT — see [LICENSE](LICENSE). The skills are derived from Superpowers by Jesse
Vincent (MIT); see [NOTICE.md](NOTICE.md) for the exact provenance and the
changes made.
