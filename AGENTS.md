# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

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
