# Visual design

Part of the product spec. [docs/spec.md](../spec.md) is the summary and index; section numbers in brackets are the ones it lists.

## Decisions

- **Decision 5. Fonts.** Instrument Sans, Instrument Serif and JetBrains Mono are bundled as local woff2 files. There is no CDN.

## Requirements

- **Q1** Every screen follows the brand in section 3.7 in both modes and looks sharp, modern and professional. The dashboard is the visual centrepiece.
- **Q2** Every control is reachable and usable by keyboard, every input has a visible label, focus is always visible, and text meets WCAG AA contrast in both modes: 4.5:1 for body and small text, 3:1 for large text. The banner's 60% and 65% Sea Mist labels and the Cerulean funnel value are the two documented light-mode exceptions in 3.7. Focus rings meet 3:1 in both modes. In dark mode, the borders that define an input or button and every chart mark meet 3:1; in light mode the brand's chart colours stay as they are, so every series is labelled and every chart has a text summary. Status and stage are never conveyed by colour alone.
- **Q3** The dashboard has a line chart, a bar chart and a pipeline visual that render at laptop widths in both modes.

## Visual design (3.7)

The brand skill wins over general design guidance. The app has light and dark modes. In both, a Midnight sidebar anchors the page and a plain top bar sits on the page background. In light mode panels are white on the light page background; in dark mode panels and cards are black on the deep teal page, as the brand sets out.

**Chosen composition: Signal.** The mockups are in `docs/mockups/`; Signal is `02-signal.html` with the screenshot `02-signal.png`. Below the top bar, the dashboard opens on a Midnight banner holding the page title, the date and the four figures. The revenue line chart sits in a panel that breaks the banner's lower edge: white in light mode, black in dark mode. Below it, the deals-won chart and stage funnel sit side by side, then follow-ups and recent activity. The pipeline repeats the Midnight banner for its totals and gives each open stage a tinted header with an expected-revenue meter. The banner is a surface accent, not the dark mode itself: in light mode it is a dark band inside a light UI; in dark mode it is a lighter teal band against the deep teal page, and panels, tables and forms are black. Desk and Ledger stay in the same folder as alternatives.

**Colours.**

| Token | Light | Dark | Use |
|---|---|---|---|
| page | `#F0F4F5` | `#04232E` | App background |
| surface | `#FFFFFF` | `#000000` | Panels, cards, inputs |
| surface-muted | `#E8EEEF` | `#0E3340` | Table headers, pipeline columns, segmented controls |
| surface-raised | `#FFFFFF` | `#16414E` | Dialogs, menus, chart tooltips, toasts |
| sidebar | `#073B4C` | `#073B4C` | Navigation background, dashboard and pipeline banners, sign-in backdrop |
| ink | `#073B4C` | `#CDD8DB` | Body and heading text |
| ink-muted | `#4E6A75` | `#9AB1B8` | Secondary text, labels, axis text |
| ink-on-dark | `#CDD8DB` | `#CDD8DB` | Sidebar, banner and sign-in backdrop labels |
| on-brand | `#073B4C` | `#073B4C` | Text and icons on Sea Green, Marigold and Coral fills |
| on-alert | `#FFFFFF` | `#FFFFFF` | Text on the destructive button |
| primary | `#06D6A0` | `#06D6A0` | Primary buttons, active nav, Sea Green series |
| primary-hover | `#05C292` | `#2FE0B2` | Primary hover |
| primary-text | `#04785C` | `#51E2BC` | Sea Green small text |
| secondary | `#FFC145` | `#FFC145` | Marigold badges and series |
| secondary-text | `#7A5700` | `#FFD47D` | Marigold small text |
| tertiary | `#F78C6B` | `#F78C6B` | Coral badges and series |
| tertiary-text | `#A34227` | `#FFA98F` | Coral small text |
| info | `#118AB2` | `#118AB2` | Cerulean series and fills |
| info-text | `#0B6B8A` | `#4CB3D6` | Cerulean small text and links |
| focus | `#118AB2` | `#4CB3D6` | Focus rings |
| alert | `#EF476F` | `#EF476F` | Late and destructive accents |
| alert-text | `#B01F44` | `#F591A9` | Raspberry small text |
| alert-button | `#C42C50` | `#C42C50` | Destructive button, dark enough for white text |
| alert-button-hover | `#A92543` | `#D23E62` | Destructive button hover |
| line | `rgba(7, 59, 76, 0.10)` | `#2E4750` | Hairline dividers |
| control-line | `rgba(7, 59, 76, 0.18)` | `#78909A` | Input and secondary button borders |
| row-hover | `#F7FAFA` | `#0A171C` | Table row hover |
| grid | `rgba(7, 59, 76, 0.10)` | `#1E2E35` | Chart grid lines |
| chart-cursor | `rgba(7, 59, 76, 0.04)` | `rgba(205, 216, 219, 0.06)` | Chart hover band |
| late-tint | `#FDE3E9` | `#521A2A` | Late pill and late tint |
| overlay | `rgba(7, 59, 76, 0.32)` | `rgba(0, 0, 0, 0.60)` | Behind dialogs and menus |
| selection | `rgba(6, 214, 160, 0.35)` | `rgba(6, 214, 160, 0.35)` | Selected text background |

