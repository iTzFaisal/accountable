# Check command

## Problem

The project already has `npm test`, but the other quality gates are either absent or run by hand: formatting, linting, type checking, secret scanning and unit-test coverage. Nothing stops a change from merging with a lint error, a type error, a committed secret or coverage below the agreed floor.

## Proposed outcome

One command, `npm run check`, runs every quality gate and fails if any of them fails:

- Prettier and ESLint for the frontend, using the recommended TypeScript, React Hooks and accessibility rules, with a maximum cyclomatic complexity of 15
- `ruff format --check` and `ruff check` for the backend, with a maximum cyclomatic complexity of 15
- `tsc` for the frontend and `ty` for the backend
- gitleaks across the repo, allowing the git-ignored `.env`
- `npm test`, with unit-test coverage of at least 80%

`npm run check:quick` runs the same checks without the end-to-end tests. `npm run format` fixes the formatting. The command is documented in `AGENTS.md` so every agent runs it before calling work done.

## Constraints

- Do not weaken a rule to make a check pass. Fix the code instead.
- If a rule does not suit the project, ask the product owner before changing it.
- Keep the existing test layers and their temporary database and ports.
- Work on Mac, Linux and Windows through npm scripts at the repo root.

## Success criteria

- `npm run check` runs every gate, reports each one, and exits non-zero if any fails.
- `npm run check:quick` passes without starting Playwright.
- `npm run format` fixes frontend and backend formatting.
- Backend coverage stays at or above 80%; frontend unit-test coverage is at least 80% for statements, branches, functions and lines.
- gitleaks finds no secrets, including when a real-looking secret sits in a local `.env`.
- `npm run check` is in `AGENTS.md`, and a full run is green.
