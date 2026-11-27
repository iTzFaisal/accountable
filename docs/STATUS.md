# Accountable: status

The MVP is built: a local sales CRM with a FastAPI + SQLite backend and a React + Vite frontend. The five sections, the four record types, drag-and-drop pipeline, activities and follow-ups, timelines, the dashboard, sample data and reset all work. Light and dark modes cover every screen, dialog, menu, message and chart, and a toggle in every page header remembers the choice in the browser. `docs/spec.md` summarises the whole product and indexes the area files in `docs/specs/`, which hold the detail; the MVP's intent and plan are in `docs/changes/mvp/`, and dark mode's are in `docs/changes/dark-mode/`.

## Run it

Requirements: Node.js 24 or later (26 is the current LTS), Python 3.12 with `uv`, and the latest Google Chrome. The first setup needs internet; using the app afterwards does not.

```sh
npm install
uv sync
npm run dev
```

Open `http://localhost:5173`. The backend runs on `127.0.0.1:8000` and Vite proxies `/api` to it. A brand-new database is created at `data/accountable.db` and filled with sample data on first start.

`npm run seed` drops the schema, recreates it, restores the sample data and prints the counts per table. Run it with the app stopped, then start the app again; it works whether the database file is absent, empty, partial or old.

The database path can be changed with `ACCOUNTABLE_DB_PATH`; the frontend's proxy target with `ACCOUNTABLE_API_URL`. See `.env.example`.

## Test it

```sh
npm test
```

This runs, in order and stops on the first failure:

1. Backend unit tests with pytest and pytest-cov (80 tests, 96% of `app`)
2. Frontend unit and component tests with Vitest, Testing Library and V8 coverage (222 tests, 94% statements/lines, 88% branches, 87% functions)
3. End-to-end tests with Playwright in the installed Google Chrome (28 tests)

Every suite uses its own database and ports `8001` and `5174`, so tests never read or write `data/accountable.db` and do not need anything else running. Playwright starts both servers itself, seeds a temporary database, uses one worker, and fails a test on a JavaScript console error or any request that leaves localhost.

Both unit layers enforce an 80% coverage floor.

Run one layer directly:

```sh
npm run test:backend
npm run test:frontend
npm run test:e2e
```

## Check it

```sh
npm run check
```

`npm run check` runs Prettier and ESLint (recommended TypeScript, React Hooks and accessibility rules, complexity 15) for the frontend; ruff format and ruff check (complexity 15) for the backend; `tsc` and `ty`; gitleaks across the repo, with the git-ignored `.env` allowed; then `npm test`. Every gate runs even when an earlier one fails, and the command exits non-zero if any failed.

`npm run check:quick` is the same without the end-to-end tests. `npm run format` fixes Prettier and ruff formatting. gitleaks must be installed on the machine.

Hooks catch problems earlier. `npm install` runs `lefthook install`, which adds a `pre-commit` hook: it formats the staged frontend and backend files, re-stages them, then runs frontend and backend lint, types and gitleaks. It stops at the first failure and never runs the test suites.

Two OpenCode plugins in `.opencode/plugins/` load automatically. `check-after-turn.ts` runs `npm run check:quick` when a turn finishes and sends a failure back as one synthetic message; a second failing turn is allowed to stop. `env-guard.ts` blocks edits to `.env` and its variants through the edit and write tools and through common shell writes, while allowing `.env.example`, `.env.sample` and reads.

## Improving the harness

`docs/IMPROVE.md` is a short routine for Deploy, after the review fixes and before the merge. It looks back at what went wrong on the change, turns a mistake that has happened twice into a rule or a check, removes what's out of date, and ends by improving itself. `AGENTS.md` points to it. It was first run on 23 November 2026 for the dark-mode change: it added a contrast/token pass and a behaviour-test note to `docs/REVIEW.md`, and the rule that the person owns commits to `AGENTS.md`.

## What is where

- `backend/app/schema.py`: the five SQLAlchemy Core tables, checks, indexes and cascade rules.
- `backend/app/services/`: search/sort/paging, deal rules, move/reorder, activities and timelines, the dashboard and the pipeline. The rules live here once and every route calls them.
- `backend/app/seed.py`: deterministic sample data (20 organizations, 50 contacts, 40 deals, 70 activities, 80 stage changes), relative to an injectable clock, plus the reset command.
- `backend/tests/`: the backend proof, one file per area.
- `frontend/src/features/`: the five sections and their dialogs.
- `frontend/src/components/`: the shell, UI primitives, tables, charts and timeline.
- `frontend/src/lib/`: money, dates, stages, URL table state, delete copy, follow-up grouping and the theme preference.
- `frontend/src/styles/tokens.css`: every light and dark colour, the semantic aliases and the shadow tokens, mapped to Tailwind utilities with `@theme inline`.
- `frontend/src/app/ThemeProvider.tsx` and `frontend/src/components/layout/ThemeToggle.tsx`: the theme context and the header toggle.
- `e2e/`: the browser journeys, plus the console-error and external-request guards.
- `.opencode/agents/`: the `reviewer` subagent, which reviews a branch against `docs/REVIEW.md` and only reads, and the `ui-check` subagent, which checks the running app against the brand and the spec and saves screenshots in `.playwright-cli/`.
- `docs/changes/dark-mode/`: the intent, plan and the dashboard and pipeline screenshots in both modes.
- `scripts/check.mjs`, `frontend/eslint.config.js`, `frontend/.prettierrc.json`, `pyproject.toml` and `.gitleaks.toml`: the quality gates, complexity limits, coverage thresholds and the `.env` allowlist.
- `docs/mockups/02-signal.html`: the chosen Signal composition the dashboard and pipeline follow.

