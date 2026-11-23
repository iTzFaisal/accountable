# Accountable: product spec

This is the description of the product as it stands today: what it is, how it behaves, its data rules, its API, its screens and the bar it is held to. It is the authority for what Accountable does. Code that does something this document doesn't describe is a gap, and `docs/REVIEW.md` says to flag it.

Each change lives on its own branch, with a folder in `docs/changes/` named after the branch. That folder holds the change's `intent.md`, the case for the change, and its `plan.md`, the order of work. On its branch, a change updates this spec so it describes the product as it will be once the change merges. The intent and plan record one change; this spec describes the product.

Requirement IDs (`G`, `D`, `O`, `C`, `DL`, `P`, `A`, `S`, `Q`) let a change's plan and the tests point at a line instead of a paragraph.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. This first version, the MVP, is a complete sales CRM for one person, running on their own computer. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

One salesperson uses it every day, on their own computer. The rest of the sales team joins later. It is built on the stack in `docs/TECH_STACK.md`, runs locally with one documented command, and works on Mac, Linux and Windows.

## Decisions

These were confirmed with the product owner on 18 November 2026 and pin down choices the requirements leave open. They are part of the product.

1. **Funnel.** The open pipeline only, cumulative by stage position: an open deal counts in New and in every stage up to where it sits. Won and Lost are excluded. There is no historical period.
2. **Close date on closed stages.** Entering Won or Lost stamps the close date to today every time, including a correction between Won and Lost. A reorder within a closed column does not stamp it.
3. **Customer status.** Manual edits may move a customer back to lead or qualified. Automatic promotion only raises a contact to customer and never demotes.
4. **Dashboard period and today.** Calendar months, the last 12 including the current one. "Today" is the server's local date. Follow-ups are overdue before today and upcoming from today through day 7.
5. **Fonts.** Instrument Sans, Instrument Serif and JetBrains Mono are bundled as local woff2 files. There is no CDN, so the app works offline.
6. **Organization deletion and external deals.** Deals in other organizations whose main contact belongs to the deleted organization survive with no main contact. The confirmation gives the count and names up to three.
7. **Closed columns.** Won and Lost show every closed deal, seeded newest close date first, then ordered by position like every other column.
8. **Required fields.** Organization name; contact name; deal name, organization, stage, value and close date; activity type, description and time. Everything else is optional, and probability defaults from the stage.
9. **Adding from the deals table.** The form opens with New preselected, and the user may choose another stage before saving.

## 1. What the product does

### 1.1 Jobs it does

- See the state of sales in one screen: won revenue, open pipeline, expected revenue, the stage funnel, recent activity and what needs following up.
- Keep a clean record of the companies, people and deals the business has.
- Move a deal through the pipeline in one gesture and see the numbers respond.
- Remember what happened with a contact or deal, and what to do next.
- Correct mistakes, including deleting records and everything attached to them, without leaving orphans.

### 1.2 In the product

Five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. Four record types: organizations, contacts, deals and activities. Activities and follow-ups, timelines, sample data, reset, a one-command local start, a brand-led UI in light and dark modes with a theme toggle, and tests.

The app has light and dark modes, designed for a laptop or desktop screen in the latest Chrome. Keyboard reachability, labelled controls and readable contrast in both modes are part of the bar; a formal accessibility audit is not. The technology is the one in `docs/TECH_STACK.md`.

### 1.3 Not in the product

Sign-in and user accounts; more than one user; a shared server; an audit trail of who did what; a phone layout; AI; email, calendar or phone integrations; currencies other than USD; reports beyond the dashboard; tags or custom fields; editable pipeline stages; import or export; a global search across sections. Later changes may add some of these, each with its own folder under `docs/changes/`.

## 2. Requirements

### G. Whole app

- **G1** A persistent left navigation has exactly five sections: Dashboard, Organizations, Contacts, Deals, Pipeline. The app opens on Dashboard.
- **G2** `npm run dev` starts the backend and frontend together on Mac, Linux and Windows. After setup, using the app needs no internet connection.
- **G3** Data lives in a local SQLite file. Every successful change survives a browser refresh and an app restart. There is no in-memory demo mode.
- **G4** `npm run seed` restores the sample data described in S1–S4.
- **G5** Organizations, contacts and deals each have a section table, a create form, a detail page, an edit form and a delete confirmation. Activities have create-on-parent, edit and delete.
- **G6** Every section table has a search box, sortable column headings, 20 rows a page, and Previous/Next controls with the range shown. Search and sort cover every record, not the visible page. List state lives in the URL. The linked lists on detail pages show all their rows and are not section tables.
- **G7** Delete asks once, names the records that go with it and any deals left without a main contact, then deletes. Cancel changes nothing.
- **G8** A failed request shows a clear message and leaves no partial change. A failed mutation keeps the form open with its values.
- **G9** The target is the latest Chrome on a laptop or desktop, at 1024 px wide or more. Light and dark modes are supported.
- **G10** No sign-in, no accounts, no outbound API calls. Website links only open when clicked.
- **G11** A theme toggle sits at the top right of every page header and switches the whole app between light and dark mode: every section, dialog, menu, message and chart, and the not-found page.
- **G12** Light mode is the default. The chosen mode is kept in the browser, survives a reload and an app restart, and is applied before the first paint, so no screen flashes the other mode. Another browser starts in light mode. The device's own setting is not followed.

### D. Dashboard

- **D1** Dashboard is the landing page and is alive on first start with sample data.
- **D2** Four figures: revenue won this month, deals won this month, value of open deals, and expected revenue of open deals. Money always shows its currency.
- **D3** A bar chart shows deals won per month for the last 12 months.
- **D4** A line chart shows revenue won per month for the last 12 months.
- **D5** A funnel visual shows the open pipeline by stage: value and deal count at or past each open stage.
- **D6** Recent activity lists the latest 8 events across all records, including automatic stage changes, each linking to its record.
- **D7** Follow-ups lists incomplete activities due today or in the next seven days, with overdue ones above them. Each can be marked done from the dashboard.
- **D8** Every figure matches the database and updates after a change without a manual reload.
- **D9** Each chart has an accessible text summary and a visually hidden table of its values.

### O. Organizations

- **O1** The table lists name, industry, website, contact count and deal count, with search, sort, add, edit and delete.
- **O2** Name is required. Website, industry and notes are optional.
- **O3** The detail page shows the organization's fields and notes, its contacts and its deals, with links to each and add buttons that preselect the organization.
- **O4** Deleting an organization deletes its contacts, its deals and the activities and stage changes of those deals and contacts, and unlinks its contacts from any deal elsewhere. The confirmation gives the counts and names the deals left without a main contact.

### C. Contacts

- **C1** The table lists name, organization, job title, email, phone and status, with search, sort, add, edit and delete, and a status filter: All, Lead, Qualified, Customer.
- **C2** A contact can be saved with no organization. New contacts default to Lead.
- **C3** The detail page shows the contact's fields, their organization, the deals they lead, and their timeline, with a way to log an activity.
- **C4** Deleting a contact deletes their activities and leaves their deals in place with no main contact. The confirmation gives the count of activities and names the affected deals.
- **C5** Winning a deal turns its main contact into a customer if they are not one already. Nothing turns them back automatically.
- **C6** There is no separate leads list. A lead is a contact with the lead status.

### DL. Deals

- **DL1** The table lists name, organization, stage, value, probability, close date and main contact, with search, sort, add, edit and delete. Late deals stand out in the close-date cell.
- **DL2** A deal needs a name, an organization, a stage, a value of 0 or more and a close date. The main contact is optional. A deal added from the deals table opens with New preselected; the user can choose another stage before saving.
- **DL3** The detail page shows the deal's fields, organization, main contact, expected revenue and timeline, with a way to log an activity.
- **DL4** Each stage has a usual probability. Moving or saving a deal into another stage sets that stage's probability, and a probability set by hand is kept until the stage changes.
- **DL5** Marking a deal Won or Lost sets its close date to today. The date stays editable, and moving the deal back to an open stage leaves it for the user to change.
- **DL6** A deal's main contact can belong to a different organization. The deal still counts for its own organization.
- **DL7** Deleting a deal deletes its activities and stage history. The confirmation gives the activity count.
- **DL8** A deal is late when it is still open and its close date is before today. It is marked as late in the table, on its pipeline card and on its detail page.

### P. Pipeline

- **P1** Six columns in stage order: New, Qualified, Proposal, Negotiation, Won, Lost. Each column lists its deals as cards.
- **P2** Dragging a card to another column changes its stage. Dragging within a column changes its place. A card can be dropped anywhere, including between cards, and stays where it was dropped after a refresh.
- **P3** The board shows the total value, expected revenue and count of open deals; each open column shows its own value, expected revenue and count. Figures change as soon as a card moves.
- **P4** A deal can be added straight into a column and starts at that stage.
- **P5** Late cards stand out.
- **P6** Every move and reorder is possible from the keyboard without dragging.

### A. Activities, follow-ups and timelines

