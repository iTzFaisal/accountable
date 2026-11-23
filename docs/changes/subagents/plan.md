# Reviewer and UI-check subagents: plan

## Files that change

- `.opencode/agents/reviewer.md`: the review prompt, the six `docs/REVIEW.md` passes, the severity rules and the read-only permission allowlist.
- `.opencode/agents/ui-check.md`: the browser-check prompt, the page and dialog list, the light/dark and 1024 px passes, the screenshot path and the no-edit permissions.
- `docs/spec.md`: Q9 for the two subagents, the architecture's quality tooling and code layout, and a Subagents paragraph in 3.10.
- `AGENTS.md`: where the subagents live and when to use them.
- `docs/STATUS.md`: the new subagents and the smoke-run proof.
- `.gitignore`: `.playwright-cli/`, so the screenshots stay local.
- `docs/changes/subagents/intent.md` and `plan.md`: this change.

## Order of work

1. Write both agent files. Keep the prompts specific enough to run without the main agent's context, and put the read-only guarantees in permissions as well as words.
2. Update the spec, `AGENTS.md` and `STATUS.md`.
3. Smoke-run `reviewer` on this branch and `ui-check` on the Dashboard in light and dark. Fix the agent definitions if either fails.
4. Run `npm run check` and record the proof in `docs/STATUS.md`.

## Risks

- V2 reads agents from `.opencode/agents/<name>.md`. The singular `.opencode/agent/` is the V1 path and would not load; check the agents actually appear to the subagent tool.
- A shell allowlist can be too narrow to finish a review or too wide to guarantee read-only. Keep it to Git inspection and text reading; if a check needs more, report what could not be done.
- `ui-check` runs against the real database. It must never click Save, Create, Delete or Confirm; only open and cancel.
- Ports 5173 and 8000 may already be in use. Use a running app and leave it; if it starts the servers, it stops only those.
- Screenshots are git-ignored and must not become committed artefacts.
- The subagent prompts repeat project rules that already live in `AGENTS.md`. Keep the duplication short; the source documents still win.

## Proof

- The subagent tool lists both agents and a smoke run of each returns a report in the required shape.
- `reviewer` reports no edits, and its allowlist denies output flags, `--no-index`, redirections and `tee`, so no allowed command can write.
- `ui-check` saves its screenshots under `.playwright-cli/`; `git status --short` shows no new project files from the run.
- The reviewer's first pass found the allowlists too broad and the spec overclaiming; both are fixed before the merge.
- `npm run check` is green.
