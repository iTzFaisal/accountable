# Dark mode: plan

The change is frontend-only. The backend, the API, the database and `npm run seed` are untouched, and no dependency is added: the theme is a browser preference held in React context and expressed through CSS custom properties. Requirement references are to `docs/spec.md` sections 3.5, 3.7, 3.8 and 3.10 and to `intent.md`.

## Files that change

**Theme foundation**

- `frontend/src/styles/tokens.css`: one light and one dark value for every token in spec 3.7, with the light values resolving to today's exact colours; semantic aliases for the banner's existing white text and white-alpha hairline, the hover tint on dark, the toast surface, and the panel, card, control, primary, navigation and floating shadows; `@theme inline` maps the variables to Tailwind utilities so `bg-*`, `text-*`, `border-*`, `shadow-*` and opacity modifiers read the live mode.
- `frontend/src/styles/base.css`: `color-scheme` follows `data-theme`, the focus ring uses the `focus` token, selection uses the `selection` token, and `.panel` uses the themed panel shadow.

**Theme state and first paint**

- `frontend/index.html`: a short inline script before the module reads `localStorage["accountable-theme"]`, falls back to light on a missing, invalid or unreadable value, and sets `data-theme` before the first paint; the `theme-color` meta follows the page colour.
- `frontend/src/lib/theme.ts` (new): the storage key, the `Theme` type, and `readTheme`, `saveTheme` and `applyTheme`, with storage failures swallowed.
- `frontend/src/app/ThemeProvider.tsx` (new): context, state, the synchronous toggle that writes the choice, sets the root attribute and updates state, and the `useTheme` hook.
- `frontend/src/components/layout/ThemeToggle.tsx` (new): the 36 px ghost icon button, moon in light and sun in dark, named "Switch to dark mode" or "Switch to light mode", with a light-header and on-banner tone.
- `frontend/src/app/providers.tsx`: wrap the app in `ThemeProvider`; the Sonner `Toaster` takes its `theme` from context and its background and text from the toast tokens.
- `frontend/src/test/render.tsx`: render `renderAt` and `renderWithProviders` output inside `ThemeProvider`.
- `frontend/src/test/setup.ts`: clear `localStorage` and the root `data-theme` after each test.

**Headers and shell**

- `frontend/src/components/layout/PageHeader.tsx`: place the toggle at the top right, after the page actions, so every page that uses it gains the toggle.
- `frontend/src/features/dashboard/DashboardPage.tsx`: put the toggle at the right edge of the Midnight banner; move the banner's white heading and dividers to the banner tokens.
- `frontend/src/features/dashboard/KpiTile.tsx`: use the banner's strong-text token instead of white.
- `frontend/src/features/pipeline/BoardBanner.tsx`: put the toggle beside + New deal; use the banner strong-text token.
- `frontend/src/app/NotFoundPage.tsx`: add the toggle at the top right of the not-found screen.
- `frontend/src/components/layout/Sidebar.tsx`: use `on-brand` on the active pill, and tokenised hover and shadow.
- `frontend/src/components/layout/SkipLink.tsx`: use `on-brand` on the Sea Green fill.

**Colour sweep**

- `frontend/src/components/ui/Button.tsx`: `on-brand` and `on-alert` labels, `row-hover` for the secondary hover, `alert-button-hover`, and shadow tokens.
- `frontend/src/components/ui/Input.tsx`, `frontend/src/components/ui/Select.tsx`: focus border and ring use the `focus` token.
- `frontend/src/components/ui/Dialog.tsx`: raised surface, `overlay` behind it, and the floating shadow.
- `frontend/src/components/ui/Badge.tsx`: the late pill uses `late-tint` and `alert-text`.
- `frontend/src/components/tables/DataTable.tsx`: row hover uses `row-hover`.
- `frontend/src/components/tables/StatusFilter.tsx`, `frontend/src/components/timeline/ActivityDialog.tsx`: the active pill and segment use the control shadow token.
- `frontend/src/components/timeline/Timeline.tsx`: the row menu sits on `surface-raised` with the floating shadow.
- `frontend/src/components/charts/BarChart.tsx`, `frontend/src/components/charts/LineChart.tsx`: axes, grid, cursor, bars, line, area stops and dots read the CSS variables; tooltips sit on `surface-raised`.
- `frontend/src/components/charts/Funnel.tsx`: stage fills come from the stage tokens, and the value inside a bar uses `on-brand`.
- `frontend/src/lib/stages.ts`: replace the hard-coded `hex` with the matching stage CSS variable, and give the Won badge `on-brand` text.
- `frontend/src/features/pipeline/PipelineColumn.tsx`: tint each open header with `color-mix` over the mode's surface, and use the stage variable for the meter fill.
- `frontend/src/features/pipeline/DealCard.tsx`, `frontend/src/features/pipeline/CardMenu.tsx`: card and overlay shadows from tokens; the menu sits on `surface-raised`.
- Any remaining literal colour in `frontend/src` outside `styles/tokens.css`: the finish line is no `#`, `rgb` or `rgba` in components.