- **A1** A note, call or email can be logged on exactly one contact or one deal, with a description, when it happened, and an optional follow-up date.
- **A2** An incomplete follow-up that is overdue or due within seven days shows on the dashboard as a task until it is marked done.
- **A3** Activities can be edited and deleted. A follow-up can be marked done from the dashboard or the edit dialog, and clearing its date clears done.
- **A4** A contact's timeline shows the activities logged on that contact. A deal's timeline shows its activities and its stage changes. A timeline never shows another record's history.
- **A5** Timelines are newest first. A stage change adds an automatic entry such as "Moved from Proposal to Negotiation".
- **A6** An activity belongs to exactly one contact or one deal, never both and never neither.
- **A7** Creating or editing a record adds no timeline entry of its own, apart from the automatic stage-change entry when a deal's stage changes.
- **A8** Stage-change entries are history, not activities: they cannot be edited or deleted by hand.

### S. Sample data and reset

- **S1** The sample data has about 20 organizations across several industries, 50 contacts at every status with some unlinked, and 40 deals at every stage, including won and lost deals across the past 12 months, open deals across the next 6 months, late deals and deals with no main contact. Activities include overdue follow-ups, follow-ups in the next week and later ones.
- **S2** Every sample date is relative to the day the data is created, so the app looks current whenever it is seeded.
- **S3** A brand-new database is created and filled with the sample data on first start. An existing database is never re-seeded on start, so deleted records stay deleted.
- **S4** The reset command works from a clean checkout and from a database in any state.

### Q. Quality

- **Q1** Every screen follows the brand in section 3.7 in both modes and looks sharp, modern and professional. The dashboard is the visual centrepiece.
- **Q2** Every control is reachable and usable by keyboard, every input has a visible label, focus is always visible, and text meets WCAG AA contrast in both modes: 4.5:1 for body and small text, 3:1 for large text. The banner's 60% and 65% Sea Mist labels and the Cerulean funnel value are the two documented light-mode exceptions in 3.7. Focus rings meet 3:1 in both modes. In dark mode, the borders that define an input or button and every chart mark meet 3:1; in light mode the brand's chart colours stay as they are, so every series is labelled and every chart has a text summary. Status and stage are never conveyed by colour alone.
- **Q3** The dashboard has a line chart, a bar chart and a pipeline visual that render at laptop widths in both modes.
- **Q4** No errors appear in the browser console during normal use in either mode.
- **Q5** Before a change is done, the app is used end to end in Chrome, every section and action, in both modes, by eye.
- **Q6** `npm test` runs backend unit tests, frontend unit tests and Playwright end-to-end tests, and fails if any fail or if unit-test coverage is below 80%. Tests use their own database.
- **Q7** `npm run check` runs every quality gate and fails if any fails: Prettier and ESLint with the recommended TypeScript, React Hooks and accessibility rules, ruff format and ruff check, `tsc`, `ty`, gitleaks, and `npm test`. ESLint and ruff reject any function with a cyclomatic complexity above 15. `npm run check:quick` omits the end-to-end tests, and `npm run format` fixes formatting.
- **Q8** Hooks catch problems before they leave the machine. A lefthook `pre-commit` hook formats the staged files and re-stages them, then runs frontend and backend lint, frontend and backend types, and gitleaks on the staged change; it does not run the tests. A coding-agent plugin runs `npm run check:quick` when a turn finishes and sends a failure back once, then lets the agent stop. Another plugin blocks edits to `.env` and its variants, except `.env.example` and `.env.sample`.
- **Q9** Two project subagents support a change without changing anything themselves. `reviewer` reviews the current branch against `docs/REVIEW.md` and reports Important findings and at most five nits, using only read-only commands. `ui-check` opens every page and the key dialogs in the running app in Chrome through the Playwright CLI, in light and dark at laptop widths, compares them with the brand skill and section 3.7, and saves its screenshots in `.playwright-cli/`, which is git-ignored. Neither edits code, and the reviewer never formats, tests or commits.

## 3. Design

### 3.1 Architecture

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

**Theme.** Every colour is a CSS custom property with a light and a dark value, and dark mode gives the same names their dark values on the root element. Components use the tokens only, with no literal colours and no per-component dark overrides; charts read the same tokens. The theme adds no API call and no database column.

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

### 3.2 Data model

```text
organizations 1 ──< contacts
organizations 1 ──< deals
contacts      1 ──< activities          (or deals, never both)
deals         1 ──< activities
deals         1 ──< stage_changes
contacts      1 ──< deals               (main_contact_id, optional, SET NULL)
```

| Table | Column | Type | Rules |
|---|---|---|---|
| organizations | id | INTEGER | Primary key |
| | name | TEXT | Required, trimmed, 1–120 characters |
| | website | TEXT | Optional, 200 max, stored with `https://` when no scheme is given |
| | industry | TEXT | Optional, 80 max |
| | notes | TEXT | Optional, 2000 max, shown with line breaks preserved |
| | created_at, updated_at | TEXT | Local ISO datetime, seconds |
| contacts | id | INTEGER | Primary key |
| | name | TEXT | Required, 1–120 |
| | email | TEXT | Optional, valid address, 254 max |
| | phone | TEXT | Optional, 40 max |
| | job_title | TEXT | Optional, 120 max |
| | organization_id | INTEGER | Optional, FK organizations, `ON DELETE CASCADE` |
| | status | TEXT | `lead`, `qualified` or `customer`, default `lead` |
| | created_at, updated_at | TEXT | Local ISO datetime |
| deals | id | INTEGER | Primary key |
| | name | TEXT | Required, 1–120 |
| | organization_id | INTEGER | Required, FK organizations, `ON DELETE CASCADE` |
| | main_contact_id | INTEGER | Optional, FK contacts, `ON DELETE SET NULL` |
| | stage | TEXT | `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost` |
| | value_cents | INTEGER | Required, 0 or more, stored in cents |
| | probability | INTEGER | Required, 0–100 |
| | close_date | TEXT | Required, `YYYY-MM-DD` |
| | position | INTEGER | Required, 1-based within the stage |
| | created_at, updated_at | TEXT | Local ISO datetime |
| activities | id | INTEGER | Primary key |
| | type | TEXT | `note`, `call` or `email` |
| | description | TEXT | Required, 1–2000 |
| | occurred_at | TEXT | Required, local ISO datetime |
| | follow_up_date | TEXT | Optional, `YYYY-MM-DD` |
| | follow_up_done | INTEGER | 0 or 1, default 0; forced to 0 when there is no follow-up date |
| | contact_id | INTEGER | Optional, FK contacts, `ON DELETE CASCADE` |
| | deal_id | INTEGER | Optional, FK deals, `ON DELETE CASCADE` |
| | created_at, updated_at | TEXT | Local ISO datetime |
| stage_changes | id | INTEGER | Primary key |
| | deal_id | INTEGER | Required, FK deals, `ON DELETE CASCADE` |
| | from_stage | TEXT | Required, stage key |
| | to_stage | TEXT | Required, stage key, different from `from_stage` |
| | changed_at | TEXT | Required, local ISO datetime |

Constraints and indexes:

- `activities`: `CHECK ((contact_id IS NULL) != (deal_id IS NULL))`, so exactly one parent.
- `deals`: `CHECK (value_cents >= 0)`, `CHECK (probability BETWEEN 0 AND 100)`, stage check.
- `contacts`: status check.
- Indexes on `contacts.organization_id`, `contacts.status`, `deals.organization_id`, `deals.main_contact_id`, `deals.stage`, `deals.close_date`, `deals(stage, position)`, `activities.contact_id`, `activities.deal_id`, `activities.follow_up_date`, `stage_changes.deal_id`.

Money is an integer number of cents everywhere; the API and database never use floats. Dates are `YYYY-MM-DD`. Datetimes are local time without an offset because the server and browser are the same machine; this avoids timezone drift in a local app. `follow_up_done` is stored as 0 or 1 and exposed by the API as a boolean.

### 3.3 Business rules

