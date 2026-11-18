# Plan: the Accountable MVP

The repo has no application code yet. This plan turns `docs/spec.md` into an order of work: what gets created, in which phase, what could go wrong, and how each requirement is proved. Requirement IDs refer to the spec.

## 1. Files that change

Everything below is new. The only existing files edited are `docs/STATUS.md` (at the end) and `docs/plan.md` itself. `README.md` stays untouched, and `.gitignore` already covers the database, virtualenvs, build output and Playwright artefacts.

```text
package.json                     npm scripts, frontend workspace, Node >= 24
package-lock.json                generated
pyproject.toml                   Python 3.12, FastAPI, SQLAlchemy, pytest, httpx
uv.lock                          generated
.python-version                  3.12
.env.example                     ACCOUNTABLE_DB_PATH, ACCOUNTABLE_API_URL (no secrets)
playwright.config.ts             one worker, temp DB, ports 8001/5174, web servers

backend/
  app/
    __init__.py
    main.py                      app factory, startup, 404/422/400 handlers, /api mount
    db.py                        engine, per-request connection, foreign_keys pragma,
                                 create-missing-tables, seed-if-new
    schema.py                    five tables, checks, constraints, indexes (spec 3.2)
    models.py                    Pydantic request/response models and list envelope
    seed.py                      deterministic sample data, reset, CLI counts
    clock.py                     local today/now, injectable for tests
    routers/
      __init__.py
      meta.py                    GET /api/meta
      dashboard.py               GET /api/dashboard
      organizations.py           list, create, detail, patch, deletion preview, delete
      contacts.py                list, create, detail, patch, preview, delete,
                                 POST /{id}/activities
      deals.py                   list, create, detail, patch, move, preview, delete,
                                 POST /{id}/activities
      pipeline.py                GET /api/pipeline
      activities.py              PATCH and DELETE /api/activities/{id}
    services/
      __init__.py
      list_query.py              shared search/sort/page query builder (BR15, BR16)
      organizations.py           counts, detail, deletion preview and cascade (O, BR11)
      contacts.py                filter, detail, timeline, delete and unlink (C, BR12)
      deals.py                   stage/probability/date/promotion rules, timeline,
                                 position (DL, BR2–BR8, BR10, BR13)
      activities.py              create/edit/delete, follow-up invariants (A, BR9)
      pipeline.py                six columns, totals, move and renumber (P, BR14)
      dashboard.py               KPIs, 12 months, funnel, recent, follow-ups (D, BR8/BR9)
  tests/
    conftest.py                  temp DB, schema fixture, FastAPI test client, fixed clock
    test_schema_constraints.py   FK pragma, checks, cascade, SET NULL
    test_validation.py           422/400 cases, trims, website/email, follow-up rules
    test_crud.py                 CRUD for four record types, 404, partial patch
    test_lists.py                search, sort, status filter, paging, envelope
    test_deletes.py              three previews, cascades, external unlink counts
    test_deal_rules.py           BR2–BR8, cross-org contact, positions on create
    test_move.py                 move/reorder, renumber, stamping, promotion
    test_activities_timeline.py  parent rules, merge order, no self-entries
    test_dashboard_pipeline.py   KPIs, months, funnel, recent, follow-up window, totals
    test_seed.py                 counts, distributions, determinism, reset, no reseed
    test_meta.py                 stages, statuses, types, today, page size

frontend/
  package.json                   workspace scripts, React, Vite, Vitest
  index.html
  vite.config.ts                 /api proxy from ACCOUNTABLE_API_URL, test config
  tsconfig.json / tsconfig.node.json
  public/fonts/                  four woff2 files copied from docs/mockups/fonts
  src/
    main.tsx
    app/
      App.tsx / router.tsx       nine routes plus not found (spec 3.5)
      providers.tsx              QueryClient, toaster, error boundary
      NotFoundPage.tsx
    api/
      client.ts                  fetch wrapper, error mapping, invalidation helper
      types.ts                   mirrors API responses
      queryKeys.ts
    lib/
      money.ts                   dollars ↔ cents, formatting, expected revenue
      dates.ts                   table/detail dates, relative times, due/late labels
      stages.ts                  stage order, defaults, open flags, badges
      tableState.ts               URL parse/serialize, defaults, page clamp
      deleteMessages.ts          pluralised confirmation copy
      followUps.ts               grouping and day-7 boundary
      cn.ts
    styles/
      tokens.css                 brand colours, type, spacing, radii, shadows
      base.css                   Tailwind v4 import, font faces, focus, reduced motion
    components/
      layout/                    AppShell, Sidebar, PageHeader, SkipLink
      ui/                        Button, Input, Select, Textarea, Dialog, ConfirmDialog,
                                 Badge, LatePill, Toast, EmptyState, ErrorPanel,
                                 SearchInput, Pagination, SortButton, Panel, Skeleton
      tables/                    DataTable, StatusFilter
      charts/                    ChartFrame (summary + hidden table), BarChart, LineChart,
                                 Funnel
      timeline/                  Timeline, ActivityDialog, ActivityItem
      forms/                     FormField, FormError
    features/
      dashboard/                 DashboardPage, KpiTile, FollowUpList, RecentActivity
      organizations/             OrganizationsPage, OrganizationDetailPage,
                                 OrganizationFormDialog
      contacts/                  ContactsPage, ContactDetailPage, ContactFormDialog
      deals/                     DealsPage, DealDetailPage, DealFormDialog,
                                 DealTimeline (reuses timeline)
      pipeline/                  PipelinePage, PipelineColumn, DealCard, CardMenu,
                                 usePipelineMove, BoardBanner
    test/setup.ts
    lib/*.test.ts                money, dates, stages, tableState, deleteMessages, followUps
    features/deals/DealFormDialog.test.tsx
    components/tables/DataTable.test.tsx
    components/ui/ConfirmDialog.test.tsx
    components/timeline/Timeline.test.tsx
    features/pipeline/CardMenu.test.tsx

e2e/
  fixtures.ts                    console-error and external-request guards, helpers
  global-setup.ts                seed the test DB before the suite
  dashboard.spec.ts
  organizations.spec.ts
  contacts.spec.ts
  deals.spec.ts
  pipeline.spec.ts
  activities.spec.ts
  keyboard.spec.ts
  reset.spec.ts

docs/STATUS.md                   how to run it, test status, known limits
```