Semantic aliases derive from these values: `banner-strong` is white; `banner-line` is white at 10%; `hover-tint` is ink at 6% in light and Sea Mist at 8% in dark; `on-dark-hover` is white at 8%; `toast` is the sidebar in light and the raised surface in dark. Shadow values are in Shape and depth.

Every colour on screen comes from this table; there are no literal colours in components, no per-screen dark overrides, and charts take their fills and strokes from the same tokens. Dark mode uses four surfaces: the deep teal page, black panels and cards, the muted surface for table headers and pipeline columns, and the raised surface for dialogs, menus, tooltips and toasts. Each step is visible on its own, so depth does not depend on shadows. Static panels and cards have no shadow in dark mode; floating surfaces use a black shadow.

Sea Green and Marigold are used at full strength only for fills with `on-brand` text, large figures or chart marks. Small text uses the darkened variants in light mode and the lightened variants in dark mode. Raspberry with `on-alert` is reserved for icons and large text; the destructive button uses the darker `alert-button` so its label meets the contrast bar, and its label stays at 5.49:1 in both modes.

**Contrast.** Body and small text meet 4.5:1 against the surface behind it; large text and focus rings meet 3:1. In dark mode, the border of an input or secondary button and every chart mark meet 3:1. Decorative hairlines are not text or controls and are exempt. Light mode's existing hairlines, control borders and chart colours are unchanged, because light mode must look exactly as it does today. The two text exceptions are listed below. The pairs that carry the most text, plus the non-text marks:

| Pair | Light | Dark |
|---|---|---|
| Ink on page, surface, muted, raised | 10.91:1, 12.08:1, 10.30:1, 12.08:1 | 11.24:1, 14.44:1, 9.22:1, 7.60:1 |
| Muted ink on page, surface, muted, raised | 5.21:1, 5.77:1, 4.92:1, 5.77:1 | 7.28:1, 9.35:1, 5.97:1, 4.92:1 |
| Sea Green text on page, surface | 4.93:1, 5.46:1 | 10.08:1, 12.95:1 |
| Marigold text on page, surface | 5.94:1, 6.58:1 | 11.65:1, 14.97:1 |
| Coral text on page, surface | 5.63:1, 6.24:1 | 8.81:1, 11.32:1 |
| Cerulean text on page, surface, raised | 5.44:1, 6.03:1, 6.03:1 | 6.79:1, 8.73:1, 4.59:1 |
| Raspberry text on raised | 6.72:1 | 5.00:1 |
| `on-brand` on Sea Green, Marigold, Coral | 6.40:1, 7.46:1, 5.13:1 | 6.40:1, 7.46:1, 5.13:1 |
| `on-alert` on the destructive button | 5.49:1 | 5.49:1 |
| Focus ring on page, surface, muted, raised, sidebar | 3.58:1, 3.96:1, 3.38:1, 3.96:1, 3.05:1 | 6.79:1, 8.73:1, 5.57:1, 4.59:1, 5.02:1 |
| Chart marks on their panel | Cerulean 3.96:1; Sea Green 1.89:1, Marigold 1.62:1 and Coral 2.35:1 below 3:1, all labelled | 5.30:1, 11.13:1, 12.97:1 and 8.92:1 |
| Dark control border on its fill, on raised | — | 6.25:1, 3.29:1 |
| Banner labels at 60% and 65% Sea Mist on sidebar (exception) | 4.01:1, 4.43:1 | 4.01:1, 4.43:1 |
| Funnel value on Cerulean (exception) | 3.05:1 | 3.05:1 |
| Ink and muted ink on the late tint | 9.97:1, 4.76:1 | 9.38:1, 6.07:1 |