| Rule | Behaviour |
|---|---|
| **BR1 Stages** | In order: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. First four are open; Won and Lost are closed. |
| **BR2 New deal** | Stage comes from the form, or from the pipeline column. Probability is the submitted value, or the stage default. Position is the end of that stage. Close date is the submitted date for an open stage, and today for a deal created directly in Won or Lost. Creating a record adds no timeline entry. |
| **BR3 Stage change** | Any save or move where the stage differs writes a `stage_changes` row with the old and new stage and the current local time. A reorder within the same stage writes nothing. |
| **BR4 Probability** | When the stage changes and no probability is submitted, use the new stage's default. When both stage and probability are submitted, use the submitted probability. When the stage does not change, keep or set the submitted probability. A reorder does not change probability. |
| **BR5 Close date** | On a change into Won or Lost from another stage, including between Won and Lost, set the close date to today, whatever the form or drag sent. A change out of a closed stage leaves the date alone. Editing a closed deal without changing its stage can change the date. A reorder within Won or Lost does not stamp it again. |
| **BR6 Promotion** | A contact becomes a customer when a deal they lead first enters Won, when a deal is created in Won with them as main contact, or when an already-won deal's main contact is changed to them. Changing other fields of a won deal, or reordering it, does not re-promote a contact who was manually moved back to lead. Promotion never demotes, but a manual status edit may set a customer back to lead or qualified. The deal change, its stage change and the promotion commit in one transaction. |
| **BR7 Late** | A deal is late when its stage is open and `close_date` is before the server's today. A close date of today is not late. |
| **BR8 Expected revenue** | Per deal: `round_half_up(value_cents * probability / 100)`. Every aggregate sums these per-deal amounts, so the deal page, board, funnel and dashboard agree to the cent. |
| **BR9 Follow-ups** | An activity is a task when `follow_up_date` is set and `follow_up_done` is 0. It is overdue before today, upcoming from today through today + 7, and not shown on the dashboard later than that. Sorting is earliest date first within each group. |
| **BR10 Timelines** | Contact timeline: activities where `contact_id` matches. Deal timeline: activities where `deal_id` matches plus stage changes, merged and sorted newest first. Ties sort by id, newest first. Stage changes are read-only. |
| **BR11 Delete organization** | Delete its deals and their activities and stage changes; delete its contacts and their activities; deals elsewhere that those contacts led keep their row and get `main_contact_id = NULL`; delete the organization. Counts in the confirmation exclude stage changes. |
| **BR12 Delete contact** | Delete their activities; set `main_contact_id = NULL` on every deal that led with them; delete the contact. The deals stay. |
| **BR13 Delete deal** | Delete its activities and stage changes, then the deal. |
| **BR14 Position** | Positions are 1..n within a stage in display order. A drop is an index in the target column after the card is removed from its old place. The service inserts the card, renumbers the target column and renumbers the source column when it differs, in one transaction. New and stage-edited cards go to the end of the target column. Deleting a card renumbers its column. |
| **BR15 Search** | Case-insensitive literal substring, trimmed. `%` and `_` are ordinary characters. Empty search returns all. Search and sort run in SQL over every row, not the current page. |
| **BR16 Paging** | Fixed 20 rows. `pages = max(1, ceil(total / 20))`. A page beyond the end is clamped to the last page, and the response says which page was returned. Empty results are page 1 of 1. |
| **BR17 Today** | The server's local date. It is returned in `/api/meta`, `/api/dashboard` and `/api/pipeline` so the frontend labels late and follow-up dates consistently. |

Stage presentation:

| Stage | Key | Default probability | Open | Badge |
|---|---|---|---|---|
| New | `new` | 10 | yes | Cerulean tint, dark cerulean text |
| Qualified | `qualified` | 25 | yes | Sea Green tint, dark green text |
| Proposal | `proposal` | 50 | yes | Marigold tint, dark amber text |
| Negotiation | `negotiation` | 75 | yes | Coral tint, dark coral text |
| Won | `won` | 100 | no | Sea Green solid, `on-brand` text |
| Lost | `lost` | 0 | no | Raspberry tint, dark raspberry text |

Contact status badges use the same treatment: Lead in a Cerulean tint with dark cerulean text, Qualified in a Marigold tint with dark amber text, and Customer in a Sea Green tint with dark green text. A late deal uses a Raspberry tint pill with dark raspberry text, such as "3 days late".

In dark mode the tinted badges mix the stage colour over the surface behind them at the same strength and switch their text to the light small-text variant: Cerulean `#4CB3D6`, Sea Green `#51E2BC`, Marigold `#FFD47D`, Coral `#FFA98F`, Raspberry `#F591A9`. Won keeps its Sea Green fill and `on-brand` text. Contact status badges follow the same rule, and the late pill uses `late-tint` with `alert-text`.

### 3.4 API

All routes are under `/api`, use JSON, and have no auth. Dates are `YYYY-MM-DD`; datetimes are local ISO without offset. Money is integer cents. A missing record returns `404` with `{"detail": "Deal not found"}`. Field validation returns `422`; a broken domain rule returns `400`. A create returns `201` with the new record; a patch returns `200` with the updated record; a delete returns `204` with no body. The theme is a browser preference and adds no route, no field and no column.

List responses share one envelope:

```json
{
  "items": [],
  "page": 1,
  "page_size": 20,
  "total": 0,
  "pages": 1
}
```

#### Meta and dashboard

| Method | Path | Returns |
|---|---|---|
| GET | `/api/meta` | Stages with labels and defaults, contact statuses, activity types, today, page size |
| GET | `/api/dashboard` | Figures, 12 months, funnel, follow-ups, recent activity |

```json
{
  "today": "2026-11-18",
  "stages": [
    {"key": "new", "label": "New", "probability": 10, "is_open": true, "order": 1}
  ],
  "contact_statuses": ["lead", "qualified", "customer"],
  "activity_types": ["note", "call", "email"],
  "page_size": 20
}
```

The dashboard response:

```json
{
  "today": "2026-11-18",
  "kpis": {
    "revenue_won_this_month_cents": 8400000,
    "deals_won_this_month": 2,
    "open_pipeline_cents": 65600000,
    "expected_revenue_cents": 22200000
  },
  "months": [
    {"month": "2026-10", "label": "Oct", "deals_won": 1, "revenue_cents": 4200000}
  ],
  "funnel": [
    {"stage": "new", "label": "New", "deal_count": 19, "value_cents": 65600000}
  ],
  "follow_ups": {
    "overdue": [
      {
        "id": 31,
        "type": "call",
        "description": "Call about the renewal",
        "due_date": "2026-11-15",
        "subject": {"type": "contact", "id": 8, "name": "Priya Shah"}
      }
    ],
    "upcoming": []
  },
  "recent": [
    {
      "kind": "stage_change",
      "id": 9,
      "from_stage": "proposal",
      "to_stage": "negotiation",
      "title": "Moved from Proposal to Negotiation",
      "changed_at": "2026-11-18T14:05:00",
      "subject": {"type": "deal", "id": 12, "name": "Website redesign"}
    }
  ]
}
```

`months` always has exactly 12 entries, oldest first, with zeros where nothing was won. Won deals are grouped by close date, and the KPI figures use the current calendar month. `funnel` has the four open stages in order and counts open deals at or past each stage. `recent` has at most 8 items, newest first, with ties broken by id. Activity items in `recent` use `kind: "activity"` with `type`, `description`, `occurred_at` and the same `subject`.

#### Organizations

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/organizations` | List with `q`, `sort`, `dir`, `page` |
| POST | `/api/organizations` | Create |
| GET | `/api/organizations/{id}` | Detail with contacts and deals |
| PATCH | `/api/organizations/{id}` | Partial update |
| GET | `/api/organizations/{id}/deletion` | Cascade preview |
| DELETE | `/api/organizations/{id}` | Delete, returns 204 |

Sort fields: `name`, `industry`, `website`, `contact_count`, `deal_count`, `created_at`. Search fields: name, industry, website. Contact and deal counts are computed for every list row.

```json
{
  "name": "Northwind Logistics",
  "website": "https://northwind.example",
  "industry": "Logistics",
  "notes": "Renewal in Q1."
}
```

The detail response adds `contacts` (id, name, job title, email, status) sorted by name, and `deals` (id, name, stage, stage label, value, close date, main contact, late flag) sorted by close date, newest first.

Deletion preview for an organization returns `unlinked_deals` for deals outside the organization whose main contact is one of its contacts:

```json
{
  "organization": {"id": 3, "name": "Northwind Logistics"},
  "contacts": 3,
  "deals": 4,
  "activities": 9,
  "unlinked_deals": [
    {"id": 17, "name": "Fleet upgrade"},
    {"id": 22, "name": "Route planning"}
  ]
}
```

#### Contacts

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/contacts` | List with `q`, `status`, `sort`, `dir`, `page` |
| POST | `/api/contacts` | Create |
| GET | `/api/contacts/{id}` | Detail with organization, deals led and timeline |
| PATCH | `/api/contacts/{id}` | Partial update |
| GET | `/api/contacts/{id}/deletion` | Cascade preview |
| DELETE | `/api/contacts/{id}` | Delete, returns 204 |
| POST | `/api/contacts/{id}/activities` | Log an activity |

Sort fields: `name`, `organization_name`, `job_title`, `email`, `phone`, `status`, `created_at`. Search fields: contact name, email, phone, job title, organization name. The status filter accepts `lead`, `qualified` or `customer`; omitted means all.

```json
{
  "name": "Priya Shah",
  "email": "priya.shah@northwind.example",
  "phone": "+1 415 555 0142",
  "job_title": "Operations Director",
  "organization_id": 3,
  "status": "qualified"
}
```

Deletion preview returns `{"contact": {...}, "activities": 5, "unlinked_deals": [...]}`. `unlinked_deals` are deals whose main contact is this contact, in the same shape as an organization's list.

