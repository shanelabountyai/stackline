# stackline

**Martech Stack & Renewal Auditor.** A marketing-operations team's inventory of martech tools and contracts: vendor,
product, capabilities from a taxonomy held as data, business owner, renewal date and notice period, seats bought,
assigned and active, annual cost in integer cents, and the integrations between tools. From that it flags **overlap**
(two active tools in one capability), **shelfware** (seats bought but unused, by thresholds held as data), **renewal
risk** (inside the notice window with no owner decision) and **orphans** (no active owner), and produces a **renewal
calendar** and a **consolidation scenario** (remove tools; see the run-rate removed, what can still be avoided before
the notice deadlines, the integrations that break and the capabilities left uncovered). A messy CSV imports through a
preview with per-row errors. Tool owners record keep / renegotiate / cut with a reason, and every decision is kept.

> **stackline is a learning and portfolio project. It is not deployed and nobody has used it.** Every person, company,
> vendor, product, price and address in it is invented; no real vendor's name, logo or price appears. Every threshold,
> notice window, holiday list and category in it is an illustrative value chosen for the examples, not a benchmark or
> a recommendation, and every savings figure is arithmetic on invented data, not a forecast. The AI assist runs on a
> fake model with a fixture response and a template fallback: this repository makes no model call and holds no API
> key. Nothing is sent: no email or chat message leaves it. Built by Lab Intelligence as a build-log project.

**Status (2026-12-15):** all four phases (engines, schema and persistence, pages, demo seed and closeout) are merged
to `main`. Not deployed. What was verified, and how, is in `docs/stackline/CLOSEOUT.md`; an independent review after
the merge, with what it found and what is still open, is in `docs/reviews/five-lens-2026-12-15.md`.

## Try it

On a laptop with Node 22 and a local Postgres 17:

```bash
npm ci
npm run db:setup
npm run seed:stack          # the template's demo accounts, then an invented stack in Acme Studio
DEMO_MODE=1 npm run dev     # http://localhost:9400/demo
```

Then follow `docs/DEMO.md`, a click-through of the seeded data. "Now" is pinned to 2027-03-01 in the seeded org, so it shows
the same figures every time. On the seeded inventory (8 invented tools, 7 active; 4 invented people; 6 integrations)
the dashboard shows 3 overlapping capabilities ($153,600.00 of annual cost across the 5 tools involved), 3 shelfware
flags ($36,840.00 of idle seats, an estimate at the average seat price), 1 renewal at risk and 2 orphaned tools; all
printed by `npm run stack:demo-numbers`, which runs the engines on the same inventory with no database. These are
arithmetic on invented data, not a benchmark.

## How it works

- **Pure engines** (`src/lib/stack/`): civil-date and business-day arithmetic, renewal deadlines and status, shelfware,
  overlap, orphans, the renewal calendar, the consolidation scenario, the decision trail, the CSV reader and import
  preview, money in integer cents. They import only themselves and `zod`, take "now" as an argument, and store nothing.
  56 worked examples from the PRD are golden cases (`npm run stack:eval` prints `56 cases, 56 match, 0 differ`), and a
  Python stdlib oracle checks the business-day arithmetic on 1,000 generated cases (`python3 -I tools/oracle.py --check`).
- **Rules as data** (`config/stack/`): taxonomy, business calendar and holidays, risk window, shelfware thresholds,
  assist keywords. An org replaces one by uploading a JSON document; every version is kept.
- **Persistence** (`prisma/schema/stack.prisma`): org-owned tables with RLS policies (generated; not yet run under an
  enforcing role, see "The template underneath") and export hooks. No column holds a status, deadline, finding or
  saving; those are computed on read. Decisions and configuration versions are append-only, enforced by a database
  trigger.
- **Pages** (`src/app/o/[org]/stack/`): dashboard, inventory and tool page, import, calendar, scenario, configuration.
  Statuses are words, pages fit 390 px wide, and an automated axe scan reports no violations on each stack page in
  light and dark (`e2e/stack-pages.spec.ts`; a scan, not an audit).
- **Roles** are the template's: any member reads; owners, admins and a tool's own owner decide; owners and admins
  import and edit.

## Where things are

`docs/stackline/` PRD, decisions, plans and closeout · `docs/DEMO.md` demo script · `src/lib/stack/` pure engines ·
`config/stack/` illustrative rule data · `fixtures/` golden cases · `tests/stack/` engine tests ·
`tests/integration/stack-*.test.ts` store and seed tests · `e2e/stack-*.spec.ts` browser tests · `tools/` Python
stdlib oracle · `scripts/stack/` lint, eval, fixture check, demo numbers and seed · `CLAUDE.md` working rules ·
`NEXT.md` session state.

Engine commands (no database needed): `npm run test:stack`, `npm run stack:eval`, `npm run stack:lint`,
`npm run fixtures:check`, `npm run stack:demo-numbers`.

## The template underneath

Built on a tree copy of saas-foundation v1.7.0 (port 9400; `billing` removed, `notifications`, `sso` and `apikeys`
kept and unwired), which supplies sign-in, orgs and roles, the audit log, share links and the security invariants
(`tests/invariants/`). There is no shared git history with the template: an upgrade is a hand port.

> Cloned from saas-foundation v1.7.0. Port 9400. Upgrade with `npm run foundation:status`; template-owned paths are listed in the template's plan §3.2.

The template's own README used to follow here. It described the template, not this repository (a Stripe billing
module that was removed, a `dev:template` script that does not exist here, hosting set-up steps for an app that is
not deployed), so the 2026-12-15 review removed it (D-085). The template's design is in `FOUNDATION_SPEC.md`; the
commands of its that apply here are:

| Command | What it does |
|---|---|
| `npm test` | vitest against the local test database: unit, integration and the template's invariants, plus the stack tests |
| `npm run test:e2e` | Playwright against a production build |
| `npm run lint` / `npm run typecheck` | ESLint (including the core-boundary rule) and `tsc` |
| `npm run db:setup` | creates the local and test databases, writes `.env.local` and `.env.test`, migrates both |
| `npm run foundation:drift` | fails if a template-owned file was edited |
| `npm run foundation:check-modules` | builds a scratch copy with the optional modules deleted (CI runs it) |

Template-owned paths (`src/core/**`, `src/modules/**`, `tests/invariants/**`, the template's migrations and security
routes) are never edited here; `CLAUDE.md` lists them.

**Row-level security is generated, not exercised.** Each stack table has an `org_isolation` policy (enabled and
forced) in `prisma/migrations/20261208204512_rls_policies_stack`, and a test asserts that SQL is present. CI for this
repository has only ever run with RLS off (`ci.yml` runs the enforcing leg when the repository variable `RLS_ENFORCE`
is `1`; the 34 workflow runs the GitHub API listed on 2026-12-15 each show the `ci (off)` job only), so the 26 tests vitest reports as skipped are the template's
RLS enforcement invariants (INV-29, INV-30, INV-33), and tenant isolation of the stack tables rests on the
application's `orgId` filters, which the integration tests do cover.

Legal pages are the template's stubs (`/legal/privacy`, `/legal/terms`) and are not legal advice.
