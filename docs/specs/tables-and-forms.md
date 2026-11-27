# Tables, forms and dialogs

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

Behaviour the record sections share. The fields, columns and dialogs of one record type are in its own area file.

## Decisions

- **Decision 8. Required fields.** Organization name; contact name; deal name, organization, stage, value and close date; activity type, description and time. Everything else is optional, and probability defaults from the stage.

## Requirements

- **G5** Organizations, contacts and deals each have a section table, a create form, a detail page, an edit form and a delete confirmation. Activities have create-on-parent, edit and delete.
- **G6** Every section table has a search box, sortable column headings, 20 rows a page, and Previous/Next controls with the range shown. Search and sort cover every record, not the visible page. List state lives in the URL. The linked lists on detail pages show all their rows and are not section tables.
- **G7** Delete asks once, names the records that go with it and any deals left without a main contact, then deletes. Cancel changes nothing.
- **G8** A failed request shows a clear message and leaves no partial change. A failed mutation keeps the form open with its values, unless its record no longer exists or the session has ended.

## Frontend application (3.5)

**List state.** `q`, `sort`, `dir`, `page`, and on contacts `status`, live in the URL. Defaults are omitted. Changing search or filter resets the page to 1. Searching is debounced by 250 ms. Invalid values fall back to defaults silently. The API's returned page is written back to the URL after a delete clamps it.

**Forms.** One dialog component per record type, used for create and edit. Radix Dialog with a title, description, focus trap and Esc. First field focused on open. Submit is disabled while the request is in flight. Cancel and Esc discard. Server field errors appear under the field; other errors appear as a toast and keep the dialog open. React Hook Form plus Zod. Value is entered in dollars with up to two decimals and converted to cents; the API and database use cents.

**Delete.** A shared confirmation dialog loads the preview first. While loading, the confirm button is disabled. The body is built from the preview, with correct singular and plural wording. Confirm calls DELETE, closes, invalidates, shows "Organization deleted." and, on a detail page, navigates to the list. If the record vanished between preview and confirm, show "This record no longer exists." and refresh. An edit, move or logged activity whose record someone else has deleted shows the same message, closes the dialog and refreshes.

**Loading, empty and error states.** Lists keep the previous page visible while fetching; a first load shows skeleton rows. Panels that fail show a short message and a Retry button. Empty states distinguish "nothing yet" from "nothing matches", and the latter offers Clear search. A global error boundary catches render errors and offers Reload. The app never leaves a blank screen.

## Screens (3.6)

### Tables

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ Deals                                              [+ New deal]         │
│ Search [Search deals              ]                                     │
│ Name              Organization      Stage     Value    Close    Contact  │
│ Fleet upgrade     Contoso           New       $48,000  3 Feb    —      ⋯ │
│ Website redesign  Northwind         Proposal  $24,000  15 Jan   Priya  ⋯ │
│                                                                          │
│ Showing 1–20 of 40                                  [Previous] Page 1 of 2│
└──────────────────────────────────────────────────────────────────────────┘
```

- The panel header has the title with a count, the primary action on the right, and the search field below. The search field has a visible "Search" label, distinct from "Search all records" in the top bar, and contacts add a labelled status filter beside it.
- Column headings are sort buttons. The active one shows an arrow and sets `aria-sort`. Clicking an inactive heading starts ascending; clicking the active one toggles.
- Rows are 52 px, with a hairline divider and a hover tint. The name is a link; edit and delete are icon buttons at the end, each with an accessible name. Rows are not clickable as a whole, so links and buttons keep normal behaviour.
- At 1280 px every column, including edit and delete, fits the panel with no sideways scrolling. Cells sit 8 px apart on each side, with 24 px at the panel edges. Short columns (stage, status, value, probability, phone, dates and actions) take the width of their content; the name, organization, job title, email and main contact columns share the rest, and a value too long for its share ends in "…" with the full text as its tooltip. In Contacts the email column takes the largest share. Below 1280 px the table keeps a 960 px minimum and scrolls inside its panel, so the page itself never scrolls sideways.
- Deals show a `late-tint` pill with `alert-text` reading "3 days late" in the close-date cell, and the date in `alert-text`. Won and Lost stages keep their badges, not row colours.
- Pagination reads "Showing 1–20 of 40" with Previous, "Page 1 of 2", Next. Buttons are disabled at the ends.
- Empty search: "No deals match your search." with Clear search. Empty table: "No deals yet." with New deal.

### Dialogs

All dialogs, menus and messages follow the mode. In dark mode dialogs and menus sit on the raised surface, and the overlay is black at 60%.

- **Delete:** title "Delete organization?", "Delete contact?" or "Delete deal?", body built from the preview, Cancel and a Raspberry "Delete organization", "Delete contact" or "Delete deal" button. Bodies:
  - "This deletes 3 contacts, 4 deals and 9 activities. It also leaves 2 deals without a main contact: Fleet upgrade and Route planning."
  - "This deletes 5 activities. It also leaves 1 deal without a main contact: Fleet upgrade."
  - "This deletes 3 activities."
  Singular and plural are both handled. If there is nothing else, only the first sentence appears. More than three unlinked deals are shortened to three names and "and N more". Deleting an activity has its own single confirmation, "Delete this activity?", with no counts.

## Components and states (3.8)

| Component | States | Notes |
|---|---|---|
| Panel | default, loading, empty, error | Surface colour, 20 px radius, no outline |
| Data table | loading, rows, empty, no match, error | Server-side search, sort, paging |
| Pagination | first, middle, last page | Range text and disabled ends |
| Search input | idle, typing, results | 250 ms debounce, clear button |
| Sort header | inactive, asc, desc | `aria-sort`, arrow |
| Dialog | closed, open, submitting, field errors | Raised surface, Radix, focus trap, Esc |
| Confirm dialog | loading preview, ready, error, deleting | Counts from the preview |
| Toast | success, error, info | Midnight in light mode, raised in dark; polite live region |
| Empty state | nothing yet, no match | Different copy and action |
| Error panel | retry | Short message and Retry |

## Assumptions (3.11)

- Tables page 20 rows with no page-size choice.
- Detail pages list all linked records without paging; sample volumes make that safe.
