# Dashboard and pipeline mockups

Three design directions for the Accountable MVP. Each HTML file shows the dashboard and the pipeline board as two framed screens, follows the tokens and components in `docs/spec.md` section 3.7, and uses the brand fonts, colours and tone.

**Chosen:** 02 Signal.

| Direction | File | Screenshot | Idea |
|---|---|---|---|
| 01 Desk | `01-desk.html` | `01-desk.png` | Quiet and ordered. One continuous KPI strip, one wide chart column, a two-column activity ledger, numbered pipeline stages. |
| 02 Signal (chosen) | `02-signal.html` | `02-signal.png` | The month's numbers on Midnight, with the revenue chart breaking the panel edge and a meter for each column's expected share. |
| 03 Ledger | `03-ledger.html` | `03-ledger.png` | An analytical scoreboard beside a hero revenue chart, a wider funnel, and a pipeline value rail above columns led by their count. |

## Viewing

Open any HTML file in Chrome. The fonts are embedded in `fonts.css` as data, so the mockups work offline. `mockup.css` holds the brand tokens and shared components; each HTML file adds its own composition in a small style block.

The screenshots are full-page captures at 1944 px wide, taken in Chrome with Playwright. Regenerate one with:

```sh
npx playwright screenshot --channel=chrome --viewport-size="1944,1000" --full-page 01-desk.html 01-desk.png
```

The chosen direction, Signal, is recorded in `docs/spec.md` section 3.7.
