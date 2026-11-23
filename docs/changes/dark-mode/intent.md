# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

These were confirmed with the product owner on 22 November 2026 and pin down choices the intent leaves open.

1. **Toggle placement.** The toggle sits at the top right of every page header, beside that page's actions. It is not in the sidebar, so the spec's 232 px sidebar keeps the wordmark and five nav items and nothing else.
2. **Remembering the choice.** The choice lives in the browser's `localStorage`. A reload or an app restart keeps it, and a browser with no stored choice starts in light mode, so light remains the default. Another browser profile starts in light mode too.
3. **Contrast.** Body and small text meet at least 4.5:1 against their background, apart from two existing light-mode values that stay to keep light mode exactly as today: the banner's 60% and 65% Sea Mist labels (4.01:1 and 4.43:1) and the value inside the Cerulean funnel bar (3.05:1). Both are recorded in spec 3.7, and the funnel value is repeated in the chart summary and hidden table. Large text, borders, focus rings and chart marks meet at least 3:1. These are the WCAG AA ratios, checked against the tokens in both modes.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
