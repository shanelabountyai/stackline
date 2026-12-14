# stackline Phase 4 plan: demo seed, e2e and closeout

Written at the Phase 3 gate on 2026-12-11, in a scheduled run with nobody watching. The run prompt said to build Phase 4
on this plan's defaults in the same run ("go on defaults"), so every decision below is a default in force, recorded in
`DECISIONS.md`, and changeable by Shane later. Branch `phase-4` from `phase-3`; one draft pull request against `phase-3`.

## Start conditions

1. Phase 3's exit criteria pass in CI (PR #4; D-067).
2. `docs/stackline/DECISIONS.md` read for rows added since; a decision there beats this plan.
3. No migration. If a step seems to need one, it stops and is recorded as "needs Shane".

## Order of work

| Step | What | Files |
|---|---|---|
| 4.1 | A command that prints, from the pure engines and the committed fixtures, every number the demo script and README quote (decision 6) | `scripts/stack/demo-numbers.ts`, `package.json` (`stack:demo-numbers`) |
| 4.2 | `npm run seed:stack` (and `seed:stack:test`): the template demo seed, then the stack demo data in its first demo org (decision 1), "now" pinned (decision 2); idempotent; refuses a cloud database by importing `@/core/db` as the template's seed does | `scripts/stack/seed.ts`, `package.json` |
| 4.3 | Integration test: seeding twice gives the same row counts; the seeded org read through the store gives the engines' numbers; the script refuses a cloud database | `tests/integration/stack-seed.test.ts` |
| 4.4 | `docs/DEMO.md`: a click-through on the seeded data, each number with the command that printed it | `docs/DEMO.md` |
| 4.5 | e2e: the demo script end to end on the seeded data, signed in through `/demo` | `e2e/stack-demo.spec.ts` |
| 4.6 | README rewritten around the product; the scope-honesty block unchanged, word for word | `README.md` |
| 4.7 | Closeout note: what was built, what was verified and how, what was not; release notes (decision 4) | `docs/stackline/CLOSEOUT.md` |
| 4.8 | `NEXT.md`, `DECISIONS.md`, gate; stop | docs |

## Exit criteria

As `IMPLEMENTATION_PLAN.md` Phase 4:

1. `npm run seed:stack` is idempotent and refuses a cloud database, as the template's seed does (step 4.3's test).
2. The demo script works end to end on the seeded data in e2e (step 4.5).
3. Every number in the README and the demo script was printed by a command in the repository, named beside it.
4. Full gate green in CI.

The Phase 1 gate, the Phase 2 tests and the Phase 3 e2e stay green and unchanged.

## Risks

- **The seed and the template's demo invariant.** `FOUNDATION_SPEC.md` says only `scripts/seed-demo.ts` sets
  `isDemo`, and INV-27 counts six demo users. Decision 1 keeps both true.
- **A demo walk-through writes.** Recording a decision is append-only, so a second local run of the demo e2e meets a
  tool that is already decided. The spec asserts what holds on every run (the trail grows by one; the status is
  `decided` afterwards); the before-state ("1 at risk") is asserted by the seed's integration test and by Phase 3's
  flow spec on the same inventory and date.
- **The cloud session cannot generate the Prisma client** (D-011), so typecheck, the integration test, the build and
  the e2e run only in CI.

## Decisions (defaults in force; changeable by Shane)

1. **Where the demo data lives.** (a) In the template's demo org (the first in `seed-demo.ts`, Acme Studio), with its
   three demo users: the owner as CMO, the admin as the ops lead (Ana Ruiz's person row takes the admin's demo email),
   the member as a tool owner (Ben Okafor's takes the member's). Cy Lindqvist and Dee Marsh keep their `example.com`
   addresses. Emails change no engine number. (b) A new org with its own demo users, which would mean a second script
   setting `isDemo`. **Default: (a).**
2. **A fixed "today".** (a) `asOf` 2027-03-01 in the org's calendar document (D-059), the date the golden cases use, so
   the demo shows the hand-derived numbers and says "Viewing as of 2027-03-01". (b) Dates relative to the real today.
   **Default: (a).**
3. **The assist in the demo.** (a) Off, as an org starts; `DEMO.md` says how to turn it on (upload a keywords document
   with `"assist": true` on the settings page). (b) Seeded on. **Default: (a)**: the app is shown working without it.
4. **What "closeout" covers here.** (a) The closeout note and release notes in `docs/stackline/CLOSEOUT.md`. The
   executive brief, LinkedIn drafts and cost review are left for Shane's own closeout session: copy about him is his
   to write (CLAUDE.md honesty rule 9), and no cost figure was printed by any command. (b) Draft them now.
   **Default: (a).**
5. **Seeded decisions.** (a) None; the demo records one. (b) A seeded pair showing "superseded by". **Default: (a)**;
   the trail is shown by the decision the demo records.
6. **Where the quoted numbers come from.** (a) `npm run stack:demo-numbers`, which runs the pure engines on
   `fixtures/golden/reference.json` and `config/stack/` at 2027-03-01 with no database, and prints each figure; the
   seed stores exactly that inventory, and the integration test checks the store gives the same figures. (b) Quote
   the e2e assertions. **Default: (a)**: a command anyone can run without Postgres.