#### Deals

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/deals` | List with `q`, `sort`, `dir`, `page` |
| POST | `/api/deals` | Create |
| GET | `/api/deals/{id}` | Detail with timeline |
| PATCH | `/api/deals/{id}` | Partial update, including stage |
| PATCH | `/api/deals/{id}/move` | Board drop: stage and position |
| GET | `/api/deals/{id}/deletion` | Cascade preview |
| DELETE | `/api/deals/{id}` | Delete, returns 204 |
| POST | `/api/deals/{id}/activities` | Log an activity |

Sort fields: `name`, `organization_name`, `stage` (by stage order), `value_cents`, `probability`, `close_date`, `main_contact_name`, `created_at`. Search fields: deal name, organization name, main contact name. Default order is name ascending, then id.

```json
{
  "name": "Website redesign",
  "organization_id": 3,
  "main_contact_id": 8,
  "stage": "proposal",
  "value_cents": 2400000,
  "probability": 50,
  "close_date": "2027-01-15"
}
```

`probability` is optional on create and patch; `BR4` decides it. The deal response:

```json
{
  "id": 12,
  "name": "Website redesign",
  "organization": {"id": 3, "name": "Northwind Logistics"},
  "main_contact": {"id": 8, "name": "Priya Shah"},
  "stage": "proposal",
  "stage_label": "Proposal",
  "value_cents": 2400000,
  "probability": 50,
  "expected_revenue_cents": 1200000,
  "close_date": "2027-01-15",
  "position": 2,
  "is_late": false,
  "created_at": "2026-10-02T10:15:00",
  "updated_at": "2026-11-12T16:40:00"
}
```

Create, patch and move responses also carry `promoted_contact`, which is `{"id": 8, "name": "Priya Shah"}` only when this request promoted someone, otherwise `null`.

Move payload. `position` is the zero-based index in the target column after the card is removed from its old place; the service clamps it to the column length.

```json
{"stage": "qualified", "position": 1}
```

Deletion preview returns the deal and `activities` count. Stage changes are deleted with the deal and are not counted in the confirmation.

#### Pipeline

| Method | Path | Returns |
|---|---|---|
| GET | `/api/pipeline` | All six columns, their cards and the board totals |

```json
{
  "today": "2026-11-18",
  "totals": {
    "open_value_cents": 65600000,
    "open_expected_cents": 22200000,
    "open_deals": 19
  },
  "columns": [
    {
      "stage": "new",
      "label": "New",
      "is_open": true,
      "deal_count": 6,
      "value_cents": 24000000,
      "expected_cents": 2400000,
      "deals": []
    }
  ]
}
```

Cards are the deal response shape, ordered by position in every column. The seed gives Won and Lost cards positions that put the newest close dates first; after that, a card stays where it is dropped like any other.

#### Activities

| Method | Path | Purpose |
|---|---|---|
| PATCH | `/api/activities/{id}` | Edit type, description, time, follow-up or done |
| DELETE | `/api/activities/{id}` | Delete, returns 204 |

```json
{
  "type": "call",
  "description": "Walked through the revised quote.",
  "occurred_at": "2026-11-18T10:30:00",
  "follow_up_date": "2026-11-21",
  "follow_up_done": false
}
```

The parent cannot be changed. Setting `follow_up_date` to null forces `follow_up_done` to false. Marking a follow-up done on an activity with no follow-up date returns 400.

#### Timeline items

Contact and deal detail responses include `timeline`, newest first. An activity item:

```json
{
  "kind": "activity",
  "id": 31,
  "type": "call",
  "description": "Walked through the revised quote.",
  "occurred_at": "2026-11-18T10:30:00",
  "follow_up_date": "2026-11-21",
  "follow_up_done": false
}
```

A stage-change item:

```json
{
  "kind": "stage_change",
  "id": 9,
  "from_stage": "proposal",
  "to_stage": "negotiation",
  "title": "Moved from Proposal to Negotiation",
  "changed_at": "2026-11-18T14:05:00"
}
```

A contact timeline has activity items only. A deal timeline has both, merged by time.

#### Validation summary

| Field | Rule | Message |
|---|---|---|
| name | Required after trimming, 1–120 | "Enter a name." |
| website | Optional; bare domain gets `https://`; must parse as http(s) URL | "Enter a valid website address." |
| email | Optional; valid address | "Enter a valid email address." |
| deal organization | Required and must exist | "Choose an organization." |
| deal value | Integer cents, 0 or more | "Enter a value of 0 or more." |
| probability | Integer 0–100 | "Probability must be between 0 and 100." |
| close date | Required, valid date | "Choose a close date." |
| activity description | Required, 1–2000 | "Enter a description." |
| activity time | Required, valid datetime | "Choose when this happened." |
| follow-up date | Optional, valid date | "Choose a valid follow-up date." |

The server enforces every rule; the client mirrors it for fast feedback. A 422 maps to field errors when the field is known, otherwise to a toast.

### 3.5 Frontend application

**Routes.**

| Path | Screen |
|---|---|
| `/` | Dashboard |
| `/organizations` | Organizations table |
| `/organizations/:id` | Organization detail |
| `/contacts` | Contacts table |
| `/contacts/:id` | Contact detail |
| `/deals` | Deals table |
| `/deals/:id` | Deal detail |
| `/pipeline` | Pipeline board |
| `*` | Not found, with a link back to Dashboard |

**Shell.** A 232 px Midnight sidebar on the left with the wordmark "Accountable." (the full stop in Sea Green), five nav items, and nothing else. The sidebar is the same in both modes. The main area is the page background with 32 px padding, a page header, and panels. Every page header carries the theme toggle at its top right, beside the page actions; the dashboard and pipeline banners carry it at the right edge of the banner. At 1024 px the sidebar stays and tables scroll horizontally; there is no phone layout.

**Theme.** The theme is a browser preference, not data. It is light unless `localStorage["accountable-theme"]` is `dark`; an unreadable or invalid value falls back to light. The root element carries `data-theme="light"` or `data-theme="dark"`, and `color-scheme` matches it, so the browser's date pickers, select lists, checkboxes and scrollbars follow the mode. The `theme-color` meta follows the page colour, so the browser chrome matches the mode. The saved value is applied before the first paint, so there is no flash of the other mode. The toggle is a 36 px ghost icon button showing a moon in light mode and a sun in dark mode; its accessible name says what it will do, "Switch to dark mode" or "Switch to light mode". It takes the header's text colour: Sea Mist on the Midnight banners, ink on the other page headers. Switching is instant, with no reload and no fade, and changes only colours. The mode covers every screen, dialog, menu, message and chart, including the not-found page. The device's own setting is ignored; there is no System option. Light mode's tokens are unchanged, so every screen looks as it does today apart from the toggle. `npm run seed` leaves the choice alone because it is not data.

**Data.** TanStack Query owns server state. Query keys are resource plus parameters: `["organizations", params]`, `["contact", id]`, `["pipeline"]`, `["dashboard"]`, and so on. Stale time is 10 seconds and queries refetch on window focus. After a successful mutation, invalidate every data query; the dataset is small and consistency beats surgical cache edits. The one exception is the board: a drop updates the cached pipeline optimistically, then invalidates pipeline, deals and dashboard on settle. On failure it restores the previous pipeline and shows a toast.

No global state library. Dialog visibility and filters not in the URL are component state. The theme is a browser preference owned by a small provider, not server state, so it adds no query and no API call.

**List state.** `q`, `sort`, `dir`, `page`, and on contacts `status`, live in the URL. Defaults are omitted. Changing search or filter resets the page to 1. Searching is debounced by 250 ms. Invalid values fall back to defaults silently. The API's returned page is written back to the URL after a delete clamps it.

**Forms.** One dialog component per record type, used for create and edit. Radix Dialog with a title, description, focus trap and Esc. First field focused on open. Submit is disabled while the request is in flight. Cancel and Esc discard. Server field errors appear under the field; other errors appear as a toast and keep the dialog open. React Hook Form plus Zod. Value is entered in dollars with up to two decimals and converted to cents; the API and database use cents.

**Delete.** A shared confirmation dialog loads the preview first. While loading, the confirm button is disabled. The body is built from the preview, with correct singular and plural wording. Confirm calls DELETE, closes, invalidates, shows "Organization deleted." and, on a detail page, navigates to the list. If the record vanished between preview and confirm, show "This record no longer exists." and refresh.

**Loading, empty and error states.** Lists keep the previous page visible while fetching; a first load shows skeleton rows. Panels that fail show a short message and a Retry button. Empty states distinguish "nothing yet" from "nothing matches", and the latter offers Clear search. A global error boundary catches render errors and offers Reload. The app never leaves a blank screen.

**Keyboard.** Skip link to main content. Every icon button has an `aria-label`; the theme toggle's name says which mode it switches to. Dialogs and menus use Radix focus management. Table headers are buttons with `aria-sort`. The board's keyboard path is the card menu, described in 3.6.

### 3.6 Screens

#### Dashboard

