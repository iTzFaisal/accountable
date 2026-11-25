# Architecture

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

## Requirements

- **G2** `npm run dev` starts the backend and frontend together on Mac, Linux and Windows. After setup, using the app needs no internet connection.
- **G3** Data lives in a local SQLite file. Every successful change survives a browser refresh and an app restart. There is no in-memory demo mode.
- **G10** No sign-in, no accounts, no outbound API calls. Website links only open when clicked.

## Architecture (3.1)

```text
Chrome on the same machine
        │  http://localhost:5173
        ▼
React + TypeScript + Vite
        │  /api proxy
        ▼
FastAPI + uvicorn on 127.0.0.1:8000
        │  SQLAlchemy Core, no raw SQL
        ▼
SQLite  data/accountable.db
```

- `npm run dev` starts both processes with `concurrently`. The frontend calls relative `/api` paths, which Vite proxies to the backend, so there is no CORS configuration and no second origin. The proxy target comes from `ACCOUNTABLE_API_URL`, defaulting to `http://127.0.0.1:8000`; the end-to-end run points it at 8001.
- The backend uses synchronous endpoints and a connection per request. Mutations run in a transaction; a failure rolls back.
- SQLite foreign keys are enabled on every connection, so the cascade and `SET NULL` rules in 3.2 are real database behaviour, not only application code.
- No Alembic. On startup, create any missing tables, then seed only if the `organizations` table was absent before that. An existing database is never re-seeded, even when empty. Schema changes are applied by reseeding with `npm run seed`.
- The app binds to loopback only. There is no auth because there is no network exposure.
- SQL is built with SQLAlchemy expressions, never string concatenation. User text renders as text, never HTML. Outbound website links use `rel="noopener noreferrer"`. The database file and environment files are gitignored, and no secrets sit in the repo or the client bundle. The app makes no outbound API calls of its own.

**Frontend libraries.** React Router for routes, TanStack Query for server state, TanStack Table for tables in manual mode, React Hook Form with Zod for forms, Radix Dialog, Select and Dropdown Menu for accessible overlays, dnd-kit for the board, Recharts for charts, date-fns for dates, Lucide for icons, Sonner for toasts, and Tailwind CSS v4 with the brand tokens, each defined once with a light and a dark value. Fonts are local files, not a CDN.

**Backend libraries.** FastAPI, Pydantic v2, SQLAlchemy Core, uvicorn and pytest. `pyproject.toml` and `uv.lock` sit at the repo root; `.python-version` pins 3.12.

**Quality tooling.** Prettier and ESLint with typescript-eslint, React Hooks and jsx-a11y for the frontend; ruff, ty and pytest-cov for the backend; Vitest coverage for the frontend; Playwright for the end-to-end tests; gitleaks for secrets. The root `npm run check` script runs them together. Lefthook installs a `pre-commit` hook from `lefthook.yml`: it formats the staged frontend and backend files, re-stages them, then runs lint, types and gitleaks on the change, without the tests. Two OpenCode plugins in `.opencode/plugins/` add agent hooks: one runs `npm run check:quick` after a successful turn and sends a failure back once, and one blocks edits to `.env` and its variants. Two OpenCode subagents in `.opencode/agents/` review a branch against `docs/REVIEW.md` and check the running app against the brand skill and this spec; both are read-only.

The root `package.json` holds the scripts and a `frontend` workspace, and declares Node 24 or later. Python dependencies live in the root `pyproject.toml` and `uv.lock`.

**Layout of the code.**

```text
backend/
  app/
    main.py          app, startup, error handlers
    db.py            engine, schema creation, connection dependency
    schema.py        SQLAlchemy Core tables and indexes
    models.py        Pydantic request and response models
    seed.py          sample data and the reset command
    routers/         meta, dashboard, organizations, contacts, deals, pipeline, activities
    services/        queries and rules for each area
frontend/
  src/
    app/             App, router, providers
    api/             client, types, query keys
    components/      layout, ui, charts, timeline
    features/        dashboard, organizations, contacts, deals, pipeline
    lib/             money, dates, stages, table state
    styles/          light and dark tokens, and base styles
e2e/                 Playwright tests
.opencode/plugins/   OpenCode hooks: check after a turn, guard .env
.opencode/agents/    reviewer and ui-check subagents
lefthook.yml         pre-commit hook
data/                the SQLite file, gitignored
```

**Commands.**

| Command | What it does |
|---|---|
| `npm run dev` | Backend on 8000 and Vite on 5173, both watching |
| `npm test` | Backend tests, frontend tests, then Playwright; fails on any failure or coverage below 80% |
| `npm run check` | Formatting, lint, complexity, types, secrets and `npm test`, with every gate's result |
| `npm run check:quick` | The same checks without the Playwright end-to-end tests |
| `npm run format` | Prettier for the frontend and ruff format for the backend |
| `npm run seed` | Drops the schema, recreates it, seeds sample data, prints counts |

`npm test` sets `ACCOUNTABLE_DB_PATH` to a temporary file and uses ports 8001 and 5174, so it never touches `data/accountable.db`. Run `npm run seed` with the app stopped, then start it again. `npm run check` needs gitleaks on the machine; it scans the whole repo and allows the git-ignored `.env`. `npm install` runs `lefthook install`, which writes the `pre-commit` hook into `.git/hooks/`; a fresh checkout gets it with its first install.

## Frontend application (3.5)

**Data.** TanStack Query owns server state. Query keys are resource plus parameters: `["organizations", params]`, `["contact", id]`, `["pipeline"]`, `["dashboard"]`, and so on. Stale time is 10 seconds and queries refetch on window focus. After a successful mutation, invalidate every data query; the dataset is small and consistency beats surgical cache edits. The one exception is the board: a drop updates the cached pipeline optimistically, then invalidates pipeline, deals and dashboard on settle. On failure it restores the previous pipeline and shows a toast.

No global state library. Dialog visibility and filters not in the URL are component state. The theme is a browser preference owned by a small provider, not server state, so it adds no query and no API call.

## Assumptions (3.11)

- One person uses one tab at a time. There is no live sync between tabs; refetch on focus covers ordinary use.
