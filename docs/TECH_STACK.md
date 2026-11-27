This project will use the following high level technical stack:

1. Node.js 26, the current LTS (24 or later works) / TypeScript for the frontend, using React and Vite, in `frontend/`
2. Python 3.12 for the backend using uv, with FastAPI, in `backend/`, with `pyproject.toml` and `uv.lock` at the repo root

The frontend gets its data from the backend's JSON API. The backend uses SQLAlchemy Core with no raw SQL, with Alembic migrations that run when it starts, and fills a new database with the sample data. The shared data lives in Postgres on Supabase, reached through Psycopg 3; `npm run dev` and the tests use local SQLite files instead.

Prefer popular, well-supported libraries to custom code, such as for the data tables, the charts and the drag-and-drop pipeline. Don't hand-roll what a mature library does well.

Supabase provides sign-in and the shared database. People sign in with Supabase Auth through supabase-js in the browser, and the backend checks each token with PyJWT against the project's public keys. The app is deployed to Render's free plan as one web service, described in `render.yaml`: FastAPI serves the built frontend and the API from one origin. The settings `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` live in `.env` locally and in Render's dashboard, never in the repo.

Commands are npm scripts in a `package.json` at the repo root, with `frontend/` as an npm workspace, so they work the same on Mac, Linux and Windows:

- `npm run dev` starts the backend and the frontend together
- `npm test` runs all the tests with unit-test coverage of at least 80% and fails if any test fails
- `npm run check` runs formatting, lint, complexity, type, secret and test checks; `npm run check:quick` omits the end-to-end tests
- `npm run format` fixes Prettier and ruff formatting
- `npm run seed` resets the local database to the sample data, and refuses Postgres
- `npm run build` builds the frontend, and `npm start` runs the built app the way Render does, on the shared database
- `npm run dev:stub` runs the app against a local stand-in for Supabase Auth, for ui-check

Lefthook installs a `pre-commit` hook that formats the staged files and runs lint, types and gitleaks without the tests. OpenCode plugins under `.opencode/plugins/` run `npm run check:quick` after a turn, send one failure back and block edits to `.env`.

`docs/STATUS.md` says how to run the app. `README.md` is the course's own guide, so leave it as it is.

Testing will cover:

1. Unit tests for the frontend, using Vitest
2. Unit tests for the backend, using pytest
3. End-to-end tests of the whole app in a browser, in `e2e/`, using Playwright Test (`@playwright/test`) with the installed Google Chrome. They start the app themselves, so `npm test` needs nothing else running.

The tests use a database of their own and sign in through a local stand-in for Supabase Auth, so running them never changes your data, never touches Supabase and needs no internet connection.