Light mode's control borders are about 1.43:1 against white, and its Sea Green, Marigold and Coral chart marks are below 3:1. These are the existing light-mode values and are unchanged because light mode must look exactly as it does today. Every text pair above meets the bar in both modes apart from the two rows marked as exceptions, and every dark-mode non-text mark meets 3:1. The focus ring meets 3:1 on every surface, including the Midnight sidebar and banners.

**Type.**

| Role | Font | Size and weight |
|---|---|---|
| Page title | Instrument Sans | 28 px, 600, 1.2 |
| Section title | Instrument Sans | 20 px, 600, 1.3 |
| Panel title | Instrument Sans | 16 px, 600, 1.4 |
| Body | Instrument Sans | 14 px, 400, 1.5 |
| Small | Instrument Sans | 13 px, 400, 1.45 |
| Label | Instrument Sans | 13 px, 600 |
| Table heading | Instrument Sans | 12 px, 600, uppercase, 0.04em tracking |
| KPI figure | JetBrains Mono | 40 px, 500, tabular |
| Numbers, money, percentages, table dates | JetBrains Mono | 13–15 px, 500, tabular |
| Tagline and empty-state line | Instrument Serif | 20–24 px, italic |

Use `font-feature-settings: "tnum"` where mono is not practical. Body copy stays at 14 px or more. The 12–13 px sizes are labels, badges, table headings and metadata, never paragraphs.

**Shape and depth.** Panels and cards have a 20 px radius and no outline. In light mode they carry a shadow of `0 1px 2px rgba(7,59,76,0.05), 0 8px 24px rgba(7,59,76,0.06)`; in dark mode they have no shadow and rely on the surface steps above. A dragged card lifts with `0 18px 40px rgba(7,59,76,0.18)` in light mode and the floating shadow in dark mode. Toasts have no shadow in light mode. Floating surfaces in dark mode use `0 12px 32px rgba(0,0,0,0.55)`. Primary, control and navigation accents add small shadows: `0 6px 16px rgba(6,214,160,0.18)`, `0 1px 2px rgba(7,59,76,0.10)` in light and `rgba(0,0,0,0.45)` in dark, and `0 6px 16px rgba(0,0,0,0.12)`. Inputs and buttons use 12 px. Badges are pills. There are no borders on one edge of a panel and no single-line rule across the top of the page. Dividers inside tables are one hairline.

**Spacing.** 4 px base: 4, 8, 12, 16, 20, 24, 32, 48, 64. Page padding 32 px, panel padding 24 px, grid gap 20 px, table row height 52 px, control height 40 px.

**Components.**

