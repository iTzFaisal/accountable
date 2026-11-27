# Deals

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

## Decisions

- **Decision 2. Close date on closed stages.** Entering Won or Lost stamps the close date to today, in the browser of the person who made the move, every time, including a correction between Won and Lost. A reorder within a closed column does not stamp it.
- **Decision 9. Adding from the deals table.** The form opens with New preselected, and the user may choose another stage before saving.

## Requirements

- **DL1** The table lists name, organization, stage, value, probability, close date and main contact, with search, sort, add, edit and delete. Late deals stand out in the close-date cell.
- **DL2** A deal needs a name, an organization, a stage, a value of 0 or more and a close date. The main contact is optional. A deal added from the deals table opens with New preselected; the user can choose another stage before saving.
- **DL3** The detail page shows the deal's fields, organization, main contact, expected revenue, who added it and timeline, with a way to log an activity.
- **DL4** Each stage has a usual probability. Moving or saving a deal into another stage sets that stage's probability, and a probability set by hand is kept until the stage changes.
- **DL5** Marking a deal Won or Lost sets its close date to today. The date stays editable, and moving the deal back to an open stage leaves it for the user to change.
- **DL6** A deal's main contact can belong to a different organization. The deal still counts for its own organization.
- **DL7** Deleting a deal deletes its activities and stage history. The confirmation gives the activity count.
- **DL8** A deal is late when it is still open and its close date is before today. It is marked as late in the table, on its pipeline card and on its detail page.

## Data (3.2)

| Table | Column | Type | Rules |
|---|---|---|---|
| deals | id | INTEGER | Primary key |
| | name | TEXT | Required, 1–120 |
| | organization_id | INTEGER | Required, FK organizations, `ON DELETE CASCADE` |
| | main_contact_id | INTEGER | Optional, FK contacts, `ON DELETE SET NULL` |
| | stage | TEXT | `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost` |
| | value_cents | INTEGER | Required, 0 or more, stored in cents |
| | probability | INTEGER | Required, 0–100 |
| | close_date | TEXT | Required, `YYYY-MM-DD` |
| | position | INTEGER | Required, 1-based within the stage |
| | created_at, updated_at | TEXT | UTC ISO datetime, seconds |
| | added_by_id, changed_by_id | TEXT | FK people; BR19 in [sign-in.md](sign-in.md) |
| stage_changes | id | INTEGER | Primary key |
| | deal_id | INTEGER | Required, FK deals, `ON DELETE CASCADE` |
| | from_stage | TEXT | Required, stage key |
| | to_stage | TEXT | Required, stage key, different from `from_stage` |
| | changed_at | TEXT | Required, UTC ISO datetime |

Constraints and indexes:

- `deals`: `CHECK (value_cents >= 0)`, `CHECK (probability BETWEEN 0 AND 100)`, stage check.
- Indexes on `deals.organization_id`, `deals.main_contact_id`, `deals.stage`, `deals.close_date`, `deals(stage, position)`, `stage_changes.deal_id`.

## Business rules (3.3)

A deal's position on the board is BR14 in [pipeline.md](pipeline.md).

| Rule | Behaviour |
|---|---|
| **BR1 Stages** | In order: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. First four are open; Won and Lost are closed. |
| **BR2 New deal** | Stage comes from the form, or from the pipeline column. Probability is the submitted value, or the stage default. Position is the end of that stage. Close date is the submitted date for an open stage, and today for a deal created directly in Won or Lost. Creating a record adds no timeline entry. |
| **BR3 Stage change** | Any save or move where the stage differs writes a `stage_changes` row with the old and new stage and the current UTC time. A reorder within the same stage writes nothing. |
| **BR4 Probability** | When the stage changes and no probability is submitted, use the new stage's default. When both stage and probability are submitted, use the submitted probability. When the stage does not change, keep or set the submitted probability. A reorder does not change probability. |
| **BR5 Close date** | On a change into Won or Lost from another stage, including between Won and Lost, set the close date to today, whatever the form or drag sent. A change out of a closed stage leaves the date alone. Editing a closed deal without changing its stage can change the date. A reorder within Won or Lost does not stamp it again. |
| **BR6 Promotion** | A contact becomes a customer when a deal they lead first enters Won, when a deal is created in Won with them as main contact, or when an already-won deal's main contact is changed to them. Changing other fields of a won deal, or reordering it, does not re-promote a contact who was manually moved back to lead. Promotion never demotes, but a manual status edit may set a customer back to lead or qualified. The deal change, its stage change and the promotion commit in one transaction. |
| **BR7 Late** | A deal is late when its stage is open and `close_date` is before the request's today (BR17). A close date of today is not late. |
| **BR8 Expected revenue** | Per deal: `round_half_up(value_cents * probability / 100)`. Every aggregate sums these per-deal amounts, so the deal page, board, funnel and dashboard agree to the cent. |
| **BR13 Delete deal** | Delete its activities and stage changes, then the deal. |

