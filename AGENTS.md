# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: **read this first.** It describes the whole product as it stands today: behaviour, data rules, API, screens and design. It is the authority for what the product does.
- `docs/changes/<branch name>/`: the change being built on this branch, with its `intent.md` (problem, proposed outcome, constraints and success criteria) and `plan.md` (files that change, order of work, risks and proof). Read only the folder for the current branch (`git branch --show-current`); every other folder is history. A branch without a folder has no change documents yet.
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding guidelines all code follows
- `docs/STATUS.md`: what's done so far

Every change has its own branch and its own folder under `docs/changes/`, named after the branch. On its branch, a change updates `docs/spec.md` so the spec describes the product as it will be once the change merges. The intent argues for the change and the plan orders the work; the spec describes the product, and code must match it.

Update `docs/STATUS.md` when you finish a piece of work

## Testing

Run the full suite before calling work done:

```sh
npm test
```

It runs, in order, the backend unit tests (pytest), the frontend unit and component tests (Vitest), and the end-to-end tests (Playwright in Google Chrome). It exits non-zero if any test fails. The E2E run starts its own backend and frontend on ports `8001` and `5174` with a temporary database, so nothing else needs to be running.

Run one layer directly:

```sh
npm run test:backend
npm run test:frontend
npm run test:e2e
```
