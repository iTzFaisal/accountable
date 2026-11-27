# Dashboard

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

## Decisions

- **Decision 1. Funnel.** The open pipeline only, cumulative by stage position: an open deal counts in New and in every stage up to where it sits. Won and Lost are excluded. There is no historical period.
- **Decision 4. Dashboard period and today.** Calendar months, the last 12 including the current one. "Today" is the date in the person's browser (decision 10, in [data-and-api.md](data-and-api.md)). Follow-ups are overdue before today and upcoming from today through day 7.

## Requirements

- **D1** Dashboard is the landing page and is alive on first start with sample data.
- **D2** Four figures: revenue won this month, deals won this month, value of open deals, and expected revenue of open deals. Money always shows its currency.
- **D3** A bar chart shows deals won per month for the last 12 months.
- **D4** A line chart shows revenue won per month for the last 12 months.
- **D5** A funnel visual shows the open pipeline by stage: value and deal count at or past each open stage.
- **D6** Recent activity lists the latest 8 events across all records, including automatic stage changes, each linking to its record. An activity says who added it.
- **D7** Follow-ups lists incomplete activities due today or in the next seven days, with overdue ones above them. Each can be marked done from the dashboard.
- **D8** Every figure matches the database and updates after a change without a manual reload.
- **D9** Each chart has an accessible text summary and a visually hidden table of its values.

## API (3.4)

| Method | Path | Returns |
|---|---|---|
| GET | `/api/dashboard` | Figures, 12 months, funnel, follow-ups, recent activity |

The dashboard response:

```json
{
  "today": "2026-11-18",
  "kpis": {
    "revenue_won_this_month_cents": 8400000,
    "deals_won_this_month": 2,
    "open_pipeline_cents": 65600000,
    "expected_revenue_cents": 22200000
  },
  "months": [
    {"month": "2026-10", "label": "Oct", "deals_won": 1, "revenue_cents": 4200000}
  ],
  "funnel": [
    {"stage": "new", "label": "New", "deal_count": 19, "value_cents": 65600000}
  ],
  "follow_ups": {
    "overdue": [
      {
        "id": 31,
        "type": "call",
        "description": "Call about the renewal",
        "due_date": "2026-11-15",
        "subject": {"type": "contact", "id": 8, "name": "Priya Shah"}
      }
    ],
    "upcoming": []
  },
  "recent": [
    {
      "kind": "stage_change",
      "id": 9,
      "from_stage": "proposal",
      "to_stage": "negotiation",
      "title": "Moved from Proposal to Negotiation",
      "changed_at": "2026-11-18T14:05:00Z",
      "subject": {"type": "deal", "id": 12, "name": "Website redesign"}
    }
  ]
}
```

`months` always has exactly 12 entries, oldest first, with zeros where nothing was won. Won deals are grouped by close date, and the KPI figures use the current calendar month. `funnel` has the four open stages in order and counts open deals at or past each stage. `recent` has at most 8 items, newest first, with ties broken by id. Activity items in `recent` use `kind: "activity"` with `type`, `description`, `occurred_at`, `added_by` and the same `subject`. "This month", the 12 months and the follow-up window follow the request's today (BR17).

## Screen (3.6)

```text
┌──────────────┬──────────────────────────────────────────────────────────┐
│ Accountable. │ Search all records [                 ]              (PS) │
│              │ Dashboard                                                │
│              │ Your sales at a glance.                                  │
│ Dashboard    │ ┌────────────┬────────────┬────────────┬───────────────┐  │
│ Organizations│ │ Revenue    │ Deals won  │ Open       │ Expected      │  │
│ Contacts     │ │ this month │ this month │ pipeline   │ revenue       │  │
│ Deals        │ │ $84,000    │ 2          │ $656,000   │ $222,000      │  │
│ Pipeline     │ └────────────┴────────────┴────────────┴───────────────┘  │
│              │ ┌──────────────────────────┬───────────────────────────┐ │
│              │ │ Deals won                │ Revenue won               │ │
│              │ │ bar chart, 12 months     │ line chart, 12 months     │ │
│              │ └──────────────────────────┴───────────────────────────┘ │
│              │ ┌──────────────────────────┬───────────────────────────┐ │
│              │ │ Pipeline by stage        │ Follow-ups                │ │
│              │ │ funnel bars, 4 stages    │ overdue + next 7 days     │ │
│              │ └──────────────────────────┴───────────────────────────┘ │
│              │ ┌────────────────────────────────────────────────────────┐ │
│              │ │ Recent activity                                        │ │
│              │ └────────────────────────────────────────────────────────┘ │
└──────────────┴──────────────────────────────────────────────────────────┘
```

- Header: "Dashboard" and the Instrument Serif line "Your sales at a glance." in muted ink. The banner starts below the top bar.
- The banner keeps its Midnight fill in both modes; the panels, charts and follow-ups use the mode's tokens.
- KPI panels: small label, large mono figure, and a short line of context such as "2 deals" or "19 open deals". No sparkline; the charts below carry the trend.
- Charts: side by side at 1280 px, stacked below 1180. Each panel has a title, a "Last 12 months" subtitle, and a tooltip. Axes are quiet, with no chart border or legend when there is one series.
- Funnel: four horizontal tapered bars, New at the top, with stage name, value in mono, deal count, and the share of the New value retained. The bar widths are proportional to value; when the New value is 0, the share shows a dash. Colours follow the stage table in [deals.md](deals.md).
- Follow-ups: grouped with "Overdue" (Raspberry dot) and "Next 7 days" (Marigold dot). Each row has a checkbox, the description clamped to two lines, the subject as a link, and a due label. Marking done removes the row and updates the count. Empty: "No follow-ups due."
- Recent activity: one row per event with a tinted type icon, a sentence, the subject link and a relative time. An activity adds "Added by Priya Shah" to the line with the time. Empty: "Nothing has happened yet."
- The page refetches after any mutation, so a won deal or a new follow-up changes the figures without a reload.

## Components and states (3.8)

| Component | States | Notes |
|---|---|---|
| KPI tile | value, loading | Mono figure |
| Chart | loading, data, empty, error | Summary and hidden table; tokens in both modes |
| Funnel | data, empty | Four open stages |
| Follow-up row | overdue, upcoming, done pending | Checkbox with a full label |

## Assumptions (3.11)

- The dashboard's 12-month window moves with the calendar, so a won deal whose close date is later edited moves to the month of its new date.
- The funnel is the current open pipeline, counted cumulatively by stage, not a historical conversion report.
