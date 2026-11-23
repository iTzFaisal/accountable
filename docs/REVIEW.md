# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches spec.md and the change's plan.md:** the change does what those documents say, with nothing missing and nothing extra.
- **Described by spec.md:** flag any code that `docs/spec.md` doesn't describe, whether the change adds it or it was already there.
- **Follows STANDARDS.md:** check the change against the coding guidelines in `docs/STANDARDS.md`; tests assert user-visible behaviour, not Tailwind classes or component internals.
- **Contrast and colour tokens:** for every colour token the change adds or uses, check its contrast against every surface it appears on — page, surface, muted, raised and sidebar — including borders, focus rings and chart marks. A token that passes against its own fill can fail against the surface behind it. When a change states a global contrast rule, list every existing pair it covers and record any exception in `docs/spec.md`, the change's intent and its plan together.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
