# App shell and theme

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

## Requirements

- **G1** A persistent left navigation has exactly five sections: Dashboard, Organizations, Contacts, Deals, Pipeline. After sign-in the app opens on Dashboard, or on the page whose address was asked for.
- **G9** The target is the latest Chrome on a laptop or desktop, at 1024 px wide or more. Light and dark modes are supported.
- **G11** A user menu at the right of the top bar, under the person's initials, holds the theme (Light, Dark or System) and Sign out. The theme covers the whole app: every section, dialog, menu, message and chart, the sign-in screen and the not-found page.
- **G12** Light is the default. The choice is kept in the browser, survives a reload, signing out and an app restart, and is applied before the first paint, so no screen flashes the other mode. System follows the device's setting, including when it changes while the app is open. Another browser starts in light mode.

## Theme architecture (3.1)

**Theme.** Every colour is a CSS custom property with a light and a dark value, and dark mode gives the same names their dark values on the root element. Components use the tokens only, with no literal colours and no per-component dark overrides; charts read the same tokens. The modes are light and dark; System is a choice that resolves to one of them. The theme adds no API call and no database column.

## Frontend application (3.5)

**Routes.**

Signed out, every path shows the sign-in screen in [sign-in.md](sign-in.md) and keeps its address. Signed in:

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

**Shell.** A 232 px Midnight sidebar on the left with the wordmark "Accountable." (the full stop in Sea Green), five nav items, and nothing else. The sidebar is the same in both modes. The main area is the page background with 32 px padding: the top bar, then a page header or banner, then panels. The page actions stay in the page headers and banners, which carry no theme control. At 1024 px the sidebar stays and tables scroll horizontally; there is no phone layout.

**Top bar.** One row, 40 px high, at the top of the main area on every signed-in page, including the not-found page, with 24 px below it. It holds the search box of [search.md](search.md) at the left and the user menu at the right, sits on the page background, and has no fill, border or line of its own. It scrolls with the page. The Midnight banners of the dashboard and pipeline start below it. A record page keeps the top bar while it loads or fails.

**Theme.** The theme is a browser preference, not data. `localStorage["accountable-theme"]` holds `light`, `dark` or `system`; a missing, unreadable or invalid value means light, and a choice saved before System existed still applies. System resolves through `prefers-color-scheme`, and a change on the device applies at once. The root element carries `data-theme="light"` or `data-theme="dark"`, and `color-scheme` matches it, so the browser's date pickers, select lists, checkboxes and scrollbars follow the mode. The `theme-color` meta follows the page colour, so the browser chrome matches the mode. The saved value, resolved, is applied before the first paint, so there is no flash of the other mode. Switching is instant, with no reload and no fade, and changes only colours. The mode covers every screen, dialog, menu, message and chart, including the sign-in screen and the not-found page. `npm run seed` and signing out leave the choice alone because it is not data.

**Keyboard.** Skip link to main content. Every icon button has an `aria-label`; the user menu's name includes the person's name. The search box is a combobox with arrow keys, Enter and Esc. Dialogs and menus use Radix focus management. Table headers are buttons with `aria-sort`. The board's keyboard path is the card menu, described in 3.6, in [pipeline.md](pipeline.md).

## Screen (3.6)

### User menu

```text
Search all records [ Organization, contact or deal        ]        (PS)
                                                  ┌──────────────────────┐
                                                  │ Priya Shah           │
                                                  │ priya.shah@acme.test │
                                                  │ Theme                │
                                                  │ ✓ Light              │
                                                  │   Dark               │
                                                  │   System             │
                                                  │ Sign out             │
                                                  └──────────────────────┘
```

- The button is a 40 px circle with the person's initials, Sea Green with `on-brand` text. Its accessible name is "User menu, Priya Shah". The name and initials are BR20 in [sign-in.md](sign-in.md).
- The menu is a Radix Dropdown Menu on the raised surface: the name in ink, the email in muted ink, a labelled Theme group of three radio items with Lucide sun, moon and monitor icons and a check on the chosen one, then Sign out. A long email is shortened with an ellipsis and keeps its full text in a `title`. Groups are separated by space, with no lines.
- Choosing a theme applies it and keeps the menu open. Esc closes the menu and returns focus to the button.
- Sign out ends the session, as SI6 says, and shows the sign-in screen.

## Components and states (3.8)

| Component | States | Notes |
|---|---|---|
| App shell | default | Sidebar, top bar, skip link, main landmark; only when signed in |
| Page header | title, breadcrumb, actions | Detail pages add Edit and Delete |
| Top bar | default | Search box and user menu |
| User menu | closed, open | Initials button; theme radio group; Sign out |

## Assumptions (3.11)

- The theme is a browser preference stored in `localStorage`, not data. `npm run seed` leaves it alone, and another browser starts in light mode.
- Light stays the default for someone who has not chosen; System is followed only when chosen.
- The theme belongs to the browser, so two people sharing a browser share it, and one person's two browsers can differ.
- The user menu sits in the top bar rather than the sidebar, so the sidebar keeps its five nav items and nothing else.
