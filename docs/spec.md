# Accountable: product spec

This summary and the area files in `docs/specs/` are the description of the product as it stands today: what it is, how it behaves, its data rules, its API, its screens and the bar it is held to. Together they are the authority for what Accountable does. Code that does something neither this summary nor the area files describe is a gap, and `docs/REVIEW.md` says to flag it.

Read this summary first, then only the area files a change touches. A change updates every area file it affects, and this summary and its index when they change too.

Each change lives on its own branch, with a folder in `docs/changes/` named after the branch. That folder holds the change's `intent.md`, the case for the change, and its `plan.md`, the order of work. On its branch, a change updates this spec so it describes the product as it will be once the change merges. The intent and plan record one change; this spec describes the product.

Requirement IDs (`G`, `D`, `O`, `C`, `DL`, `P`, `A`, `S`, `Q`, `SI`, `SR`, `H`) let a change's plan and the tests point at a line instead of a paragraph.

## The problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM that a small team shares on the web. Think of it as a private Salesforce that does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

Everyone on the team signs in, works on the same organizations, contacts and deals, and sees who added each one. There are no roles: everyone can do everything. The shared app runs on Render with its data in Postgres on Supabase. A developer runs it with one documented command on Mac, Linux or Windows, against a local SQLite database. Either way it needs an internet connection, because sign-in goes through Supabase Auth.

## 1. What the product does

### 1.1 Jobs it does

- See the state of sales in one screen: won revenue, open pipeline, expected revenue, the stage funnel, recent activity and what needs following up.
- Keep a clean record of the companies, people and deals the business has.
- Move a deal through the pipeline in one gesture and see the numbers respond.
- Remember what happened with a contact or deal, who logged it, and what to do next.
- Find any organization, contact or deal from any page.
- Share one set of records across a team, with each person signed in as themselves.
- Correct mistakes, including deleting records and everything attached to them, without leaving orphans.

### 1.2 In the product

Five sections: Dashboard, Organizations, Contacts, Deals and Pipeline. Four record types: organizations, contacts, deals and activities. Activities and follow-ups, timelines, sign-in, a search box in the top bar, a user menu with the theme (light, dark or system) and signing out, who added each record, sample data, reset of the local database, a one-command local start, deployment to Render, a brand-led UI in light and dark modes, and tests.

The app has light and dark modes, designed for a laptop or desktop screen in the latest Chrome. Keyboard reachability, labelled controls and readable contrast in both modes are part of the bar; a formal accessibility audit is not. The technology is the one in `docs/TECH_STACK.md`.

### 1.3 Not in the product

A sign-up page; roles and permissions; a profile screen; signing in with Google, magic links or a password reset; a history of every change beyond who added a record and who last changed it; live updates between people; moving a local SQLite database to Supabase; a phone layout; AI; email, calendar or phone integrations; currencies other than USD; reports beyond the dashboard; tags or custom fields; editable pipeline stages; import or export. Later changes may add some of these, each with its own folder under `docs/changes/`.

## Index

| Area | Covers | IDs | Sections |
|---|---|---|---|
| [shell.md](specs/shell.md) | Navigation, routes, top bar, user menu, page header, theme, keyboard | G1, G9, G11, G12 | 3.1, 3.5, 3.6, 3.8, 3.11 |
| [sign-in.md](specs/sign-in.md) | Sign-in screen, sessions, token checks, people and their names, who added a record | SI1–SI10, BR19, BR20 | 3.1, 3.2, 3.3, 3.4, 3.6, 3.8, 3.11 |
| [search.md](specs/search.md) | The search box in the top bar | SR1–SR5, BR21 | 3.3, 3.4, 3.6, 3.8, 3.11 |
| [tables-and-forms.md](specs/tables-and-forms.md) | What every table, form, dialog and delete confirmation shares; loading, empty and error states | G5–G8 | 3.5, 3.6, 3.8, 3.11 |
| [dashboard.md](specs/dashboard.md) | Figures, charts, funnel, follow-ups panel, recent activity | D1–D9 | 3.4, 3.6, 3.8, 3.11 |
| [organizations.md](specs/organizations.md) | Organization records | O1–O4, BR11 | 3.2, 3.3, 3.4, 3.6, 3.11 |
| [contacts.md](specs/contacts.md) | Contact records and statuses | C1–C6, BR12 | 3.2, 3.3, 3.4, 3.6, 3.8 |
| [deals.md](specs/deals.md) | Deal records, stages, stage history, promotion, late deals | DL1–DL8, BR1–BR8, BR13 | 3.2, 3.3, 3.4, 3.6, 3.8, 3.11 |
| [pipeline.md](specs/pipeline.md) | The board, moves and positions | P1–P6, BR14 | 3.3, 3.4, 3.6, 3.8, 3.11 |
| [activities.md](specs/activities.md) | Activities, follow-ups and timelines | A1–A9, BR9, BR10 | 3.2, 3.3, 3.4, 3.6, 3.8, 3.11 |
| [sample-data.md](specs/sample-data.md) | Sample data, first start and reset | G4, S1–S5 | 3.9 |
| [data-and-api.md](specs/data-and-api.md) | Relationships, money, dates and times, text matching and order, paging, today, shared editing, API conventions, shared validation | BR15–BR18, BR22 | 3.2, 3.3, 3.4, 3.11 |
| [architecture.md](specs/architecture.md) | Processes, libraries, code layout, commands, frontend data | G2, G3, G10 | 3.1, 3.5, 3.11 |
| [hosting.md](specs/hosting.md) | Settings, the two databases, migrations, the built app, Render | H1–H7 | 3.1, 3.11 |
| [design.md](specs/design.md) | Colours, contrast, type, components, charts, copy and formatting | Q1–Q3 | 3.7, 3.11 |
| [quality.md](specs/quality.md) | Tests, checks, hooks and subagents | Q4–Q12 | 3.10 |

