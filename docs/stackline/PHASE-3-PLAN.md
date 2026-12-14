# stackline Phase 3 plan: UI

Not started. Written at the Phase 2 gate on 2026-12-08. Phase 3 begins in its own session after Shane has reviewed the
Phase 2 pull request and this plan (or left the defaults standing). Branch `phase-3` from `phase-2`; one draft pull
request against `phase-2`.

## Start conditions

1. Phase 2's exit criteria pass in CI (the Phase 2 pull request), and Shane has merged it or said to stack on it.
2. `docs/stackline/DECISIONS.md` read for rows added since; a decision there beats this plan.
3. Decision 1 below answered, because it adds a dependency; the others have defaults in force.

## Order of work

| Step | What | Files |
|---|---|---|
| 3.1 | Layout and navigation under `/o/[org]/stack`; every page awaits `requireOrg` first; an "as of" banner when the date is pinned (decision 2) | `src/app/o/[org]/stack/layout.tsx`, `page.tsx` |
| 3.2 | Dashboard: the four finding lists (overlap, shelfware, renewal risk, orphans) with counts, each status a word | `stack/page.tsx` |
| 3.3 | Inventory table; tool page (contract, seats, findings, renewal status, decision trail, record-a-decision form for those `mayDecide` allows; edit form for `org.update`) | `stack/tools/page.tsx`, `stack/tools/[slug]/page.tsx` |
| 3.4 | Import: paste or upload, preview with per-row errors and warnings, commit only when allowed | `stack/import/page.tsx` |
| 3.5 | Renewal calendar by month; scenario builder (tools picked by query string, the six outputs, nothing saved) | `stack/calendar/page.tsx`, `stack/scenario/page.tsx` |
| 3.6 | Configuration: read-only view of each current document with its version; replace by uploading a JSON document (the `saveConfigVersion` action) | `stack/settings/page.tsx` |
| 3.7 | Assist behind its flag (decision 3): categorise suggestion on the import preview, renewal brief on the tool page, each labelled "fake model" or "template" | tool and import pages |
| 3.8 | e2e: exit criteria 1 and 2 against a production build; the accessibility scan on every stack page at 390 px | `e2e/stack-*.spec.ts` |
| 3.9 | `PHASE-4-PLAN.md`, `NEXT.md`, `DECISIONS.md`; stop | docs |

## Exit criteria

As `IMPLEMENTATION_PLAN.md` Phase 3. The Phase 1 gate and the Phase 2 tests stay green and unchanged.

## Risks

- **A fixed clock in e2e.** `src/core/clock.ts` is pinned in-process only; the e2e server is another process.
  Decision 2 below.
- **Reading cost.** Every stack page loads the whole org through `loadStack`. Fine at the PRD's scale (tens of tools);
  a page that needs one tool still loads all, because overlap and the scenario need them all.
- **Forms and the harness.** New actions keep D-053's shape (strings, enums, `ref()`), or INV-02 to 04 stop seeing them.

## Decisions for Shane (Phase 3)

Defaults are in force except decision 1, which adds a dependency and needs a yes.

1. **The accessibility scan.** (a) Add `@axe-core/playwright` as a dev dependency and run it on each stack page.
   (b) A hand-written check of a few rules (labels, contrast tokens, headings). **Default: (a), awaiting your yes**;
   without it Phase 3 cannot claim exit criterion 3.
2. **A fixed date for e2e and demos.** (a) An optional `asOf` date in the org's calendar document; when set, the store
   uses it as "now" and every page shows "Viewing as of <date>". (b) Fixture dates computed relative to today in the
   seed. **Default: (a)**: it is data, versioned and visible, and the golden dates stay as written.
3. **The assist flag.** (a) Off unless the org's keywords document has `"assist": true`. (b) An environment variable.
   **Default: (a)**: no new environment variable (CLAUDE.md honesty rule 4).
4. **Configuration editing.** (a) Upload a whole JSON document per kind, validated with the rest of the set (the Phase
   2 action). (b) Form editors per document. **Default: (a)**; form editors are a later feature.