```text
┌──────────────┬──────────────────────────────────────────────────────────┐
│ Accountable. │ Dashboard                                            [☾] │
│              │ Your sales at a glance.                                  │
│ Dashboard    │ ┌────────────┬────────────┬────────────┬───────────────┐  │
│ Organizations│ │ Revenue    │ Deals won  │ Open       │ Expected      │  │
│ Contacts     │ │ this month │ this month │ pipeline   │ revenue       │  │
│ Deals        │ │ $84,000    │ 2          │ $656,000   │ $222,000      │  │
│ Pipeline     │ └────────────┴────────────┴────────────┴───────────────┘  │
│              │ ┌──────────────────────────┬───────────────────────────┐ │
│              │ │ Deals won                │ Revenue won               │ │
│              │ │ bar chart, 12 months     │ line chart, 12 months     │ │
│              │ └──────────────────────────┴───────────────────────────┘ │
│              │ ┌──────────────────────────┬───────────────────────────┐ │
│              │ │ Pipeline by stage        │ Follow-ups                │ │
│              │ │ funnel bars, 4 stages    │ overdue + next 7 days     │ │
│              │ └──────────────────────────┴───────────────────────────┘ │
│              │ ┌────────────────────────────────────────────────────────┐ │
│              │ │ Recent activity                                        │ │
│              │ └────────────────────────────────────────────────────────┘ │
└──────────────┴──────────────────────────────────────────────────────────┘
```

- Header: "Dashboard" and the Instrument Serif line "Your sales at a glance." in muted ink, with the theme toggle at the top right of the banner.
- The banner keeps its Midnight fill in both modes; the panels, charts and follow-ups use the mode's tokens.
- KPI panels: small label, large mono figure, and a short line of context such as "2 deals" or "19 open deals". No sparkline; the charts below carry the trend.
- Charts: side by side at 1280 px, stacked below 1180. Each panel has a title, a "Last 12 months" subtitle, and a tooltip. Axes are quiet, with no chart border or legend when there is one series.
- Funnel: four horizontal tapered bars, New at the top, with stage name, value in mono, deal count, and the share of the New value retained. The bar widths are proportional to value; when the New value is 0, the share shows a dash. Colours follow the stage table.
- Follow-ups: grouped with "Overdue" (Raspberry dot) and "Next 7 days" (Marigold dot). Each row has a checkbox, the description clamped to two lines, the subject as a link, and a due label. Marking done removes the row and updates the count. Empty: "No follow-ups due."
- Recent activity: one row per event with a tinted type icon, a sentence, the subject link and a relative time. Empty: "Nothing has happened yet."
- The page refetches after any mutation, so a won deal or a new follow-up changes the figures without a reload.

#### Tables

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ Deals                                              [+ New deal]         │
│ Search [Search deals              ]                                     │
│ Name              Organization      Stage     Value    Close    Contact  │
│ Fleet upgrade     Contoso           New       $48,000  3 Feb    —      ⋯ │
│ Website redesign  Northwind         Proposal  $24,000  15 Jan   Priya  ⋯ │
│                                                                          │
│ Showing 1–20 of 40                                  [Previous] Page 1 of 2│
└──────────────────────────────────────────────────────────────────────────┘
```

- The page header above the panel carries the theme toggle at its top right. The panel header has the title with a count, the primary action on the right, and the search field below. The search field has a visible "Search" label, and contacts add a labelled status filter beside it.
- Column headings are sort buttons. The active one shows an arrow and sets `aria-sort`. Clicking an inactive heading starts ascending; clicking the active one toggles.
- Rows are 52 px, with a hairline divider and a hover tint. The name is a link; edit and delete are icon buttons at the end, each with an accessible name. Rows are not clickable as a whole, so links and buttons keep normal behaviour.
- Deals show a `late-tint` pill with `alert-text` reading "3 days late" in the close-date cell, and the date in `alert-text`. Won and Lost stages keep their badges, not row colours.
- Pagination reads "Showing 1–20 of 40" with Previous, "Page 1 of 2", Next. Buttons are disabled at the ends.
- Empty search: "No deals match your search." with Clear search. Empty table: "No deals yet." with New deal.

#### Organization detail

```text
Organizations / Northwind Logistics                  [Edit] [Delete]
Northwind Logistics
Logistics · northwind.example

┌──────────────────────────────────┬─────────────────────────────────────┐
│ Contacts              [+ Add]    │ Details                             │
│ Priya Shah    Operations Director│ Website   northwind.example         │
│ Marcus Lee    Buyer              │ Industry  Logistics                 │
│                                  │ Notes                               │
│ Deals                 [+ Add]    │ Renewal in Q1.                      │
│ Website redesign  Proposal       │                                     │
│ Fleet upgrade     New            │                                     │
└──────────────────────────────────┴─────────────────────────────────────┘
```

- Breadcrumb, title, edit, delete and the theme toggle in the page header.
- Details panel on the right, linked lists on the left. The contacts list shows name (link), job title, email and status. The deals list shows name (link), stage, value, close date and main contact. Neither list pages; volumes are small.
- Add buttons open the contact or deal dialog with the organization preselected.
- Notes preserve line breaks. Website opens in a new tab with `rel="noopener noreferrer"`.
- Empty lists say "No contacts yet." or "No deals yet." with the add action.

#### Contact detail

Header: name, status badge, organization link or "No organization", edit, delete and the theme toggle. Left column: timeline with a "Log activity" button and a "Deals led" list showing name (link), stage, value and close date. Timeline activity items have a menu with Edit and Delete; stage entries have none. Right column: details (email as `mailto:`, phone as `tel:`, job title, organization, created date). A contact with no deals shows "No deals yet."

#### Deal detail

Header: name, stage badge, late badge when late, edit, delete and the theme toggle. Left column: timeline with "Log activity"; activity items have a menu with Edit and Delete. Right column: details (organization, main contact or "No main contact", stage, value, probability, expected revenue, close date, created). Expected revenue is shown as a derived line in mono, not an editable field.

#### Pipeline

```text
Pipeline                                                       [+ New deal]
Open pipeline $656,000 · Expected revenue $222,000 · 19 open deals

