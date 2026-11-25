# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: **read this first.** It is a short summary of the whole product as it stands today, with an index of the area files
- `docs/specs/`: the detail, one file per product area: behaviour, data rules, API, screens and design. After `docs/spec.md`, read only the area files the current change touches; the index says which. Together, `docs/spec.md` and the area files are the spec, the authority for what the product does
- `docs/changes/<branch name>/`: the change being built on this branch, with its `intent.md` (problem, proposed outcome, constraints and success criteria) and `plan.md` (files that change, order of work, risks and proof). Read only the folder for the current branch (`git branch --show-current`); every other folder is history. A branch without a folder has no change documents yet.
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding guidelines all code follows
- `docs/STATUS.md`: what's done so far
- `docs/IMPROVE.md`: how to improve this harness. Follow it at Deploy, after the review fixes and before the merge
- `.opencode/agents/`: the project subagents. `reviewer` reviews a branch against `docs/REVIEW.md` and only reads; `ui-check` checks the running app in Chrome, saves screenshots to `.playwright-cli/`, and only reads code

Every change has its own branch and its own folder under `docs/changes/`, named after the branch. On its branch, a change keeps every spec file it affects up to date, in the same change: the area files in `docs/specs/`, and `docs/spec.md` when the summary or index changes, so the spec describes the product as it will be once the change merges. The intent argues for the change and the plan orders the work; the spec describes the product, and code must match it.

Update `docs/STATUS.md` when you finish a piece of work

## Checks

Run every check before calling work done:

```sh
npm run check
```

It runs:

- Prettier and ESLint for the frontend, with the recommended TypeScript, React Hooks and accessibility rules, and a maximum cyclomatic complexity of 15
- `ruff format --check` and `ruff check` for the backend, also with a maximum cyclomatic complexity of 15
- `tsc` for the frontend and `ty` for the backend
- gitleaks across the repo; the git-ignored `.env` is allowed
- `npm test`, with unit-test coverage of at least 80%

Every check runs even when an earlier one fails, and the command exits non-zero if any of them failed.

`npm run check:quick` runs the same checks without the end-to-end tests. `npm run format` fixes the formatting in both the frontend and the backend.

Two project subagents sit alongside the checks. Use `reviewer` for a branch review: it follows `docs/REVIEW.md`, reports Important findings and at most five nits, and never edits or commits. Use `ui-check` for a visual pass: it opens every page in the running app, checks it against the brand skill and the spec, and saves its screenshots in `.playwright-cli/`; it never edits code or records. Neither agent commits.

Hooks guard the same gates. A lefthook `pre-commit` hook formats the staged files and runs lint, types and gitleaks without the tests; `npm install` installs it. OpenCode plugins in `.opencode/plugins/` run `npm run check:quick` after a turn and send one failure back, and block edits to `.env`. Fix what a hook reports; do not bypass it with `--no-verify` or by writing `.env` around the guard.

## Testing

`npm test` runs, in order, the backend unit tests (pytest), the frontend unit and component tests (Vitest), and the end-to-end tests (Playwright in Google Chrome). It exits non-zero if any test fails or if unit-test coverage is below 80%. The E2E run starts its own backend and frontend on ports `8001` and `5174` with a temporary database, so nothing else needs to be running.

Run one layer directly:

```sh
npm run test:backend
npm run test:frontend
npm run test:e2e
```

Tests assert user-visible behaviour — roles, accessible names, outcomes and computed styles where those are the requirement — not Tailwind classes or component internals.

## Commits

Leave commits to the person. Make working-tree changes and report them; don't run `git commit`.