Generated but never committed: `data/accountable.db`, `frontend/dist`, `test-results/`, `playwright-report/`, `.venv/`, caches.

## 2. Order of work

The build moves in vertical slices: each phase leaves something usable in the browser and a green test subset. The cross-cutting rules (deals, timeline, dashboard) sit in services so they are written and tested once, not per screen. End-to-end specs grow with the slices; Phase 7 is the full pass, not the first time Playwright runs.

### Phase 0 — Scaffold and one command

- Root `package.json` with `dev`, `test`, `seed`, `test:backend`, `test:frontend`, `test:e2e`; `frontend` workspace; `concurrently`; `cross-env` for environment variables.
- Root `pyproject.toml`, `uv.lock`, `.python-version`, `.env.example`; install FastAPI, uvicorn, SQLAlchemy, Pydantic, pytest, httpx.
- `backend/app/main.py` with `/api/meta`; `db.py` opening SQLite; `frontend` Vite shell with the `/api` proxy from `ACCOUNTABLE_API_URL`.
- `playwright.config.ts` skeleton with temp DB, ports 8001/5174 and both web servers.

**Gate:** `npm run dev` opens a shell on 5173 and `/api/meta` answers through the proxy. `npm test` runs three empty-but-wired layers. Works from a clean checkout without internet after install.

### Phase 1 — Data foundation and seed

- `schema.py`: five tables, the checks (one activity parent, value/probability/stage/status), indexes, `ON DELETE CASCADE` and `SET NULL`.
- `db.py`: foreign keys on every connection, create missing tables only, seed only when `organizations` was absent before creation. No Alembic; reseeding is the schema-change path.
- `models.py`, `clock.py`, `seed.py`: deterministic `Random(20261118)`, all dates relative to an injectable `now`, the exact counts and distributions in spec 3.9, reset CLI that prints per-table counts.
- Backend fixtures and `test_schema_constraints.py`, `test_seed.py`.

**Gate:** `npm run seed` works from absent, empty, partial and old databases and prints the counts. Seed tests pass twice in a row with the same fixed clock. An existing empty database is not reseeded on startup.