### Sections

Code, tests and other documents cite the design by section number. The numbers are kept, and each area file's headings carry them.

| Section | Where it lives |
|---|---|
| 3.1 Architecture | [shell](specs/shell.md), [sign-in](specs/sign-in.md), [architecture](specs/architecture.md), [hosting](specs/hosting.md) |
| 3.2 Data model | [sign-in](specs/sign-in.md), [organizations](specs/organizations.md), [contacts](specs/contacts.md), [deals](specs/deals.md), [activities](specs/activities.md), [data-and-api](specs/data-and-api.md) |
| 3.3 Business rules | [sign-in](specs/sign-in.md), [search](specs/search.md), [organizations](specs/organizations.md), [contacts](specs/contacts.md), [deals](specs/deals.md), [pipeline](specs/pipeline.md), [activities](specs/activities.md), [data-and-api](specs/data-and-api.md) |
| 3.4 API | [sign-in](specs/sign-in.md), [search](specs/search.md), [dashboard](specs/dashboard.md), [organizations](specs/organizations.md), [contacts](specs/contacts.md), [deals](specs/deals.md), [pipeline](specs/pipeline.md), [activities](specs/activities.md), [data-and-api](specs/data-and-api.md) |
| 3.5 Frontend application | [shell](specs/shell.md), [tables-and-forms](specs/tables-and-forms.md), [architecture](specs/architecture.md) |
| 3.6 Screens | [shell](specs/shell.md), [sign-in](specs/sign-in.md), [search](specs/search.md), [tables-and-forms](specs/tables-and-forms.md), [dashboard](specs/dashboard.md), [organizations](specs/organizations.md), [contacts](specs/contacts.md), [deals](specs/deals.md), [pipeline](specs/pipeline.md), [activities](specs/activities.md) |
| 3.7 Visual design | [design](specs/design.md) |
| 3.8 Component and state inventory | [shell](specs/shell.md), [sign-in](specs/sign-in.md), [search](specs/search.md), [tables-and-forms](specs/tables-and-forms.md), [dashboard](specs/dashboard.md), [contacts](specs/contacts.md), [deals](specs/deals.md), [pipeline](specs/pipeline.md), [activities](specs/activities.md) |
| 3.9 Seed data | [sample-data](specs/sample-data.md) |
| 3.10 Testing | [quality](specs/quality.md) |
| 3.11 Decisions and assumptions | [shell](specs/shell.md), [sign-in](specs/sign-in.md), [search](specs/search.md), [hosting](specs/hosting.md), [tables-and-forms](specs/tables-and-forms.md), [dashboard](specs/dashboard.md), [organizations](specs/organizations.md), [deals](specs/deals.md), [pipeline](specs/pipeline.md), [activities](specs/activities.md), [data-and-api](specs/data-and-api.md), [architecture](specs/architecture.md), [design](specs/design.md) |

### Decisions

These were confirmed with the product owner on 18 November 2026 and pin down choices the requirements leave open. They are part of the product. Each is in the area file it belongs to: 1 in [dashboard](specs/dashboard.md), 2 in [deals](specs/deals.md), 3 in [contacts](specs/contacts.md), 4 in [dashboard](specs/dashboard.md), 5 in [design](specs/design.md), 6 in [organizations](specs/organizations.md), 7 in [pipeline](specs/pipeline.md), 8 in [tables-and-forms](specs/tables-and-forms.md), 9 in [deals](specs/deals.md).

Three more were confirmed on 25 November 2026: 10, today and times, in [data-and-api](specs/data-and-api.md); 11, the local database, in [hosting](specs/hosting.md); 12, who added it, in [sign-in](specs/sign-in.md). Decision 10 replaces the server's local date in decision 4.

## 4. Done

A person can run `npm run dev`, sign in, land on a dashboard that looks like the product in light mode, and use every section without instructions: choose dark in the user menu on any page and see every screen, dialog and chart follow, choose light again, choose System and see it follow the device, find a record from the top bar, add a company, a person and a deal, drag the deal through the pipeline, log a call, set a follow-up, mark it done, search and sort the tables, delete a record and see exactly what goes with it, see who added each record, refresh and find the mode and everything else still there, sign out, and run `npm run seed` to start the local database again. The same app answers at its onrender.com address, where a second person signs in and sees the same records. Signed out, nothing but the sign-in screen can be reached. `npm test` passes, the console is clean in both modes, and the screens match this spec and the brand.

A change is done when the same holds with the change in place, `docs/spec.md` and the area files in `docs/specs/` describe everything it adds, and `docs/STATUS.md` says what changed.
