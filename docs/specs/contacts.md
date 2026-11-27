# Contacts

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

## Decisions

- **Decision 3. Customer status.** Manual edits may move a customer back to lead or qualified. Automatic promotion only raises a contact to customer and never demotes.

## Requirements

- **C1** The table lists name, organization, job title, email, phone and status, with search, sort, add, edit and delete, and a status filter: All, Lead, Qualified, Customer.
- **C2** A contact can be saved with no organization. New contacts default to Lead.
- **C3** The detail page shows the contact's fields, their organization, who added them, the deals they lead, and their timeline, with a way to log an activity.
- **C4** Deleting a contact deletes their activities and leaves their deals in place with no main contact. The confirmation gives the count of activities and names the affected deals.
- **C5** Winning a deal turns its main contact into a customer if they are not one already. Nothing turns them back automatically.
- **C6** There is no separate leads list. A lead is a contact with the lead status.

## Data (3.2)

| Table | Column | Type | Rules |
|---|---|---|---|
| contacts | id | INTEGER | Primary key |
| | name | TEXT | Required, 1–120 |
| | email | TEXT | Optional, valid address, 254 max |
| | phone | TEXT | Optional, 40 max |
| | job_title | TEXT | Optional, 120 max |
| | organization_id | INTEGER | Optional, FK organizations, `ON DELETE CASCADE` |
| | status | TEXT | `lead`, `qualified` or `customer`, default `lead` |
| | created_at, updated_at | TEXT | UTC ISO datetime, seconds |
| | added_by_id, changed_by_id | TEXT | FK people; BR19 in [sign-in.md](sign-in.md) |

Constraints and indexes:

- `contacts`: status check.
- Indexes on `contacts.organization_id`, `contacts.status`.

## Business rules (3.3)

Promotion to customer is BR6 in [deals.md](deals.md).

| Rule | Behaviour |
|---|---|
| **BR12 Delete contact** | Delete their activities; set `main_contact_id = NULL` on every deal that led with them; delete the contact. The deals stay. |

### Status badges

Contact status badges use the same treatment as stage badges: Lead in a Cerulean tint with dark cerulean text, Qualified in a Marigold tint with dark amber text, and Customer in a Sea Green tint with dark green text.

Stage badges, and how every badge looks in dark mode, are in [deals.md](deals.md).

## API (3.4)

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/contacts` | List with `q`, `status`, `sort`, `dir`, `page` |
| POST | `/api/contacts` | Create |
| GET | `/api/contacts/{id}` | Detail with organization, deals led and timeline |
| PATCH | `/api/contacts/{id}` | Partial update |
| GET | `/api/contacts/{id}/deletion` | Cascade preview |
| DELETE | `/api/contacts/{id}` | Delete, returns 204 |
| POST | `/api/contacts/{id}/activities` | Log an activity |

Sort fields: `name`, `organization_name`, `job_title`, `email`, `phone`, `status`, `created_at`. Search fields: contact name, email, phone, job title, organization name. The status filter accepts `lead`, `qualified` or `customer`; omitted means all.

```json
{
  "name": "Priya Shah",
  "email": "priya.shah@northwind.example",
  "phone": "+1 415 555 0142",
  "job_title": "Operations Director",
  "organization_id": 3,
  "status": "qualified"
}
```

Every contact response carries `added_by` and `changed_by`, described in [sign-in.md](sign-in.md).

Deletion preview returns `{"contact": {...}, "activities": 5, "unlinked_deals": [...]}`. `unlinked_deals` are deals whose main contact is this contact, in the same shape as an organization's list.

### Validation

| Field | Rule | Message |
|---|---|---|
| email | Optional; valid address | "Enter a valid email address." |

## Screens (3.6)

### Contact detail

Header: name, status badge, organization link or "No organization", edit and delete. Left column: timeline with a "Log activity" button and a "Deals led" list showing name (link), stage, value and close date. Timeline activity items have a menu with Edit and Delete; stage entries have none. Right column: details (email as `mailto:`, phone as `tel:`, job title, organization, created date, added by). A contact with no deals shows "No deals yet."

### Dialog

- **New/edit contact:** Name, Email, Phone, Job title, Organization (clearable), Status (Lead, Qualified, Customer).

## Components and states (3.8)

| Component | States | Notes |
|---|---|---|
| Status filter | all, lead, qualified, customer | Contacts only |
| Status badge | three statuses | Text plus colour |