### Phase 2 — List engine and the Organizations slice

- `services/list_query.py` (search, sort, paging, clamping, envelope) and `services/organizations.py` (counts, detail, deletion preview, cascade).
- Organizations router and its tests (`test_crud.py`, `test_lists.py`, `test_deletes.py`).
- Frontend foundation: tokens, local fonts, AppShell/sidebar/skip link, DataTable, Pagination, SearchInput, SortButton, URL table state, Panel, EmptyState, ErrorPanel, toast.
- Organizations table, create/edit dialog, detail page with linked contacts and deals, delete confirmation.
- First Playwright smoke: dashboard route shell and Organizations flow.

**Gate:** add, search, sort, page, edit and delete an organization in Chrome; delete preview names counts; refresh keeps changes; URL holds search/sort/page. Unit and backend tests for this slice pass.

### Phase 3 — Contacts, Deals and the deal rules

- Contacts service/router: status filter, optional organization, detail with deals led, delete preview and unlink, activity creation endpoint stub wired to the activity service.
- Deals service/router: create/patch, `BR2`–`BR8`, stage-change rows, probability defaults, close-date stamping, customer promotion, late flag, expected revenue, cross-organization contact.
- Contacts and deals tables, forms, detail pages; deal form probability-follows-stage and closed-date behaviour; late pill; status badges.
- Backend `test_deal_rules.py`; frontend money/dates/stages/delete-copy tests; contacts and deals Playwright specs.

**Gate:** create a deal from the table with New preselected; create in Won and confirm today's date plus a promoted contact; edit value/probability; delete a contact and see the deal survive unlinked. All rule tests pass.

### Phase 4 — Pipeline board

- `services/pipeline.py` and `services/deals.py` move path: drop index after removal, clamp, renumber source and target in one transaction, `BR3`–`BR6` on move, no stamp on reorder.
- `PATCH /api/deals/{id}/move`, `GET /api/pipeline`; seed positions for closed columns (newest close date first).
- dnd-kit board with column totals, six columns, card overlay and insertion line, optimistic cache update with rollback, card menu with keyboard moves, live-region announcement.
- `test_move.py`, dashboard/pipeline endpoint tests, `pipeline.spec.ts`.

**Gate:** drag within and across columns, including between cards; reload proves stage and order; totals and probability change immediately; a failed move restores the board. Keyboard move works without a pointer and announces the result.

### Phase 5 — Activities, follow-ups and timelines

- Activities service/router: create on exactly one parent, edit, delete, follow-up date and done invariants, `BR9`.
- Timeline merge (`BR10`): contact activities only; deal activities plus stage changes, newest first, stable ties; stage entries read-only.
- Activity dialog on contact and deal pages; timeline component; edit/delete menus; mark done.
- `test_activities_timeline.py`, `activities.spec.ts`, frontend follow-up and timeline tests.

**Gate:** log a call with a follow-up, see it in the correct timeline, edit it, mark it done, delete it. A deal stage change appears in its timeline with no manual entry; creating or editing a record adds nothing.

### Phase 6 — Dashboard

- `services/dashboard.py` and router: four KPIs, exactly 12 calendar months with zeros, cumulative open funnel, latest 8 recent events, overdue and next-7-days follow-ups, server today (`BR8`, `BR9`, `BR17`).
- Signal composition from `docs/mockups/02-signal.html`: Midnight banner, broken-edge revenue panel, bar chart, funnel, follow-ups, recent activity.
- Recharts components with text summary and visually hidden data table; empty states; refetch after every mutation.
- `test_dashboard_pipeline.py` additions, `dashboard.spec.ts`, chart/follow-up unit tests.

**Gate:** dashboard figures match a hand-computed fixture; marking a deal won changes revenue, deals won and recent activity without reload; day 8 follow-up is absent; charts render at 1024 px and have accessible summaries.

### Phase 7 — Full end-to-end, polish and documentation

- Remaining Playwright specs (`keyboard.spec.ts`, `reset.spec.ts`), the console-error and external-request guards on every test.
- Visual pass against the Signal mockup at 1024 and 1280 px; labels, focus rings, contrast, `aria-sort`, dialog focus, reduced motion; formatting sweep (money, dates, relative times, empty copy).
- Loading, empty, no-match and error states on every list and panel; failed mutations keep forms open.
- `npm test` green from a clean checkout; manual end-to-end pass in the latest Chrome; update `docs/STATUS.md`.

