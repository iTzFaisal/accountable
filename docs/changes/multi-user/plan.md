# Multi-user: plan

This change turns the local CRM into a shared one: sign-in through Supabase Auth, the team's data in Postgres on Supabase, who added each record, times in UTC with each browser's own today, a search box in a new top bar, and a user menu that holds the theme and Sign out. It deploys to Render as one web service. `docs/spec.md` and the area files already describe the target; requirement IDs below point at them, mainly [sign-in.md](../../specs/sign-in.md), [search.md](../../specs/search.md), [shell.md](../../specs/shell.md), [hosting.md](../../specs/hosting.md), [data-and-api.md](../../specs/data-and-api.md) and [quality.md](../../specs/quality.md).

## Files that change

The files are grouped into ten parts. Every file belongs to exactly one part, so each part can go to its own agent and no two agents edit the same file. Where one part needs something from another, the **Contracts** paragraph at the end of this section fixes the interface, so the parts can be built against it at the same time.

### Part 1. Backend platform: settings, databases, migrations, serving

- `pyproject.toml`, `uv.lock`: add `psycopg[binary]`, `alembic`, `pyjwt[crypto]` and `tzdata` (see **Dependencies** below). This part adds every new Python dependency, including the one Part 2 uses.
- `package.json` (root): `dev:backend` runs the local-mode app; new `build` (frontend build), `start` (the shared-mode app on `PORT`, the command Render runs) and `dev:stub` (runs Part 5's `scripts/dev-stub.mjs`); the description stops saying "local".
- `.env.example`: `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` with made-up values, beside the existing two.
- `render.yaml` (new): one free Python web service, build installs locked Python and Node dependencies and builds the frontend, start is the command behind `npm start`, health check `/healthz`, Python 3.12 and Node 24 or later pinned, `region` the one nearest the Supabase project (`singapore` for Tokyo), the three Supabase settings `sync: false` (H1, H2).
- `backend/app/settings.py` (new): reads the environment, then `.env` without overriding it; validates each setting and names the one that is missing or malformed without printing its value; refuses a `sb_secret_` key, a non-`https` non-loopback `SUPABASE_URL`, and a loopback `SUPABASE_URL` with Postgres; local and shared mode are arguments from the entry point, never inferred from what is set (H5–H7).
- `backend/app/sql.py` (new): the dialect helpers every query uses: a Unicode lower-case expression (`unicode_lower` on SQLite, `lower` on Postgres), binary text ordering (the `C` collation on Postgres), and a board lock (`pg_advisory_xact_lock` on Postgres, nothing on SQLite) (BR15, BR22).
- `backend/app/schema.py`: the `people` table; `added_by_id` and `changed_by_id` on organizations, contacts, deals and activities, nullable foreign keys to `people` (SI8).
- `backend/app/migrations/` (new): Alembic `env.py`, configured from code with no `alembic.ini`; `versions/0001_baseline.py`, the schema as it is today; `versions/0002_people_and_utc.py`, which adds `people` and the four pairs of columns, converts stored times to UTC from the computer's timezone on SQLite only, and turns on row-level security for every table, including `alembic_version`, on Postgres. Both are additive so the previous version keeps working during a Render deploy (H3).
- `backend/app/db.py`: a SQLite engine that registers `unicode_lower` and foreign keys on every connection; a Postgres engine that accepts `postgres://` and `postgresql://`, requires TLS, pre-pings and keeps at most 5 connections; startup migrations under an advisory lock on Postgres, with the seed of a brand-new database committed in the same transaction (S3); a pre-sign-in local database, built by `create_all` with no `alembic_version`, is stamped at the baseline and then upgraded; `reset_local_database()` for the seed command, which refuses anything but SQLite (G4); the connection dependency.
- `backend/app/frontend.py` (new): `/config.json` (uncached, the URL and publishable key only), `/healthz` (no database), the built files with year-long caching for hashed names, `index.html` uncached for every other path outside `/api`, `404` for a missing file with an extension, and no path escaping `frontend/dist`.
- `backend/app/main.py`: `create_app(settings, engine, clock, verifier, initialize)`; `local_app` and `shared_app` factories for `uvicorn --factory`, replacing the module-level `app`, so importing the module reads no settings; one `/api` router carrying Part 2's sign-in dependency, with every record router, `me` and `search` included under it, and a catch-all that turns an unknown `/api` path into `401` before sign-in and `404` after; listens on loopback unless `RENDER` is set; mounts the frontend.
- Tests: `backend/tests/test_hosting.py` (new), `backend/tests/test_migrations.py` (new), `backend/tests/test_sql.py` (new), `backend/tests/test_schema_constraints.py`.

**Dependencies.** The intent allows none without a case, so here is the case for each:

- **Psycopg 3** is the driver SQLAlchemy needs to reach Postgres. Without a driver there is no Postgres.
- **Alembic** is SQLAlchemy's own migration tool. H3 asks for versioned migrations that run under a lock and upgrade old databases in place, and `create_all` can't do that.
- **PyJWT with its crypto extra** checks ES256 and RS256 signatures against a JWKS. Hand-rolled signature checks are a security risk, and supabase-py would pull in a whole client to do one check.
- **tzdata** gives `zoneinfo` its timezone data on Windows, where the system has none. Decision 10 needs it.
- **supabase-js**, added by Part 6, signs people in, stores the session, renews it and syncs sign-out across tabs (SI5, SI6). Rebuilding that by hand would be fragile.

The stand-in for Supabase Auth, the search box and the user menu need no dependency: the stand-in uses Node's `http` and `crypto`, and the menu uses the Radix Dropdown Menu that is already installed.

### Part 2. Backend sign-in and people

- `backend/app/auth.py` (new): the `Person` value (id, email); a verifier that fetches `{SUPABASE_URL}/auth/v1/.well-known/jwks.json` with the standard library, caches it for at most 10 minutes, and fetches again on an unknown key id at most once every 30 seconds, under a lock because sync endpoints run in a thread pool; checks the signature (ES256 or RS256 only), expiry, issuer, the `authenticated` audience, the subject and email, and that the token isn't anonymous; the `require_person` dependency that turns a failure into `401` with `WWW-Authenticate: Bearer`, or `503` when there are no keys to check against (SI1, SI3). Tokens and emails are never logged.
- `backend/app/services/people.py` (new): BR20 names and initials, with `sample-data` read as "Sample data"; `ensure_person(connection, person)`, which adds the row on a person's first save and keeps its email in step with the token; and the select helper that turns `added_by_id` and `changed_by_id` into `{"id", "name"}` without sending anyone else's email.
- `backend/app/routers/me.py` (new): `GET /api/me`.
- `backend/tests/conftest.py`: one EC key pair for the test session and a verifier that reads it with no network; by default `client` and `seeded_client` send a valid token for a made-up person and an `X-Timezone` header, so the existing tests keep passing unchanged; `client_as(person)` for a second person; a socket guard that fails any connection beyond loopback; and a per-test limit of 1 second, skipped when `CI` is set (Q10). The `Factory` class moves to Part 3's `factory.py`, and conftest imports it from there.
- `backend/tests/tokens.py` (new): mints tokens that are good, expired, badly signed, unsigned (`alg: none`), from another issuer or audience, anonymous, or missing their email.
- Tests: `backend/tests/test_auth.py`, `backend/tests/test_people.py`, `backend/tests/test_me.py` (all new).

### Part 3. Backend records: who added it, UTC times and today

- `backend/app/clock.py`: `now()` returns UTC to the second; a UTC text formatter that ends in `Z`; today for a given timezone.
- `backend/app/routers/__init__.py`: the request-time dependency, which reads `X-Timezone`, returns `400 {"detail": "Unknown timezone."}` when it is missing or unknown, and gives each route its UTC now and its today. Because sign-in sits on the router, it runs first (BR17).
- `backend/app/models.py`: `PersonRef`; `added_by` and `changed_by` on organization, contact, deal and activity responses, ignored when a request sends them; datetimes in responses end in `Z`; a datetime sent without an offset is a `422`, and any other offset is converted to UTC (BR18).
- `backend/app/services/list_query.py`: BR15 matching through `sql.unicode_lower`, and sorting through the binary order in `sql.py`.
- `backend/app/services/organizations.py`, `contacts.py`, `deals.py`, `activities.py`: set both people on create and `changed_by_id` with `updated_at` on every change BR19 lists, but not on a renumbered neighbour or a deal that loses its main contact; each save calls `ensure_person`; board renumbering takes `sql.board_lock`; late deals and close-date stamping use the request's today.
- `backend/app/services/dashboard.py`, `pipeline.py`: the months, this month and the follow-up window use the request's today; recent activity items carry `added_by`.
- `backend/app/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `dashboard.py`, `pipeline.py`, `meta.py`: pass the person and the request time to the services.
- `backend/app/seed.py`: the `sample-data` person, who added and last changed every sample record (S5); UTC stamps; sample dates measured from `now` in the server's timezone; `main()` resets through `db.reset_local_database()`.
- `backend/tests/factory.py` (new): `Factory`, moved out of conftest, writing UTC `Z` stamps and taking optional people.
- Tests: `test_crud.py`, `test_lists.py`, `test_deletes.py`, `test_deal_rules.py`, `test_move.py`, `test_activities_timeline.py`, `test_dashboard_pipeline.py`, `test_validation.py`, `test_meta.py`, `test_seed.py`, updated for UTC and people where they assert stamps; `backend/tests/test_added_by.py` and `backend/tests/test_timezones.py` (new).

### Part 4. Search API

- `backend/app/services/search.py` (new): BR21 over the three record types, built on Part 3's list-query matching and Part 1's `sql.py`; up to 5 per group, names that start with the text first, then binary lower-cased name, then id; `has_more`; and the `detail` text for each type.
- `backend/app/routers/search.py` (new): `GET /api/search?q=`, with its response models; a `q` over 120 characters is a `422`.
- `backend/tests/test_search.py` (new).

### Part 5. The stand-in for Supabase Auth and the end-to-end harness

- `e2e/stub/server.mjs` (new): a Node `http` server on loopback that generates an ES256 key when it starts and answers `POST /auth/v1/token?grant_type=password`, `grant_type=refresh_token`, `POST /auth/v1/logout`, `GET /auth/v1/user` and `GET /auth/v1/.well-known/jwks.json`, in the shapes supabase-js and Part 2 expect. It returns `invalid_credentials` for a wrong password and `429` for a reserved "too many tries" address. It never ships in the built app (Q12).
- `e2e/stub/people.mjs` (new): the made-up people on the `.test` domain and their shared made-up password, imported by the server, the fixtures and `dev-stub.mjs`.
- `scripts/dev-stub.mjs` (new): starts the stand-in on 8003, the local-mode backend on 8004 with a temporary database, and Vite on 5175, with every setting given explicitly, for ui-check.
- `playwright.config.ts`: the stand-in on 8002 as a third web server; the backend in local mode with `SUPABASE_URL=http://127.0.0.1:8002`, a made-up publishable key and every other setting set explicitly, so `.env` can't reach the run; `/healthz` as the backend's readiness URL in place of `/api/meta`, which now refuses.
- `e2e/global-setup.ts`: seeds the temporary database with explicit settings, then signs the default person in once through the sign-in screen and saves the browser state for every test to start from.
- `e2e/fixtures.ts`: starts from the saved signed-in state; a `signedOutPage` and a `signInAs(person)` helper; the console guard allows the browser's single report of a rejected sign-in; the request guard stays loopback-only.
- `e2e/testDb.ts`, `e2e/reset.spec.ts`: the seed call passes explicit settings.
- `.opencode/agents/ui-check.md`: allow `npm run dev:stub` and health checks on 8003–8004 and 5175; sign in as a made-up person; check the sign-in screen, the search results and the user menu as well as the pages it already covers (Q9).
- `.gitleaks.toml`: allow the stand-in's made-up password, if gitleaks flags it.

### Part 6. Frontend sign-in and session

- `frontend/package.json`, `package-lock.json`: add `@supabase/supabase-js`. This part adds the change's only npm dependency.
- `frontend/vite.config.ts`: proxy `/config.json` as well as `/api`; Vitest `testTimeout` of 1 000 ms unless `CI` is set (Q10).
- `frontend/src/lib/config.ts` (new): loads `/config.json` once.
- `frontend/src/app/SessionProvider.tsx` (new): creates the Supabase client from the config, follows the session (checking, signed in, signed out, ended), and exposes `useSession()`; signing out clears every cached query (SI6).
- `frontend/src/features/sign-in/SignInPage.tsx` (new): the screen in 3.6, with its validation, its pending state and the four messages.
- `frontend/src/features/sign-in/SessionGate.tsx` (new): the quiet checking state, "Couldn't load Accountable." with Retry, and the sign-in screen at whatever address was asked for (SI1, SI7).
- `frontend/src/features/sign-in/useMe.ts` (new): `GET /api/me`, with its `Me` type.
- `frontend/src/api/client.ts`: adds `Authorization: Bearer …` and `X-Timezone` to every request; on a 401, renews the session once and repeats the request, then ends the session; a 503 or a lost connection stays an ordinary error.
- `frontend/src/api/queryKeys.ts`: `me` and `search(q)`.
- `frontend/src/app/providers.tsx`: wraps the app in `SessionProvider` inside `ThemeProvider`, so the sign-in screen is themed.
- `frontend/src/app/router.tsx`: everything sits behind `SessionGate`.
- `frontend/src/test/render.tsx`, `frontend/src/test/api.ts`: a signed-in session by default with a signed-out option, and a fetch mock that answers `/config.json` and `/api/me`. supabase-js is mocked, so no test reaches the network.
- Tests: `frontend/src/api/client.test.ts`, plus `frontend/src/lib/config.test.ts`, `frontend/src/app/SessionProvider.test.tsx`, `frontend/src/features/sign-in/SignInPage.test.tsx` and `frontend/src/features/sign-in/SessionGate.test.tsx` (new).
- `e2e/sign-in.spec.ts` (new).

### Part 7. Frontend records: who added it, local times

- `frontend/src/api/types.ts`: `PersonRef`, and `added_by` and `changed_by` on the record and activity types and on recent activity.
- `frontend/src/api/hooks.ts`: today falls back to the browser's date.
- `frontend/src/lib/dates.ts`: UTC `Z` times shown in the browser's timezone; the activity form's local time sent as UTC with an offset (BR18).
- `frontend/src/lib/people.ts` (new): the "Added by" label, with "Before sign-in" for a null person.
- `frontend/src/features/organizations/OrganizationDetailPage.tsx`, `frontend/src/features/contacts/ContactDetailPage.tsx`, `frontend/src/features/deals/DealDetailPage.tsx`: the details end with "Added by" and the name (SI9).
- `frontend/src/components/timeline/TimelineItem.tsx`, `frontend/src/features/dashboard/RecentActivity.tsx`: "Added by Priya Shah" in muted ink.
- `frontend/src/components/timeline/ActivityDialog.tsx`: sends the occurred time in UTC.
- `frontend/src/test/fixtures.ts`: people on every fixture, and times in UTC.
- Tests: `frontend/src/lib/dates.test.ts`, `frontend/src/lib/people.test.ts` (new), `OrganizationDetailPage.test.tsx`, `ContactDetailPage.test.tsx`, `DealDetailPage.test.tsx`, `components/timeline/Timeline.test.tsx` and `features/dashboard/DashboardPage.test.tsx`.
- `e2e/people.spec.ts` (new).

### Part 8. Search box

- `frontend/src/features/search/SearchBox.tsx` (new): the combobox and listbox in 3.6, with the 250 ms debounce, the groups, "Show all in …" linking to the section table's `q` parameter, the polite count, and the searching, no-match and error states (SR1–SR3).
- `frontend/src/features/search/useSearch.ts` (new): the query keyed by its text, so a slow old reply never replaces a newer one (SR5), and nothing is sent for an empty search.
- `frontend/src/features/search/types.ts` (new): the response shape.
- `frontend/src/features/search/SearchBox.test.tsx` (new).
- `e2e/search.spec.ts` (new).

### Part 9. Shell, top bar and user menu

- `frontend/index.html`: the first-paint script also resolves `system` through `prefers-color-scheme` (G12).
- `frontend/src/lib/theme.ts`: the choices `light`, `dark` and `system`, resolving to a mode; invalid or unreadable values fall back to light.
- `frontend/src/app/ThemeProvider.tsx`: holds the choice and the resolved mode, follows device changes while System is chosen, and offers `setChoice` in place of `toggleTheme`.
- `frontend/src/components/layout/navItems.ts` (new): the five sections with their labels, paths and Lucide icons, shared by the sidebar and the search results.
- `frontend/src/components/layout/Sidebar.tsx`: reads `navItems.ts`.
- `frontend/src/components/layout/TopBar.tsx` (new): the 40 px row with the search box at the left and the user menu at the right.
- `frontend/src/components/layout/UserMenu.tsx` (new): the initials button, the name and email, the Theme radio group with sun, moon and monitor icons, and Sign out (G11).
- `frontend/src/components/layout/AppShell.tsx`: the top bar above every signed-in page.
- `frontend/src/components/layout/PageHeader.tsx`, `frontend/src/features/dashboard/DashboardPage.tsx`, `frontend/src/features/pipeline/BoardBanner.tsx`, `frontend/src/app/NotFoundPage.tsx`: the theme button comes out.
- `frontend/src/components/layout/ThemeToggle.tsx`, `ThemeToggle.test.tsx`: deleted.
- `frontend/src/test/setup.ts`: a `matchMedia` mock that tests can switch and that tells its listeners when it changes.
- Tests: `frontend/src/lib/theme.test.ts`, `frontend/src/app/app.test.tsx`, plus `frontend/src/components/layout/UserMenu.test.tsx` and `TopBar.test.tsx` (new); `frontend/src/styles/tokens.test.ts` only if the menu needs a new token.
- `e2e/theme.spec.ts`, `e2e/keyboard.spec.ts`.

### Part 10. Docs

- `docs/STATUS.md`: how to run it locally, shared and on Render, the Supabase set-up, and the new test counts.
- `docs/TECH_STACK.md`: Supabase and Render now, not later.
- `docs/changes/multi-user/plan.md`: this file.
- `docs/spec.md` and `docs/specs/*.md`: these change only where the build shows the spec is wrong or silent. Any such fix lands in this change.

### Contracts

These are the interfaces between parts, fixed before anyone starts so the parts can be built in parallel:

- **Part 1 → all backend parts.**
  - `sql.unicode_lower(expr)`, `sql.binary_order(expr)` and `sql.board_lock(connection)`.
  - The `people` table and its columns in `schema.py`.
  - `create_app(..., verifier=...)`, which puts the verifier on `app.state.verifier`.
  - `main.py` includes `routers.me.router` and `routers.search.router`, so Parts 2 and 4 only create those modules.
- **Part 2 → Part 3.**
  - `auth.CurrentPerson`, an annotated dependency that returns `Person`.
  - `people.ensure_person(connection, person)`.
  - `people.person_ref_columns(alias)`, which gives the joined name for `added_by` and `changed_by`.
  - `people.display_name(id, email)`.
- **Part 3 → Part 4.** `list_query.text_match(column, q)`.
- **Part 6 → Parts 8 and 9.**
  - `useSession()` returns `{ status, signOut }`.
  - `useMe()` returns `{ id, email, name, initials }`.
  - `queryKeys.search(q)`.
  - `apiRequest` sends the token and timezone for every caller.
- **Part 8 → Part 9.** `<SearchBox />` takes no props.
- **Part 9 → Parts 6 and 8.**
  - `useTheme().theme` stays the resolved mode, `light` or `dark`, so `providers.tsx`'s toaster needs no change from Part 9.
  - `navItems` exports an icon per section.
- **Part 5 → Parts 6–9.**
  - The default test starts signed in as the first person in `people.mjs`.
  - `signInAs` and `signedOutPage` come from `e2e/fixtures.ts`.

## Order of work

There are three phases, and each one ends with `npm run check` green. Within a phase, the parts named together can run in parallel.

**Phase 1: sign-in and the database.**

1. **Contracts.** Agree the contracts above before any part starts.
2. **Database and stand-in, in parallel.**
   - *Part 1* adds the dependencies, `settings.py`, `sql.py`, the schema and both migrations, then the engines and the startup in `db.py`, and the `main.py` factories with the `/api` router. Until Part 2 lands, the router has a placeholder dependency that lets everything through.
   - *Part 5* builds the stand-in and `people.mjs`, and checks them with a throwaway supabase-js call.
3. **Sign-in on the backend.** *Part 2* builds `auth.py`, `people.py`, `me.py`, `tokens.py` and the new `conftest.py`. It lands together with Part 1's switch to the real `require_person`, so no commit has the API locked while the tests send no token. Part 3 starts once the `people` table is in.
4. **Records on the backend.** *Part 3* adds who added each record, UTC times, `X-Timezone` and the seed's sample-data person. It moves `Factory` into `factory.py`, then updates the existing tests file by file. At the same time, *Part 1* adds `frontend.py`, the built-app serving and `render.yaml`, and *Part 6* builds the session, the sign-in screen, the gate and the client, against the stand-in through `npm run dev:stub` once Part 5 has wired it up.
5. **Records on the frontend.** *Part 7* builds the types, dates and "Added by" lines once Part 3's response shape is in. *Part 5* finishes the Playwright config, the global sign-in and the fixtures, so the existing E2E specs pass signed in without being edited.
6. **End-to-end proof.** *Part 6* adds `e2e/sign-in.spec.ts` without the sign-out case, and *Part 7* adds `e2e/people.spec.ts`.

The theme button stays in the page headers through this phase.

*Exit:*

- Signed out, every page shows the sign-in screen, and every API route, known or unknown, returns 401.
- Signed in, everything works as before, and every record and activity shows who added it.
- `npm run build && npm start` runs against Supabase on this computer.
- `npm run check` passes with and without the Supabase settings in `.env`, and with the network off.

**Phase 2: search.**

1. *Part 4* builds the search API and `test_search.py`. At the same time, *Part 9* adds `navItems.ts` and the top bar, with the search box slot at the left and an empty right side, and puts it into `AppShell`.
2. *Part 8* builds `SearchBox` and `useSearch` against Part 4's API and fills the slot.
3. *Part 8* adds `e2e/search.spec.ts`. *Part 9* adds "tab to the search box" to `e2e/keyboard.spec.ts`.

*Exit:*

- An organization, a contact and a deal can each be found from the top bar by part of a name in another case, by mouse and by keyboard alone.
- The compiled Postgres statements use the `C` collation and lower-casing.
- `npm run check` is green.

**Phase 3: the user menu.**

1. *Part 9* builds the three theme choices: `theme.ts`, `ThemeProvider`, the `index.html` script and the switchable `matchMedia` mock.
2. *Part 9* builds `UserMenu` in the top bar, using Part 6's `useSession` and `useMe`.
3. *Part 9* removes the theme button from `PageHeader`, the dashboard and pipeline banners and the not-found page, and deletes `ThemeToggle`.
4. *Part 9* rewrites `e2e/theme.spec.ts` around the menu and finishes `e2e/keyboard.spec.ts`. *Part 6* adds the sign-out case to `e2e/sign-in.spec.ts`.

*Exit:*

- The menu's theme choice survives a reload and signing out.
- System follows an emulated device change, both while the page is open and after a reload.
- Sign out returns to the sign-in screen, and Back shows no data.
- `npm run check` is green.

**Finishing.**

- *Part 10* updates `STATUS.md` and `TECH_STACK.md`.
- `ui-check` runs through `npm run dev:stub`, and `reviewer` reviews the branch. Fix what they find.
- Make the by-eye pass in Chrome in both modes (Q5).
- Run `uv run course/check_supabase.py`.
- Deploy to Render. A second person signs in at the onrender.com address and sees the same records.
- Follow `docs/IMPROVE.md` before the merge.

## Risks

- **Locking the API breaks every existing test at once.** If the auth dependency lands before conftest sends a token, about 80 backend tests fail together. *Mitigation:* Parts 1 and 2 land the real dependency and the new conftest in one step, and the default clients send a valid token and timezone.
- **Parallel agents drift on a contract.** *Mitigation:* the contracts are written down first. A part that needs a change to another part's file asks that part's owner and never edits the file itself. Integration happens at each numbered step, not at the end.
- **Postgres is never exercised by `npm run check`.** CI has no Postgres and no secrets, so SQLite-only assumptions could slip through: ASCII-only `lower`, collation order, booleans, `RETURNING`, sequence state after the seed, and the advisory locks. *Mitigation:*
  - `test_sql.py` and `test_search.py` compile statements with the Postgres dialect and assert the collation, the lower-casing and the locks.
  - The migrations are tested on SQLite.
  - Phase 1's exit runs `npm start` against Supabase, migrating and seeding a new project.
- **Schema drift between `schema.py` and the migrations.** Most tests build the schema with `create_all` for speed, while the app migrates. *Mitigation:* `test_migrations.py` migrates an empty database and compares the result with `metadata`, table by table and column by column.
- **Upgrading a pre-sign-in local database.** It has no `alembic_version`, and its times are local with no offset. Converting them twice, or not at all, would shift every activity. *Mitigation:*
  - The baseline is stamped only when `organizations` exists and `alembic_version` doesn't.
  - The conversion runs only in `0002`, on SQLite.
  - A test upgrades a copy of a database made by today's code and checks a known time.
- **Deploy overlap on Render.** Render starts the new version before it stops the old one. *Mitigation:* both migrations are additive. The new columns are nullable, and nothing is renamed or dropped.
- **Two starts at once on a new Supabase database.** *Mitigation:* the migrations and the seed run in one transaction under one advisory lock, and the seed only runs if `organizations` was absent before the lock was taken.
- **Free-plan connection limits and the pooler.** *Mitigation:*
  - The pool is capped at 5 connections and pre-pings before use.
  - `DATABASE_URL` must be the session pooler. The transaction pooler breaks prepared statements, and `STATUS.md` says which address to copy.
- **JWKS fetching.** The fetch blocks a worker thread, races across threads, or fails when Supabase is slow. *Mitigation:*
  - The cache sits behind a lock, with a short timeout on the fetch.
  - With no cached keys, the API returns `503`, and the client treats that as an ordinary error, not a sign-out.
  - Unit tests cover the 10-minute expiry and the 30-second refetch on an unknown key id, using an injected clock.
- **The 1-second limit on unit tests (Q10).** RSA key generation, Alembic runs and the full seed can each be slow. *Mitigation:*
  - Use one EC key for the whole session.
  - Run the migrations only in `test_migrations.py`, on small databases.
  - Seed once per test that needs it, as today.
  - Measure the slowest tests with `--durations` after each step.
- **supabase-js in the unit tests.** Left real, it would try to reach the network and its timers would leak between tests. *Mitigation:* mock it behind `SessionProvider`, and have `render.tsx` provide a fake session. Only the end-to-end tests run the real library, against the stand-in.
- **The stand-in drifts from real Supabase.** If its responses differ from what supabase-js expects, the tests pass while production fails. *Mitigation:*
  - The stand-in copies the documented response shapes, including the error codes for a wrong password and rate limiting.
  - Phase 1's exit signs in against the real Supabase through `npm start`, and the finish signs in on Render.
- **The stand-in reaching shared data.** *Mitigation:* the settings refuse a loopback `SUPABASE_URL` together with Postgres, and every test command sets every setting itself, so `.env` can't leak in.
- **Secrets.** *Mitigation:*
  - The publishable key reaches the browser only through `/config.json`, and a `sb_secret_` key is refused.
  - Settings errors name the setting, never its value, and nothing logs tokens or emails.
  - gitleaks runs over the repo, including `.env.example` and the stand-in.
- **Sign-out and cache leaks.** A cached query from the last person could show after sign-out, or a 401 could loop on renewal. *Mitigation:*
  - Signing out clears the query cache, and supabase-js's storage event signs out the other tabs too.
  - The client renews the session at most once per request.
  - The E2E test presses Back after signing out and expects no data.
- **Timezones.** People in different zones can briefly disagree on what's late, and a date-only field must never shift. *Mitigation:* close and follow-up dates stay calendar dates with no timezone. `test_timezones.py` takes one instant with two timezones on different dates and checks today, late deals, stamping, follow-ups and months.
- **The first-paint script and System.** The inline script can't import `theme.ts`, so the key and the choices exist in two places. *Mitigation:* `theme.test.ts` reads `index.html` and checks the key and the three values. An E2E test checks `data-theme` at `domcontentloaded` with an emulated dark device.
- **The search box has no library.** A hand-built ARIA combobox can get focus, the active descendant or the announcements wrong. *Mitigation:*
  - It follows the APG combobox pattern.
  - Component tests check the roles, `aria-activedescendant`, wrapping and Esc twice.
  - The E2E test drives it by keyboard alone.
- **The Render build.** The Python runtime has to build the frontend with Node 24 or later, and the free service sleeps. *Mitigation:*
  - `render.yaml` pins `NODE_VERSION`, and the build installs from the lockfiles.
  - `/healthz` doesn't touch the database, so health checks don't wake a paused Supabase.
  - `STATUS.md` covers waking both services.

## Proof

### Unit tests: backend, pytest

- `test_auth.py`:
  - Every `/api` route, and an unknown one, returns `401` with `WWW-Authenticate: Bearer` when the token is missing, expired, badly signed, unsigned, from another issuer or audience, anonymous, or missing its email. An HS256 token is refused as well.
  - A valid token is accepted.
  - An identity sent in the body, the query or another header changes nothing.
  - Unreachable public keys with an empty cache give `503`. With cached keys, requests still pass.
  - The cache expires after 10 minutes, and an unknown key id refetches at most once in 30 seconds.
  - `401` comes before `400` for a bad timezone and before `422` for a bad body.
- `test_people.py`:
  - BR20 for `priya.shah@`, `priya@`, `p.q.r@`, `priya+crm@`, `mary-jane_o.neil@` and `+x@`.
  - `sample-data` reads as "Sample data".
  - The person row is added on first save, and its email follows the token.
- `test_me.py`: returns the id, email, name and initials for the token's person.
- `test_added_by.py`:
  - Each record and activity stores and returns `added_by` and `changed_by`.
  - An edit by a second person changes only `changed_by`.
  - A move, a reorder, a follow-up marked done and a promotion each count as a change. A renumbered neighbour and a deal whose main contact was deleted don't.
  - `added_by` sent in a request is ignored.
  - No other person's email appears in any response.
- `test_timezones.py`:
  - `Pacific/Auckland` and `America/Los_Angeles` on different dates at the same instant give different todays in meta, pipeline and the dashboard, different late deals, different stamped close dates, different follow-up windows and different months.
  - A missing or unknown `X-Timezone` gives `400 Unknown timezone.`
  - A datetime without an offset gives `422`. A `+05:30` time is stored as UTC with a `Z`.
- `test_search.py`:
  - Each type is found by part of its name, in any case and with accents (`MÜLLER` finds "Müller").
  - `%` and `_` are literal. An empty or blank `q` finds nothing, and a 121-character `q` gives `422`.
  - Each group has at most 5 results, with `has_more` set when there are others.
  - Order is starts-with first, then binary order, then id.
  - `detail` is right for each type, including null.
  - The compiled Postgres statement uses `lower` and `COLLATE "C"`.
- `test_hosting.py`:
  - The local factory uses SQLite even when `DATABASE_URL` is set. The shared factory needs `DATABASE_URL`.
  - A missing setting, a malformed URL, a `sb_secret_` key, plain `http` on a public host, and a loopback `SUPABASE_URL` with Postgres are each refused by name, and the message doesn't contain the value.
  - The environment wins over `.env`.
  - Seed refuses Postgres.
  - `/config.json` returns exactly two keys, uncached. `/healthz` works with a broken engine.
  - A deep link serves `index.html`. An unknown `/api` path doesn't, and neither does a missing `.js`. `/../` escapes are refused.
  - Hashed files are cached for a year.
- `test_migrations.py`:
  - An empty database migrates to exactly `metadata`.
  - A pre-sign-in database made by `create_all` is stamped and upgraded, with a known local time converted to UTC and its records left with null people.
  - A new database is seeded and an existing empty one isn't.
  - The Postgres row-level security statements cover every table, including `alembic_version`.
- `test_sql.py`: `unicode_lower` on SQLite matches Python's `lower` on accented text. The Postgres compilation of the collation, lower-casing and advisory lock is correct.
- Existing files keep passing, updated only for UTC stamps and people:
  - `test_crud`, `test_lists` (now including accents), `test_deletes` and `test_deal_rules`.
  - `test_move`, now also checking that the board lock compiles.
  - `test_activities_timeline`, `test_dashboard_pipeline` and `test_validation`.
  - `test_meta`, now with today from `X-Timezone`.
  - `test_seed`, now with every row added by `sample-data` and the counts unchanged.
  - `test_schema_constraints`, now including the people foreign keys.
- Every test finishes in under a second locally, and the suite never opens a connection beyond loopback.

### Unit tests: frontend, Vitest and Testing Library

- `client.test.ts`:
  - Every request carries `Authorization` and `X-Timezone`.
  - A 401 renews the session once and repeats the request.
  - A second 401 ends the session.
  - A 503 and a network failure throw ordinary errors without signing out.
- `config.test.ts`: loads once, and a failure surfaces.
- `SessionProvider.test.tsx`:
  - It goes from checking to signed in or signed out.
  - Signing out clears the query cache, and a sign-out event from another tab signs this one out.
  - A failed renewal ends the session.
- `SignInPage.test.tsx`:
  - The labels, the `autocomplete` values and focus on Email.
  - Both empty-field messages.
  - "Signing in" with the button disabled while the request runs.
  - The wrong-password, too-many-tries and connection messages, each announced, with the email kept.
  - "Your session has ended. Sign in again."
- `SessionGate.test.tsx`:
  - A quiet checking state, with neither the app nor the form showing.
  - "Couldn't load Accountable." with a working Retry.
  - Signed out, any route shows the sign-in screen at the same address. After signing in, it shows that page.
- `dates.test.ts`:
  - UTC `Z` times shown in the browser's zone.
  - A local form time sent as UTC.
  - Calendar dates never shift.
- `people.test.ts`: the name, "Sample data" and "Before sign-in".
- `OrganizationDetailPage.test.tsx`, `ContactDetailPage.test.tsx` and `DealDetailPage.test.tsx`: each shows "Added by" with the name.
- `Timeline.test.tsx` and `DashboardPage.test.tsx`: activities show "Added by Priya Shah".
- `SearchBox.test.tsx`:
  - The label, the placeholder, 120 characters at most, and the clear button.
  - Nothing is sent before 250 ms or for blank text.
  - Groups appear in order, with empty groups left out.
  - "Show all in Contacts" links to `/contacts?q=…`.
  - Down and Up wrap. Enter opens the highlighted result, or the first.
  - Esc closes the results, then clears the text. Tab closes them.
  - The count is announced. Opening a result clears the box.
  - It shows "No records match your search.", then "Searching" on a first search, and "Couldn't search." with Retry on failure.
  - A slow old reply never replaces a newer one.
- `theme.test.ts`:
  - Light by default.
  - Saved `dark` and `system` choices apply, and an old saved `dark` still works.
  - Invalid or unreadable storage gives light.
  - System follows the mock device and its changes.
  - The key and values in `index.html` match the module.
- `UserMenu.test.tsx`:
  - The button is named "User menu, Priya Shah" and shows "PS".
  - The menu shows the name and email, with the full email in a `title`.
  - The three radio items show a check on the chosen one.
  - Choosing a theme writes it, sets `data-theme` and keeps the menu open.
  - Esc returns focus to the button.
  - Sign out calls the session's `signOut`.
- `TopBar.test.tsx`: the search box at the left and the menu at the right on every signed-in route, including not found.
- `app.test.tsx`:
  - Every page has the top bar and no theme button.
  - The not-found page has the top bar.
  - The error boundary still recovers.
- `tokens.test.ts`: still passes, and gains a case if the menu adds a token.
- Existing page and component tests pass with the signed-in wrapper. Every test finishes in under a second locally.

### End-to-end tests: Playwright in Chrome, against the stand-in

- `e2e/sign-in.spec.ts`:
  - Signed out, each route shows the sign-in screen and `/api/organizations` returns 401.
  - A wrong password is explained, and it is the one console message allowed.
  - Signing in lands on the address that was asked for.
  - A session the stand-in has revoked returns "Your session has ended." and goes back to the same page.
  - Signing out from the user menu returns to the sign-in screen. Back shows no data, and a second tab signs out too.
- `e2e/people.spec.ts`: Ana adds an organization, a contact, a deal and an activity. Ben signs in and sees "Added by Ana …" on each record and in the timeline. The sample records show "Added by Sample data".
- `e2e/search.spec.ts`:
  - An organization, a contact and a deal are each found from the top bar by part of a name in another case, then opened, by mouse.
  - The same journey works by keyboard alone.
  - "Show all in …" opens the filtered table.
- `e2e/theme.spec.ts`:
  - Choose Dark in the user menu on the dashboard. Panels, charts, a dialog and a toast follow.
  - Reload, open another section, and sign out: the mode stays dark, and the sign-in screen is dark.
  - Choose Light, and the light colours return.
  - Choose System with an emulated dark device and the page is dark. Switch the emulation to light and it follows live, and again after a reload, with `data-theme` set at `domcontentloaded`.
  - No console errors in either mode.
- `e2e/keyboard.spec.ts`: tab to the nav, the search box and the user menu, with focus always visible. Open the menu, choose a theme by keyboard, open a dialog, submit a form, and close with Esc.
- `e2e/dashboard.spec.ts`, `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts`, `pipeline.spec.ts`, `activities.spec.ts` and `reset.spec.ts`: these pass unchanged, signed in from the saved state. The dashboard test confirms no request leaves loopback.
- The whole run has every setting set explicitly. It passes with the Supabase settings present in `.env` and with the network off.

### Checks and by hand

- `npm run check` is green, with at least 80% unit-test coverage on both sides.
- `npm run format` leaves nothing to change.
- `ui-check` signs in through `npm run dev:stub` and saves its screenshots in `.playwright-cli/`.
- `reviewer` reports no Important findings left unfixed.
- `uv run course/check_supabase.py` passes.
- `npm run build && npm start` signs in against Supabase on this computer.
- The onrender.com address answers, and two people signed in as themselves see the same records.