**Tests and proof**

- `frontend/src/lib/theme.test.ts` (new): reading, writing, applying, invalid values, unreadable storage, and the index.html key matching the module.
- `frontend/src/components/layout/ThemeToggle.test.tsx` (new): default light, toggle in both directions, storage write, root attribute, accessible name, and a remount that keeps the saved mode.
- `frontend/src/styles/tokens.test.ts` (new): parse `tokens.css`; lock today's light values; check every text, focus, border and chart pair from spec 3.7 in both modes.
- `frontend/src/app/app.test.tsx`: assert the toggle on the dashboard and the not-found page.
- `e2e/theme.spec.ts` (new): the browser journey.
- `e2e/keyboard.spec.ts`: tab to the toggle, confirm focus is visible, and switch with the keyboard.
- `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` (new): the success-criteria screenshots.
- `docs/STATUS.md`: remove "light mode only", record the theme and the new test counts.
- `docs/changes/dark-mode/plan.md`: this file.

`docs/spec.md` already describes the target. It changes only if the sweep finds a contradiction; semantic aliases resolve to colours already in its token table, so no new palette entry is expected.

## Order of work

**Phase 1 — Tokens and base styles.** Rewrite `tokens.css` around base variables for light, a `[data-theme="dark"]` block for dark, and `@theme inline` utilities. Add the semantic aliases and shadow tokens. Update `base.css`. Write the token test first and keep the light values exactly equal to today's values. Exit: the app looks exactly as before, and the token test proves the contrast pairs.

**Phase 2 — Theme state, storage and first paint.** Add `theme.ts`, `ThemeProvider`, the inline script and the provider/test wiring. No toggle is visible yet, and no `prefers-color-scheme` query is used, so the device setting is ignored. Exit: a hand-written `accountable-theme=dark` in `localStorage` reloads dark without a flash, an invalid value reloads light, and storage that throws still loads light.

**Phase 3 — The toggle in every header.** Add `ThemeToggle`; place it in `PageHeader`, the dashboard and pipeline banners, and the not-found page. Apply the light and on-banner tones. Exit: every route shows the toggle, its name states the target mode, and it works with mouse and keyboard.

**Phase 4 — The colour sweep.** Convert the shell, buttons, inputs, dialogs, menus, toasts, badges, tables, timeline, charts and pipeline to the tokens. Add `surface-raised` to every floating layer, `on-brand` and `on-alert` to labels on solid fills, and the dark shadows. Search for literal colours after each area. Exit: light mode differs only by the toggle; dark mode covers every screen, dialog, menu, toast and chart.

**Phase 5 — End-to-end proof and screenshots.** Add `e2e/theme.spec.ts`, update the keyboard smoke test, and run the full Playwright suite with console and external-request guards. Then capture the dashboard and pipeline in both modes at 1280 × 900 with a one-off Playwright run into `docs/changes/dark-mode/`. Exit: the theme journey passes from a clean browser, and the four screenshots match the running app.

**Phase 6 — Docs and the full check.** Update `docs/STATUS.md`, confirm `docs/spec.md` still matches, run `npm run check`, and make the by-eye pass over every route, dialog and toast in both modes. Exit: `npm run check` is green and the working tree contains only the change.

## Risks

