# App shell and theme

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

## Requirements

- **G1** A persistent left navigation has exactly five sections: Dashboard, Organizations, Contacts, Deals, Pipeline. The app opens on Dashboard.
- **G9** The target is the latest Chrome on a laptop or desktop, at 1024 px wide or more. Light and dark modes are supported.
- **G11** A theme toggle sits at the top right of every page header and switches the whole app between light and dark mode: every section, dialog, menu, message and chart, and the not-found page.
- **G12** Light mode is the default. The chosen mode is kept in the browser, survives a reload and an app restart, and is applied before the first paint, so no screen flashes the other mode. Another browser starts in light mode. The device's own setting is not followed.

## Theme architecture (3.1)

**Theme.** Every colour is a CSS custom property with a light and a dark value, and dark mode gives the same names their dark values on the root element. Components use the tokens only, with no literal colours and no per-component dark overrides; charts read the same tokens. The theme adds no API call and no database column.

## Frontend application (3.5)

**Routes.**

| Path | Screen |
|---|---|
| `/` | Dashboard |
| `/organizations` | Organizations table |
| `/organizations/:id` | Organization detail |
| `/contacts` | Contacts table |
| `/contacts/:id` | Contact detail |
| `/deals` | Deals table |
| `/deals/:id` | Deal detail |
| `/pipeline` | Pipeline board |
| `*` | Not found, with a link back to Dashboard |

**Shell.** A 232 px Midnight sidebar on the left with the wordmark "Accountable." (the full stop in Sea Green), five nav items, and nothing else. The sidebar is the same in both modes. The main area is the page background with 32 px padding, a page header, and panels. Every page header carries the theme toggle at its top right, beside the page actions; the dashboard and pipeline banners carry it at the right edge of the banner. At 1024 px the sidebar stays and tables scroll horizontally; there is no phone layout.

**Theme.** The theme is a browser preference, not data. It is light unless `localStorage["accountable-theme"]` is `dark`; an unreadable or invalid value falls back to light. The root element carries `data-theme="light"` or `data-theme="dark"`, and `color-scheme` matches it, so the browser's date pickers, select lists, checkboxes and scrollbars follow the mode. The `theme-color` meta follows the page colour, so the browser chrome matches the mode. The saved value is applied before the first paint, so there is no flash of the other mode. The toggle is a 36 px ghost icon button showing a moon in light mode and a sun in dark mode; its accessible name says what it will do, "Switch to dark mode" or "Switch to light mode". It takes the header's text colour: Sea Mist on the Midnight banners, ink on the other page headers. Switching is instant, with no reload and no fade, and changes only colours. The mode covers every screen, dialog, menu, message and chart, including the not-found page. The device's own setting is ignored; there is no System option. Light mode's tokens are unchanged, so every screen looks as it does today apart from the toggle. `npm run seed` leaves the choice alone because it is not data.

**Keyboard.** Skip link to main content. Every icon button has an `aria-label`; the theme toggle's name says which mode it switches to. Dialogs and menus use Radix focus management. Table headers are buttons with `aria-sort`. The board's keyboard path is the card menu, described in 3.6, in [pipeline.md](pipeline.md).

## Components and states (3.8)

| Component | States | Notes |
|---|---|---|
| App shell | default | Sidebar, skip link, main landmark |
| Page header | title, breadcrumb, actions | Detail pages add Edit and Delete; every page carries the theme toggle |
| Theme toggle | light, dark | Sun or moon icon; label says what it will do |

## Assumptions (3.11)

- The theme is a browser preference stored in `localStorage`, not data. `npm run seed` leaves it alone, and another browser starts in light mode.
- The device's own colour setting is ignored; there is no System option.
- The toggle sits in the page header rather than the sidebar, so the sidebar keeps its five nav items and nothing else.
