# Check command: plan

## Files that change

- `package.json`: add `check`, `check:quick`, `format` and the smaller format, lint, typecheck and coverage scripts.
- `frontend/package.json`: add Prettier, ESLint and `tsc` scripts.
- `frontend/eslint.config.js`: the flat ESLint config, with TypeScript, React Hooks, jsx-a11y, complexity 15 and Prettier compatibility.
- `frontend/.prettierrc.json`, `frontend/.prettierignore`: formatting rules.
- `frontend/vite.config.ts`: Vitest coverage provider, includes and the 80% thresholds.
- `pyproject.toml`: ruff line length and lint rules, including C901 at 15, plus coverage's 80% fail-under.
- `.gitleaks.toml`: default rules with the git-ignored `.env` allowlisted.
- `scripts/check.mjs`: runs every gate in order, keeps going after a failure, and reports a summary.
- `backend/`: fix ruff and ty findings, including typed FastAPI dependencies, insert-id handling and a smaller `build_seed`.
- `frontend/src/`: fix ESLint findings and add component, page and API tests to reach 80% coverage.
- `AGENTS.md`: document `npm run check`, `npm run check:quick` and `npm run format`.
- `docs/spec.md`: describe the checks and coverage floor.
- `docs/STATUS.md`: record the new command, counts and coverage.

## Order of work

1. Add the tooling and configuration.
2. Run each gate, record its findings, and fix the code rather than the rules.
3. Add `check`, `check:quick` and `format` scripts and the check runner.
4. Add frontend page and API tests until coverage passes all four 80% thresholds.
5. Update the docs and run `npm run check` end to end.

## Risks

- New lint rules could flag a lot of existing code. Fix the findings; only change a rule after asking.
- Removing `autoFocus` for jsx-a11y would break the "first field focused" spec, so the shared Dialog focuses the first form control instead.
- Frontend page tests must mock the API without testing implementation details. They render the real routes and interact as a user does.
- Reformatting with Prettier and ruff touches many files; tests proof behaviour did not change.

## Proof

- `npm run check:quick` is green.
- `npm run check` is green, including all 24 Playwright tests.
- `npm run format` leaves no formatting changes.
- A fake GitHub token written to `.env` is allowed by gitleaks; the same token elsewhere fails.
- Coverage: backend 96%; frontend 94% statements/lines, 87% branches, 86% functions.
