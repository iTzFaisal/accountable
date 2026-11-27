# Activities, follow-ups and timelines

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

The `stage_changes` table, whose rows appear in deal timelines, is in [deals.md](deals.md).

## Requirements

- **A1** A note, call or email can be logged on exactly one contact or one deal, with a description, when it happened, and an optional follow-up date.
- **A2** An incomplete follow-up that is overdue or due within seven days shows on the dashboard as a task until it is marked done.
- **A3** Activities can be edited and deleted. A follow-up can be marked done from the dashboard or the edit dialog, and clearing its date clears done.
- **A4** A contact's timeline shows the activities logged on that contact. A deal's timeline shows its activities and its stage changes. A timeline never shows another record's history.
- **A5** Timelines are newest first. A stage change adds an automatic entry such as "Moved from Proposal to Negotiation".
- **A6** An activity belongs to exactly one contact or one deal, never both and never neither.
- **A7** Creating or editing a record adds no timeline entry of its own, apart from the automatic stage-change entry when a deal's stage changes.
- **A8** Stage-change entries are history, not activities: they cannot be edited or deleted by hand.

- **A9** Every activity in a timeline says who added it. A stage-change entry does not name a person.

## Data (3.2)

| Table | Column | Type | Rules |
|---|---|---|---|
| activities | id | INTEGER | Primary key |
| | type | TEXT | `note`, `call` or `email` |
| | description | TEXT | Required, 1–2000 |
| | occurred_at | TEXT | Required, UTC ISO datetime |
| | follow_up_date | TEXT | Optional, `YYYY-MM-DD` |
| | follow_up_done | INTEGER | 0 or 1, default 0; forced to 0 when there is no follow-up date |
| | contact_id | INTEGER | Optional, FK contacts, `ON DELETE CASCADE` |
| | deal_id | INTEGER | Optional, FK deals, `ON DELETE CASCADE` |
| | created_at, updated_at | TEXT | UTC ISO datetime, seconds |
| | added_by_id, changed_by_id | TEXT | FK people; BR19 in [sign-in.md](sign-in.md) |

Constraints and indexes:

- `activities`: `CHECK ((contact_id IS NULL) != (deal_id IS NULL))`, so exactly one parent.
- Indexes on `activities.contact_id`, `activities.deal_id`, `activities.follow_up_date`.

## Business rules (3.3)

| Rule | Behaviour |
|---|---|
| **BR9 Follow-ups** | An activity is a task when `follow_up_date` is set and `follow_up_done` is 0. It is overdue before today, upcoming from today through today + 7, and not shown on the dashboard later than that. Sorting is earliest date first within each group. |
| **BR10 Timelines** | Contact timeline: activities where `contact_id` matches. Deal timeline: activities where `deal_id` matches plus stage changes, merged and sorted newest first. Day groups and times are in the browser's timezone. Ties sort by id, newest first. Stage changes are read-only. |

## API (3.4)

The create routes, `POST /api/contacts/{id}/activities` and `POST /api/deals/{id}/activities`, are in [contacts.md](contacts.md) and [deals.md](deals.md).

### Activities

| Method | Path | Purpose |
|---|---|---|
| PATCH | `/api/activities/{id}` | Edit type, description, time, follow-up or done |
| DELETE | `/api/activities/{id}` | Delete, returns 204 |

```json
{
  "type": "call",
  "description": "Walked through the revised quote.",
  "occurred_at": "2026-11-18T10:30:00Z",
  "follow_up_date": "2026-11-21",
  "follow_up_done": false
}
```

The parent cannot be changed. Setting `follow_up_date` to null forces `follow_up_done` to false. Marking a follow-up done on an activity with no follow-up date returns 400.

### Timeline items

Contact and deal detail responses include `timeline`, newest first. An activity item:

```json
{
  "kind": "activity",
  "id": 31,
  "type": "call",
  "description": "Walked through the revised quote.",
  "occurred_at": "2026-11-18T10:30:00Z",
  "follow_up_date": "2026-11-21",
  "follow_up_done": false,
  "added_by": {"id": "5c0f7c1e-0d8a-4f0e-9a55-2f6f1f4d7a10", "name": "Priya Shah"},
  "changed_by": {"id": "5c0f7c1e-0d8a-4f0e-9a55-2f6f1f4d7a10", "name": "Priya Shah"}
}
```

A stage-change item:

```json
{
  "kind": "stage_change",
  "id": 9,
  "from_stage": "proposal",
  "to_stage": "negotiation",
  "title": "Moved from Proposal to Negotiation",
  "changed_at": "2026-11-18T14:05:00Z"
}
```

A contact timeline has activity items only. A deal timeline has both, merged by time.

### Validation

| Field | Rule | Message |
|---|---|---|
| activity description | Required, 1–2000 | "Enter a description." |
| activity time | Required, valid datetime with an offset, stored in UTC | "Choose when this happened." |
| follow-up date | Optional, valid date | "Choose a valid follow-up date." |

## Screens (3.6)

The timelines are on the contact and deal detail pages, in [contacts.md](contacts.md) and [deals.md](deals.md).

### Dialog

- **Log/edit activity:** Type segmented control (Note, Call, Email), Description, When (date and time in the browser's timezone, default now, sent as UTC), Follow-up date (optional), Done (only when editing an activity that has a follow-up). The dialog appears on contact and deal detail pages; the parent is fixed by the page.

## Components and states (3.8)

| Component | States | Notes |
|---|---|---|
| Timeline | loading, items, empty | Day groups, newest first; each activity ends with "Added by Priya Shah" in muted ink |
| Activity dialog | create, edit, submitting, errors | Parent fixed by page |

## Assumptions (3.11)

- An activity's parent is fixed after creation.