### Stage presentation

| Stage | Key | Default probability | Open | Badge |
|---|---|---|---|---|
| New | `new` | 10 | yes | Cerulean tint, dark cerulean text |
| Qualified | `qualified` | 25 | yes | Sea Green tint, dark green text |
| Proposal | `proposal` | 50 | yes | Marigold tint, dark amber text |
| Negotiation | `negotiation` | 75 | yes | Coral tint, dark coral text |
| Won | `won` | 100 | no | Sea Green solid, `on-brand` text |
| Lost | `lost` | 0 | no | Raspberry tint, dark raspberry text |

A late deal uses a Raspberry tint pill with dark raspberry text, such as "3 days late".

In dark mode the tinted badges mix the stage colour over the surface behind them at the same strength and switch their text to the light small-text variant: Cerulean `#4CB3D6`, Sea Green `#51E2BC`, Marigold `#FFD47D`, Coral `#FFA98F`, Raspberry `#F591A9`. Won keeps its Sea Green fill and `on-brand` text. Contact status badges follow the same rule, and the late pill uses `late-tint` with `alert-text`.

## API (3.4)

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/deals` | List with `q`, `sort`, `dir`, `page` |
| POST | `/api/deals` | Create |
| GET | `/api/deals/{id}` | Detail with timeline |
| PATCH | `/api/deals/{id}` | Partial update, including stage |
| PATCH | `/api/deals/{id}/move` | Board drop: stage and position |
| GET | `/api/deals/{id}/deletion` | Cascade preview |
| DELETE | `/api/deals/{id}` | Delete, returns 204 |
| POST | `/api/deals/{id}/activities` | Log an activity |

Sort fields: `name`, `organization_name`, `stage` (by stage order), `value_cents`, `probability`, `close_date`, `main_contact_name`, `created_at`. Search fields: deal name, organization name, main contact name. Default order is name ascending, then id.

```json
{
  "name": "Website redesign",
  "organization_id": 3,
  "main_contact_id": 8,
  "stage": "proposal",
  "value_cents": 2400000,
  "probability": 50,
  "close_date": "2027-01-15"
}
```

`probability` is optional on create and patch; `BR4` decides it. The deal response:

```json
{
  "id": 12,
  "name": "Website redesign",
  "organization": {"id": 3, "name": "Northwind Logistics"},
  "main_contact": {"id": 8, "name": "Priya Shah"},
  "stage": "proposal",
  "stage_label": "Proposal",
  "value_cents": 2400000,
  "probability": 50,
  "expected_revenue_cents": 1200000,
  "close_date": "2027-01-15",
  "position": 2,
  "is_late": false,
  "created_at": "2026-10-02T10:15:00Z",
  "updated_at": "2026-11-12T16:40:00Z",
  "added_by": {"id": "5c0f7c1e-0d8a-4f0e-9a55-2f6f1f4d7a10", "name": "Priya Shah"},
  "changed_by": {"id": "b7d1f9a2-61c4-4b07-8e3d-90a4c2d8e511", "name": "Marcus Lee"}
}
```

Create, patch and move responses also carry `promoted_contact`, which is `{"id": 8, "name": "Priya Shah"}` only when this request promoted someone, otherwise `null`.

Move payload. `position` is the zero-based index in the target column after the card is removed from its old place; the service clamps it to the column length.

```json
{"stage": "qualified", "position": 1}
```

Deletion preview returns the deal and `activities` count. Stage changes are deleted with the deal and are not counted in the confirmation.

### Validation

| Field | Rule | Message |
|---|---|---|
| deal organization | Required and must exist | "Choose an organization." |
| deal value | Integer cents, 0 or more | "Enter a value of 0 or more." |
| probability | Integer 0–100 | "Probability must be between 0 and 100." |
| close date | Required, valid date | "Choose a close date." |

## Screens (3.6)

### Deal detail

Header: name, stage badge, late badge when late, edit and delete. Left column: timeline with "Log activity"; activity items have a menu with Edit and Delete. Right column: details (organization, main contact or "No main contact", stage, value, probability, expected revenue, close date, created, added by). Expected revenue is shown as a derived line in mono, not an editable field.

### Dialog

- **New/edit deal:** Name, Organization, Main contact (clearable, all contacts listed with their organization), Stage, Value, Probability, Close date. Probability shows the stage default and follows a stage change. When the user changes the stage to Won or Lost, the close date field switches to today and is disabled with the helper "The close date will be set to today." Editing an already-closed deal without changing stage leaves the date editable.

## Components and states (3.8)

| Component | States | Notes |
|---|---|---|
| Stage badge | six stages | Text plus colour |
| Late pill | late only | "3 days late" |

## Assumptions (3.11)

- A deal's close date and value are required; the main contact is not.
