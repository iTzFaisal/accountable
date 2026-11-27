# Pipeline

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

Stages and the deal rules are in [deals.md](deals.md).

## Decisions

- **Decision 7. Closed columns.** Won and Lost show every closed deal, seeded newest close date first, then ordered by position like every other column.

## Requirements

- **P1** Six columns in stage order: New, Qualified, Proposal, Negotiation, Won, Lost. Each column lists its deals as cards.
- **P2** Dragging a card to another column changes its stage. Dragging within a column changes its place. A card can be dropped anywhere, including between cards, and stays where it was dropped after a refresh.
- **P3** The board shows the total value, expected revenue and count of open deals; each open column shows its own value, expected revenue and count. Figures change as soon as a card moves.
- **P4** A deal can be added straight into a column and starts at that stage.
- **P5** Late cards stand out.
- **P6** Every move and reorder is possible from the keyboard without dragging.

## Business rules (3.3)

| Rule | Behaviour |
|---|---|
| **BR14 Position** | Positions are 1..n within a stage in display order. A drop is an index in the target column after the card is removed from its old place. The service inserts the card, renumbers the target column and renumbers the source column when it differs, in one transaction, under BR22 in [data-and-api.md](data-and-api.md) so that two people moving cards at once cannot leave duplicate or missing positions. New and stage-edited cards go to the end of the target column. Deleting a card renumbers its column. |

## API (3.4)

The move route, `PATCH /api/deals/{id}/move`, is in [deals.md](deals.md).

| Method | Path | Returns |
|---|---|---|
| GET | `/api/pipeline` | All six columns, their cards and the board totals |

```json
{
  "today": "2026-11-18",
  "totals": {
    "open_value_cents": 65600000,
    "open_expected_cents": 22200000,
    "open_deals": 19
  },
  "columns": [
    {
      "stage": "new",
      "label": "New",
      "is_open": true,
      "deal_count": 6,
      "value_cents": 24000000,
      "expected_cents": 2400000,
      "deals": []
    }
  ]
}
```

Cards are the deal response shape, ordered by position in every column. The seed gives Won and Lost cards positions that put the newest close dates first; after that, a card stays where it is dropped like any other.

## Screen (3.6)

```text
Pipeline                                                       [+ New deal]
Open pipeline $656,000 · Expected revenue $222,000 · 19 open deals

┌ New 6 ────────┐ ┌ Qualified 5 ──┐ ┌ Proposal 4 ───┐ ┌ Negotiation 4 ┐ ...
│ $240,000      │ │ $180,000      │ │ $96,000       │ │ $140,000      │
│ ┌───────────┐ │ │ ┌───────────┐ │ │ ┌───────────┐ │ │ ┌───────────┐ │
│ │ Fleet     │ │ │ │ Website   │ │ │ │ ERP       │ │ │ │ Renewal   │ │
│ │ $48,000   │ │ │ │ $24,000   │ │ │ │ $60,000   │ │ │ │ $80,000   │ │
│ │ 3 days late│ │ │ │ 10% · Feb │ │ │ │ 50% · Jan │ │ │ │ 75% · Dec │ │
│ └───────────┘ │ │ └───────────┘ │ │ └───────────┘ │ │ └───────────┘ │
│ [+ Add deal]  │ │ [+ Add deal]  │ │ [+ Add deal]  │ │ [+ Add deal]  │
└───────────────┘ └───────────────┘ └───────────────┘ └───────────────┘
```

- Six columns of 300 px, 16 px apart, horizontally scrollable. Open columns show count, value and expected revenue; Won and Lost show count and value only. The board header shows the three open totals.
- Columns are surface-muted panels with a subtle inset feel, no outline. Cards are in the surface colour (white in light mode, black in dark mode), rounded, with the deal name, organization, value, probability, close date, main contact and a late pill when late. A card menu opens on the kebab button with Edit, Delete, Move up, Move down and Move to stage.
- Pointer drag uses dnd-kit with a 6 px activation distance and a drag overlay. A dashed Sea Green insertion line shows the drop point. Dropping optimistically reorders, then persists. A failed move restores the previous board and shows "Couldn't move the deal. Try again." If someone else has deleted the deal, it shows "This record no longer exists." and refreshes.
- Keyboard users open the card menu and choose Move up, Move down, or Move to stage. The app calls the same move endpoint and announces the result in a polite live region: "Website redesign moved to Proposal, position 2 of 4." This is the keyboard equivalent of dragging, and it is tested.
- A move into Won or Lost follows BR5 and BR6; if a contact was promoted, a toast says so. A late card moving to Won stops being late because it is no longer open.
- "+ Add deal" in a column opens the deal dialog with that stage preselected. Cards in Won and Lost are seeded newest close date first, then follow position like every other column. Closed cards are muted slightly.
- The banner starts below the top bar. In dark mode the banner keeps its Midnight fill, the columns take the muted surface and the cards turn black.

## Components and states (3.8)

| Component | States | Notes |
|---|---|---|
| Pipeline column | open, closed, empty, drop target | Totals in the header |
| Deal card | default, dragging, late, closed, menu open | Grab cursor, keyboard menu |
| Card menu | closed, open | Edit, Delete, Move up, Move down, Move to stage |

## Assumptions (3.11)

- The pipeline's Won and Lost columns show all closed deals, seeded newest close date first and then ordered by position like every other column.
