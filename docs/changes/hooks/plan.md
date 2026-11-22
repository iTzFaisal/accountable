# Hooks: plan

## Files that change

- `lefthook.yml`: the `pre-commit` jobs, their globs, order, staged-file formatting and `stage_fixed`.
- `package.json`: add `lefthook` and the `prepare` script that installs the hook; allow Lefthook's postinstall.
- `package-lock.json`: the locked Lefthook packages.
- `.opencode/plugins/check-after-turn.ts`: run `npm run check:quick` after a successful turn, send one failure back, skip child sessions.
- `.opencode/plugins/env-guard.ts`: block `.env` edits through `edit`, `write` and common shell writes.
- `AGENTS.md`: tell agents that the hooks exist and must not be bypassed.
- `docs/spec.md`: describe the hooks and their guarantees.
- `docs/TECH_STACK.md`: note Lefthook and the OpenCode plugins.
- `docs/STATUS.md`: record the hooks and the tests run.

## Order of work

1. Add Lefthook and the `pre-commit` config; install the git hook.
2. Add the agent plugins and test them in a throwaway project with controlled `check:quick` scripts.
3. Add the docs and run `npm run check`.

## Risks

- Lefthook's `**` only matches one or more directories by default; `glob_matcher: doublestar` makes `frontend/**` and `**/*.py` match top-level files too.
- Prettier and ruff must run from the repo root so the staged paths resolve, with explicit config and ignore paths for the frontend.
- OpenCode has no stop hook that can block completion. The plugin subscribes to `session.execution.succeeded` and injects a synthetic message instead; it must not treat that message as a new user turn.
- Shell writes to `.env` are a heuristic: a script that opens the file itself can still bypass the guard. The edit and write tools are covered exactly.
- Running the full `check:quick` after every turn takes time. One failure per turn is the agreed limit.

## Proof

- Lefthook: stage an unformatted frontend file and an unformatted Python file; the hook formats and re-stages both. Stage an ESLint error, then a `tsc` error, then a fake AWS key; each stops the hook and exits non-zero.
- Check-after-turn: in a temporary project with the plugin copied verbatim, a `check:quick` that writes a marker and exits 1 produces one synthetic message; the follow-up turn does not produce another. A passing script writes the marker and produces no message. A new user prompt resets the block.
- Env guard: in this repo, `edit` and `write` to `.env` are rejected; `printf > .env`, `>> .env`, `sed -i` and `cp .env.example .env` are rejected in the shell; `cat .env`, `cp .env /tmp/…` and an edit to `.env.example` succeed.
- `npm run check` is green.
