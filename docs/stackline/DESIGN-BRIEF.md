# stackline design brief

Written 2026-12-08 at the start of Phase 3, before any stack page exists (PHASE-3-PLAN step **3.0**, D-058). Every page
in steps 3.1 to 3.7 is built to this brief, so step 3.8's 390 px check and accessibility scan run against the finished
look, not a restyle. It changes how pages look and read, never what they compute or allow. The sibling briefs
(intake-sla, switchyard, optbook) set the family; this one keeps their tokens and changes what colour is spent on.

## 1. Who reads these pages, and what each needs at a glance

| Persona (PRD 1) | Their page | The one question it must answer in two seconds |
|---|---|---|
| CMO (`owner`) | Dashboard | "What does the stack cost, what overlaps, and what is still undecided?" |
| Marketing-ops lead (`admin`) | Dashboard, inventory, import, scenario, configuration | "Which tools need action, and what happens if I cut these?" |
| Tool owner (`member`, named owner) | Tool page | "Does my tool need a decision, by when, and how do I record it?" |
| Finance partner (`member`) | Renewal calendar | "What renews in which month, and for how much?" |

These are review screens, opened weekly or before a renewal, by people who know the stack. Optimise for a scannable
list of findings with the money and the deadline beside each, not for first-visit delight.

## 2. Direction: an audit ledger

Calm, dense and tabular, like an auditor's working papers: neutral surfaces, one accent, tabular numerals for every
amount and date, and colour spent **only** on renewal status and finding severity.

- **Not** a dashboard of charts. The four finding families are lists with counts, because the PRD defines them so. The
  dashboard's top row is four count tiles that link to their lists; each tile is a number and a word.
- **Not** decorative. No illustrations, gradients, hero areas, vendor logos (there are none: synthetic data), or icons
  that carry meaning on their own.
- **Honest by design.** The "illustrative rules" note, the "as of" date and the fake-model label are visible and calm.
  Scenario figures carry "arithmetic on the inventory, not a forecast" beside the numbers, never in a footnote.

## 3. Tokens

One stylesheet, `src/app/stack.css`, imported by the root layout (clone-owned). Custom properties on `:root`, redefined
under `@media (prefers-color-scheme: dark)`. No new dependency: no Tailwind, no component library, no web font.

| Token | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#f7f7f5` | `#141413` | page |
| `--surface` | `#ffffff` | `#1d1d1b` | tables, forms, panels |
| `--ink` | `#1c1c1a` | `#ecebe6` | body text |
| `--muted` | `#5f5e59` | `#a3a29b` | secondary text |
| `--line` | `#e3e2dc` | `#33332f` | rules, borders |
| `--accent` | `#1f5f8b` | `#7db4dc` | links, primary button, focus ring |
| `--ok` | `#2f6b3a` | `#8fcf98` | ok, decided, clear |
| `--warn` | `#8a5a00` | `#e5b45c` | at risk, flagged shelfware, overlap |
| `--bad` | `#a4262c` | `#f08a8f` | missed, orphan |
| `--quiet` | `#5f5e59` | `#a3a29b` | retired, renewal past, not evaluated |

Each text/background pair must pass WCAG AA (4.5:1 body, 3:1 large text and UI boundaries); the scan in step 3.8
decides, and a failing value is adjusted, not the rule.

- **Type:** system UI stack at 15 px, 1.45 line height. `font-variant-numeric: tabular-nums` on tables, money and
  dates. h1 22 px/600, h2 17 px/600, h3 15 px/600.
- **Space:** 4 px scale (4, 8, 12, 16, 24, 32). Gutter 16 px on a phone, 24 px from 768 px. Content max 1200 px.
- **Radius** 6 px; one 1 px `--line` border; no shadows except the focus ring.

## 4. Components

