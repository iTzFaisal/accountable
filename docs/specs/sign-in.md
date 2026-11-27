# Sign-in and people

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

The settings and Supabase's own set-up are in [hosting.md](hosting.md). The stand-in the tests sign in through is in [quality.md](quality.md).

## Decisions

- **Decision 12. Who added it.** A person's name and initials come from their email: `priya.shah@…` shows as Priya Shah, with the initials PS. The sample data shows "Added by Sample data". There is no profile screen.

## Requirements

- **SI1** Signed out, every page shows the sign-in screen and every API route refuses.
- **SI2** A person signs in with the email and password of their Supabase Auth account. There is no sign-up page, and people are added in Supabase's dashboard.
- **SI3** The backend checks the token on every API request and takes the person from it, never from the request's body, query or other headers.
- **SI4** The browser holds only the publishable key and the person's own session. No secret key is used anywhere.
- **SI5** A session survives a reload and a browser restart, and renews itself while the app is in use.
- **SI6** Sign out ends the session in that browser, in all its tabs, and clears the data it had loaded. Other devices stay signed in.
- **SI7** When a session can't be renewed, the sign-in screen returns and says so; signing in goes back to the same page.
- **SI8** Every organization, contact, deal and activity stores who added it and who last changed it.
- **SI9** Organization, contact and deal pages and every activity in a timeline show who added them.
- **SI10** Everyone signed in can do everything.

## Architecture (3.1)

- supabase-js signs in, keeps the session in the browser and renews it. It takes the project URL and publishable key from `/config.json`. The API client sends the access token as `Authorization: Bearer …`.
- The backend checks each token with PyJWT against the project's public keys at `{SUPABASE_URL}/auth/v1/.well-known/jwks.json`: the signature (ES256 or RS256 only), expiry, the issuer `{SUPABASE_URL}/auth/v1` and the audience `authenticated`. The token must carry a subject and an email and must not be anonymous. Public keys are cached for at most 10 minutes, and an unknown key id fetches them again, at most once every 30 seconds.
- The check is one dependency on the whole `/api` router, so a new route cannot miss it.
- Tables are reached only through the backend. Every table has row-level security on with no policies, so Supabase's own Data API gives nothing to someone holding the publishable key.

## Data (3.2)

| Table | Column | Type | Rules |
|---|---|---|---|
| people | id | TEXT | Primary key; the token's subject, or `sample-data` |
| | email | TEXT | Lower case; null only for `sample-data` |

`organizations`, `contacts`, `deals` and `activities` each have `added_by_id` and `changed_by_id`, foreign keys to `people`. They are null only on records made before sign-in existed, in a local database that has been upgraded. Stage changes store neither.

## Business rules (3.3)

| Rule | Behaviour |
|---|---|
| **BR19 Who added and changed** | Creating a record sets both to the signed-in person. Any later change sets `changed_by_id` and `updated_at` together: an edit, a move or reorder of the deal itself, marking a follow-up done, or a promotion, which counts as the person who saved the deal. Neither changes on a neighbour that is only renumbered, or on a deal whose main contact was deleted. Added by never changes. |
| **BR20 Person's name** | Take the email before the `@`, drop anything from a `+`, and split at dots, hyphens and underscores. Each part starts with a capital and continues in lower case, joined by spaces. Initials are the first letters of the first and last parts, or one letter for a single part. If nothing is left, the name is the whole email and the initial its first letter. `sample-data` is "Sample data". |

A person's row is added the first time they save something, and its email follows the token from then on. It stays when the account is removed in Supabase, so their records keep their name.

## API (3.4)

| Method | Path | Returns |
|---|---|---|
| GET | `/api/me` | The signed-in person |

```json
{"id": "5c0f7c1e-0d8a-4f0e-9a55-2f6f1f4d7a10", "email": "priya.shah@acme.test", "name": "Priya Shah", "initials": "PS"}
```

Record responses, and activities in timelines and recent activity, carry `added_by` and `changed_by` where their area file says so, each `{"id", "name"}` or null. Nobody else's email is sent to the browser. These fields are ignored if a request sends them.

| Case | Response |
|---|---|
| No token, or one that fails the check | `401` `{"detail": "Sign in to continue."}` with `WWW-Authenticate: Bearer` |
| The public keys can't be reached and none are cached | `503` `{"detail": "Sign-in can't be checked right now. Try again."}` |

On a 401 the client renews the session once and repeats the request; if that fails too, it shows the sign-in screen. A 503 or a lost connection is an ordinary error and does not sign anyone out.

## Screen (3.6)

```text
                    Accountable.
             Your sales at a glance.
        ┌──────────────────────────────┐
        │ Sign in                      │
        │ Email                        │
        │ [                          ] │
        │ Password                     │
        │ [                          ] │
        │ [          Sign in         ] │
        │ Need an account? Ask the     │
        │ person who runs Accountable. │
        └──────────────────────────────┘
```

- The look is in section 3.7, in [design.md](design.md). The tagline is Instrument Serif. There is no sidebar, top bar or skip link, and the theme chosen in this browser applies.
- The form has a main landmark and an h1. Email is focused first; the fields use `autocomplete` values `username` and `current-password`. Enter submits. The button is disabled and reads "Signing in" while the request runs.
- Empty fields say "Enter your email address." and "Enter your password.". Other errors sit above the button in `alert-text`, are announced, and keep the email:

| Case | Message |
|---|---|
| Wrong email or password | "That email and password don't match. Try again." |
| Too many tries | "Too many tries. Wait a few minutes and try again." |
| Supabase can't be reached, or any other failure | "Couldn't sign in. Check your connection and try again." |
| Session ended (SI7) | "Your session has ended. Sign in again." |

- "Added by" reads "Sample data" for the sample data and "Before sign-in" when the stored person is null.
- While a saved session is being checked, the page shows a quiet loading state: neither the app nor the sign-in form flashes. If `/config.json` can't be loaded, it shows "Couldn't load Accountable." with Retry.

## Components and states (3.8)

| Component | States | Notes |
|---|---|---|
| Sign-in form | default, field errors, submitting, refused, session ended | Labelled fields |
| Session check | checking, failed | Before the first screen |

## Assumptions (3.11)

- Removing someone in Supabase stops their session renewing. A token they already hold works until it expires, an hour at Supabase's default.
- Two people whose emails have the same part before the `@` show the same name.
- Stage changes record no person, because the change names organizations, contacts, deals and activities.
- Who last changed a record is stored and returned but not shown.
