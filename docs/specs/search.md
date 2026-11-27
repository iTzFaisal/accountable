# Search

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

The search box in the top bar. Each section table keeps its own search, in [tables-and-forms.md](tables-and-forms.md).

## Requirements

- **SR1** A search box in the top bar of every signed-in page finds organizations, contacts and deals by any part of their name, in any case.
- **SR2** Results are grouped by type and each opens its record's page.
- **SR3** It works by mouse and by keyboard alone.
- **SR4** Results are the same on SQLite and Postgres.
- **SR5** A slow reply never replaces the results of a newer search.

## Business rules (3.3)

| Rule | Behaviour |
|---|---|
| **BR21 Search all records** | Matches names only, by BR15's rule in [data-and-api.md](data-and-api.md): trimmed, literal, ignoring case. An empty search finds nothing. Each group has at most 5 records: names that start with the text first, then by lower-cased name in binary order, then id. `has_more` says whether the group has others. |

## API (3.4)

| Method | Path | Returns |
|---|---|---|
| GET | `/api/search?q=` | The three groups; a `q` over 120 characters is a `422` |

```json
{
  "organizations": {
    "items": [{"id": 3, "name": "Northwind Logistics", "detail": "Logistics"}],
    "has_more": false
  },
  "contacts": {"items": [], "has_more": false},
  "deals": {"items": [], "has_more": false}
}
```

`detail` is the industry for an organization, the organization's name for a contact, and the organization's name and stage label for a deal, such as "Northwind Logistics · Proposal". It is null when there is nothing to show.

## Screen (3.6)

```text
Search all records [ north                               ×]
                   ┌───────────────────────────────────────┐
                   │ Organizations                         │
                   │ Northwind Logistics         Logistics │
                   │ Deals                                 │
                   │ Northern rollout       Contoso · New  │
                   │ Show all in Deals                     │
                   └───────────────────────────────────────┘
```

- The visible label is "Search all records", with the placeholder "Organization, contact or deal". The box is up to 420 px wide, takes at most 120 characters, and has a clear button.
- Typing searches after 250 ms. Results open below the box on the raised surface, with groups in the order Organizations, Contacts, Deals, and empty groups left out.
- Each result shows its type's navigation icon, its name and its detail. Long text is shortened with an ellipsis.
- A group with more ends with "Show all in Contacts", or the group's own section, which opens that section's table with the same search.
- It is an ARIA combobox with a listbox: Down and Up move the highlight and wrap, Enter opens the highlighted row, or the first when none is highlighted, and Esc closes the results, then clears the text on a second press. Tab leaves and closes. The number of results is announced politely.
- Opening a result clears and closes the box. Returning to a box with text reopens its results.
- Nothing found: "No records match your search." While loading, the last results stay, or "Searching" shows on a first search. Failure: "Couldn't search." with Retry.

## Components and states (3.8)

| Component | States | Notes |
|---|---|---|
| Search all records | idle, searching, results, no match, error | Combobox, 250 ms debounce |

## Assumptions (3.11)

- Emails, phone numbers, notes and activities are not searched here; the section tables search more fields, so "Show all" can list more than the name matches.