| Component | Shape |
|---|---|
| **Org nav and stack nav** | Org nav: a quiet top bar (template links plus "Stack"). Stack nav: tabs (Dashboard · Inventory · Calendar · Scenario · Import · Configuration), `aria-current="page"` on the active one, wrapping on a phone; Import and Configuration only for roles that may use them. A role chip at the right end |
| **As-of line** | under every h1: "As of 2027-03-01 · business days from the org's calendar". When the date is pinned by the calendar document (PHASE-3-PLAN decision 2) it reads "Viewing as of 2027-03-01 (pinned in configuration)" in a `--warn`-bordered banner, so a pinned clock is never mistaken for today |
| **Status pill** | glyph + word + colour. Renewal: `●` ok, `◐` at risk, `▲` missed, `✓` decided, `–` renewal past, `–` retired. Shelfware: `◐` flagged, `●` clear, `–` not evaluated. Orphan: `▲` with the code as words. The word is always in the DOM; the glyph is `aria-hidden` |
| **Count tiles** | dashboard only: four links in a grid (2 columns on a phone, 4 from 768 px), each a large tabular number and the family's name, plus the money at stake beside it where the engine gives one (overlap cost, idle seat cost) |
| **Finding tables** | full width on `--surface`, `--line` rules, no zebra. Tool name first and widest, linking to the tool page; money and day counts right-aligned. Below 640 px each row stacks: tool name, then a two-column grid of labelled values (`data-label` + CSS, same markup) |
| **Tool page** | header: product, vendor, renewal status pill. From 960 px two columns: left holds "Record a decision" (only for those `mayDecide` allows) and the decision trail; right holds a facts panel (owner, capabilities, contract, seats) and that tool's findings. One column below, actions first |
| **Decision trail** | a table, newest first. A superseded entry is muted with "superseded by #n" as words. Caption: "Decisions are never edited or deleted." |
| **Forms** | one panel per action, one primary button. `cut` is a `--bad` outlined choice among the three kinds, never pre-selected. Field errors sit under the field with `aria-describedby` |
| **Import preview** | a summary line (rows, errors, warnings, would add), then the rows table with each error or warning code as a word chip and a `--bad` or `--warn` left rule. Commit disabled, with the reason as text, until the preview has no errors |
| **Scenario** | tool checkboxes in a wrapping list, then the six outputs as a facts panel with tabular numbers, then the "not a forecast" line. Nothing is saved; the page says so |
| **Calendar** | one section per month with its total in the heading, the month's renewals as a finding table |
| **Fake-model note** | a labelled panel, "Suggestion from a fake model" or "Draft from a template", `--warn`-tinted. No sparkle icon, no "AI" badge |
| **Buttons, inputs** | 40 px minimum height (44 px on touch), 2 px `--accent` focus ring with 2 px offset, disabled at 50% with the reason in text nearby |

## 5. Rules that make the exit criteria pass

1. **Status as a word, always.** Renewal status, shelfware status, orphan code, import code and decision kind are
   words in the DOM. Colour and glyph add to the word.
2. **390 px, no sideways page scroll.** `document.scrollingElement.scrollWidth ≤ 390` on every stack page. Wide
   content (JSON, a CSV) scrolls inside its own box.
3. **Keyboard and focus.** Every action reachable by Tab in reading order; the focus ring is never removed.
4. **Landmarks and headings.** One `main` and one `h1` per page; navs carry `aria-label` ("Org", "Stack").
5. **No motion.** Any later transition is disabled under `prefers-reduced-motion`.
6. **No inline `style=`** in stack pages. Component classes use an `stk-` prefix; element styles apply app-wide.
7. **Display only.** Pages format what the store and engines return (`formatMoney`, the engines' codes). A page never
   computes a status, deadline, count of days or saving itself (CLAUDE.md rules 3 and 7).

## 6. Implementation

`src/app/stack.css` (tokens, element styles, components), imported in `src/app/layout.tsx`, root title "stackline".
`src/app/o/[org]/stack/ui.tsx` holds `StatusPill`, `AsOf`, `StackNav`, `Money`, `FindingTable` pieces. Each Phase 3
step builds its page to the components above; step 3.8 takes screenshots at 390 px and 1280 px, light and dark.

## 7. Decisions for Shane

Defaults are in force; accepting them needs no reply.

1. **Direction.** (a) The audit ledger above, matching the sibling briefs. (b) A card-based look with charts.
   **Default: (a)**: the PRD's findings are lists, and the set reads as one family.
2. **Dark mode.** (a) Follow the system setting. (b) Light only. **Default: (a)**.
3. **Template pages.** (a) Element styles apply app-wide so login and settings match; component classes stay
   stack-only. (b) Stack pages only. **Default: (a)**, with no template-owned file edited.

## 8. Not in scope

A logo, illustrations, charts, animation, a component library, a CSS framework, a web font, and any change to what a
page shows or allows.