- Primary button: Sea Green fill, `on-brand` label, 40 px high, 12 px radius, 600 weight. Hover moves to `primary-hover`: darker in light mode, lighter in dark; disabled is 50% opacity.
- Sidebar: Midnight fill with the wordmark in Sea Mist. Nav labels are Sea Mist at 78%; the active item is a Sea Green pill with `on-brand` text and icon, and hover adds 8% white. The sidebar is the same in both modes.
- Secondary button: `surface` fill, hairline `control-line` border, `ink` label. Ghost icon button: transparent, tinted hover, 36 px square.
- Destructive button: `alert-button` fill, `on-alert` label. Hover uses `alert-button-hover`.
- Input and select: `surface` fill, 1 px `control-line` border, 12 px radius, 40 px high, 14 px text. Focus shows a 2 px `focus` ring with a 2 px offset. Error state uses an `alert-text` border and message.
- Table: header in `surface-muted` with uppercase labels; rows in `surface` with hairline `line` dividers; hover `row-hover`; the active sort heading in `ink` with a `primary-text` arrow.
- Badge: 12 px 600 text, 6 px 10 px padding, pill. Stage colours come from the table in [deals.md](deals.md) and status colours from [contacts.md](contacts.md); in dark mode the tint is mixed over the surface behind it and the text uses the light small-text variant.
- Panel header: title left, action right, optional count in `ink-muted`.
- Dialog: `surface-raised`, 24 px radius, 24 px padding, max width 560 px for forms and 480 px for confirmation, `overlay` behind it.
- Toast: Midnight panel with Sea Mist text in light mode; `surface-raised` with Sea Mist text in dark mode. 4 px coloured icon, 420 px max, bottom right, dismiss button, polite live region.
- Timeline: a 2 px `line` rail with 28 px icon discs tinted by type (Note Cerulean, Call Sea Green, Email Marigold, stage change Coral); stage changes use an arrow icon. Day group labels in 12 px uppercase `ink-muted`.
- Initials button: 40 px circle, `primary` fill, `on-brand` initials in 13 px 600, hover `primary-hover`.
- Search results and user menu: `surface-raised`, 20 px radius, 8 px padding, the menu shadow, rows 40 px high with a 12 px radius. The highlighted row takes `hover-tint` and all its text turns `ink`, so muted text never sits on the tint.
- Sign-in: a `sidebar` backdrop in both modes with a centred `surface` card, 24 px radius, 32 px padding, 400 px wide. The wordmark and tagline sit above the card in `ink-on-dark`, with the full stop in `primary`.
- Tabs/segmented control: `surface-muted` track, `surface` active pill (white in light, black in dark) with a soft shadow, `ink` label.

**Charts.** Recharts. The bar chart uses Cerulean bars with 4 px rounded tops, a horizontal `grid`, no vertical grid, and integer ticks. The revenue line uses Sea Green at 2.5 px with 4 px dots and a 12% Sea Green fill below it. The funnel uses horizontal bars in Cerulean, Sea Green, Marigold and Coral, with values in mono. Currency axes use compact labels such as `$40K`; tooltips show the full amount. Tooltips are `surface-raised` cards with a soft shadow, a label, and a mono value. Axis text is 12 px `ink-muted`. Charts never rely on colour alone: series are labelled and each chart has a text summary. In dark mode the series keep the same brand colours, the grid uses `grid`, the hover band uses `chart-cursor`, axis labels use the light `ink-muted`, and dots fill the panel surface.

**Icons.** Lucide, 1.75 px stroke, 18 px in buttons and rows, 20 px in navigation. Icons never stand alone without a label or accessible name in a control.

**Motion.** 150–200 ms ease-out for dialogs, hover and drag. Cards lift and tilt 1 degree while dragged. Toasts slide in. `prefers-reduced-motion` removes transforms and shortens transitions. No looping animation, no gradient decoration beyond the translucent chart fill.

**Copy.** Plain business English, sentence case, short labels, no exclamation marks. Money always has `$`. Empty states say what to do next. Errors say what happened and how to fix it, without blaming the user.

**Formatting.** Table dates show `15 Jan` in the current year and `15 Jan 2027` otherwise. Detail dates spell the weekday and month, such as `Friday 15 January 2027`. Money uses `$` and thousands separators, with cents shown only when they are not zero. Percentages are whole numbers. Timestamps within the last seven days read "2 hours ago" or "Yesterday, 14:30"; older ones read "12 Nov, 14:30". Due labels read "Today", "Tomorrow" or a weekday within the week, otherwise a date; overdue reads "3 days overdue" or "Yesterday". Month labels use three letters. Times are in the browser's timezone. Everything uses the `en-US` locale.

## Assumptions (3.11)

- The app is English (US) and USD only.
- Dark mode uses the brand's deep teal page and black panels and cards. A raised surface sits above them for dialogs, menus, tooltips and toasts, so floating layers stay visible without shadows.
