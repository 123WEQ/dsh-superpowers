# Third-party notice

## Superpowers

`skills/` contains copies of the skills from **Superpowers** by Jesse Vincent
(Prime Radiant), https://github.com/obra/superpowers, taken from release v7.0.2
(commit `22f0b463e7a5e579904dd6211a520321035526f7`, 2026-11-03), which is
licensed under the MIT License — see `LICENSE`.

Changes made for this bundle:

- Skill bodies, references and scripts are copied unchanged.
- `diagnosing-superpowers` was dropped: it inspects Claude Code session
  transcripts and has no DSH equivalent.
- The bootstrap text in `bootstrap.md` is an adaptation of
  `skills/using-superpowers/SKILL.md`, rewritten for DeepSeek Harness tool
  names and PowerShell.
- `plugin-*` adapters (Claude Code, Codex, Cursor, Gemini, Kimi, Muse,
  Antigravity, Hermes, OpenCode, Pi) are not included; this bundle targets DSH
  only.

Superpowers itself is not affiliated with this bundle, and this bundle is not
an official DSH or Superpowers distribution.
