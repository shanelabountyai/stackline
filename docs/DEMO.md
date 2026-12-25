# stackline demo script

A click-through of stackline on the seeded demo data. **Synthetic data only; not deployed.** Every
company, person, vendor, product, price and address is invented, and every threshold and holiday is an illustrative
value in `config/stack/`. Money figures are arithmetic on that invented inventory, not a forecast or a saving.

Every figure below was printed by `npm run stack:demo-numbers`, which runs the pure engines on the same inventory and
date the seed stores, with no database. `e2e/stack-demo.spec.ts` walks this script in a browser against the seeded
data and checks a subset of them on screen: the overlap, shelfware and orphan tiles, the Mail deadline, the calendar
total, the scenario amounts, the import summary line and the state after the decision. The before-state of step 2
(1 at risk) is checked by `tests/integration/stack-seed.test.ts` instead (D-075); the per-capability and per-tool
amounts of step 1 are checked by no browser test.

## Set up (on a laptop)

```bash
npm ci
npm run db:setup            # local Postgres 17; writes .env.local and .env.test
npm run seed:stack          # the template's demo accounts, then the stack inventory in Acme Studio
DEMO_MODE=1 npm run dev     # http://localhost:9400/demo
```

`seed:stack` can be run again: it adds no row the second time, but it does reset the eight reference tools and four
people to their fixture values and re-pins the date, so an edit made in the demo is overwritten (recorded decisions
are kept). It refuses a database whose host matches the template's short list of cloud providers (`neon.tech`,
`rds.amazonaws`, `supabase.co`); that list is not a guarantee for any other remote host (D-086). "Now" is pinned to
**2027-03-01** in the org's calendar document, so every page says "Viewing as of 2027-03-01 (pinned in configuration)"
and the figures below do not drift with the real date. The AI assist is off, as an org starts.

Who is who (D-068): `owner@acme.demo.test` is the CMO; `admin@acme.demo.test` is the marketing-ops lead, on record as
Ana Ruiz; `member@acme.demo.test` owns the Mail tool, on record as Ben Okafor.

## 1. The dashboard (ops lead)

Open `/demo`, choose **admin@acme.demo.test**, then **Acme Studio**. The org opens on the stack dashboard. The four
tiles (`stack:demo-numbers`, lines `overlap`, `shelfware`, `renewal`, `orphans`):

| Tile | Shows |
|---|---|
| Overlap | **3** overlapping capabilities · **$153,600.00** (the five tools involved, each counted once) |
| Shelfware | **3** shelfware flags · **$36,840.00** idle seats (an estimate at the average seat price) |
| Renewal | **1** renewal at risk or missed |
| Orphans | **2** orphaned tools |

Below them, the lists. Overlap: email campaigns (Campaigns, Mail · $66,000.00), forms and landing pages (Forms, Pages ·
$27,600.00), marketing automation (Automate, Campaigns · $108,000.00). Shelfware: Automate (inactive seats, 50 unused,
$30,000.00), Forms (unassigned, 2 unused, $720.00), Mail (unassigned, 17 unused, $6,120.00). Orphans: Automate (owner
inactive: Cy Lindqvist) and Pages (no owner).

## 2. The renewal at risk

Open **Inventory**, then **Mail**. Its status reads **at risk**: it renews 2027-04-01, the notice deadline is
**2027-03-02**, **1** business day left, and nobody has decided. Every other active tool is **ok**; the nearest are
Campaigns and Pages, both with a notice deadline of 2027-04-02, 24 business days left (`stack:demo-numbers`, the
`renewal` lines).

## 3. The renewal calendar (finance partner)

Open **Calendar**: active tools renewing up to **2027-08-28**, **$93,600.00** in all, in three months
(`stack:demo-numbers`, the `calendar` lines):

- **2027-04 · $18,000.00** — Mail
- **2027-05 · $24,000.00** — Pages
- **2027-06 · $51,600.00** — Campaigns, Forms

## 4. A consolidation scenario

Open **Scenario**, tick **Mail**, and choose **Run scenario**. The address becomes `…/scenario?remove=sendquill`, so the
scenario can be shared as a link; nothing is saved. It shows (`stack:demo-numbers`, the `scenario` lines):

- annual run-rate removed **$18,000.00**, of which **$18,000.00** can still be avoided before the notice deadline and
  **$0.00** is locked in;
- one integration breaks: **Forms → Mail (list sign-ups)**;
- no tool is retired with it and no capability is left uncovered;
- two overlaps remain: forms and landing pages, and marketing automation.

## 5. A messy import (ops lead)

Open **Import**, choose **Download a sample CSV** (the PRD 11.2 example file, also at
`public/samples/stackline-import-sample.csv`; a test keeps it equal to the `file` field of
`fixtures/golden/import.json`), and upload it with **Upload a CSV file** or paste its text into **Or paste CSV text**, then
**Preview**. Each problem is shown as a sentence with its code beside it, and **What the file may contain** lists the
accepted values and capability ids. In this org the preview reads **9 data rows · 9 with errors · 7 warnings · 0 would be
added** (`stack:demo-numbers`, the second `import` line). Most of the file's rows describe tools this org already holds, so they
are refused as duplicates (D-052, D-077) on top of the errors PRD 11.2 describes, and owner emails that are not on
record here are warned about: in this org Ana Ruiz and Ben Okafor are on record under their demo sign-in addresses
(D-068). On an org with no tools the same file previews as 6 with errors and 3 would be added (the first `import`
line). **Commit import** stays disabled, and nothing has been written. (The fix-and-commit path is shown on an empty org by
`e2e/stack-flow.spec.ts`.)

## 6. The configuration

Open **Configuration**: each rule document with its version. The calendar is at version 1 and carries the pinned
`asOf`; the others are the illustrative files from `config/stack/`. Replacing one means uploading a whole JSON
document, which is checked with the rest of the set before it is stored; old versions are kept.

## 7. The tool owner decides

Go back to `/demo` and choose **member@acme.demo.test** (Ben Okafor), then **Acme Studio**. The tabs no longer show
Import or Configuration: a member reads everything and decides only on their own tools. Open **Inventory**, then
**Mail**. Under **Record a decision**, choose **renegotiate**, give the reason "Ask for 15 fewer seats at renewal", and
choose **Record decision**. The status becomes **decided**, the **Decision trail** shows the entry with Ben's name and
role, and the dashboard's renewal tile drops to **0** (`stack:demo-numbers`, the last line). The decision is bound to
the 2027-04-01 renewal; a later decision for the same date supersedes it and both stay in the trail.

Decisions are append-only, so after this walk-through Mail stays decided. To see step 2 again, drop and re-create the
local database (`npm run db:setup` on a fresh database) and seed again.

## Optional: the assist, on its fake model

On **Configuration**, upload a keywords document (start from `config/stack/assist-keywords.json`) with
`"assist": true`. A tool page then shows a **Renewal brief draft**, labelled "fake model" or "template", and the
import preview suggests a capability for each one it does not recognise. Neither changes anything: a person still
edits the tool or the file. No model is called; the output comes from a fixture file or a template.
