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

**Status (2026-12-11):** all four phases built on stacked draft pull requests (engines, schema and persistence, pages,
demo seed and closeout). Not deployed. What was verified, and how, is in `docs/stackline/CLOSEOUT.md`.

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
- **Persistence** (`prisma/schema/stack.prisma`): org-owned tables with RLS policies and export hooks. No column
  holds a status, deadline, finding or saving; those are computed on read. Decisions and configuration versions are
  append-only, enforced by a database trigger.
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

Built on a tree copy of saas-foundation v1.7.0 (port 9400; `billing` removed), which supplies sign-in, orgs and
roles, the audit log and the security invariants. The template's own README follows.

> Cloned from saas-foundation v1.7.0. Port 9400. Upgrade with `npm run foundation:status`; template-owned paths are listed in the template's plan §3.2.

A Next.js 16 + Prisma 7 + Postgres template with the parts every multi-tenant app rebuilds: magic-link sign-in with TOTP,
orgs and roles, one authorization path, an append-only audit log, share links, cron, and optional billing (Stripe) and
notifications (SMS). Its safety rules are executable: `tests/invariants/` holds INV-01 to INV-28, and CI fails if one breaks.

Design and decisions: `FOUNDATION_SPEC.md`. Milestones and the sync model: `IMPLEMENTATION_PLAN.md`. Releases: `CHANGELOG.md`. Clones: `CLONES.md`.

## Quickstart (about 10 minutes)

Needs Node 22 and a local Postgres 17 you can create databases in (Homebrew `postgresql@17` works with no password).

```bash
git clone git@github.com:shanelabountyai/saas-foundation.git my-app
cd my-app
git remote rename origin template
git checkout -B main v1.0.0   # -B: a fresh clone already has a main
npm ci
npm run new-project -- my-app 4200   # name and port; rewrites package.json, CI, Playwright, README
npm run db:setup                     # creates my_app and my_app_test, writes .env.local and .env.test, migrates both
npm run seed:demo                    # two orgs, owner/admin/member each; owners and admins have TOTP
npm run dev                          # http://localhost:4200/demo
```

**Do not use GitHub's "Use this template" button.** It drops the shared history, so later fixes can't be merged.
Working on the template itself: `npm run dev:template` serves on :4100.

`db:setup` never overwrites an existing `.env.*` and never prints a value. It uses your OS user against `localhost:5432`;
set `PGUSER`/`PGPASSWORD` or `LOCAL_PG_URL_BASE` for a different Postgres. Real keys (Resend, Stripe, Twilio) are optional
and go in `.env.local`; without them email is captured in the database, billing uses a mock, and SMS is off.

### Row-level security on Neon (optional, `RLS_MODE=enforce`)

`db:setup` gives you two roles locally: the owner (`DATABASE_URL` while RLS is off, `DATABASE_URL_SYSTEM`, `DIRECT_URL`) and
`<name>_app_rw` with `NOBYPASSRLS` (`DATABASE_URL_APP_RW`). To enforce locally, set `DATABASE_URL` to the app_rw URL and
`RLS_MODE=enforce` together: app_rw with RLS off sees no org rows, because off mode sets no org. On Neon, the role the console creates is a `neon_superuser` with `BYPASSRLS`, so the app role is made
in SQL, as the owner, on the branch:

```sql
CREATE ROLE app_rw LOGIN PASSWORD '<generate one>' NOBYPASSRLS NOSUPERUSER;
GRANT USAGE ON SCHEMA public TO app_rw;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_rw;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_rw;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_rw;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO app_rw;
```

Then in Vercel: `DATABASE_URL` = app_rw through the pooler (`-pooler` host), `DATABASE_URL_SYSTEM` = the owner through the pooler,
`DIRECT_URL` = the owner without the pooler, `RLS_MODE=enforce`. Run `npm run rls:policies` once for your own org-owned models and
commit the migration; INV-30 fails until you do. The pooler accepts an SQL-created role (spike S4a ran through it).

## Commands

| Command | What it does |
|---|---|
| `npm test` | vitest against the local test database: unit, integration and all invariants |
| `npm run test:e2e` | Playwright against a production build (`E2E_DEV=1` runs the dev server for debugging one spec) |
| `npm run lint` / `typecheck` | ESLint (including the core-boundary rule) and `tsc` |
| `npm run db:migrate` | create a migration in dev; `db:migrate:test` applies to the test database |
| `npm run seed:demo` | idempotent demo accounts; refuses a cloud database |
| `npm run foundation:drift` | in a clone: fails if a template-owned file was edited |
| `npm run foundation:status` | in a clone: current vs latest release, and any `security:` changelog entries between |
| `npm run foundation:check-modules` | builds a scratch copy with both modules deleted (CI runs it) |

## Layout

- `src/core/`: env, db, auth, tenancy, authz, audit, tokens, email, share links, cron. Never imports from `src/modules` or `src/app` (lint-enforced).
- `src/modules/{billing,notifications}/`: optional, deletable.
- `src/app/`: routes. `src/app/cron-jobs.ts` is where a clone adds its own cron work. `src/app/org-hooks.ts` holds the
  clone's org hooks: `beforeOrgDelete` (runs before an org is deleted; throwing stops it) and `filterListedOrgs` (which of a
  user's orgs `/onboarding` and `/demo` list; default all, and it can only hide, never add — D-22).
- `prisma/schema/`: `core.prisma` plus one file per module. A clone's tables get their own file and migrations.
- `tests/invariants/`: the security rules as tests. `tests/fixtures/app.ts` holds a clone's harness rows.

## Removing a module

Delete the paths listed for it in `scripts/foundation-modules.ts`, and the lines marked `// billing` or `// notifications`
(`{/* billing */}` in `layout.tsx`) in `prisma/schema/core.prisma`, `src/app/cron-jobs.ts` and `src/app/o/[org]/layout.tsx` —
that includes the module's nav link, so it goes with the rest.
`foundation:check-modules` does exactly this in a scratch copy (`removeModule()` in `scripts/foundation-modules.ts`) and
requires validate, typecheck, the module-tooling unit tests, build and drift to pass.
The module's tables stay in the migration history; drop them with a clone migration if you want them gone. Date that
migration after the template's newest migration: the RLS policy migrations up to `20261108000002` `ALTER` module tables
unguarded. Policy migrations from 1.6.2 on skip a module table that no longer exists.

If your own code imports a module outside the marked lines (a clone's own routes or lib files, not just
`cron-jobs.ts`/`org-hooks.ts`), list it in `src/app/required-modules.ts`. `check-modules` leaves a required module in
place and still removes the rest.

## Staying current

Template-owned paths (core, modules, invariants, security routes) are never edited in a clone, so `git merge vX.Y.Z` is clean.
An urgent local patch goes in `FOUNDATION_PATCHES.md` as `` `path` `hash` — reason `` (drift prints the hash to paste in) and moves upstream at the next release. The excuse stops matching, and drift fails again, once that path changes further.
Upgrade steps and versioning rules: `IMPLEMENTATION_PLAN.md` §3.3.

## Not included

Legal pages are stubs (`/legal/privacy`, `/legal/terms`) and are not legal advice. There is no audit-log viewer and no
`/o/[org]/settings/security` page yet.

No cookie banner: the foundation sets only strictly necessary cookies (`session`, `totp_pending`), and those need no consent.
If you add analytics, ads or any other non-essential tracker, you need consent first (spec D-20).