┌ New 6 ────────┐ ┌ Qualified 5 ──┐ ┌ Proposal 4 ───┐ ┌ Negotiation 4 ┐ ...
│ $240,000      │ │ $180,000      │ │ $96,000       │ │ $140,000      │
│ ┌───────────┐ │ │ ┌───────────┐ │ │ ┌───────────┐ │ │ ┌───────────┐ │
│ │ Fleet     │ │ │ │ Website   │ │ │ │ ERP       │ │ │ │ Renewal   │ │
│ │ $48,000   │ │ │ │ $24,000   │ │ │ │ $60,000   │ │ │ │ $80,000   │ │
│ │ 3 days late│ │ │ │ 10% · Feb │ │ │ │ 50% · Jan │ │ │ │ 75% · Dec │ │
│ └───────────┘ │ │ └───────────┘ │ │ └───────────┘ │ │ └───────────┘ │
│ [+ Add deal]  │ │ [+ Add deal]  │ │ [+ Add deal]  │ │ [+ Add deal]  │
└───────────────┘ └───────────────┘ └───────────────┘ └───────────────┘
```

- Six columns of 300 px, 16 px apart, horizontally scrollable. Open columns show count, value and expected revenue; Won and Lost show count and value only. The board header shows the three open totals.
- Columns are surface-muted panels with a subtle inset feel, no outline. Cards are in the surface colour (white in light mode, black in dark mode), rounded, with the deal name, organization, value, probability, close date, main contact and a late pill when late. A card menu opens on the kebab button with Edit, Delete, Move up, Move down and Move to stage.
- Pointer drag uses dnd-kit with a 6 px activation distance and a drag overlay. A dashed Sea Green insertion line shows the drop point. Dropping optimistically reorders, then persists. A failed move restores the previous board and shows "Couldn't move the deal. Try again."
- Keyboard users open the card menu and choose Move up, Move down, or Move to stage. The app calls the same move endpoint and announces the result in a polite live region: "Website redesign moved to Proposal, position 2 of 4." This is the keyboard equivalent of dragging, and it is tested.
- A move into Won or Lost follows BR5 and BR6; if a contact was promoted, a toast says so. A late card moving to Won stops being late because it is no longer open.
- "+ Add deal" in a column opens the deal dialog with that stage preselected. Cards in Won and Lost are seeded newest close date first, then follow position like every other column. Closed cards are muted slightly.
- The theme toggle sits at the top right of the page header, beside + New deal. In dark mode the banner keeps its Midnight fill, the columns take the muted surface and the cards turn black.

#### Dialogs

All dialogs, menus and messages follow the mode. In dark mode dialogs and menus sit on the raised surface, and the overlay is black at 60%.

- **New/edit organization:** Name, Website, Industry, Notes.
- **New/edit contact:** Name, Email, Phone, Job title, Organization (clearable), Status (Lead, Qualified, Customer).
- **New/edit deal:** Name, Organization, Main contact (clearable, all contacts listed with their organization), Stage, Value, Probability, Close date. Probability shows the stage default and follows a stage change. When the user changes the stage to Won or Lost, the close date field switches to today and is disabled with the helper "The close date will be set to today." Editing an already-closed deal without changing stage leaves the date editable.
- **Log/edit activity:** Type segmented control (Note, Call, Email), Description, When (date and time, default now), Follow-up date (optional), Done (only when editing an activity that has a follow-up). The dialog appears on contact and deal detail pages; the parent is fixed by the page.
- **Delete:** title "Delete organization?", "Delete contact?" or "Delete deal?", body built from the preview, Cancel and a Raspberry "Delete organization", "Delete contact" or "Delete deal" button. Bodies:
  - "This deletes 3 contacts, 4 deals and 9 activities. It also leaves 2 deals without a main contact: Fleet upgrade and Route planning."
  - "This deletes 5 activities. It also leaves 1 deal without a main contact: Fleet upgrade."
  - "This deletes 3 activities."
  Singular and plural are both handled. If there is nothing else, only the first sentence appears. More than three unlinked deals are shortened to three names and "and N more". Deleting an activity has its own single confirmation, "Delete this activity?", with no counts.

### 3.7 Visual design

The brand skill wins over general design guidance. The app has light and dark modes. In both, a Midnight sidebar anchors the page. In light mode panels are white on the light page background; in dark mode panels and cards are black on the deep teal page, as the brand sets out.

**Chosen composition: Signal.** The mockups are in `docs/mockups/`; Signal is `02-signal.html` with the screenshot `02-signal.png`. The dashboard opens on a Midnight banner holding the page title, the date and the four figures. The revenue line chart sits in a panel that breaks the banner's lower edge: white in light mode, black in dark mode. Below it, the deals-won chart and stage funnel sit side by side, then follow-ups and recent activity. The pipeline repeats the Midnight banner for its totals and gives each open stage a tinted header with an expected-revenue meter. The banner is a surface accent, not the dark mode itself: in light mode it is a dark band inside a light UI; in dark mode it is a lighter teal band against the deep teal page, and panels, tables and forms are black. Desk and Ledger stay in the same folder as alternatives.

**Colours.**

| Token | Light | Dark | Use |
|---|---|---|---|
| page | `#F0F4F5` | `#04232E` | App background |
| surface | `#FFFFFF` | `#000000` | Panels, cards, inputs |
| surface-muted | `#E8EEEF` | `#0E3340` | Table headers, pipeline columns, segmented controls |
| surface-raised | `#FFFFFF` | `#16414E` | Dialogs, menus, chart tooltips, toasts |
| sidebar | `#073B4C` | `#073B4C` | Navigation background, dashboard and pipeline banners |
| ink | `#073B4C` | `#CDD8DB` | Body and heading text |
| ink-muted | `#4E6A75` | `#9AB1B8` | Secondary text, labels, axis text |
| ink-on-dark | `#CDD8DB` | `#CDD8DB` | Sidebar and banner labels |
| on-brand | `#073B4C` | `#073B4C` | Text and icons on Sea Green, Marigold and Coral fills |
| on-alert | `#FFFFFF` | `#FFFFFF` | Text on the destructive button |
| primary | `#06D6A0` | `#06D6A0` | Primary buttons, active nav, Sea Green series |
| primary-hover | `#05C292` | `#2FE0B2` | Primary hover |
| primary-text | `#04785C` | `#51E2BC` | Sea Green small text |
| secondary | `#FFC145` | `#FFC145` | Marigold badges and series |
| secondary-text | `#7A5700` | `#FFD47D` | Marigold small text |
| tertiary | `#F78C6B` | `#F78C6B` | Coral badges and series |
| tertiary-text | `#A34227` | `#FFA98F` | Coral small text |
| info | `#118AB2` | `#118AB2` | Cerulean series and fills |
| info-text | `#0B6B8A` | `#4CB3D6` | Cerulean small text and links |
| focus | `#118AB2` | `#4CB3D6` | Focus rings |
| alert | `#EF476F` | `#EF476F` | Late and destructive accents |
| alert-text | `#B01F44` | `#F591A9` | Raspberry small text |
| alert-button | `#C42C50` | `#C42C50` | Destructive button, dark enough for white text |
| alert-button-hover | `#A92543` | `#D23E62` | Destructive button hover |
| line | `rgba(7, 59, 76, 0.10)` | `#2E4750` | Hairline dividers |
| control-line | `rgba(7, 59, 76, 0.18)` | `#78909A` | Input and secondary button borders |
| row-hover | `#F7FAFA` | `#0A171C` | Table row hover |
| grid | `rgba(7, 59, 76, 0.10)` | `#1E2E35` | Chart grid lines |
| chart-cursor | `rgba(7, 59, 76, 0.04)` | `rgba(205, 216, 219, 0.06)` | Chart hover band |
| late-tint | `#FDE3E9` | `#521A2A` | Late pill and late tint |
| overlay | `rgba(7, 59, 76, 0.32)` | `rgba(0, 0, 0, 0.60)` | Behind dialogs and menus |
| selection | `rgba(6, 214, 160, 0.35)` | `rgba(6, 214, 160, 0.35)` | Selected text background |

Semantic aliases derive from these values: `banner-strong` is white; `banner-line` is white at 10%; `hover-tint` is ink at 6% in light and Sea Mist at 8% in dark; `on-dark-hover` is white at 8%; `toast` is the sidebar in light and the raised surface in dark. Shadow values are in Shape and depth.

Every colour on screen comes from this table; there are no literal colours in components, no per-screen dark overrides, and charts take their fills and strokes from the same tokens. Dark mode uses four surfaces: the deep teal page, black panels and cards, the muted surface for table headers and pipeline columns, and the raised surface for dialogs, menus, tooltips and toasts. Each step is visible on its own, so depth does not depend on shadows. Static panels and cards have no shadow in dark mode; floating surfaces use a black shadow.

Sea Green and Marigold are used at full strength only for fills with `on-brand` text, large figures or chart marks. Small text uses the darkened variants in light mode and the lightened variants in dark mode. Raspberry with `on-alert` is reserved for icons and large text; the destructive button uses the darker `alert-button` so its label meets the contrast bar, and its label stays at 5.49:1 in both modes.

**Contrast.** Body and small text meet 4.5:1 against the surface behind it; large text and focus rings meet 3:1. In dark mode, the border of an input or secondary button and every chart mark meet 3:1. Decorative hairlines are not text or controls and are exempt. Light mode's existing hairlines, control borders and chart colours are unchanged, because light mode must look exactly as it does today. The two text exceptions are listed below. The pairs that carry the most text, plus the non-text marks:

| Pair | Light | Dark |
|---|---|---|
| Ink on page, surface, muted, raised | 10.91:1, 12.08:1, 10.30:1, 12.08:1 | 11.24:1, 14.44:1, 9.22:1, 7.60:1 |
| Muted ink on page, surface, muted, raised | 5.21:1, 5.77:1, 4.92:1, 5.77:1 | 7.28:1, 9.35:1, 5.97:1, 4.92:1 |
| Sea Green text on page, surface | 4.93:1, 5.46:1 | 10.08:1, 12.95:1 |
| Marigold text on page, surface | 5.94:1, 6.58:1 | 11.65:1, 14.97:1 |
| Coral text on page, surface | 5.63:1, 6.24:1 | 8.81:1, 11.32:1 |
| Cerulean text on page, surface, raised | 5.44:1, 6.03:1, 6.03:1 | 6.79:1, 8.73:1, 4.59:1 |
| Raspberry text on raised | 6.72:1 | 5.00:1 |
| `on-brand` on Sea Green, Marigold, Coral | 6.40:1, 7.46:1, 5.13:1 | 6.40:1, 7.46:1, 5.13:1 |
| `on-alert` on the destructive button | 5.49:1 | 5.49:1 |
| Focus ring on page, surface, muted, raised, sidebar | 3.58:1, 3.96:1, 3.38:1, 3.96:1, 3.05:1 | 6.79:1, 8.73:1, 5.57:1, 4.59:1, 5.02:1 |
| Chart marks on their panel | Cerulean 3.96:1; Sea Green 1.89:1, Marigold 1.62:1 and Coral 2.35:1 below 3:1, all labelled | 5.30:1, 11.13:1, 12.97:1 and 8.92:1 |
| Dark control border on its fill, on raised | — | 6.25:1, 3.29:1 |
| Banner labels at 60% and 65% Sea Mist on sidebar (exception) | 4.01:1, 4.43:1 | 4.01:1, 4.43:1 |
| Funnel value on Cerulean (exception) | 3.05:1 | 3.05:1 |
| Ink and muted ink on the late tint | 9.97:1, 4.76:1 | 9.38:1, 6.07:1 |

Light mode's control borders are about 1.43:1 against white, and its Sea Green, Marigold and Coral chart marks are below 3:1. These are the existing light-mode values and are unchanged because light mode must look exactly as it does today. Every text pair above meets the bar in both modes apart from the two rows marked as exceptions, and every dark-mode non-text mark meets 3:1. The focus ring meets 3:1 on every surface, including the Midnight sidebar and banners.

**Type.**

