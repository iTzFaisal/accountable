# Sample data and reset

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

## Requirements

- **G4** `npm run seed` restores the sample data described in S1–S4 to the local SQLite database. It never reads `DATABASE_URL` and refuses to run against Postgres, so nobody can reset the team's data.

- **S1** The sample data has about 20 organizations across several industries, 50 contacts at every status with some unlinked, and 40 deals at every stage, including won and lost deals across the past 12 months, open deals across the next 6 months, late deals and deals with no main contact. Activities include overdue follow-ups, follow-ups in the next week and later ones.
- **S2** Every sample date is relative to the day the data is created, so the app looks current whenever it is seeded.
- **S3** A brand-new database, local or Supabase, is filled with the sample data on first start. An existing database is never re-seeded on start, so deleted records stay deleted.
- **S4** The local reset command works from a clean checkout and from a database in any state.
- **S5** Every sample record and activity shows "Added by Sample data".

## Seed data (3.9)

The seed is deterministic for a given `now`: `random.Random(20261118)` picks choices, and every date and time is an offset from `now`, which is the seed moment in normal use and a fixed value in tests. Sample dates are offsets from `now`'s date in the server's timezone, which is UTC on Render, and times are stored in UTC. Activity and stage-change times sit before `now`. Names and domains are fictional.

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

Added by and last changed by are the Sample data person of BR20, in [sign-in.md](sign-in.md).

Startup seeds only when the `organizations` table was absent before the migrations ran. On Postgres the migrations and the seed commit together under a lock, so a failed or doubled start cannot leave half the sample data or two copies. The reset command drops every table, including the migration history, runs the migrations and seeds, then prints a count per table. It works whether the file is absent, empty, partially filled or old.