**Gate:** every success criterion has a passing automated test and a manual check; no console errors; no request leaves localhost; `npm run seed` restores the sample data.

If time runs short, cut in this order: decorative motion, extra chart tooltips, copy polish. Never cut a rule, a cascade, search/sort/paging, drag persistence, timeline isolation, the accessibility floor, or the tests that prove them.

## 3. Risks

| Risk                                                                                                                                                         | Why it matters                                                                                                       | Mitigation                                                                                                                                                                                        | Caught by                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| **Move semantics are off by one.** Position is a zero-based index _after_ the card is removed; source and target renumber in one transaction (`BR14`, `P2`). | The same card order must survive reload, and every board total depends on it.                                        | One `move_deal` service function used by drag, keyboard and tests. Parametrise every index: top, middle, bottom, same place, same column, clamp beyond length, moving between closed and open.    | `test_move.py` index matrix; `pipeline.spec.ts` reload assertions.                                     |
| **Deal rules drift per entry point.** Create, patch and move all touch stage, probability, close date and promotion (`BR2`–`BR6`).                           | A path that skips a rule silently corrupts history, dates or contact status.                                         | A single `apply_deal_change` function takes old state, submitted fields and the change kind; routers only validate and call it. Table-driven tests run every rule through create, patch and move. | `test_deal_rules.py` per-path cases; Won-from-pipeline e2e.                                            |
| **Optimistic drag leaves the board wrong.** The cache updates before the request settles (spec 3.5).                                                         | A failed move must not keep a fake order or fake totals.                                                             | Snapshot the pipeline and deals caches, roll back on error, toast, then invalidate on settle. Keep the move in one mutation with a stable mutation key.                                           | Vitest rollback test with a rejected mutation; Playwright route interception returning 500.            |
| **Cascade deletes or unlinks are incomplete.** Three delete paths plus external main contacts (`BR11`–`BR13`, `O4`, `C4`, `DL7`).                            | Leftover activities or a dangling `main_contact_id` break counts, timelines and the confirmation promise.            | Foreign keys enforced on every connection; deletes in one transaction; preview counts computed by the same query the delete uses. Assert both the preview and the database after deletion.        | `test_deletes.py`, including an organization whose contact leads a deal elsewhere; e2e confirmations.  |
| **Seed drifts from its own promises.** Counts, every status/stage, late deals, day-7 and day-8 follow-ups, closed-column order, deterministic dates.         | Sample data is how the app is judged; an empty or wrong dashboard on first start fails criterion 1.                  | Seed derives every date from injected `now`; assertions target invariants, not literal dates. Seeded distributions are tested once with a fixed clock and once relative to today.                 | `test_seed.py`; e2e reset and first-load checks.                                                       |
| **Researching "today" differently in each layer.** Late flags, follow-ups and month buckets all use the server date (`BR7`, `BR9`, `BR17`).                  | Browser/server disagreement makes a deal late on one screen and not another; month edges shift wins between buckets. | Server returns `today` in `/api/meta`, `/api/dashboard` and `/api/pipeline`; the client formats with it instead of `new Date()` where the decision matters. One clock module on the backend.      | Fixed-clock backend tests at month start/end and day 7/8; dashboard and pipeline rendering tests.      |
| **End-to-end tests touch the user's data or fight over ports.**                                                                                              | Losing a real database to a test run, or flaky ports, undermines trust in `npm test`.                                | Playwright sets `ACCOUNTABLE_DB_PATH` to a temp file and uses 8001/5174; one worker; servers started by Playwright; no reuse of a dev server; seed runs against the same temp path.               | The reset spec runs the seed command and confirms the dev DB is never opened; a fresh temp DB per run. |
| **Money and expected revenue disagree by a cent.** Floats, rounding per aggregate rather than per deal (`BR8`).                                              | The deal page, funnel, board and dashboard must agree.                                                               | Integer cents end to end; one `round_half_up` and one `expected_revenue` helper; aggregates sum per-deal values. Frontend only formats, never recomputes totals.                                  | Boundary tests ending in `.5`; cross-screen totals asserted against the same fixture.                  |
| **URL table state loops or loses the page.** Search is debounced, filters reset to page 1, deletes clamp the page (`G6`, `BR16`).                            | Back/forward, refresh and delete-then-page are ordinary daily actions.                                               | Pure parse/serialize functions with defaults omitted; invalid values silently fall back; server page written back only when it differs; `replace` navigation for typing.                          | `tableState.test.ts`; DataTable unit tests; organization e2e with search, sort, paging and delete.     |
| **Charts are pretty but inaccessible or blank.** Recharts inside responsive containers, hidden tables, screen summaries (`D9`, `Q2`, `Q3`).                  | A zero-height container ships an empty dashboard; colour-only series fails the quality bar.                          | Fixed panel heights and a measured width; every chart has a text summary and a visually hidden table; series labelled; checked at 1024 and 1280.                                                  | Chart unit tests for summaries; dashboard e2e at both widths.                                          |
| **Scope exceeds one day.** The full spec is large and the temptation is to perfect one screen.                                                               | Criteria beat extra polish, and a missing cascade or persisted order fails more than a plain-looking panel.          | Vertical slices with gates; build all five sections before deep polish; keep the cut list in Phase 7. No new libraries beyond the spec.                                                           | Phase gates; `docs/STATUS.md` notes anything deferred.                                                 |
| **Commands fail on Windows or offline.** One documented command, no internet at runtime (`G2`, `G10`, `Q1`).                                                 | A Mac-only script or CDN font fails a stated constraint.                                                             | `concurrently` and `cross-env`; no shell-specific syntax; `uv run --directory backend`; fonts bundled in `public/fonts`; no outbound calls.                                                       | Fresh-clone run on the primary OS; an e2e guard fails on any non-localhost request.                    |

