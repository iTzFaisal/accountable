# Organizations

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

## Decisions

- **Decision 6. Organization deletion and external deals.** Deals in other organizations whose main contact belongs to the deleted organization survive with no main contact. The confirmation gives the count and names up to three.

## Requirements

- **O1** The table lists name, industry, website, contact count and deal count, with search, sort, add, edit and delete.
- **O2** Name is required. Website, industry and notes are optional.
- **O3** The detail page shows the organization's fields and notes, its contacts and its deals, who added it, with links to each and add buttons that preselect the organization.
- **O4** Deleting an organization deletes its contacts, its deals and the activities and stage changes of those deals and contacts, and unlinks its contacts from any deal elsewhere. The confirmation gives the counts and names the deals left without a main contact.

## Data (3.2)

| Table | Column | Type | Rules |
|---|---|---|---|
| organizations | id | INTEGER | Primary key |
| | name | TEXT | Required, trimmed, 1–120 characters |
| | website | TEXT | Optional, 200 max, stored with `https://` when no scheme is given |
| | industry | TEXT | Optional, 80 max |
| | notes | TEXT | Optional, 2000 max, shown with line breaks preserved |
| | created_at, updated_at | TEXT | UTC ISO datetime, seconds |
| | added_by_id, changed_by_id | TEXT | FK people; BR19 in [sign-in.md](sign-in.md) |

## Business rules (3.3)

| Rule | Behaviour |
|---|---|
| **BR11 Delete organization** | Delete its deals and their activities and stage changes; delete its contacts and their activities; deals elsewhere that those contacts led keep their row and get `main_contact_id = NULL`; delete the organization. Counts in the confirmation exclude stage changes. |

## API (3.4)

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/organizations` | List with `q`, `sort`, `dir`, `page` |
| POST | `/api/organizations` | Create |
| GET | `/api/organizations/{id}` | Detail with contacts and deals |
| PATCH | `/api/organizations/{id}` | Partial update |
| GET | `/api/organizations/{id}/deletion` | Cascade preview |
| DELETE | `/api/organizations/{id}` | Delete, returns 204 |

Sort fields: `name`, `industry`, `website`, `contact_count`, `deal_count`, `created_at`. Search fields: name, industry, website. Contact and deal counts are computed for every list row.

```json
{
  "name": "Northwind Logistics",
  "website": "https://northwind.example",
  "industry": "Logistics",
  "notes": "Renewal in Q1."
}
```

Every organization response carries `added_by` and `changed_by`, described in [sign-in.md](sign-in.md). The detail response adds `contacts` (id, name, job title, email, status) sorted by name, and `deals` (id, name, stage, stage label, value, close date, main contact, late flag) sorted by close date, newest first.

Deletion preview for an organization returns `unlinked_deals` for deals outside the organization whose main contact is one of its contacts:

```json
{
  "organization": {"id": 3, "name": "Northwind Logistics"},
  "contacts": 3,
  "deals": 4,
  "activities": 9,
  "unlinked_deals": [
    {"id": 17, "name": "Fleet upgrade"},
    {"id": 22, "name": "Route planning"}
  ]
}
```

### Validation

| Field | Rule | Message |
|---|---|---|
| website | Optional; bare domain gets `https://`; must parse as http(s) URL | "Enter a valid website address." |

## Screens (3.6)

### Organization detail

```text
Organizations / Northwind Logistics                  [Edit] [Delete]
Northwind Logistics
Logistics · northwind.example

┌──────────────────────────────────┬─────────────────────────────────────┐
│ Contacts              [+ Add]    │ Details                             │
│ Priya Shah    Operations Director│ Website   northwind.example         │
│ Marcus Lee    Buyer              │ Industry  Logistics                 │
│                                  │ Notes                               │
│ Deals                 [+ Add]    │ Renewal in Q1.                      │
│ Website redesign  Proposal       │ Added by  Priya Shah                │
│ Fleet upgrade     New            │                                     │
└──────────────────────────────────┴─────────────────────────────────────┘
```

- Breadcrumb, title, edit and delete in the page header. Details end with "Added by" and the person's name.
- Details panel on the right, linked lists on the left. The contacts list shows name (link), job title, email and status. The deals list shows name (link), stage, value, close date and main contact. Neither list pages; volumes are small.
- Add buttons open the contact or deal dialog with the organization preselected.
- Notes preserve line breaks. Website opens in a new tab with `rel="noopener noreferrer"`.
- Empty lists say "No contacts yet." or "No deals yet." with the add action.

### Dialog

- **New/edit organization:** Name, Website, Industry, Notes.

## Assumptions (3.11)

- A website is normalised to `https://` when no scheme is given.