| Role | Font | Size and weight |
|---|---|---|
| Page title | Instrument Sans | 28 px, 600, 1.2 |
| Section title | Instrument Sans | 20 px, 600, 1.3 |
| Panel title | Instrument Sans | 16 px, 600, 1.4 |
| Body | Instrument Sans | 14 px, 400, 1.5 |
| Small | Instrument Sans | 13 px, 400, 1.45 |
| Label | Instrument Sans | 13 px, 600 |
| Table heading | Instrument Sans | 12 px, 600, uppercase, 0.04em tracking |
| KPI figure | JetBrains Mono | 40 px, 500, tabular |
| Numbers, money, percentages, table dates | JetBrains Mono | 13–15 px, 500, tabular |
| Tagline and empty-state line | Instrument Serif | 20–24 px, italic |

Use `font-feature-settings: "tnum"` where mono is not practical. Body copy stays at 14 px or more. The 12–13 px sizes are labels, badges, table headings and metadata, never paragraphs.

**Shape and depth.** Panels and cards have a 20 px radius and no outline. In light mode they carry a shadow of `0 1px 2px rgba(7,59,76,0.05), 0 8px 24px rgba(7,59,76,0.06)`; in dark mode they have no shadow and rely on the surface steps above. A dragged card lifts with `0 18px 40px rgba(7,59,76,0.18)` in light mode and the floating shadow in dark mode. Toasts have no shadow in light mode. Floating surfaces in dark mode use `0 12px 32px rgba(0,0,0,0.55)`. Primary, control and navigation accents add small shadows: `0 6px 16px rgba(6,214,160,0.18)`, `0 1px 2px rgba(7,59,76,0.10)` in light and `rgba(0,0,0,0.45)` in dark, and `0 6px 16px rgba(0,0,0,0.12)`. Inputs and buttons use 12 px. Badges are pills. There are no borders on one edge of a panel and no single-line rule across the top of the page. Dividers inside tables are one hairline.

**Spacing.** 4 px base: 4, 8, 12, 16, 20, 24, 32, 48, 64. Page padding 32 px, panel padding 24 px, grid gap 20 px, table row height 52 px, control height 40 px.

**Components.**

- Primary button: Sea Green fill, `on-brand` label, 40 px high, 12 px radius, 600 weight. Hover moves to `primary-hover`: darker in light mode, lighter in dark; disabled is 50% opacity.
- Sidebar: Midnight fill with the wordmark in Sea Mist. Nav labels are Sea Mist at 78%; the active item is a Sea Green pill with `on-brand` text and icon, and hover adds 8% white. The sidebar is the same in both modes.
- Secondary button: `surface` fill, hairline `control-line` border, `ink` label. Ghost icon button: transparent, tinted hover, 36 px square.
- Destructive button: `alert-button` fill, `on-alert` label. Hover uses `alert-button-hover`.
- Input and select: `surface` fill, 1 px `control-line` border, 12 px radius, 40 px high, 14 px text. Focus shows a 2 px `focus` ring with a 2 px offset. Error state uses an `alert-text` border and message.
- Table: header in `surface-muted` with uppercase labels; rows in `surface` with hairline `line` dividers; hover `row-hover`; the active sort heading in `ink` with a `primary-text` arrow.
- Badge: 12 px 600 text, 6 px 10 px padding, pill. Stage and status colours come from the tables above; in dark mode the tint is mixed over the surface behind it and the text uses the light small-text variant.
- Panel header: title left, action right, optional count in `ink-muted`.
- Dialog: `surface-raised`, 24 px radius, 24 px padding, max width 560 px for forms and 480 px for confirmation, `overlay` behind it.
- Toast: Midnight panel with Sea Mist text in light mode; `surface-raised` with Sea Mist text in dark mode. 4 px coloured icon, 420 px max, bottom right, dismiss button, polite live region.
- Timeline: a 2 px `line` rail with 28 px icon discs tinted by type (Note Cerulean, Call Sea Green, Email Marigold, stage change Coral); stage changes use an arrow icon. Day group labels in 12 px uppercase `ink-muted`.
- Tabs/segmented control: `surface-muted` track, `surface` active pill (white in light, black in dark) with a soft shadow, `ink` label.

**Charts.** Recharts. The bar chart uses Cerulean bars with 4 px rounded tops, a horizontal `grid`, no vertical grid, and integer ticks. The revenue line uses Sea Green at 2.5 px with 4 px dots and a 12% Sea Green fill below it. The funnel uses horizontal bars in Cerulean, Sea Green, Marigold and Coral, with values in mono. Currency axes use compact labels such as `$40K`; tooltips show the full amount. Tooltips are `surface-raised` cards with a soft shadow, a label, and a mono value. Axis text is 12 px `ink-muted`. Charts never rely on colour alone: series are labelled and each chart has a text summary. In dark mode the series keep the same brand colours, the grid uses `grid`, the hover band uses `chart-cursor`, axis labels use the light `ink-muted`, and dots fill the panel surface.

**Icons.** Lucide, 1.75 px stroke, 18 px in buttons and rows, 20 px in navigation. Icons never stand alone without a label or accessible name in a control.

**Motion.** 150–200 ms ease-out for dialogs, hover and drag. Cards lift and tilt 1 degree while dragged. Toasts slide in. `prefers-reduced-motion` removes transforms and shortens transitions. No looping animation, no gradient decoration beyond the translucent chart fill.

**Copy.** Plain business English, sentence case, short labels, no exclamation marks. Money always has `$`. Empty states say what to do next. Errors say what happened and how to fix it, without blaming the user.

**Formatting.** Table dates show `15 Jan` in the current year and `15 Jan 2027` otherwise. Detail dates spell the weekday and month, such as `Friday 15 January 2027`. Money uses `$` and thousands separators, with cents shown only when they are not zero. Percentages are whole numbers. Timestamps within the last seven days read "2 hours ago" or "Yesterday, 14:30"; older ones read "12 Nov, 14:30". Due labels read "Today", "Tomorrow" or a weekday within the week, otherwise a date; overdue reads "3 days overdue" or "Yesterday". Month labels use three letters. Everything uses the `en-US` locale.

### 3.8 Component and state inventory

| Component | States | Notes |
|---|---|---|
| App shell | default | Sidebar, skip link, main landmark |
| Page header | title, breadcrumb, actions | Detail pages add Edit and Delete; every page carries the theme toggle |
| Theme toggle | light, dark | Sun or moon icon; label says what it will do |
| Panel | default, loading, empty, error | Surface colour, 20 px radius, no outline |
| Data table | loading, rows, empty, no match, error | Server-side search, sort, paging |
| Pagination | first, middle, last page | Range text and disabled ends |
| Search input | idle, typing, results | 250 ms debounce, clear button |
| Status filter | all, lead, qualified, customer | Contacts only |
| Sort header | inactive, asc, desc | `aria-sort`, arrow |
| Dialog | closed, open, submitting, field errors | Raised surface, Radix, focus trap, Esc |
| Confirm dialog | loading preview, ready, error, deleting | Counts from the preview |
| Toast | success, error, info | Midnight in light mode, raised in dark; polite live region |
| Stage badge | six stages | Text plus colour |
| Status badge | three statuses | Text plus colour |
| Late pill | late only | "3 days late" |
| Timeline | loading, items, empty | Day groups, newest first |
| Activity dialog | create, edit, submitting, errors | Parent fixed by page |
| KPI tile | value, loading | Mono figure |
| Chart | loading, data, empty, error | Summary and hidden table; tokens in both modes |
| Funnel | data, empty | Four open stages |
| Follow-up row | overdue, upcoming, done pending | Checkbox with a full label |
| Pipeline column | open, closed, empty, drop target | Totals in the header |
| Deal card | default, dragging, late, closed, menu open | Grab cursor, keyboard menu |
| Card menu | closed, open | Edit, Delete, Move up, Move down, Move to stage |
| Empty state | nothing yet, no match | Different copy and action |
| Error panel | retry | Short message and Retry |

### 3.9 Seed data

The seed is deterministic for a given `now`: `random.Random(20261118)` picks choices, and every date and time is an offset from `now`, which is the seed moment in normal use and a fixed value in tests. Activity and stage-change times sit before `now`. Names and domains are fictional.

| Record | Count | Distribution |
|---|---|---|
| Organizations | 20 | 8 industries; 2 with no contacts; 1 with no deals |
| Contacts | 50 | 14 lead, 14 qualified, 22 customer; 8 with no organization; 1–4 per staffed organization |
| Deals | 40 | New 6, Qualified 5, Proposal 4, Negotiation 4, Won 13, Lost 8 |
| Activities | 70 | Note 30, Call 22, Email 18; 30 on contacts, 40 on deals |
| Stage changes | about 80 | Consistent with each deal's current stage |

Deal detail:

- 19 open deals: close dates from 45 days ago to 6 months ahead. 5 are late by 1–45 days, 1 closes today, the rest are spread over the next 6 months. 4 open deals have no main contact.
- 13 won deals: at least one in each of the last 12 months, with 2 in the current month. Values $4,000–$180,000, a mix of round numbers and a few with cents. Closed deals have close dates on or before today.
- 8 lost deals: spread over the last 12 months, at least one per quarter, with close dates on or before today.
- 3 deals have a main contact at another organization, to exercise DL6.
- 2 open deals have a value of $0, to prove zero is valid and does not break totals.
- Every won deal's main contact is a customer. No lost deal changes a status.

Activity detail:

- 7 overdue follow-ups, 1–21 days late.
- 9 upcoming follow-ups: today, tomorrow, and through day 7. One of them is exactly day 7. Separately, one follow-up is exactly day 8 and must not appear on the dashboard.
- 6 follow-ups further out than 7 days, not on the dashboard.
- 20 completed follow-ups with past dates.
- 4 activities today, so "Recent activity" and the timeline look alive.
- Descriptions are short, realistic business notes, calls and emails, not placeholders.

Stage changes are backfilled to match each deal: an open deal past New has 1–3 changes, a closed deal has 2–4 ending in Won or Lost, with change times between the deal's creation and its close date. A few changes happened in the last two days so recent activity includes them. No stage change is seeded for a deal still sitting in its first stage.

Startup seeds only when the `organizations` table was absent before schema creation. The reset command drops every table, recreates the schema and seeds in one transaction, then prints a count per table. It works whether the file is absent, empty, partially filled or old.

### 3.10 Testing

**Backend, pytest.** Each test gets a temporary database with the schema and only the rows it needs.

- Validation: required fields, value and probability bounds, email and website, exactly one activity parent, follow-up done reset.
- CRUD for all four record types, including 404s and partial patches.
- Search: case-insensitive, literal `%` and `_`, across joined names, empty query.
- Sort: every whitelisted field, ascending and descending, nulls last, stage by order.
- Paging: 20 per page, last page, out-of-range clamp, empty result.
- Deletion: preview counts, cascade for organization, contact and deal; external deals unlinked; stage changes deleted but not counted.
- Deals: probability rules, close-date stamping, contact promotion, no promotion on reorder, stage change rows, position normalization on move, create and delete.
- Funnel: cumulative value and count. Dashboard: 12 months with zeros, this-month figures, expected revenue rounding, recent activity merge, follow-up window at day 7 and day 8.
- Seed: exact counts, every stage and status present, invariants above, deterministic on a fixed date, reset from an old database, startup does not reseed an existing but empty database.

**Frontend, Vitest and Testing Library.**

- Money, compact money, dates, relative times, due labels and late labels.
- Stage defaults and probability behaviour in the deal form.
- Delete copy with singular, plural and unlinked names.
- Follow-up grouping and the day 7/day 8 boundary.
- Table URL state: parsing, defaults, reset to page 1 on search and filter, page clamp.
- Theme: light by default, a saved dark choice applies, an invalid or unreadable saved value falls back to light, the toggle writes the choice, sets the root attribute and changes its accessible name.
- Theme tokens: every text token meets 4.5:1 against each surface or fill it is used on, in both modes, and focus rings meet 3:1.
- Component tests: sort header aria-sort, pagination disabled ends, status filter, empty states, form errors, card menu keyboard move.

**End to end, Playwright with installed Chrome.**

- Dashboard loads with sample data, four KPIs, three charts and follow-ups; no console errors; no requests leave localhost.
- Toggle to dark mode from the dashboard; panels, charts, a dialog and a toast follow; reload and open another section, and the mode is still dark; toggle back to light and the light colours return. No console errors in either mode.
- Organization create, edit, search, sort, page and delete with the cascade counts shown.
- Contact create without an organization, status filter, edit, search, delete and the deal left without a main contact.
- Deal create from the table defaults to New; create from a column starts at that stage; edit; late badge; delete.
- Drag a card within a column and across columns; reload and confirm order and stage; totals and probability change; add a deal into a column.
- Keyboard move through the card menu; the live region announces it; reload confirms it.
- Log a call with a follow-up; it appears on the dashboard, is marked done, disappears, and appears in the contact or deal timeline with a stage change above or below it by time.
- Delete confirmations for all three record types, including an organization with external main contacts.
- Mark a deal Won: close date becomes today, contact becomes a customer, timeline records the move, dashboard revenue changes. Move it again and the contact stays a customer.
- Reset the test database, reload, and confirm the sample counts return.
- Keyboard smoke test: tab to the nav and the theme toggle, open a dialog, submit a form, close with Esc. Focus is always visible.

`npm test` runs the three layers in order and fails on the first failure. Playwright uses one worker, a temp database and its own ports, and starts both servers itself. Tests never read or write the user's database.

Unit-test coverage has an 80% floor. pytest-cov measures the backend's `app` package; Vitest coverage measures `src/` with 80% thresholds for statements, branches, functions and lines.

`npm run check` runs Prettier's check and ESLint for the frontend, ruff format and ruff check for the backend, `tsc`, `ty`, gitleaks, then `npm test`. ESLint uses the recommended TypeScript, React Hooks and accessibility rules; both linters limit cyclomatic complexity to 15. Every gate runs even if an earlier one fails, and the command exits non-zero if any failed. `npm run check:quick` is the same without the Playwright layer, and `npm run format` fixes Prettier and ruff formatting.

**Hooks.** The lefthook `pre-commit` hook runs formatters first, re-stages the files they changed, then runs frontend and backend lint, types and gitleaks; it stops at the first failure and never runs the test suites. The agent plugin `check-after-turn.ts` subscribes to `session.execution.succeeded`, skips child sessions, runs `npm run check:quick` in the plugin's directory, and sends a failure as one synthetic message. A per-session flag, cleared by the next user prompt, stops a second failure from producing another message. The `env-guard.ts` plugin rejects `edit` and `write` calls whose path is `.env` or `.env.*` except `.env.example` and `.env.sample`; for the shell it rejects redirections, `tee`, in-place `sed`/`perl`, `rm`/`truncate`/`shred`, and `cp`/`mv`/`install`/`ln` destinations. A script that opens `.env` itself is outside what the shell pattern can see.

**Subagents.** `reviewer` denies every action and then allows reading, globbing and grepping, with an external-directory deny, plus a shell allowlist limited to Git inspection and file listing; output flags, `--no-index`, redirections and `tee` are denied, so nothing it can run writes, and `.env` and its variants are denied except `.env.example`. It reads `docs/REVIEW.md`, `docs/STANDARDS.md`, `docs/spec.md`, the branch's change folder, the tracked diff and every untracked file, then reports each pass with Important and Nit findings and file and line references. `ui-check` denies every action and then allows reading, the brand and Playwright CLI skills, `npm run dev`, a fixed health check for both ports, and an explicit list of Playwright CLI subcommands; edits, `run-code`, uploads, route mocking, state saving and page scripts that call the API are denied, and screenshots may only be written under `.playwright-cli/`. It opens each page and the New and delete dialogs in light and dark at 1280 px, checks Dashboard and Pipeline at 1024 px, reads every screenshot, checks computed colours and fonts against `tokens.css`, and saves the evidence in `.playwright-cli/`. It never saves or deletes a record. Both run in child sessions and neither commits.

### 3.11 Decisions and assumptions

- The server and the browser run on the same machine and share a timezone. "Today" is the server's local date.
- One person uses one tab at a time. There is no live sync between tabs; refetch on focus covers ordinary use.
- The app is English (US) and USD only.
- Tables page 20 rows with no page-size choice.
- Detail pages list all linked records without paging; sample volumes make that safe.
- A deal's close date and value are required; the main contact is not.
- An activity's parent is fixed after creation.
- A website is normalised to `https://` when no scheme is given.
- The dashboard's 12-month window moves with the calendar, so a won deal whose close date is later edited moves to the month of its new date.
- The pipeline's Won and Lost columns show all closed deals, seeded newest close date first and then ordered by position like every other column.
- The funnel is the current open pipeline, counted cumulatively by stage, not a historical conversion report.
- The theme is a browser preference stored in `localStorage`, not data. `npm run seed` leaves it alone, and another browser starts in light mode.
- The device's own colour setting is ignored; there is no System option.
- The toggle sits in the page header rather than the sidebar, so the sidebar keeps its five nav items and nothing else.
- Dark mode uses the brand's deep teal page and black panels and cards. A raised surface sits above them for dialogs, menus, tooltips and toasts, so floating layers stay visible without shadows.

## 4. Done

A person can run `npm run dev`, land on a dashboard that looks like the product in light mode, and use every section without instructions: switch to dark mode on any page and see every screen, dialog and chart follow, switch back, add a company, a person and a deal, drag the deal through the pipeline, log a call, set a follow-up, mark it done, search and sort the tables, delete a record and see exactly what goes with it, refresh and find the mode and everything else still there, and run `npm run seed` to start again. `npm test` passes, the console is clean in both modes, and the screens match this spec and the brand.

A change is done when the same holds with the change in place, `docs/spec.md` describes everything it adds, and `docs/STATUS.md` says what changed.
