# Intent: sign-in, search and a user menu

## Problem

Accountable runs on one computer for one person. A team can't share it, nobody signs in, and there's no quick way to find a record.

## Proposed outcome

A small team shares one Accountable on the web. Everyone signs in and works on the same organizations, contacts and deals, and each record shows who added it. A search box in the top bar finds any organization, contact or deal. A menu under your initials holds the theme, light, dark or system, and signing out.

## Constraints

- The shared data lives in Postgres on Supabase, still through SQLAlchemy Core. `npm run dev` uses a local SQLite database. The tests keep their own SQLite databases.
- Sign-in uses Supabase Auth with an email and password. The browser holds only the publishable key. The backend checks the token on every request and takes the user from it, never from the request.
- There's no sign-up page. People are added in Supabase's dashboard.
- The settings live in .env as DATABASE_URL, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY.
- Each organization, contact, deal and activity records who added it and who last changed it.
- The end-to-end tests and ui-check sign in without anyone's real password and never touch Supabase. CI needs no secrets.
- Search ignores case and works the same on SQLite and Postgres.
- The theme moves from the dark mode button into the menu. System follows the device's setting.
- Accountable now needs an internet connection, for Supabase. The tests still run without one.
- The app deploys to Render's free plan as one web service: FastAPI serves the built frontend and the API, migrations run when it starts, and it answers at its onrender.com address. A render.yaml describes it, with the Supabase settings entered in Render, not written in the file.
- Every unit test, old and new, runs in under a second on this computer, because CI runs on a much slower machine.
- No new dependencies unless the plan makes the case for one.

## Decisions

These were confirmed with the product owner on 25 November 2026 and pin down choices the intent leaves open.

1. **Today and times.** Each person's browser sets their today. Times are stored in UTC and shown in the browser's timezone, and the browser sends its timezone with each request. Late deals, follow-ups, stamped close dates and the dashboard's months follow it, so people in different zones can briefly disagree on what's late. This replaces the spec's server-local date and times without an offset.
2. **Local database.** `npm run dev` uses the local SQLite database, even when `DATABASE_URL` is in `.env`. The shared data in Supabase is used by the deployed app and by the built app run the way Render runs it.
3. **Who added it.** A person's name and initials come from their email: `priya.shah@…` shows as Priya Shah, with the initials PS. The sample data shows "Added by Sample data". There is no profile screen.

## Assumptions

These follow from the decisions but were not confirmed.

- `npm run seed` resets only the local SQLite database and refuses Postgres. Supabase gets the sample data once, when its database is new.
- `npm run dev` still signs in through Supabase Auth. Only the tests and ui-check sign in another way.

## Not in this change

- Roles and permissions: everyone can do everything.
- Moving the data in the local SQLite file to Supabase. Supabase starts with the sample data.
- Signing in with Google, magic links or a password reset.

## Success criteria

1. npm run check passes and never touches Supabase, with or without the settings in .env.
2. Signed out, every page shows the sign-in screen and every API route refuses. Signed in, everything works as before.
3. Every record and activity shows who added it.
4. Search finds an organization, a contact and a deal by part of a name, in any case.
5. The menu's theme choice is remembered, and System follows the device's setting.
6. The built app runs on this computer the way Render runs it, signed in against Supabase.