- **Tailwind v4 theming.** Utilities must read variables at use time, not bake in light values. `@theme inline` plus base variables avoids the trap; the E2E computed-style checks catch a utility that stayed light.
- **Light-mode drift.** The light values and semantic swaps must resolve to the exact current colours: the banner white, `#F7FAFA` row hover, the button and card shadows, and Midnight text on Sea Green, Marigold and Coral fills. The token test locks the palette; a side-by-side light screenshot catches the rest.
- **Tight dark pairs.** `info-text` on raised is 4.59:1 and `alert-text` on raised is 5.00:1. Any tuning of `surface-raised` or those text tokens must re-run the contrast test; do not lighten raised without lightening the text.
- **Existing light exceptions.** Light control borders (about 1.43:1) and the Sea Green, Marigold and Coral chart marks (1.62–2.35:1) stay as they are because light mode must look exactly as today. The visible value inside the Cerulean funnel bar is also 3.05:1 in both modes; it stays to preserve light mode, and the same value is repeated in the chart summary and hidden table. The banner's 60% and 65% Sea Mist labels (4.01:1 and 4.43:1) stay for the same reason; spec 3.7 records both text exceptions.
- **Black depth.** Black panels sit darker than the deep teal page, so static panels lose shadows. Depth relies on the page, black, muted and raised steps. The dialog and menus in particular must be checked over the 60% black overlay; raised is the only layer that may carry a black shadow.
- **Toast and chart libraries.** Sonner's `theme` prop and inline style must both move, and Recharts must accept `var(...)` in SVG fills and strokes. The E2E checks a real toast and the computed chart and dialog colours in Chrome.
- **Thin marks.** The expected-revenue meter, funnel bars and timeline discs are small non-text marks. If a track sits too close to its fill in dark mode, use the mode's surface as the track; the by-eye pass checks each at 1024 px.
- **Native controls.** `color-scheme` drives the date picker, select lists, checkboxes and scrollbars. A dark page with a light native popup is a visible miss; the by-eye pass covers every dialog with a date or select.
- **First-paint duplication.** The inline script cannot import the TypeScript module, so the storage key and the `"dark"` value exist in two places. `theme.test.ts` reads `index.html` and compares the key, and the E2E reloads a saved dark choice.
- **Screenshot drift.** Relative times and dates can change between runs. The four screenshots are captured once for the change folder, not written by `npm run check`, so the check stays clean.

## Proof

**Unit tests**

- `frontend/src/lib/theme.test.ts`: no stored value, `"light"`, `"dark"`, an invalid value and a storage call that throws; `saveTheme` writes and swallows failure; `applyTheme` sets the root attribute; the key in `index.html` matches the module.
- `frontend/src/components/layout/ThemeToggle.test.tsx`: light by default; the name is "Switch to dark mode"; a click writes `dark`, sets `data-theme="dark"` and renames the button; a second click returns to light; mounting with a saved `dark` starts dark; unmounting and mounting again keeps dark; `PageHeader` renders the toggle beside its actions.
- `frontend/src/styles/tokens.test.ts`: both modes define every token; the light values equal today's palette; body and small text meet 4.5:1 on page, surface, muted and raised; `on-brand` meets 4.5:1 on Sea Green, Marigold and Coral; `on-alert` meets 4.5:1 on `alert-button` and its hover; `alert-text` meets 4.5:1 on `late-tint`; focus meets 3:1 on page, surface, muted, raised and sidebar; the dark control border and every dark chart mark meet 3:1.
- `frontend/src/app/app.test.tsx`: the dashboard and the not-found page each expose the toggle, and the error boundary still recovers.
- Existing page, component and API tests still pass, with `ThemeProvider` in the test wrapper and the setup clearing the saved choice between tests.

**End-to-end tests**

- `e2e/theme.spec.ts`, "starts light, follows the toggle, and remembers the choice": no saved value lands light; the toggle switches to dark; the body is `#04232E`, a panel is black, a chart uses the dark grid, a dialog is `#16414E`, and a failed mutation shows a raised toast; reload keeps dark; navigating to the pipeline keeps dark; the toggle returns to light and the white panels return.
- `e2e/theme.spec.ts`, "the toggle is on every page": `/`, `/organizations`, `/contacts`, `/deals`, `/pipeline` and an unknown address each show the button, and the not-found toggle switches the mode.
- `e2e/theme.spec.ts`, "a saved dark choice is applied before the first paint": with `localStorage` seeded before navigation, `html[data-theme="dark"]` is present at `domcontentloaded`.
- `e2e/keyboard.spec.ts`: tab to the toggle, see a visible focus ring, press Enter, and confirm the mode and accessible name change.
- The full Playwright suite passes with no console errors and no request leaving localhost, in light and dark.

**Checks, screenshots and artefacts**

- `npm run check` is green, including the 80% coverage floor.
- `npm run format` leaves no changes.
- A repository search finds no literal colour in `frontend/src` outside `frontend/src/styles/tokens.css`.
- `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png` and `pipeline-dark.png` are in `docs/changes/dark-mode/`.
- The by-eye pass covers every section, detail page, dialog, card menu, toast, chart and the not-found page in both modes at 1280 px and 1024 px.
