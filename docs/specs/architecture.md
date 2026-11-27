# Architecture

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

## Requirements

- **G2** `npm run dev` starts the backend and frontend together on Mac, Linux and Windows. Using the app needs an internet connection, for Supabase; the tests run without one.
- **G3** The team's data lives in Postgres on Supabase; `npm run dev` keeps its data in a local SQLite file. Every successful change survives a browser refresh and an app restart. There is no in-memory demo mode.
- **G10** The only outside service is Supabase: Auth from the browser and the backend, and the database from the backend. No analytics, no CDN. Website links only open when clicked.

## Architecture (3.1)

In development, with `npm run dev`:

```text
Chrome on the same machine ── sign-in ──► Supabase Auth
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

The shared app, on Render or with `npm start`:

```text
Chrome ── sign-in ──► Supabase Auth
        │  https://…onrender.com, one origin
        ▼
FastAPI + uvicorn: the built frontend, /config.json, /healthz and /api
        │  SQLAlchemy Core, no raw SQL      └─ public keys ──► Supabase Auth
        ▼
Postgres on Supabase, session pooler
```

The settings, migrations and hosting are in [hosting.md](hosting.md); sign-in is in [sign-in.md](sign-in.md).

- `npm run dev` starts both processes with `concurrently`. The frontend calls relative `/api` paths and `/config.json`, which Vite proxies to the backend, so there is no CORS configuration and no second origin. The proxy target comes from `ACCOUNTABLE_API_URL`, defaulting to `http://127.0.0.1:8000`; the end-to-end run points it at 8001.
- The backend uses synchronous endpoints and a connection per request. Mutations run in a transaction; a failure rolls back.
- SQLite foreign keys are enabled on every connection, so the cascade and `SET NULL` rules in 3.2 are real database behaviour, not only application code.
- Startup runs the migrations, then seeds only if the `organizations` table was absent before that. An existing database is never re-seeded, even when empty.
- On a developer's computer the app binds to loopback only. On Render it is on the web, so every API route checks the sign-in token. Render serves it over HTTPS.
- SQL is built with SQLAlchemy expressions, never string concatenation. User text renders as text, never HTML. Outbound website links use `rel="noopener noreferrer"`. The database file and environment files are gitignored, and no secrets sit in the repo or the client bundle; the publishable key, which is made to be public, reaches the browser through `/config.json`. Tokens, passwords and emails are never logged.

**Frontend libraries.** supabase-js for sign-in and the session, React Router for routes, TanStack Query for server state, TanStack Table for tables in manual mode, React Hook Form with Zod for forms, Radix Dialog, Select and Dropdown Menu for accessible overlays, dnd-kit for the board, Recharts for charts, date-fns for dates, Lucide for icons, Sonner for toasts, and Tailwind CSS v4 with the brand tokens, each defined once with a light and a dark value. Fonts are local files, not a CDN.

**Backend libraries.** FastAPI, Pydantic v2, SQLAlchemy Core, uvicorn and pytest. Psycopg 3 connects to Postgres, Alembic runs the migrations, PyJWT with its crypto extra checks tokens, and tzdata supplies timezones where the system has none, such as Windows. `pyproject.toml` and `uv.lock` sit at the repo root; `.python-version` pins 3.12.

**Quality tooling.** Prettier and ESLint with typescript-eslint, React Hooks and jsx-a11y for the frontend; ruff, ty and pytest-cov for the backend; Vitest coverage for the frontend; Playwright for the end-to-end tests; gitleaks for secrets. The root `npm run check` script runs them together. Lefthook installs a `pre-commit` hook from `lefthook.yml`: it formats the staged frontend and backend files, re-stages them, then runs lint, types and gitleaks on the change, without the tests. Two OpenCode plugins in `.opencode/plugins/` add agent hooks: one runs `npm run check:quick` after a successful turn and sends a failure back once, and one blocks edits to `.env` and its variants. Two OpenCode subagents in `.opencode/agents/` review a branch against `docs/REVIEW.md` and check a running app, signed in through the stand-in of [quality.md](quality.md), against the brand skill and this spec; neither changes code or records.

The root `package.json` holds the scripts and a `frontend` workspace, and declares Node 24 or later. Python dependencies live in the root `pyproject.toml` and `uv.lock`.

**Layout of the code.**

```text
backend/
  app/
    main.py          app, startup, error handlers
    settings.py      the settings, and which database is used
    auth.py          token check and the signed-in person
    frontend.py      the built frontend, /config.json and /healthz
    db.py            engines, migrations at startup, connection dependency
    migrations/      Alembic migrations
    schema.py        SQLAlchemy Core tables and indexes
    models.py        Pydantic request and response models
    seed.py          sample data and the reset command
    routers/         meta, me, search, dashboard, organizations, contacts, deals, pipeline, activities
    services/        queries and rules for each area
frontend/
  src/
    app/             App, router, providers
    api/             client, types, query keys
    components/      layout, ui, charts, timeline
    features/        sign-in, search, dashboard, organizations, contacts, deals, pipeline
    lib/             money, dates, stages, table state
    styles/          light and dark tokens, and base styles
e2e/                 Playwright tests and the stand-in for Supabase Auth
render.yaml          the Render service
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
| `npm run dev:stub` | The app with the stand-in for Supabase Auth and a temporary database, for ui-check |
| `npm run build` | Builds the frontend into `frontend/dist` |
| `npm start` | Runs the built app the way Render does, on the shared database |
| `npm run seed` | Resets the local SQLite database: drops every table, migrates, seeds sample data, prints counts |

`npm test` sets `ACCOUNTABLE_DB_PATH` to a temporary file and uses ports 8001 and 5174, so it never touches `data/accountable.db`. Run `npm run seed` with the app stopped, then start it again. `npm run check` needs gitleaks on the machine; it scans the whole repo and allows the git-ignored `.env`. `npm install` runs `lefthook install`, which writes the `pre-commit` hook into `.git/hooks/`; a fresh checkout gets it with its first install.

## Frontend application (3.5)

**Data.** TanStack Query owns server state. Query keys are resource plus parameters: `["organizations", params]`, `["contact", id]`, `["pipeline"]`, `["dashboard"]`, and so on. Stale time is 10 seconds and queries refetch on window focus. After a successful mutation, invalidate every data query; the dataset is small and consistency beats surgical cache edits. The one exception is the board: a drop updates the cached pipeline optimistically, then invalidates pipeline, deals and dashboard on settle. On failure it restores the previous pipeline and shows a toast.

No global state library. Dialog visibility and filters not in the URL are component state. The theme is a browser preference and the session is supabase-js's, each owned by a small provider. The API client adds the access token and `X-Timezone` to every request. Signing out clears every cached query, so the next person never sees the last one's data.

## Assumptions (3.11)

- There is no live sync between people or tabs; refetch on focus covers ordinary use.
- Psycopg, Alembic, PyJWT, tzdata and supabase-js are the new dependencies. Each stands until the plan makes the case for it; the search box and user menu need none.
