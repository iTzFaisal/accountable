# Accountable: status

Accountable is a sales CRM a small team shares on the web. Everyone signs in through Supabase Auth and works on the same organizations, contacts and deals in Postgres on Supabase, and each record shows who added it. A search box in the top bar finds any organization, contact or deal, and a menu under your initials holds the theme (Light, Dark or System) and Sign out. Times are stored in UTC, and each browser's own timezone sets its today. The five sections, the four record types, the drag-and-drop pipeline, activities and follow-ups, timelines, the dashboard, sample data and the local reset all work, in light and dark mode. It deploys to Render as one web service. `docs/spec.md` summarises the whole product and indexes the area files in `docs/specs/`, which hold the detail; each change's intent and plan are in `docs/changes/<branch>/`, the latest being `docs/changes/multi-user/`.

## Run it

Requirements: Node.js 24 or later (26 is the current LTS), Python 3.12 with `uv`, and the latest Google Chrome. Using the app needs an internet connection, because sign-in goes through Supabase Auth; the tests don't.

### Set up Supabase once

1. Make a Supabase project. New projects sign tokens with asymmetric JWT signing keys, which the backend needs.
2. In Authentication, turn sign-ups off, so nobody can make an account with the publishable key.
3. Add each person in Authentication, Users, with their email confirmed and a password. There is no sign-up page.
4. Copy `.env.example` to `.env` and fill in `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` (Project Settings, API keys; never a key starting `sb_secret_`), and `DATABASE_URL` from Connect, **Session pooler**. The transaction pooler breaks prepared statements.
5. `uv run course/check_supabase.py` checks the three settings and that sign-ups are off, without printing them.

### On this computer, with the local database

```sh
npm install
uv sync
npm run dev
```

Open `http://localhost:5173` and sign in with your Supabase account. The backend runs on `127.0.0.1:8000` and Vite proxies `/api` and `/config.json` to it. `npm run dev` always uses the local SQLite file at `data/accountable.db`, even when `DATABASE_URL` is in `.env`; a brand-new database is filled with sample data on first start, and a database from before sign-in is upgraded in place, its times converted to UTC from this computer's timezone and its records showing "Before sign-in".

`npm run seed` drops every table, migration history included, migrates, restores the sample data and prints the counts per table. It only ever touches the local SQLite file and refuses Postgres. Run it with the app stopped, then start the app again; it works whether the database file is absent, empty, partial or old.

The database path can be changed with `ACCOUNTABLE_DB_PATH`; the frontend's proxy target with `ACCOUNTABLE_API_URL`. See `.env.example`.

### The shared app, the way Render runs it

```sh
npm run build
npm start
```

`npm start` serves the built frontend, `/config.json`, `/healthz` and the API from `http://127.0.0.1:8000` (or `PORT`), on the shared Postgres database. It runs the migrations when it starts, under a lock, and fills a brand-new database with the sample data in the same transaction; an existing database is never re-seeded. A missing or malformed setting stops the start with a message that names it and never prints its value.

### On Render

