# Shared data and API rules

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

The conventions every table and route follows. Each record's own columns, rules and routes are in its area file.

## Data model (3.2)

```text
organizations 1 ──< contacts
organizations 1 ──< deals
contacts      1 ──< activities          (or deals, never both)
deals         1 ──< activities
deals         1 ──< stage_changes
contacts      1 ──< deals               (main_contact_id, optional, SET NULL)
```

Money is an integer number of cents everywhere; the API and database never use floats. Dates are `YYYY-MM-DD`. Datetimes are local time without an offset because the server and browser are the same machine; this avoids timezone drift in a local app. `follow_up_done` is stored as 0 or 1 and exposed by the API as a boolean.

## Business rules (3.3)

| Rule | Behaviour |
|---|---|
| **BR15 Search** | Case-insensitive literal substring, trimmed. `%` and `_` are ordinary characters. Empty search returns all. Search and sort run in SQL over every row, not the current page. |
| **BR16 Paging** | Fixed 20 rows. `pages = max(1, ceil(total / 20))`. A page beyond the end is clamped to the last page, and the response says which page was returned. Empty results are page 1 of 1. |
| **BR17 Today** | The server's local date. It is returned in `/api/meta`, `/api/dashboard` and `/api/pipeline` so the frontend labels late and follow-up dates consistently. |

## API (3.4)

All routes are under `/api`, use JSON, and have no auth. Dates are `YYYY-MM-DD`; datetimes are local ISO without offset. Money is integer cents. A missing record returns `404` with `{"detail": "Deal not found"}`. Field validation returns `422`; a broken domain rule returns `400`. A create returns `201` with the new record; a patch returns `200` with the updated record; a delete returns `204` with no body. The theme is a browser preference and adds no route, no field and no column.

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

- The server and the browser run on the same machine and share a timezone. "Today" is the server's local date.
