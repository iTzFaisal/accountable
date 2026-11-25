# Quality and testing

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

Q1–Q3, the visual and accessibility bar, are in [design.md](design.md).

## Requirements

- **Q4** No errors appear in the browser console during normal use in either mode.
- **Q5** Before a change is done, the app is used end to end in Chrome, every section and action, in both modes, by eye.
- **Q6** `npm test` runs backend unit tests, frontend unit tests and Playwright end-to-end tests, and fails if any fail or if unit-test coverage is below 80%. Tests use their own database.
- **Q7** `npm run check` runs every quality gate and fails if any fails: Prettier and ESLint with the recommended TypeScript, React Hooks and accessibility rules, ruff format and ruff check, `tsc`, `ty`, gitleaks, and `npm test`. ESLint and ruff reject any function with a cyclomatic complexity above 15. `npm run check:quick` omits the end-to-end tests, and `npm run format` fixes formatting.
- **Q8** Hooks catch problems before they leave the machine. A lefthook `pre-commit` hook formats the staged files and re-stages them, then runs frontend and backend lint, frontend and backend types, and gitleaks on the staged change; it does not run the tests. A coding-agent plugin runs `npm run check:quick` when a turn finishes and sends a failure back once, then lets the agent stop. Another plugin blocks edits to `.env` and its variants, except `.env.example` and `.env.sample`.
- **Q9** Two project subagents support a change without changing anything themselves. `reviewer` reviews the current branch against `docs/REVIEW.md` and reports Important findings and at most five nits, using only read-only commands. `ui-check` opens every page and the key dialogs in the running app in Chrome through the Playwright CLI, in light and dark at laptop widths, compares them with the brand skill and section 3.7, and saves its screenshots in `.playwright-cli/`, which is git-ignored. Neither edits code, and the reviewer never formats, tests or commits.

## Testing (3.10)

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