## Known limits

- One person, one machine, no sign-in or user accounts. The app binds to loopback only.
- Light and dark modes, designed for desktop Chrome at 1024 px and wider. The theme is a browser preference stored in `localStorage`, not data, and the device's own setting is ignored. There is no phone layout.
- No import/export, custom stages, tags, multi-currency, email/calendar integrations or reports beyond the dashboard.
- There is no migration tool. Schema changes during development are applied by reseeding with `npm run seed`.
- One tab is assumed. There is no live sync between tabs; queries refetch on window focus.
- The production frontend bundle is not split; it is a local app, so this only affects build warnings, not use.

## Checks done

- Multi-user design on 2026-11-25: `docs/spec.md` and the area files describe sign-in, search, the user menu and hosting as they will be once the change merges, with new area files `sign-in.md`, `search.md` and `hosting.md`. No code changed; the sections above still describe the app as built.
- Spec split by product area on 2026-11-25, before the multi-user design: `docs/spec.md` is now a summary and index, and the detail is in 13 area files in `docs/specs/` with the same requirement IDs and section numbers. Every line of the old spec was checked by script to be in exactly one new file, apart from headings and repeated table headers. `AGENTS.md` and `docs/REVIEW.md` follow the new layout. No code changed.
- Subagents added on 2026-11-24: `reviewer` and `ui-check` live in `.opencode/agents/` with deny-by-default permissions. The reviewer's smoke run found both allowlists too broad — `git diff --output`, `cat` outside the project, `playwright-cli run-code` and `curl -o` — and the spec overclaiming; the allowlists now deny output flags, redirections and `tee`, allow only Git inspection and file listing, and enumerate the Playwright CLI subcommands, with screenshots limited to `.playwright-cli/`. The ui-check smoke run checked the Dashboard in light and dark at 1280 px and at 1024 px, with a clean console and no outbound requests, and reported existing dashboard deviations from spec 3.7 (KPI figures 33.28 px against 40 px, 10.5–11.5 px micro-labels, h1 line-height 1.25 and a repeated latest-month sentence) that this change does not fix. `npm run check` green with 80 backend and 222 frontend unit tests and 28 end-to-end tests.
- Harness improved on 2026-11-23: `docs/REVIEW.md` gains a contrast/token pass and a behaviour-test note, `AGENTS.md` records that the person owns commits, and `docs/IMPROVE.md` names the two-strike rule and the exception-documentation step.
- Dark mode review fixes on 2026-11-23: the dark control border now meets 3:1 on the raised surface, the two existing light-mode text exceptions are recorded in spec 3.7 and the intent, the light-mode drag and toast shadows are preserved with their own tokens, the brittle toggle class assertion is replaced by a behaviour test, and the unrelated course-file edit is reverted. All `npm run check` gates and the 28 end-to-end tests green.
- Dark mode built on 2026-11-22: every colour moved into `tokens.css` with a light and dark value, the toggle reached every page header, and dialogs, menus, toasts, charts, tables and the pipeline followed both modes. `npm run check` green with 80 backend and 222 frontend unit tests and 28 end-to-end tests; the four screenshots are in `docs/changes/dark-mode/`.
- Hooks merged to `main` on 2026-11-22: `npm install` reinstalled the `pre-commit` hook, which blocked a staged unused variable at the ESLint step and let a clean staged file pass format, lint, types and gitleaks. Full `npm run check` green.
- Hooks added on 2026-11-21: the pre-commit hook formatted and re-staged unformatted TypeScript and Python, then stopped on a staged ESLint error, a staged `tsc` error and a staged fake AWS key. The check-after-turn plugin was tested in a throwaway project with the plugin copied verbatim: a failing `check:quick` produced one synthetic message and no second one, a passing check produced none, and a new user prompt reset the block. The `.env` guard rejected `edit`, `write`, `printf > .env`, `>> .env`, `sed -i` and `cp .env.example .env`, while `cat .env`, a copy out of `.env` and an edit to `.env.example` succeeded. Full `npm run check` green after the change: 80 backend and 141 frontend unit tests, 24 end-to-end tests, coverage above 80%.
- `npm run check` green on 2026-11-21: Prettier, ESLint, ruff format, ruff check, `tsc`, `ty`, gitleaks and `npm test` all passed; 80 backend and 141 frontend unit tests, 24 end-to-end tests, coverage above 80% in both unit layers.
- Signal parity pass on 2026-11-20: the dashboard and pipeline were compared side by side with `docs/mockups/02-signal.html` at 1024 px and 1880 px. The hero dividers and overlap, chart marks and latest-month callout, bar widths, funnel bars, follow-up count, activity links, pipeline stage headers, column totals and card radii were brought into line.
- `npm test` green on 2026-11-20: 80 backend, 74 frontend, 24 end-to-end tests.
- Manual pass in Chrome at 1024 px and 1280 px: every section and action used, dialogs submitted and cancelled, drag-and-drop, keyboard moves and follow-ups tried, browser console clean.
- Fonts are bundled in `frontend/public/fonts`; no CDN or outbound request is used at runtime.
