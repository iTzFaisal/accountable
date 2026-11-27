# Hosting and databases

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

## Decisions

- **Decision 11. Local database.** `npm run dev` uses the local SQLite database, even when `DATABASE_URL` is in `.env`. The shared data in Supabase is used by the deployed app and by the built app run the way Render runs it.

## Requirements

- **H1** The app runs on Render's free plan as one web service at its onrender.com address. FastAPI serves the built frontend and the API from one origin.
- **H2** `render.yaml` describes the service and holds no Supabase value; the three settings are entered in Render.
- **H3** Migrations run when the app starts. A failed migration stops the start, so the app never runs on a schema it doesn't match.
- **H4** `npm run build` then `npm start` runs the built app on a developer's computer the way Render runs it, on the shared database.
- **H5** `npm run dev` and `npm run seed` use only the local SQLite database.
- **H6** A missing or malformed setting stops the start with a message that names it and never prints its value.
- **H7** Dev and shared modes are chosen by the command, never by which settings happen to be present.

## Architecture (3.1)

### Settings

Read from the environment, then from `.env` at the repo root, which never overrides the environment. `.env.example` lists them with made-up values.

| Setting | Used by | Meaning |
|---|---|---|
| `DATABASE_URL` | Render, `npm start` | Postgres on Supabase, through the session pooler; secret |
| `SUPABASE_URL` | Everything that runs the app | The Supabase project |
| `SUPABASE_PUBLISHABLE_KEY` | Everything that runs the app | Sent to the browser; a key starting `sb_secret_` is refused |
| `ACCOUNTABLE_DB_PATH` | `npm run dev`, `npm run seed`, tests | The local SQLite file, by default `data/accountable.db` |
| `ACCOUNTABLE_API_URL` | Vite | Where it proxies to, by default `http://127.0.0.1:8000` |
| `PORT` | Render, `npm start` | By default 8000 |

`SUPABASE_URL` must be `https`, or `http` on loopback, which is how the tests' stand-in is reached. A loopback `SUPABASE_URL` together with Postgres is refused, so the stand-in can never open the shared data.

### Databases

- One SQLAlchemy Core schema serves SQLite and Postgres, with no raw SQL in the app. `postgres://` and `postgresql://` addresses both work. The Postgres connection requires TLS, checks a pooled connection before using it, and keeps at most 5 open, because the free plan's are limited.
- Alembic migrations are in the repo and are the only way the schema changes. On Postgres they take a lock, so overlapping starts run them one at a time. The running app never changes the schema.
- A migration has to leave the previous version of the app working, because Render starts the new version before stopping the old one.
- Row-level security is on, with no policies, for every table including Alembic's own. Each migration that adds a table turns it on. SQLite has no such setting and skips it.
- A local database from before sign-in is upgraded in place: its times are converted to UTC from the computer's timezone and its records have no person. `npm run seed` starts it afresh.

### The built app

- `/config.json` returns `{"supabase_url", "supabase_publishable_key"}` and nothing else, uncached. `/healthz` returns `200` without touching the database. These, the frontend's files and its pages are the only things served without a sign-in; they hold no records.
- Any other path outside `/api` serves the app's `index.html`, so a deep link works after a reload. `index.html` is not cached; files with a hash in their name are cached for a year. A missing file with an extension is a `404`.
- The settings reach the frontend when it runs, so the same build works everywhere.
- It listens on loopback, except on Render, which sets `RENDER`, where it listens on every interface.

### Render

- One free web service, Python runtime, one process, health check `/healthz`. The build installs locked Python and Node dependencies and builds the frontend; the start command is the one behind `npm start`. `render.yaml` pins Python 3.12 and Node 24 or later and marks the three Supabase settings `sync: false`.
- `render.yaml` sets `region` to the Render region nearest the Supabase project, because every request queries the database and Render can't move a service once it exists. The project is in Tokyo (`ap-northeast-1`), so the region is `singapore`.
- Nothing is stored on Render's disk.

### Supabase

Set up by hand in the dashboard: sign-ups off, so nobody can make an account with the publishable key; asymmetric JWT signing keys, the default for new projects; and each person added with their email confirmed. `uv run course/check_supabase.py` checks the settings and that sign-ups are off.

## Assumptions (3.11)

- Render's free service sleeps after 15 minutes without visitors, and the next visit takes about a minute while Render shows its own loading page. A free Supabase project pauses when unused and is resumed from its dashboard.
- There is one Supabase project, so `npm start` on a developer's computer works on the team's real data.
- Supabase gets the sample data once, when its database is new, and there is no command to reset it.