## 4. Proof

`npm test` runs the three layers in order and fails on the first failure. It uses a temporary SQLite file and ports 8001/5174, so it never reads or writes `data/accountable.db`. Passing tests are necessary but not sufficient: Phase 7 includes the by-eye pass the intent asks for.

### Backend unit tests — pytest

Each test gets a temporary database with the schema and only the rows it needs.

| File                          | Proves                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `test_schema_constraints.py`  | Foreign keys are on per connection; one-activity-parent check; value, probability, stage and status checks; deals survive a contact delete with `main_contact_id = NULL`; activities and stage changes cascade. (`A6`, `3.2`)                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `test_validation.py`          | Required and trimmed names; length limits; website normalisation and rejection; email; value 0 or more; probability 0–100; valid close date; activity description/time; clearing a follow-up date clears done; marking done without a date is 400; unknown records are 404; 422 vs 400 mapping.                                                                                                                                                                                                                                                                                                                                                   |
| `test_crud.py`                | Create, detail, partial patch and 404 for organizations, contacts, deals and activities; default contact status is lead; optional organization and main contact; activity parent cannot change. (`G5`, `C2`, `DL2`, `A6`)                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `test_lists.py`               | Case-insensitive literal search, including `%` and `_`, over joined names; empty query; every whitelisted sort field ascending and descending, nulls last, stage by stage order; 20-row pages, range, last page, out-of-range clamp, empty result; status filter; envelope and returned page. (`G6`, `BR15`, `BR16`)                                                                                                                                                                                                                                                                                                                              |
| `test_deletes.py`             | Organization preview counts and names, cascade through contacts, deals, activities and stage changes, external deals unlinked and counted; contact delete keeps deals; deal delete removes activities and stage changes but counts only activities; cancel-and-preview changes nothing. (`BR11`–`BR13`, `O4`, `C4`, `DL7`)                                                                                                                                                                                                                                                                                                                        |
| `test_deal_rules.py`          | New deal stage, probability and end position; default probability per stage; manual probability kept until stage changes; submitted probability wins; Won/Lost stamping including Won↔Lost; editing a closed deal without a stage change keeps the date; moving out of a closed stage leaves the date; promotion on entering Won, on create in Won and on changing a won deal's main contact; no re-promotion on unrelated edits or reorders; manual demotion allowed; late flag boundaries including today; expected-revenue rounding; cross-organization main contact; no timeline entry on create/edit. (`BR2`–`BR8`, `C5`, `DL4`–`DL8`, `A7`) |
| `test_move.py`                | Move across and within columns; index after removal; top, middle, bottom, same position, clamped; source and target renumber 1..n; probability follows the new stage; stage-change row written once; reorder writes none; reorder in Won/Lost does not restamp; promotion fires on a move into Won; totals update. (`BR3`–`BR6`, `BR14`, `P2`)                                                                                                                                                                                                                                                                                                    |
| `test_activities_timeline.py` | Create on exactly one parent; edit and delete; follow-up done semantics; contact timeline is activities only; deal timeline merges activities and stage changes newest first with id ties; no other record's history; stage entries cannot be patched or deleted; no entry for record create/edit. (`A1`–`A8`, `BR10`)                                                                                                                                                                                                                                                                                                                            |
| `test_dashboard_pipeline.py`  | This-month revenue and count; 12 calendar months oldest first with zeros; wins grouped by close date; open pipeline and cumulative funnel excluding closed stages; per-deal expected revenue summed; latest 8 recent events with ties; overdue and upcoming follow-ups with day 7 included and day 8 excluded; pipeline six columns, card order and board/column totals. (`D2`–`D8`, `BR8`, `BR9`, `P1`, `P3`)                                                                                                                                                                                                                                    |
| `test_seed.py`                | 20 organizations, 50 contacts at every status with 8 unlinked, 40 deals at every stage, 70 activities; 5 late open deals, 4 open deals with no main contact, 3 cross-organization contacts, 2 zero-value open deals; every won deal's contact is a customer; closed-column seeding; follow-up windows; activity times before now; deterministic for a fixed `now`; reset from absent, empty, partial and old databases; startup does not reseed an existing empty database. (`S1`–`S4`, spec 3.9)                                                                                                                                                 |
| `test_meta.py`                | Stage keys, labels, defaults, open flags and order; statuses; activity types; today; page size. (`BR1`, `/api/meta`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |

### Frontend unit tests — Vitest and Testing Library

| File                                     | Proves                                                                                                                                                                                                                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `lib/money.test.ts`                      | Dollars to cents without float drift; `$` and thousands separators; cents only when non-zero; compact `$40K`; expected revenue rounds half up at the boundary.                                                                                                           |
| `lib/dates.test.ts`                      | `15 Jan` in the current year and `15 Jan 2027` otherwise; long detail date; relative times inside and outside seven days; due labels Today, Tomorrow, weekday, date; overdue wording; "3 days late"; month labels.                                                       |
| `lib/stages.test.ts`                     | Stage order, defaults, open flags; stage change drives the default probability; manual probability is preserved until the stage changes.                                                                                                                                 |
| `lib/tableState.test.ts`                 | Parse defaults and invalid values; serialize omits defaults; search and status filter reset page to 1; server page clamp; round trip through a URL. (`G6`)                                                                                                               |
| `lib/deleteMessages.test.ts`             | Singular and plural counts; first sentence alone when nothing else; one, two and three named unlinked deals; "and N more"; activity-only confirmation. (`G7`)                                                                                                            |
| `lib/followUps.test.ts`                  | Overdue versus upcoming grouping; day 7 included; day 8 excluded; empty state. (`BR9`)                                                                                                                                                                                   |
| `features/deals/DealFormDialog.test.tsx` | New preselected from the table; column stage preselected from the board; probability follows a stage change; manual probability kept; closed stage disables the date with its helper; field errors render under fields; submit disabled in flight. (`DL2`, `DL4`, `DL5`) |
| `components/tables/DataTable.test.tsx`   | Active sort header sets `aria-sort` and toggles direction; pagination range text and disabled ends; rows stay visible while fetching; empty versus no-match copy; status filter. (`G6`, `Q2`)                                                                            |
| `components/ui/ConfirmDialog.test.tsx`   | Preview loads before confirm enables; body matches counts; failure keeps the dialog and shows an error; confirm calls delete once. (`G7`, `G8`)                                                                                                                          |
| `components/timeline/Timeline.test.tsx`  | Newest first and day groups; activity menu has Edit and Delete; stage entry has no menu. (`A4`, `A5`, `A8`)                                                                                                                                                              |
| `features/pipeline/CardMenu.test.tsx`    | Move up, move down and move to stage call the move endpoint; live region announces the result; failed move restores the previous board. (`P6`, spec 3.5)                                                                                                                 |

### End-to-end tests — Playwright with installed Chrome

One worker, a temp database, servers started by Playwright. Every spec installs a console-error listener and a request guard that fails on any non-localhost request.

| Spec                    | Journey                                                                                                                                                                                                                                                                                                        |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dashboard.spec.ts`     | Land on `/`; four KPIs, bar chart, line chart and funnel render with sample data; follow-ups appear; empty and error panels are sane; no console errors; no external requests. (`G1`, `D1`–`D9`, `Q4`)                                                                                                         |
| `organizations.spec.ts` | Create, search, sort, page, edit and delete; confirmation shows contact, deal and activity counts plus external unlinked deals; refresh preserves each change; the reset data is present. (`O1`–`O4`, criterion 2)                                                                                             |
| `contacts.spec.ts`      | Create without an organization; filter by status; edit; search; delete leaves the deal in place with no main contact; the contact timeline shows only its own activities. (`C1`–`C4`, criterion 3)                                                                                                             |
| `deals.spec.ts`         | Create from the table opens on New; edit value, probability and date; late badge shows on the row and detail page; delete counts activities; create in Won stamps today and promotes the contact; moving it again keeps the customer. (`DL1`–`DL8`, criterion 9)                                               |
| `pipeline.spec.ts`      | Drag within and across columns, including between cards; reload proves order and stage; totals and probability change as the card moves; add a deal into a column; late card stands out; keyboard move through the card menu announces and persists; a forced 500 restores the board. (`P1`–`P6`, criterion 4) |
| `activities.spec.ts`    | Log a call with a follow-up; it appears on the dashboard; mark it done and it disappears; it appears in the contact and deal timelines; a stage change sits in the deal timeline by time; edit and delete an activity. (`A1`–`A5`, criteria 5–6)                                                               |
| `keyboard.spec.ts`      | Tab to the nav and through a table; open a dialog, submit, close with Esc; focus is always visible; skip link works; sortable headers and row action buttons have accessible names. (`Q2`, criterion 7)                                                                                                        |
| `reset.spec.ts`         | Mutate the test data, run the seed command, reload and confirm sample counts return; the app still starts with no internet. (`G4`, `S4`, criterion 2)                                                                                                                                                          |

### Traceability and the done gate

| Intent criterion                                                   | Proved by                                                                                                                         |
| ------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| 1. One command, dashboard, sample data                             | Phase 0 gate; `dashboard.spec.ts`; `test_seed.py`; `reset.spec.ts`                                                                |
| 2. CRUD, search, sort, paging, deletes, reset                      | `test_crud.py`, `test_lists.py`, `test_deletes.py`; `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts`, `reset.spec.ts` |
| 3. Status filter, optional links, linked records                   | `test_lists.py`, `test_crud.py`; `contacts.spec.ts`, `organizations.spec.ts`                                                      |
| 4. Drag changes stage and probability, order persists, live totals | `test_move.py`, `test_dashboard_pipeline.py`; `pipeline.spec.ts`                                                                  |
| 5. Timelines and dashboard follow-ups                              | `test_activities_timeline.py`, `test_dashboard_pipeline.py`; `activities.spec.ts`                                                 |
| 6. Dashboard matches data                                          | `test_dashboard_pipeline.py`; `dashboard.spec.ts`, `deals.spec.ts`                                                                |
| 7. Brand, Chrome, keyboard, labels, contrast, charts               | Frontend component tests; `keyboard.spec.ts`; Phase 7 by-eye pass at 1024/1280                                                    |
| 8. Used end to end, console clean                                  | All specs, including the console guard; Phase 7 manual pass                                                                       |
| 9. Won stamps date and promotes                                    | `test_deal_rules.py`, `test_move.py`; `deals.spec.ts`                                                                             |

Done means: `npm test` is green from a clean checkout; `npm run dev` lands on a live dashboard; every section and action in the intent has been used by hand in Chrome with no console errors; a refresh and a restart keep every change; `npm run seed` brings the sample data back; and `docs/STATUS.md` says how to run it.
