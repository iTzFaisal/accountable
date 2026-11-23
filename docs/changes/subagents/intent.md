# Reviewer and UI-check subagents

## Problem

`docs/REVIEW.md` sets out the passes every change gets, but nothing runs them consistently; a review depends on the person remembering the policy and covering every pass. The same is true of the visual check: the brand skill, `docs/spec.md` and the theme tokens describe the bar, but the page-by-page look is ad hoc, with no fixed page list and no saved evidence. Checks that are left to memory miss the same things twice.

## Proposed outcome

Two project subagents in `.opencode/agents/`:

- `reviewer` reads the current branch and its `docs/changes/<branch>/` folder, makes every pass in `docs/REVIEW.md`, and reports Important findings and at most five nits with file and line references. It is read-only: edits are denied, and its shell allowlist covers Git inspection, grep and reading files.
- `ui-check` starts the app if it is not already running, opens every page and the key dialogs in Chrome through the Playwright CLI, in light and dark at 1280 px, checks Dashboard and Pipeline at 1024 px, compares each screen with the brand skill and section 3.7 of `docs/spec.md`, and reports with screenshot references. It saves screenshots in `.playwright-cli/`, which is git-ignored. It changes no code and no records.

Both run in child sessions through the subagent tool. Neither commits; the person owns commits.

## Constraints

- `reviewer` never changes anything. Its permissions deny edits and every shell command outside a read-only allowlist.
- `ui-check` denies edits. It may run the app, the Playwright CLI and read-only curl, and it writes screenshots only under `.playwright-cli/`.
- No new dependencies. The installed Chrome, `playwright-cli` and the existing npm scripts are enough.
- `.playwright-cli/` stays git-ignored and its screenshots are evidence, not committed files.
- The app's real database is not a test fixture: `ui-check` may open forms and confirmations but never saves or deletes a record.

## Success criteria

- `reviewer` is available as a project subagent and returns a review with the six `docs/REVIEW.md` passes, Important findings and at most five nits, each with file and line references.
- `ui-check` is available as a project subagent and returns a report covering every page in light and dark, with screenshots saved under `.playwright-cli/`.
- Neither can edit project files, and `reviewer` cannot run a shell command that writes.
- A smoke run of each subagent completes, `npm run check` is green, and `docs/spec.md`, `docs/STATUS.md` and `AGENTS.md` describe the subagents.
