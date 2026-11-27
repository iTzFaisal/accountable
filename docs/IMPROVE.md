# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look back at the change: the review's Important findings, its nits, what the person corrected and what the checks missed. Include anything the person caught from outside steps, such as course or provider deploy notes, that the spec and plan never mentioned: the reviewer only checks against the spec, so it can't flag those. Put the missing detail in the area file in `docs/specs/` as well as in the code. Say whether each was a one-off or the second time; record the one-offs in `docs/STATUS.md` and don't turn them into rules.
2. For a mistake that has happened twice, add the correction where it will be acted on:
   - a reviewer check in `docs/REVIEW.md` or a rule in `AGENTS.md`;
   - a change to `docs/STANDARDS.md`, suggested for the person to make;
   - a check the tools can enforce, with proof that it fails before the fix and passes after.
   Name the exact file, pass or check; a vague rule will not be followed.
3. If a finding was resolved by recording an exception instead of changing behaviour, make `docs/spec.md`, the change's `intent.md` and `plan.md` say the same thing.
4. Remove anything out of date, including the "Improving the harness" paragraph in `docs/STATUS.md`, and any "left for later" item in its "Checks done" list that has since been fixed. Test counts belong only in the dated entries under "Checks done", never in "Test it", where they go stale.
5. Leave commits to the person.
6. Improve this file last, so the next round starts from what this one learned.
