# Hooks

## Problem

The quality gates exist, but nothing runs them at the moments that matter: a commit can carry unformatted code, a lint or type error, or a secret; a coding agent can finish a turn with `npm run check:quick` failing; and an agent can edit the local `.env`, which may hold real credentials.

## Proposed outcome

Three hooks:

- A lefthook `pre-commit` hook formats the staged frontend and backend files and re-stages them, then runs frontend and backend lint, frontend and backend types, and gitleaks on the staged change. It does not run the test suites, so it stays quick.
- An OpenCode plugin runs `npm run check:quick` when a session finishes a turn. If it fails, the failure is sent back as a synthetic message so the agent can fix it. It blocks at most once per user message, so it cannot loop forever.
- An OpenCode plugin blocks edits to `.env` and its variants, except `.env.example` and `.env.sample`. It covers the edit and write tools and common shell writes.

## Constraints

- Do not weaken a check to make a hook pass.
- The pre-commit hook must work on Mac, Linux and Windows and must not modify unstaged files.
- The agent hooks live in `.opencode/plugins/` and load automatically; no separate service or build step.
- The hooks must have a credible test, including a deliberate failure for each gate.

## Success criteria

- Staging an unformatted file and committing leaves the formatted version staged.
- A staged lint error, type error or secret stops the commit.
- A failing `check:quick` produces one synthetic message, and a second failing turn does not produce another.
- A passing `check:quick` produces no message.
- `edit`, `write`, `printf > .env`, `>> .env`, `sed -i` on `.env` and `cp … .env` are blocked; reading `.env` and editing `.env.example` are allowed.
- `npm run check` is green and the docs describe the hooks.
