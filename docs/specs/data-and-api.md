# Shared data and API rules

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

The conventions every table and route follows. Each record's own columns, rules and routes are in its area file.

## Decisions

- **Decision 10. Today and times.** Each person's browser sets their today. Times are stored in UTC and shown in the browser's timezone, and the browser sends its timezone with each request. Late deals, follow-ups, stamped close dates and the dashboard's months follow it, so people in different timezones can briefly disagree on what is late.

## Data model (3.2)

```text
organizations 1 ──< contacts
organizations 1 ──< deals
contacts      1 ──< activities          (or deals, never both)
deals         1 ──< activities
deals         1 ──< stage_changes
contacts      1 ──< deals               (main_contact_id, optional, SET NULL)
people        1 ──< organizations, contacts, deals, activities  (added_by_id, changed_by_id)
```

Money is an integer number of cents everywhere; the API and database never use floats. Dates are `YYYY-MM-DD`. Datetimes are UTC text, `YYYY-MM-DDTHH:MM:SSZ`, to the second, on both databases, so they sort as text. A close date or follow-up date is a calendar date with no timezone and never shifts. `follow_up_done` is stored as 0 or 1 and exposed by the API as a boolean.

## Business rules (3.3)

| Rule | Behaviour |
|---|---|
| **BR15 Search** | Case-insensitive literal substring, trimmed. `%` and `_` are ordinary characters. Empty search returns all. Search and sort run in SQL over every row, not the current page. Ignoring case covers accented letters, and results are the same on SQLite and Postgres: SQLite gets a Unicode lower-case function on every connection. |
| **BR16 Paging** | Fixed 20 rows. `pages = max(1, ceil(total / 20))`. A page beyond the end is clamped to the last page, and the response says which page was returned. Empty results are page 1 of 1. |
| **BR17 Today** | The date now in the timezone the request sends. The server never uses its own timezone for it. It is returned in `/api/meta`, `/api/dashboard` and `/api/pipeline` so the frontend labels late and follow-up dates consistently. |
| **BR18 Times** | Every stored time is UTC. The browser turns times into its own timezone to show them and turns the activity form's local time into UTC to send it. |
| **BR22 Shared editing** | Everyone works on the same rows. A save changes only the fields sent; where two people save the same field, the later save wins. A change that renumbers board positions takes a lock for its transaction, so such changes run one at a time. There is no live sync: queries refetch on window focus. |

Sorted text has the same order on both databases: the binary order that SQLite uses by default, which Postgres is asked for with its `C` collation. Nulls stay last.

## API (3.4)

All routes are under `/api` and use JSON. Every one needs a signed-in person, as [sign-in.md](sign-in.md) describes; without one it returns `401`, before anything else about the request is looked at, and an unknown `/api` path does the same. Dates are `YYYY-MM-DD`; datetimes in responses are UTC, ending in `Z`. A datetime sent without an offset is a `422`; another offset is converted to UTC. Every request carries `X-Timezone`, an IANA name such as `Europe/London`; a missing or unknown one is a `400` with `{"detail": "Unknown timezone."}`. Money is integer cents. A missing record returns `404` with `{"detail": "Deal not found"}`. Field validation returns `422`; a broken domain rule returns `400`. A create returns `201` with the new record; a patch returns `200` with the updated record; a delete returns `204` with no body. The theme is a browser preference and adds no route, no field and no column.

List responses share one envelope:

```json
{
  "items": [],
  "page": 1,
  "page_size": 20,
  "total": 0,
  "pages": 1
}
```

### Meta

| Method | Path | Returns |
|---|---|---|
| GET | `/api/meta` | Stages with labels and defaults, contact statuses, activity types, today, page size |

```json
{
  "today": "2026-11-18",
  "stages": [
    {"key": "new", "label": "New", "probability": 10, "is_open": true, "order": 1}
  ],
  "contact_statuses": ["lead", "qualified", "customer"],
  "activity_types": ["note", "call", "email"],
  "page_size": 20
}
```

### Validation summary

| Field | Rule | Message |
|---|---|---|
| name | Required after trimming, 1–120 | "Enter a name." |

The server enforces every rule; the client mirrors it for fast feedback. A 422 maps to field errors when the field is known, otherwise to a toast.

## Assumptions (3.11)

- The server and the browsers can be in different timezones. A timezone change while the app is open applies from the next request.