`render.yaml` describes one free Python web service in Render's `singapore` region, the nearest to the Supabase project in Tokyo. Render can't move a service once it exists, so a different Supabase project needs the region changed before the first deploy. In Render, make a Blueprint from the repo, then enter `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in the service's Environment; they are `sync: false`, so they are never in the file. The build installs the locked Python and Node dependencies and builds the frontend; the start command is `npm start`, which listens on every interface because Render sets `RENDER`; the health check is `/healthz`, which never touches the database. The free service sleeps after 15 minutes without visitors and takes about a minute to wake, and a free Supabase project that pauses is resumed from its dashboard.

## Test it

```sh
npm test
```

This runs, in order and stops on the first failure:

1. Backend unit tests with pytest and pytest-cov
2. Frontend unit and component tests with Vitest, Testing Library and V8 coverage
3. End-to-end tests with Playwright in the installed Google Chrome

The latest counts are in the newest entry under "Checks done".

No test touches Supabase or needs the internet, with or without the settings in `.env`. The backend tests sign tokens with a key made for the run and fail on any connection beyond loopback; supabase-js is mocked in the frontend tests. Playwright signs in through a stand-in for Supabase Auth in `e2e/stub/`, a small local server with made-up people on the `.test` domain, on port `8002`, and sets every setting itself so `.env` can't reach the run. It starts the stand-in, the backend (`8001`) and Vite (`5174`), seeds a temporary database, signs the first made-up person in once and starts every test from that state, uses one worker, and fails a test on a JavaScript console error or any request that leaves this computer. Every unit test must finish in under a second, except when `CI` is set.

`npm run dev:stub` runs the app against the stand-in on ports `8003`, `8004` and `5175` with a temporary database, for the `ui-check` subagent; it prints the made-up email and password to sign in with.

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

`docs/IMPROVE.md` is a short routine for Deploy, after the review fixes and before the merge. It looks back at what went wrong on the change, turns a mistake that has happened twice into a rule or a check, removes what's out of date, and ends by improving itself. `AGENTS.md` points to it. It was last run on 27 November 2026 for the multi-user change. That run added no new rule, because its one miss had only happened once, but brought the hosting spec and this file up to date (see "Checks done").

## What is where

- `backend/app/settings.py`: the settings, read from the environment over `.env`, and local or shared mode, chosen by the entry point.
- `backend/app/auth.py`: the token check on every `/api` route, against the project's cached public keys.
- `backend/app/db.py` and `backend/app/migrations/`: the SQLite and Postgres engines, the Alembic migrations run at start-up, and the local reset.
- `backend/app/frontend.py`: the built frontend, `/config.json` and `/healthz`.
- `backend/app/sql.py`: the helpers that make text matching, sorting and the board lock the same on SQLite and Postgres.
- `backend/app/schema.py`: the six SQLAlchemy Core tables, checks, indexes and cascade rules, including `people` and who added and changed each record.
- `backend/app/services/`: search/sort/paging, deal rules, move/reorder, activities and timelines, the dashboard, the pipeline, people's names and the top-bar search. The rules live here once and every route calls them.
- `backend/app/seed.py`: deterministic sample data (20 organizations, 50 contacts, 40 deals, 70 activities, 80 stage changes), relative to an injectable clock, plus the reset command.
- `backend/tests/`: the backend proof, one file per area.
- `frontend/src/features/`: the five sections and their dialogs.
- `frontend/src/components/`: the shell, UI primitives, tables, charts and timeline.
- `frontend/src/lib/`: money, dates, stages, URL table state, delete copy, follow-up grouping and the theme preference.
- `frontend/src/styles/tokens.css`: every light and dark colour, the semantic aliases and the shadow tokens, mapped to Tailwind utilities with `@theme inline`.
- `frontend/src/app/SessionProvider.tsx`, `frontend/src/features/sign-in/` and `frontend/src/api/client.ts`: the supabase-js session, the sign-in screen and gate, and the token and timezone on every request.
- `frontend/src/features/search/` and `frontend/src/components/layout/TopBar.tsx`, `UserMenu.tsx`: the top bar, its search box and the user menu.
- `frontend/src/app/ThemeProvider.tsx` and `frontend/src/lib/theme.ts`: the theme choice (Light, Dark or System) and the mode it resolves to.
- `e2e/`: the browser journeys, the console-error and external-request guards, and `e2e/stub/`, the stand-in for Supabase Auth.
- `render.yaml`: the Render service.
- `.opencode/agents/`: the `reviewer` subagent, which reviews a branch against `docs/REVIEW.md` and only reads, and the `ui-check` subagent, which checks the running app against the brand and the spec and saves screenshots in `.playwright-cli/`.
- `docs/changes/dark-mode/`: the intent, plan and the dashboard and pipeline screenshots in both modes.
- `scripts/check.mjs`, `frontend/eslint.config.js`, `frontend/.prettierrc.json`, `pyproject.toml` and `.gitleaks.toml`: the quality gates, complexity limits, coverage thresholds and the `.env` allowlist.
- `docs/mockups/02-signal.html`: the chosen Signal composition the dashboard and pipeline follow.

## Known limits

- No roles or permissions: everyone signed in can do everything. No sign-up page, profile screen, password reset, or signing in with Google or magic links.
- Light and dark modes, designed for desktop Chrome at 1024 px and wider. The theme is a browser preference stored in `localStorage`, not data. There is no phone layout.
- No import/export, custom stages, tags, multi-currency, email/calendar integrations or reports beyond the dashboard.
- There is no live sync between people or tabs; queries refetch on window focus, and the later save wins.
- People in different timezones can briefly disagree on what is late.
- A local SQLite database isn't moved to Supabase; Supabase starts with the sample data, and has no reset command.
- The production frontend bundle is not split, so the build warns about its size.

## Checks done

- Harness improved for multi-user on 2026-11-27. What went wrong: `render.yaml` had no `region`, so Render would have used `oregon`, an ocean away from the Supabase project in Tokyo (`ap-northeast-1`, from the pooler host in `DATABASE_URL`). The plan and the hosting spec never mentioned the region, so neither the `reviewer` nor any check could catch it; the person found it from the course's deploy steps. It is the first time, so it stays a one-off with no new rule: `render.yaml` now sets `region: singapore`, and `hosting.md`, the plan and "On Render" above say so. The `reviewer`'s nits were already fixed, and it had no Important findings. Out-of-date text removed: the test counts under "Test it", the old run in "Improving the harness", and the table-width issue still listed as open in the multi-user entry.
- Section tables fit at 1280 px on 2026-11-27, after a `ui-check` pass flagged the Contacts table (1169 px) and the Deals table (1106 px) hiding edit and delete past the 984 px panel. Text columns now share the leftover width and cut long values short with a tooltip, short columns take their content's width, cells sit 8 px apart instead of 12 px, and below 1280 px the table scrolls inside its panel (spec 3.6 in `tables-and-forms.md`). The new `e2e/tables.spec.ts` checks all three tables at 1280 px and 1024 px; it failed for Contacts and Deals before the fix. Known trade-off: the Deals column headings leave little spare width, so deal names show about 7 characters at 1280 px. `npm run check` green with 46 end-to-end tests.
- Multi-user built on 2026-11-27, following `docs/changes/multi-user/plan.md`: sign-in through Supabase Auth with the token checked on every `/api` route, `people` and who added and changed each record, UTC times with the browser's today, Alembic migrations with a baseline for pre-sign-in databases and row-level security on Postgres, the built app served by FastAPI, `render.yaml`, the top-bar search, the user menu with Light, Dark and System, and the stand-in for Supabase Auth with `npm run dev:stub`. `npm run check` green with 241 backend tests (97% of `app`), 304 frontend tests and 40 end-to-end tests. `uv run course/check_supabase.py` passed. `npm run build && npm start` ran against the team's Supabase project on this computer: it migrated a new database to `0002_people_and_utc`, seeded the sample data once (20 organizations, 50 contacts, 40 deals, 70 activities, 80 stage changes), turned on row-level security for all seven tables, served the app's pages and `/config.json`, refused `/api` without a token and checked a forged one against the project's real public keys. Signing in there with a real account, the by-eye pass in both modes and the Render deploy are still to do by hand. The `reviewer` found no Important issue in the code; its nits were fixed (the search placeholder's contrast, the unit-test limit lifted in CI, a bare `/api` and HEAD and OPTIONS now refused with 401, a stricter `sslmode` kept). `ui-check` ran through `npm run dev:stub` in both modes; the not-found page now has an h1 and a single named link. It also found issues this change didn't cause. The table widths are fixed (see the entry above); still left for a later change: detail pages show "Added" in the table date format, the dashboard's KPI figures are 33 px against the 40 px Type table, the contact header shows the job title where contacts.md asks for the organization, and the delete dialog's hidden description repeats its title.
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
