---
name: atlas-work
description: Start, resume, hand off or commit an Atlas development task in an isolated Git worktree. Use for code, tests, documentation and unfinished work across threads.
---

Run `node scripts/atlas.mjs work status` from any current checkout. It lists paths, branches, dirtiness, owners and unmerged work. Use `node scripts/atlas.mjs COMMAND` in place of `pnpm atlas:COMMAND` before dependencies are installed. Run commands at the relevant checkout root.

1. Match the user's intent against the branch, diff and commits. For new work run `pnpm atlas:work start SLUG` with a unique lowercase kebab-case name. Change into the printed directory **before editing**. Use multiple independent slugs for concurrent subtasks. Integrate prerequisites first. Keep inseparable changes together.
2. In an existing WIP checkout run `pnpm atlas:work resume`. Inspect pending tracked and untracked files before continuing. To revise queued work use `pnpm atlas:work reopen` in its ready checkout. Never adopt legacy dirty files implicitly. Leave them in place and identify them in the handoff.
3. Apply the repository contracts. Install missing dependencies with `pnpm install --frozen-lockfile`. Check shared edits against the current integration branch. Run the proportional checks and `git diff --check`. Inspect the diff and use `pnpm atlas:commit "fix: describe the change" -- path/to/file path/to/test`. The command checks the index and runs version policy. Intermediate commits stay WIP. Inspect any staged changes after failure and unstage only your own paths if necessary.
4. Review the entire branch delta against `codex/m3-solar-time`, including new files. Confirm the committed content matches the tested changes. Run `pnpm atlas:work ready FULL_SHA` with the printed commit ID. Follow $atlas-integrate from the primary checkout unless asked to defer. Report the task, SHA, checks and integration state.

For handoff run `pnpm atlas:work pause` in each owned checkout. Record unfinished intent in a WIP commit message or the handoff. A new thread can resume the same checkout. Outside Codex set a unique stable `ATLAS_WRITER` per writer. A busy lease is exclusive. Only after establishing the old writer stopped, use `pnpm atlas:work recover OLD_WRITER --confirmed-inactive` there. For an interrupted command inspect its owner and PID in the reported lock under the common Git directory. Remove only that exact stale Atlas lock after confirming inactivity. Never remove Git's own locks.
