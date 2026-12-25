# stackline: Martech Stack & Renewal Auditor — PRD

Version 1.0, 2026-12-08. Written by Claude in an unattended scheduled run for Shane LaBounty (Lab Intelligence).
Repo `shanelabountyai/stackline` (public). Port **9400**. Base: saas-foundation **v1.7.0**, tree copy, no shared history.

`docs/stackline/DECISIONS.md` outranks this document where they differ.

> **Scope honesty.** stackline is a learning and portfolio project. It is not deployed and nobody has used it. Every
> person, company, vendor, product, price and address in it is invented (`example.com` addresses). No real vendor's
> name, logo or price appears anywhere. Every threshold, notice window, holiday list and category in this document is
> an **illustrative** value chosen to make the worked examples easy to follow; none is a benchmark or a
> recommendation. Savings figures are arithmetic on the invented inventory, not a forecast. The optional AI assist runs
> against a fake model with a fixture response and a template fallback: this repository makes no model call and holds
> no API key.

## At a glance

- **Who it is for.** The marketing-operations lead who owns the martech budget line and has to answer, every quarter,
  "what do we pay for, who owns it, what renews next, what overlaps, and what could we cut?" Also the tool owners who
  answer for one tool each, the finance partner who wants renewal dates before the invoice arrives, and the CMO who
  wants one page with the money on it.
- **What it does.** Holds an inventory of martech tools and their contracts (vendor, product, capabilities from a
  taxonomy held as data, business owner, renewal date, notice period, seats bought, assigned and active, annual cost
  in integer cents, integrations between tools). It flags **overlap** (two active tools in the same capability),
  **shelfware** (seats bought but not used, by thresholds held as data), **renewal risk** (inside the notice window
  with no owner decision) and **orphans** (no active owner). It produces a **renewal calendar** and a **consolidation
  scenario**: pick tools to remove, see the annual run-rate removed, how much of it can still be avoided before the
  notice deadlines, which integrations break and which capabilities would be left uncovered.
- **What was decided and what was left out of v1.** Decided: date-only arithmetic on business days with an org
  holiday list; every rule as data; nothing derived is stored; a decision is bound to one renewal date and the latest
  one wins with the earlier kept in the trail; import is preview-first and all-or-nothing. Left out: connecting to any
  vendor, SSO directory, finance system or contract repository; usage telemetry; proration, termination fees and
  replacement costs; multi-currency; sending anything; any live model call (section 14).
- **The complete journey.** The ops lead imports a messy spreadsheet, fixes the rows the preview rejects, and commits
  it. The dashboard shows four lists: overlaps, shelfware, renewals at risk, orphans. Each tool owner sees "decision
  needed" on their tools inside the notice window and records keep, renegotiate or cut with a reason. (Since Phase 3
  the tool shows its renewal status as the words `at risk` or `missed`, and the dashboard's list is headed "Renewal
  risk"; no page uses the words "decision needed". Review 2026-12-15 item 7, D-092.) The finance
  partner reads the renewal calendar by month. The ops lead runs a consolidation scenario, sees the integrations it
  would break, and takes the scenario and the decisions to the CMO.
- **Why someone comes back in week three.** Because the notice windows move every day. A contract that was "ok"
  last week is "at risk" this week, and a missed notice deadline locks in another term. The renewal list is the
  reason to open it on a Monday; the decision trail is the record of who agreed to what when the invoice lands.
- **Design.** One dense table per list, statuses as words not colour alone, money right-aligned in whole dollars with
  cents on hover (since Phase 3: shown with cents, such as `$18,000.00`, by `formatMoney`; nothing appears on hover.
  D-092), dates as `YYYY-MM-DD` with "N business days left" beside them. Pages fit 390 px wide. Every number
  on screen is computed by the Phase 1 engines from stored facts at read time.

## 1. Personas

| Persona | Template role (section 12) | What they need | What they do here |
|---|---|---|---|
| **Marketing-ops lead** (owns the stack) | `admin` | One inventory, kept current, and a defensible list of what to cut | Imports and edits the inventory, maintains the taxonomy and rules, runs scenarios, records decisions on any tool |
| **Tool owner** (a named business owner of one or more tools) | `member`, named as owner on the tool | To know when their tool needs a decision, and to record it once | Records keep / renegotiate / cut with a reason on their own tools |
| **Finance partner** | `member` | Renewal dates and amounts before the invoice, by month | Reads the calendar, the findings and scenarios |
| **CMO** | `owner` | One page: what the stack costs, what overlaps, what is decided | Reads; may record a decision on any tool |

## 2. Vocabulary

| Term | Meaning |
|---|---|
| Tool | One product from one vendor that the org pays for. `status` is `active` or `retired` |
| Capability | A leaf of the category taxonomy (`email-campaigns`, `cms`, ...). Data, section 4 |
| Contract | The current term of a tool: renewal date, notice days, notice basis, auto-renew flag, annual cost |
| Renewal date | The date the next term starts unless notice is given (`YYYY-MM-DD`) |
| Notice deadline | The last date on which notice can be given for that renewal (section 6) |
| Business day | A date that is not a weekend day and not in the org's holiday list |
| Person | Someone who can own a tool. `active` is false once they have left. A person need not be a user |
| Decision | keep, renegotiate or cut, with a reason, recorded against one tool and one renewal date |
| Integration | A directed edge `from → to` between two tools |
| `now` | The current civil date, passed into every engine as an argument |

## 3. Design rules (the non-negotiables)

1. **All date math is pure and takes `now` as an argument.** The engines under `src/lib/stack/` read no clock, no
   database, no environment and no network. A date is a `YYYY-MM-DD` string turned into an integer day number by
   civil-date arithmetic; `Date` is not used.
2. **Money is integer cents.** Proportions are basis points (1 bps = 0.01 %). Division is integer division with the
   remainder dropped, once per formula, at the place the formula states. No float anywhere in an engine.
3. **Nothing derived is stored.** Findings, statuses, deadlines, days left, savings and calendars are computed on read
   from stored facts, the configuration and `now`.
4. **Rules are data.** The taxonomy, the shelfware thresholds, the risk window, the calendar horizon, the holiday list
   and the assist keyword table live in validated configuration, never in engine code.
5. **Closed sets of codes with a stated precedence.** Every status, refusal and import error is one code from a list
   in this document; a new code needs a `DECISIONS.md` row first.
6. **Code decides; the assist only drafts.** Assist output never sets a capability, a decision or a status; a person
   accepts it or not.
7. **Deterministic.** The same inputs give byte-identical canonical JSON (object keys sorted, no whitespace). Lists are
   sorted as each section states.

## 4. The inventory model

### 4.1 Category taxonomy (data: `config/stack/taxonomy.json`)

A flat list of capabilities, each with a group for display. **Illustrative.**

| id | name | group | overlapExempt | aliases |
|---|---|---|---|---|
| `email-campaigns` | Email campaigns | Email | false | `email`, `newsletters` |
| `email-transactional` | Transactional email | Email | false | |
| `marketing-automation` | Marketing automation | Automation | false | `map` |
| `cdp` | Customer data platform | Data | false | |
| `web-analytics` | Web analytics | Data | **true** | |
| `cms` | Content management | Content | false | `website cms` |
| `dam` | Digital asset management | Content | false | `asset library` |
| `forms-landing-pages` | Forms and landing pages | Web | false | `landing pages`, `forms` |
| `social-publishing` | Social publishing | Social | false | `social` |
| `social-listening` | Social listening | Social | false | |
| `ad-management` | Ad management | Paid | false | |
| `webinars` | Webinars | Events | false | `virtual events` |

Validation (`TAXONOMY_INVALID`): ids are unique and match `^[a-z][a-z0-9-]*$`; every id, name and alias, lowercased
with internal whitespace collapsed, belongs to one capability only (a capability's own id, name and aliases may
coincide, as `webinars` does). `overlapExempt: true` means "running more
than one is normal here"; such a capability never produces an overlap finding.

### 4.2 Tool, contract, person, integration

```ts
type Person = { id: string; name: string; email: string; active: boolean };
type Tool = {
  id: string;                  // slug, unique
  vendor: string; product: string;   // display name = `${vendor} ${product}`
  status: 'active' | 'retired';
  capabilities: string[];      // >= 1 taxonomy ids, sorted, no duplicates
  ownerId: string | null;      // a Person id
  licenceModel: 'per_seat' | 'flat';
  seats: { purchased: number; assigned: number; active: number } | null;  // required iff per_seat
  contract: {
    renewalDate: string;       // YYYY-MM-DD
    noticeDays: number;        // integer 1..365
    noticeBasis: 'calendar' | 'business';
    autoRenew: boolean;
    annualCostCents: number;   // integer >= 0
  };
};
type Integration = { id: string; from: string; to: string; label: string };
```

Tool validation codes (first match wins): `CAPABILITY_UNKNOWN` (a capability not in the taxonomy),
`SEATS_REQUIRED` (per_seat without seats), `SEATS_INCONSISTENT` (not `purchased ≥ assigned ≥ active ≥ 0`),
`NOTICE_OUT_OF_RANGE`, `MONEY_INVALID` (negative or not an integer). An integration is valid when both ends are known
tool ids and `from ≠ to`.

### 4.3 The reference inventory (used by OV, OR, CAL and CS examples)

People: `p-ana` Ana Ruiz (`ana.ruiz@example.com`, active), `p-ben` Ben Okafor (`ben.okafor@example.com`, active),
`p-cy` Cy Lindqvist (`cy.lindqvist@example.com`, **inactive**), `p-dee` Dee Marsh (`dee.marsh@example.com`, active).

| id | Vendor / product | Status | Capabilities | Owner | Licence | Seats p/a/a | Renewal | Notice | Annual cost (cents) |
|---|---|---|---|---|---|---|---|---|---|
| `mailorra` | Mailorra / Campaigns | active | email-campaigns, marketing-automation | p-ana | per_seat | 25/24/20 | 2027-06-01 | 60 calendar | 4,800,000 |
| `sendquill` | Sendquill / Mail | active | email-campaigns | p-ben | per_seat | 50/35/33 | 2027-04-01 | 30 calendar | 1,800,000 |
| `brimlark` | Brimlark / Automate | active | marketing-automation | p-cy | per_seat | 100/90/50 | 2027-09-01 | 90 calendar | 6,000,000 |
| `tallyfen` | Tallyfen / Insights | active | web-analytics | p-dee | flat | — | 2027-11-01 | 30 calendar | 1,200,000 |
| `pathwyre` | Pathwyre / Pages | active | cms, forms-landing-pages | none | flat | — | 2027-05-03 | 30 calendar | 2,400,000 |
| `glintbay` | Glintbay / Web Analytics | active | web-analytics | p-ben | flat | — | 2027-12-01 | 30 calendar | 900,000 |
| `leadmoss` | Leadmoss / Forms | active | forms-landing-pages | p-dee | per_seat | 10/8/8 | 2027-06-01 | 10 business | 360,000 |
| `ferrowick` | Ferrowick / DAM | **retired** | dam | p-ana | flat | — | 2027-03-15 | 30 calendar | 700,000 |

All contracts `autoRenew: true`. Integrations: `i1` mailorra → brimlark, `i2` pathwyre → brimlark, `i3` leadmoss →
sendquill, `i4` brimlark → tallyfen, `i5` glintbay → pathwyre, `i6` ferrowick → pathwyre.

A retired tool takes part in nothing: no finding, no calendar entry, no scenario, and its integrations are ignored.

## 5. Business calendar (data: `config/stack/calendar.json`)

Weekend: Saturday and Sunday. Holidays (**illustrative**, 2027): `2027-01-01`, `2027-05-31`, `2027-07-05`,
`2027-09-06`, `2027-11-25`, `2027-11-26`, `2027-12-24`. A business day is any date that is neither. Known weekdays used
below: 2027-01-01 Friday, 2027-03-01 Monday, 2027-04-01 Thursday, 2027-05-03 Monday, 2027-06-01 Tuesday, 2028-01-01
Saturday.

Functions (all on integer day numbers):

- `isBusinessDay(d)`.
- `previousBusinessDayOnOrBefore(d)`: walk back from `d` until a business day.
- `businessDaysAfter(a, b)`: the count of business days `x` with `a < x ≤ b` (0 when `b ≤ a`).
- `nthBusinessDayBefore(d, n)`: walk back from `d - 1`; the `n`-th business day met (`n ≥ 1`). `d` itself never counts.

Calendar validation (`CALENDAR_INVALID`): holidays are valid dates, sorted, unique; the weekend set is a subset of the
seven day names and not all seven.

## 6. Renewal risk

### 6.1 Rules (data: `config/stack/renewal.json`, illustrative)

`riskWindowBusinessDays = 20`, `calendarHorizonDays = 180`.

### 6.2 Notice deadline

- `calendar` basis: `raw = renewalDate − noticeDays` calendar days; `deadline = previousBusinessDayOnOrBefore(raw)`.
  Notice has to be given on a business day, so a deadline that falls on a weekend or holiday moves **earlier**.
- `business` basis: `deadline = nthBusinessDayBefore(renewalDate, noticeDays)`.

`businessDaysLeft = businessDaysAfter(now, deadline)` when `now ≤ deadline`, else `null`. On the deadline itself it is
`0`: notice can still be given today.

### 6.3 Status (closed set; first match wins)

| # | Status | Condition |
|---|---|---|
| 1 | `retired` | the tool is retired (not shown) |
| 2 | `renewal_past` | `renewalDate < now`: the inventory is stale and needs the new term entered |
| 3 | `decided` | a current decision exists for this tool **and this renewal date** (section 10) |
| 4 | `missed` | `now > deadline`: no decision and the notice window has closed; the contract renews |
| 5 | `at_risk` | `businessDaysLeft ≤ riskWindowBusinessDays` |
| 6 | `ok` | otherwise |

`autoRenew: false` contracts follow the same rule in v1 (Decision 11). Retired tools are left out of the output.
The holiday list is data and in this document covers 2027 only; a date in another year is a business day unless it is
a weekend day. Output per tool: `{ toolId, renewalDate,
deadline, businessDaysLeft, status }`.

### 6.4 Worked examples (renewal)

`now` is given per case. Decisions are empty unless stated.

| ID | Renewal | Notice | now | Expected |
|---|---|---|---|---|
| RN-01 | 2027-04-01 | 30 calendar | 2027-03-01 | deadline **2027-03-02**, left **1**, **at_risk** |
| RN-02 | 2027-06-01 | 60 calendar | 2027-03-01 | deadline **2027-04-02**, left **24**, **ok** |
| RN-03 | 2027-06-01 | 60 calendar | 2027-03-08 | deadline **2027-04-02**, left **19**, **at_risk** |
| RN-04 | 2027-05-03 | 30 calendar | 2027-03-04 | deadline **2027-04-02**, left **21**, **ok** |
| RN-05 | 2027-05-03 | 30 calendar | 2027-03-05 | deadline **2027-04-02**, left **20**, **at_risk** |
| RN-06 | 2027-06-01 | 10 business | 2027-04-26 | deadline **2027-05-17**, left **15**, **at_risk** |
| RN-07 | 2027-04-01 | 30 calendar | 2027-03-03 | deadline **2027-03-02**, left **null**, **missed** |
| RN-08 | as RN-07; decision `renegotiate` for renewal 2027-04-01 | | 2027-03-03 | deadline **2027-03-02**, left **null**, **decided** |
| RN-09 | as RN-07; one decision, for renewal **2026-04-01** only | | 2027-03-03 | **missed** |
| RN-10 | 2027-02-15 | 30 calendar | 2027-03-01 | deadline **2027-01-15**, left **null**, **renewal_past** |
| RN-11 | 2027-04-01 | 30 calendar | 2027-03-02 | deadline **2027-03-02**, left **0**, **at_risk** |
| RN-12 | 2027-08-04 | 30 calendar | 2027-06-01 | deadline **2027-07-02**, left **23**, **ok** |

Derivations.

- RN-01. 2027-04-01 − 30 days: 04-01 − 1 = 03-31, so − 30 = 03-02, a Tuesday and not a holiday. Business days in
  (03-01, 03-02]: {03-02} = 1. 1 ≤ 20: at risk.
- RN-02. 06-01 − 60: 06-01 − 1 = 05-31; − 31 = 05-01; − 32 = 04-30; − 60 = 04-02, a Friday. March 2027 has 23
  weekdays (03-01 is a Monday; 31 days: five each of Mon, Tue, Wed, four each of Thu, Fri) and no holiday; excluding
  03-01 leaves 22. Plus 04-01 and 04-02: 24. 24 > 20: ok.
- RN-03. Same deadline. March weekdays after 03-08: 23 − 6 (03-01 to 03-05 and 03-08) = 17, plus 2 = 19 ≤ 20.
- RN-04. 05-03 − 30: 05-03 − 3 = 04-30; − 30 = 04-03, a Saturday; walk back to Friday 04-02. March weekdays after
  03-04: 23 − 4 = 19, plus 2 = 21 > 20: ok.
- RN-05. After 03-05: 23 − 5 = 18, plus 2 = 20. 20 ≤ 20: at risk (the boundary is inclusive).
- RN-06. Walk back from 05-31: 05-31 is a holiday (Monday). 05-28 Fri (1), 05-27 (2), 05-26 (3), 05-25 (4), 05-24 Mon
  (5), 05-21 Fri (6), 05-20 (7), 05-19 (8), 05-18 (9), 05-17 Mon (10). In (04-26, 05-17]: 04-27 to 04-30 (4), 05-03
  to 05-07 (5), 05-10 to 05-14 (5), 05-17 (1) = 15.
- RN-07. Deadline 03-02 as RN-01; 03-03 > 03-02 and no decision: missed.
- RN-08. Rule 3 precedes rule 4: decided.
- RN-09. The decision is for another renewal date, so it is not current for 2027-04-01: missed.
- RN-10. 02-15 − 15 = 01-31; − 30 = 01-16, a Saturday (01-01 is a Friday, so 01-15 is a Friday); walk back to 01-15.
  02-15 < 03-01: renewal_past. `now > deadline`, so left is null.
- RN-11. `now` = deadline: left 0, at risk.
- RN-12. 08-04 − 4 = 07-31; − 30 = 07-05, a holiday (Monday). 07-04 Sunday, 07-03 Saturday, 07-02 Friday. June 2027
  has 22 weekdays (06-01 is a Tuesday: five Tue, five Wed, four each of Thu, Fri, Mon) and no holiday; after 06-01
  that is 21. Plus 07-01 and 07-02: 23 > 20: ok.

## 7. Shelfware

### 7.1 Rules (data: `config/stack/shelfware.json`, illustrative)

`minSeats = 5`, `unassignedThresholdBps = 2000`, `inactiveThresholdBps = 3000`. Validation: `minSeats ≥ 1`, so no
evaluated tool has `purchased = 0`; both thresholds 1 to 10000.

### 7.2 The rule

Retired tools are left out of the output. Of the active tools, only `per_seat` ones are evaluated. A `flat` tool is `not_evaluated` with reason `not_per_seat`; a tool with
`purchased < minSeats` is `not_evaluated` with reason `below_min_seats` (checked in that order). For an evaluated tool:

- `unassignedBps = (purchased − assigned) × 10000 // purchased`
- `inactiveBps = (assigned − active) × 10000 // assigned`, or `null` when `assigned = 0`
- reasons, in this order: `unassigned` if `unassignedBps ≥ unassignedThresholdBps`; `inactive` if `inactiveBps` is
  not null and `≥ inactiveThresholdBps`
- `status = flagged` if any reason, else `clear`
- `unusedSeats = purchased − active`
- `idleCostCents = annualCostCents × unusedSeats // purchased` (one division, remainder dropped). **This is an
  estimate of the cost of seats nobody used, at the average seat price; it is not a quote or a saving.**

### 7.3 Worked examples (shelfware)

| ID | Licence, seats p/a/a | Annual (cents) | Expected |
|---|---|---|---|
| SW-01 | per_seat 100/90/50 | 6,000,000 | unassigned **1000**, inactive **4444**, **flagged [inactive]**, unused **50**, idle **3,000,000** |
| SW-02 | per_seat 50/35/33 | 1,800,000 | unassigned **3000**, inactive **571**, **flagged [unassigned]**, unused **17**, idle **612,000** |
| SW-03 | per_seat 10/8/8 | 360,000 | unassigned **2000**, inactive **0**, **flagged [unassigned]**, unused **2**, idle **72,000** |
| SW-04 | per_seat 4/1/0 | 200,000 | **not_evaluated, below_min_seats** |
| SW-05 | flat | 1,200,000 | **not_evaluated, not_per_seat** |
| SW-06 | per_seat 20/0/0 | 500,000 | unassigned **10000**, inactive **null**, **flagged [unassigned]**, unused **20**, idle **500,000** |
| SW-07 | per_seat 10/8/9 | 100,000 | tool validation: **SEATS_INCONSISTENT** |
| SW-08 | per_seat 7/7/4 | 100,000 | unassigned **0**, inactive **4285**, **flagged [inactive]**, unused **3**, idle **42,857** |
| SW-09 | per_seat 40/30/15 | 1,000,000 | unassigned **2500**, inactive **5000**, **flagged [unassigned, inactive]**, unused **25**, idle **625,000** |
| SW-10 | reference `mailorra`, per_seat 25/24/20 | 4,800,000 | unassigned **400**, inactive **1666**, **clear**, unused **5**, idle **960,000** |

Derivations.

- SW-01. 10 × 10000 // 100 = 1000 < 2000. 40 × 10000 // 90 = 4444 (90 × 4444 = 399,960; remainder 40) ≥ 3000.
  6,000,000 × 50 // 100 = 3,000,000.
- SW-02. 15 × 10000 // 50 = 3000 ≥ 2000. 2 × 10000 // 35 = 571 (35 × 571 = 19,985; remainder 15). 1,800,000 × 17 =
  30,600,000; // 50 = 612,000.
- SW-03. 2 × 10000 // 10 = 2000, equal to the threshold: flagged (inclusive). 360,000 × 2 // 10 = 72,000.
- SW-04. 4 < 5. SW-05. flat comes first.
- SW-06. 20 × 10000 // 20 = 10000. `assigned = 0`, so inactive is null and cannot be a reason. 500,000 × 20 // 20 =
  500,000.
- SW-07. 9 active > 8 assigned.
- SW-08. 3 × 10000 // 7 = 4285 (7 × 4285 = 29,995; remainder 5). 100,000 × 3 // 7 = 42,857 (7 × 42,857 = 299,999;
  remainder 1).
- SW-09. 10 × 10000 // 40 = 2500; 15 × 10000 // 30 = 5000; both reasons in order. 1,000,000 × 25 // 40 = 625,000.
- SW-10. 1 × 10000 // 25 = 400; 4 × 10000 // 24 = 1666 (24 × 1666 = 39,984; remainder 16) < 3000: clear. 4,800,000 ×
  5 // 25 = 960,000.

## 8. Overlap and orphans

### 8.1 Overlap

For each capability that is not `overlapExempt`: the active tools that list it, sorted by id. Two or
more make a finding `{ capability, toolIds, costCents }` where `costCents` is the sum of those tools' annual costs.
Findings are sorted by capability id. The summary adds `distinctToolIds` (every tool in any finding, sorted) and
`distinctCostCents` (each such tool counted once). A tool in two findings appears in both, so the findings' costs are
not added together anywhere.

| ID | Input | Expected |
|---|---|---|
| OV-01 | reference inventory, taxonomy as 4.1 | findings **email-campaigns [mailorra, sendquill] 6,600,000**; **forms-landing-pages [leadmoss, pathwyre] 2,760,000**; **marketing-automation [brimlark, mailorra] 10,800,000**. distinct tools **brimlark, leadmoss, mailorra, pathwyre, sendquill**; distinct cost **15,360,000** |
| OV-02 | as OV-01 but `web-analytics.overlapExempt = false` | the three findings of OV-01 plus **web-analytics [glintbay, tallyfen] 2,100,000**; distinct tools **7**; distinct cost **17,460,000** |

Derivations. OV-01: 4,800,000 + 1,800,000 = 6,600,000; 360,000 + 2,400,000 = 2,760,000; 6,000,000 + 4,800,000 =
10,800,000. `cms` has pathwyre only; `dam` has only the retired ferrowick; `web-analytics` is exempt. Distinct:
4,800,000 + 1,800,000 + 6,000,000 + 2,400,000 + 360,000 = 15,360,000. OV-02: 900,000 + 1,200,000 = 2,100,000;
15,360,000 + 2,100,000 = 17,460,000; tools add glintbay and tallyfen.

### 8.2 Orphans

An active tool is an orphan when its owner is missing. Codes, first match wins: `no_owner` (`ownerId` null),
`owner_unknown` (no person with that id), `owner_inactive` (the person's `active` is false). Sorted by tool id.

| ID | Input | Expected |
|---|---|---|
| OR-01 | reference `pathwyre` | **no_owner** |
| OR-02 | reference `brimlark` | **owner_inactive** |
| OR-03 | reference `leadmoss` with `ownerId = "p-zed"` | **owner_unknown** |
| OR-04 | reference inventory | orphans **[brimlark owner_inactive, pathwyre no_owner]**; `ferrowick` is retired and not listed |

## 9. Renewal calendar and consolidation scenario

### 9.1 Renewal calendar

Entries: active tools with `now ≤ renewalDate ≤ now + calendarHorizonDays`, each `{ toolId, renewalDate, deadline,
status, annualCostCents }`, sorted by renewal date, then deadline, then tool id. Months: one per `YYYY-MM` of a renewal
date that has an entry, ascending, with `totalCents` and its tool ids in entry order. `totalCents` over all entries.

**CAL-01.** Reference inventory, no decisions, `now` = 2027-03-01. Horizon end 2027-08-28: counting from 03-01, 04-01 is day 31,
05-01 day 61, 06-01 day 92, 07-01 day 122, 08-01 day 153 and 08-28 day 180.
Expected entries: **sendquill 2027-04-01, deadline 2027-03-02, at_risk, 1,800,000**; **pathwyre 2027-05-03, 2027-04-02,
ok, 2,400,000**; **mailorra 2027-06-01, 2027-04-02, ok, 4,800,000**; **leadmoss 2027-06-01, 2027-05-17, ok, 360,000**.
Months: **2027-04 1,800,000 [sendquill]**, **2027-05 2,400,000 [pathwyre]**, **2027-06 5,160,000 [mailorra,
leadmoss]**. Total **9,360,000**. Brimlark (09-01), tallyfen (11-01) and glintbay (12-01) fall after the horizon;
ferrowick is retired. Deadlines as RN-01, RN-04, RN-02 and RN-06's rule: leadmoss 06-01 with 10 business days gives
05-17; from 03-01 that is 22 + 22 + 11 = 55 business days left, so ok.

### 9.2 Consolidation scenario

Input: a list of tool ids to remove, and `now`. Each entry, in input order, gets at most one error, the first of
`UNKNOWN_TOOL`, `TOOL_RETIRED`, `DUPLICATE_IN_SCENARIO` (the second and later occurrence of an id); any error returns
the errors `{ toolId, code }` and no result. An empty list is valid and gives zeros and empty lists. Output:

- `annualRunRateCents`: the sum of the removed tools' annual costs. **Run-rate, not a forecast**: no proration, no
  termination fee, no cost of moving to the tool that stays.
- `avoidableCents`: the part whose notice deadline is on or after `now` (notice can still be given).
- `lockedInCents`: the rest: the deadline has passed, so the next term is committed.
- `broken`: integration ids with exactly one end removed (the tool that stays loses a connection), sorted.
- `retiredWith`: integration ids with both ends removed, sorted.
- `capabilityGaps`: capabilities covered by at least one active tool before and none after, sorted.
- `overlapsAfter`: the overlap findings' capability ids after removal, sorted.

Integrations touching a retired tool are ignored.

| ID | Remove | now | Expected |
|---|---|---|---|
| CS-01 | sendquill | 2027-03-01 | run-rate **1,800,000**, avoidable **1,800,000**, locked **0**, broken **[i3]**, retiredWith **[]**, gaps **[]**, overlapsAfter **[forms-landing-pages, marketing-automation]** |
| CS-02 | brimlark | 2027-03-01 | run-rate **6,000,000**, avoidable **6,000,000**, locked **0**, broken **[i1, i2, i4]**, retiredWith **[]**, gaps **[]**, overlapsAfter **[email-campaigns, forms-landing-pages]** |
| CS-03 | mailorra, sendquill | 2027-03-01 | run-rate **6,600,000**, avoidable **6,600,000**, locked **0**, broken **[i1, i3]**, retiredWith **[]**, gaps **[email-campaigns]**, overlapsAfter **[forms-landing-pages]** |
| CS-04 | sendquill | 2027-03-03 | run-rate **1,800,000**, avoidable **0**, locked **1,800,000**, broken **[i3]**, overlapsAfter as CS-01 |
| CS-05 | pathwyre, brimlark | 2027-03-01 | run-rate **8,400,000**, avoidable **8,400,000**, locked **0**, broken **[i1, i4, i5]**, retiredWith **[i2]**, gaps **[cms]**, overlapsAfter **[email-campaigns]** |
| CS-06 | ferrowick, nosuch | 2027-03-01 | errors **[ferrowick TOOL_RETIRED, nosuch UNKNOWN_TOOL]**, no result |

Derivations.

- CS-01. Sendquill's deadline is 03-02 ≥ 03-01. Only i3 (leadmoss → sendquill) touches it. Email campaigns keeps
  mailorra. The email-campaigns overlap goes.
- CS-02. Brimlark's deadline: 09-01 − 90 = 06-03 (09-01 − 1 = 08-31; − 31 = 08-01; − 62 = 07-01; − 90 = 06-03), a
  Thursday. i1, i2, i4 touch it. Marketing automation keeps mailorra; that overlap goes.
- CS-03. Deadlines 04-02 and 03-02, both ≥ 03-01. i1 (to brimlark, kept) and i3 (from leadmoss, kept) break. Nothing
  else lists email-campaigns. Marketing automation is left with brimlark only, so only forms-landing-pages overlaps.
- CS-04. 03-03 > 03-02: the 1,800,000 is locked in.
- CS-05. 2,400,000 + 6,000,000. Pathwyre deadline 04-02, brimlark 06-03. i2 joins the two removed tools. i1, i4 touch
  brimlark; i5 touches pathwyre; i6 starts at the retired ferrowick and is ignored. cms had pathwyre only. Forms keeps
  leadmoss alone; marketing automation keeps mailorra alone; email campaigns still overlaps.
- CS-06. Errors in input order.

## 10. Decisions and the audit trail

A decision attempt `{ toolId, renewalDate, kind, reason }` by an actor `{ personId | null, role }` at `now`. Refusal
codes, first match wins:

| # | Code | When |
|---|---|---|
| 1 | `UNKNOWN_TOOL` | no such tool |
| 2 | `TOOL_RETIRED` | the tool is retired |
| 3 | `NOT_ALLOWED` | role is not `owner` or `admin`, and the actor is not the tool's owner (the actor's `personId` is non-null and equals `ownerId`; null never matches) |
| 4 | `STALE_RENEWAL` | `renewalDate` is not the contract's current renewal date |
| 5 | `BAD_KIND` | kind is not `keep`, `renegotiate` or `cut` |
| 6 | `REASON_REQUIRED` | the reason, trimmed, is shorter than 10 characters |
| 7 | `ACCEPTED` | otherwise |

An accepted attempt is appended to the trail as `{ seq, toolId, renewalDate, kind, reason (trimmed), actorPersonId,
actorRole, at: now, supersedes }`, where `seq` is one more than the trail's last and `supersedes` is the `seq` of the
current decision for the same tool and renewal date, or null. Nothing is edited or deleted. The **current decision**
for a tool and renewal date is the accepted entry with the highest `seq`. Every attempt, accepted or refused, also
writes a template `AuditEvent` (Phase 2).

| ID | Trail before | Actor | Attempt (`now` 2027-03-01) | Expected |
|---|---|---|---|---|
| DC-01 | empty | p-ben, member | sendquill, 2027-04-01, renegotiate, "Ask for 15 fewer seats at renewal" | **ACCEPTED**, seq **1**, supersedes **null** |
| DC-02 | empty | p-dee, member | sendquill, 2027-04-01, cut, "Nobody on my team uses it" | **NOT_ALLOWED** |
| DC-03 | empty | p-ben, member | sendquill, 2027-04-01, keep, "  cheaper " | **REASON_REQUIRED** |
| DC-04 | after DC-01 | p-ana, admin | sendquill, 2027-04-01, cut, "Consolidate onto Mailorra Campaigns" | **ACCEPTED**, seq **2**, supersedes **1**; current decision **seq 2, cut** |
| DC-05 | empty | p-ben, member | sendquill, **2026-04-01**, keep, "Renew as is for one more year" | **STALE_RENEWAL** |
| DC-06 | empty | p-ana, admin | ferrowick, 2027-03-15, keep, "Bring it back for the archive" | **TOOL_RETIRED** |

DC-03: "cheaper" is 7 characters after trimming. DC-02: Dee is a member and does not own sendquill.

## 11. CSV import

### 11.1 Contract

UTF-8 text, comma-separated, RFC 4180 quoting (a field in double quotes may hold commas and `""` for a quote).
Line 1 is the header. Every field is trimmed before any rule below. Header names are matched after trimming, lowercasing and replacing runs of spaces with `_`.
Required columns: `vendor`, `product`, `capabilities`, `renewal_date`, `notice_days`, `annual_cost`, `licence_model`.
Optional: `owner_email`, `notice_basis`, `seats_purchased`, `seats_assigned`, `seats_active`, `auto_renew`. Unknown
columns produce a file warning `UNKNOWN_COLUMN` and are ignored. An optional column absent from the header reads as
blank on every row.

File errors (nothing else is reported): `CSV_MALFORMED` (an unterminated quote), `MISSING_COLUMN` (with the missing
names in contract order), `DUPLICATE_COLUMN`.

A line that is empty or only commas and spaces is skipped. A row's number is the physical line on which its record
starts (a quoted field may span lines). A row with a
different number of fields from the header is `BAD_ROW_SHAPE` and nothing else is checked on it.

Field rules, checked in this order; **every** error in a row is reported, in this order:

| Column | Rule | Error |
|---|---|---|
| `vendor`, `product` | 1 to 80 characters | `MISSING_FIELD` (blank), `BAD_VALUE` (longer) |
| `capabilities` | split on `;`, each piece trimmed, empty pieces dropped, at least one; each matched case-insensitively (internal whitespace collapsed) against a taxonomy id, name or alias; result sorted and de-duplicated | `MISSING_FIELD`, `UNKNOWN_CAPABILITY` (one per unknown piece, with the piece) |
| `owner_email` | optional; trimmed and lowercased; matched to a person's email | warnings: `NO_OWNER` (blank), `OWNER_UNKNOWN` (no match), `OWNER_INACTIVE` (match, inactive) |
| `renewal_date` | `YYYY-MM-DD` or `M/D/YYYY` (1 or 2 digit month and day); a real date, year 2000 to 2099 | `MISSING_FIELD`, `BAD_DATE` |
| `notice_days` | digits only, 1 to 365 | `MISSING_FIELD`, `BAD_INTEGER` |
| `notice_basis` | blank means `calendar`; `calendar` or `business`, any case | `BAD_VALUE` |
| `seats_*` | checked only when `licence_model` parsed as `per_seat`: digits only, 0 to 1,000,000, all three required; otherwise ignored | `MISSING_FIELD`, `BAD_INTEGER` |
| `annual_cost` | optional `$`, then digits with optional comma grouping in threes, then optional `.` and 1 or 2 digits; to cents | `MISSING_FIELD`, `BAD_MONEY` |
| `licence_model` | `per_seat` or `flat`, any case | `MISSING_FIELD`, `BAD_VALUE` |
| `auto_renew` | blank means true; `yes`/`true`/`y`/`1` or `no`/`false`/`n`/`0`, any case | `BAD_VALUE` |
| (row) | `purchased ≥ assigned ≥ active`, when all three parsed | `SEATS_INCONSISTENT` |
| (row) | the pair (vendor, product), each lowercased with whitespace collapsed, equal to the pair of an earlier row in the same file that is not `BAD_ROW_SHAPE` and has both fields non-blank, whatever its other errors | `DUPLICATE_TOOL` (with the first such earlier line) |

Errors are reported in the order of this table, whatever the file's column order. `licence_model` is parsed before
the seat columns are looked at, but its error still takes its place in the table's order. The duplicate check is
within the file only; matching against tools already stored is a Phase 2 question (`DECISIONS.md`).

The preview lists every row with its parsed tool or its errors, and every warning, including warnings on rows that
also have errors. **Commit is allowed only when no
row has an error** (Decision 7); warnings do not block. The preview writes nothing.

### 11.2 Worked examples (import)

People as section 4.3. The file (line 10 is empty):

```csv
Vendor,Product,Capabilities,Owner Email,Renewal Date,Notice Days,Notice Basis,Seats Purchased,Seats Assigned,Seats Active,Annual Cost,Licence Model,Auto Renew
Mailorra, Campaigns ,"Email campaigns; Marketing automation",ana.ruiz@example.com,2027-06-01,60,calendar,25,24,20,"$48,000.00",per_seat,yes
Sendquill,Mail,email,BEN.OKAFOR@example.com,4/1/2027,30,,50,35,33,18000,per_seat,true
Pathwyre,Pages,landing pages;cms,,2027-05-03,30,Calendar,,,,24000,flat,no
Leadmoss,Forms,forms,dee.marsh@example.com,2027-02-30,10,business,10,8,8,"3,600",per_seat,yes
Brimlark,Automate,Marketing Automation,cy.lindqvist@example.com,2027-09-01,90,calendar,100,90,120,"$60,000",per_seat,yes
mailorra,campaigns,email campaigns,ana.ruiz@example.com,2027-06-01,60,calendar,25,24,20,48000,per_seat,yes
Glintbay,Web Analytics,web analytics; podcasting,ben.okafor@example.com,2027-12-01,30,calendar,,,,"9.000,50",flat,yes
Tallyfen,Insights,web-analytics,dee.marsh@example.com,2027-11-01,thirty,calendar,,,,12000,flat,yes

,Spare Seat Tool,cms,,2027-07-01,30,calendar,,,,100,flat,no
```

| ID | Line | Expected |
|---|---|---|
| IM-01 | 2 | **ok**: Mailorra / Campaigns, capabilities [email-campaigns, marketing-automation], owner p-ana, 2027-06-01, 60 calendar, seats 25/24/20, **4,800,000**, per_seat, autoRenew true |
| IM-02 | 3 | **ok**: Sendquill / Mail, [email-campaigns] (alias `email`), owner p-ben (case folded), **2027-04-01** (from `4/1/2027`), 30 **calendar** (blank), seats 50/35/33, **1,800,000**, per_seat, true |
| IM-03 | 4 | **ok** with warning **NO_OWNER**: Pathwyre / Pages, [cms, forms-landing-pages], owner null, 2027-05-03, 30 calendar, seats null, **2,400,000**, flat, autoRenew **false** |
| IM-04 | 5 | errors **[BAD_DATE renewal_date]** |
| IM-05 | 6 | errors **[SEATS_INCONSISTENT]**; warning **OWNER_INACTIVE** |
| IM-06 | 7 | errors **[DUPLICATE_TOOL of line 2]** |
| IM-07 | 8 | errors **[UNKNOWN_CAPABILITY "podcasting", BAD_MONEY annual_cost]** |
| IM-08 | 9 | errors **[BAD_INTEGER notice_days]** |
| IM-09 | 11 | errors **[MISSING_FIELD vendor]**; warning **NO_OWNER** |
| IM-10 | file | **9** data rows (line 10 skipped), **3** ok, **6** with errors, **3** warnings, file warnings **none**, commit allowed **false** |
| IM-11 | a file whose header lacks `Annual Cost` | file error **MISSING_COLUMN [annual_cost]**, no rows |

Derivations. Line 2: ` Campaigns ` trims to `Campaigns`; `$48,000.00` → 48,000 × 100 + 0 = 4,800,000. Line 3: `email`
is an alias of email-campaigns; `18000` → 1,800,000. Line 4: `landing pages` is an alias, `cms` an id; sorted gives
cms first; `Calendar` is `calendar` in any case; seats ignored for flat. Line 5: February 2027 has 28 days. Line 6:
120 active > 90 assigned; Cy is inactive; `$60,000` is valid money, so it is not an error. Line 7: key `mailorra
campaigns` equals line 2's. Line 8: `web analytics` matches a name; `podcasting` matches nothing; `9.000,50` has a
dot followed by three digits and a comma, which the money pattern refuses. Line 9: `thirty` is not digits. Line 11:
vendor is blank.

## 12. Roles, mapped to the template

The template's roles are the security floor and are not changed (`src/core` is template-owned):

| stackline action | Template permission or rule |
|---|---|
| Read inventory, findings, calendar; run an unsaved scenario | any member of the org |
| Record a decision | `owner` or `admin`, or the tool's owner (a person linked to the signed-in user by email) |
| Import, edit tools, people, integrations, taxonomy and rules | `org.update` (owner, admin) |
| Read the audit trail | `audit.read` (owner, admin) |

`scorekeeper` (`results.write`) is not used. Owners and admins must have TOTP, as the template enforces. Decision 1
covers the alternatives.

## 13. AI assist, behind a fake

Off by default. It is turned on by the template's existing `AI_ENABLED` flag; no new environment variable is added,
because INV-14 ties `.env.example` to the template-owned `env.ts` (D-018). (Since Phase 3 this on-switch is replaced: D-062
turns the assist on only when the org's keywords document has `"assist": true`, and `AI_ENABLED=0` turns it off
regardless. D-092.) Two tasks, both through one
`ModelPort { complete(task, input): string | null }`. The only implementation in this repository is `FakeModel`, which
returns the fixture response for an exactly matching `(task, input)` from `fixtures/assist/fake-model.json`, else
`null`. There is no provider SDK, no key and no network call.

**Categorise.** Input: a tool description. The model's output must parse as JSON `{"capability": "<id>"}` with a
taxonomy id; then the result is `{ capability, source: "fake_model" }`. Otherwise the template fallback scans the
keyword table (`config/stack/assist-keywords.json`, illustrative, in order: `newsletter`, `newsletters` →
email-campaigns; `landing page`, `landing pages` → forms-landing-pages; `webinar`, `webinars` → webinars; `social` →
social-publishing; `analytics` → web-analytics; `asset`, `assets` → dam; `workflow`, `workflows` →
marketing-automation). Each rule lists its phrases; there is no stemming. Matching is case-insensitive on whole words: the
description is split into lowercase runs of `[a-z0-9]`, and a keyword of k words matches k consecutive tokens. The
first rule that matches gives `{ capability, source: "template" }`; none gives `{ capability: null, source: "none" }`.
The result is a suggestion; a person accepts it.

**Renewal brief.** Input: a tool, its findings and renewal status at `now`. The model's output is accepted only if it
contains the tool's display name (case-sensitive) and is at most 1,200 characters; otherwise, and whenever the model returns null, the
template below is used. The page labels the source either way.

```text
Renewal brief: {vendor} {product}
Owner: {owner name, or "none"}
Renews {renewalDate}. Notice deadline {deadline} ({days}).
Annual cost {money}. Seats: {purchased} bought, {assigned} assigned, {active} active.
Findings: {findings}.
Decision needed: keep, renegotiate or cut, with a reason.
Drafted from a template, not by a model.
```

`{owner name}`: the owner's name whenever the owner is a known person, active or not. `{days}`: `1 business day left;
at risk`, `N business days left; at risk` (including N = 0), `N business days left` (ok),
`notice deadline passed` (missed), `decided: <kind>` (decided), `renewal date passed` (renewal_past). `{money}`:
`$` + whole dollars with comma grouping + `.` + two-digit cents. The seats line is omitted for a flat tool.
`{findings}`: joined by `; `, in this order: `overlap in <capability ids joined by ", ">`, `shelfware (<reasons
joined by ", ">)`, `no active owner`; or `none`. The engine computes the findings from the whole inventory.

| ID | Input | Expected |
|---|---|---|
| AI-01 | categorise "Sends newsletters and drip campaigns to subscribers." (fixture: `{"capability":"email-campaigns"}`) | **email-campaigns, fake_model** |
| AI-02 | categorise "Schedules posts across our social channels." (fixture: `{"capability":"podcasting"}`) | **social-publishing, template** |
| AI-03 | categorise "Tracks vendor invoices and purchase orders." (no fixture) | **null, none** |
| AI-04 | brief for reference `sendquill`, `now` 2027-03-01 (no fixture) | the text below, source **template** |

AI-04 expected text, exactly:

```text
Renewal brief: Sendquill Mail
Owner: Ben Okafor
Renews 2027-04-01. Notice deadline 2027-03-02 (1 business day left; at risk).
Annual cost $18,000.00. Seats: 50 bought, 35 assigned, 33 active.
Findings: overlap in email-campaigns; shelfware (unassigned).
Decision needed: keep, renegotiate or cut, with a reason.
Drafted from a template, not by a model.
```

AI-01 to AI-03: the fixture text for AI-02 names a capability outside the taxonomy, so the fallback runs and matches
`social`. AI-03 has no keyword (`orders` is not `workflow`). AI-04: overlap from OV-01; shelfware from SW-02; Ben is
active, so no orphan finding; status from RN-01.

## 14. Non-goals for v1

- Any connection to a vendor, an SSO or HR directory, a finance or procurement system, a contract repository or a
  spreadsheet service. The inventory is entered or imported by hand.
- Usage telemetry. "Active seats" is a number someone types in or imports.
- Proration, termination fees, price increases, multi-year terms, replacement costs, currencies other than one.
- Contract documents or file uploads.
- Sending anything: no email, chat or calendar invite leaves the app. A notice is a row on a page.
- A live model call, an API key, or any provider SDK.
- Trend reporting over time. v1 shows the present state at `now`.
- Deployment. No hosting project, domain, environment variable or secret is created.

## 15. Not verified

- **Nothing in this document has been run as product code at the time it was written.** Phase 1 builds the engines.
- The worked examples were derived by hand, as shown, and then cross-checked with a throwaway Python script that was
  not committed. A reviewing agent that saw only this document then recomputed them: about 229 expected values, all
  matched, 0 mismatched; it raised 1 must-fix (the taxonomy uniqueness rule rejected its own `webinars` entry) and 15
  should-fix wording points, all applied (D-019). The AI-04 findings separator and the keyword plurals were changed
  after that review and have been checked by hand only. All these readings share this text; agreement shows the
  arithmetic is consistent, not that the rules are the right ones.
- Whether the illustrative thresholds, risk window, holidays and taxonomy resemble any real team's.
- Whether "roll a weekend deadline earlier" matches how any particular contract defines notice. Contracts differ;
  that is why it is Decision 2.
- That the invented vendor and product names belong to no real company. They were made up for this document and not
  searched against any register.
- Port 9400 against the owner's port table, which is on his machine.
- Accessibility, keyboard use and small-screen layout. Since Phase 3: an automated axe scan reports 0 violations on
  the 8 stack pages at 390 px, light and dark, and no page scrolls sideways (D-067). No screen reader or keyboard
  walk-through has been done, and a scan is not an audit.

## 16. Acceptance criteria

Phase 1 (pure engines) is accepted when:

1. Every worked example in this document (RN-01 to RN-12, SW-01 to SW-10, OV-01 to OV-02, OR-01 to OR-04, CAL-01,
   CS-01 to CS-06, DC-01 to DC-06, IM-01 to IM-11, AI-01 to AI-04: **56**) is a committed golden fixture, and the
   engines reproduce every stated value exactly.
2. The engines import nothing outside `src/lib/stack/` and `zod`, and contain no `Date`, `Math.random`, float parsing,
   environment read or network call; a lint script enforces it.
3. The same inputs give byte-identical canonical JSON, including with configuration keys reordered.
4. A second implementation of the business-day arithmetic, in Python with `datetime`, agrees with the engine on a
   seeded set of generated cases, and the count is printed.
5. No expected value was edited to make a test pass.

The product as a whole (after Phase 4) is accepted when:

6. An admin can import the IM file, see exactly the IM-10 preview, fix it and commit; nothing is written before commit.
7. The four finding lists, the calendar and a scenario show the engines' numbers for the seeded demo org.
8. A tool owner can record a decision on their own tool only; the trail shows every accepted decision and what it
   superseded; the audit log shows every attempt.
9. No table stores a status, a deadline, a days-left count, a finding or a saving.
10. The assist is off unless enabled, runs on the fake, and the app works fully with it off.
11. The template's invariants and gates pass unweakened, and `foundation:drift` is clean.

## 17. Decisions for Shane

Each has a default in force, recorded in `DECISIONS.md`. Accepting the defaults needs no reply.

**Confirmed by Shane, 2026-12-11 (D-064):** every default below, 1 to 13, is in force as written.

1. **Roles.** (a) Template roles as in section 12: admin = ops lead, member = tool owner and finance partner, owner =
   CMO; a tool owner decides on their own tools. (b) Finance partner as `scorekeeper` so they can be given a write
   later. (c) Tool owners may also edit their tool's seat counts. **Default: (a).**
2. **A calendar-basis deadline on a weekend or holiday.** (a) Move it earlier to the previous business day. (b) Keep
   the calendar date. **Default: (a)**, the conservative reading.
3. **Risk window.** (a) 20 business days, inclusive at the boundary (RN-05). (b) Another number. **Default: (a).**
4. **Shelfware thresholds.** (a) `minSeats` 5, unassigned ≥ 2000 bps, inactive ≥ 3000 bps, inclusive; idle cost at
   the average seat price. (b) Other values. **Default: (a).**
5. **Overlap level.** (a) A tool lists one or more capabilities; overlap is per capability, with an exempt flag in the
   taxonomy. (b) One primary capability per tool. **Default: (a).**
6. **Scenario money.** (a) Annual run-rate split into avoidable and locked-in by notice deadline; nothing prorated.
   (b) Prorate to the renewal date. **Default: (a).**
7. **Import commit.** (a) All or nothing: any row error blocks the commit. (b) Commit the valid rows, report the rest.
   **Default: (a).**
8. **Import date formats.** (a) `YYYY-MM-DD` and US `M/D/YYYY`. (b) Also day-first, chosen per file. **Default: (a).**
9. **Decisions.** (a) Bound to one renewal date; the latest wins; earlier ones kept with `supersedes`. (b) One decision
   per tool, overwritten. **Default: (a).**
10. **Template modules.** (a) Remove `billing`; keep `notifications`, `sso`, `apikeys` unwired. (b) Also remove
    `notifications`, making "nothing is sent" structural. **Default: (a).**
11. **`autoRenew: false`.** (a) Same rule as auto-renewing contracts in v1. (b) A separate `expiring` status.
    **Default: (a).**
12. **Holidays.** (a) One org-wide holiday list, as data. (b) No holidays, weekends only. **Default: (a).**
13. **The illustrative values and invented names** (taxonomy, thresholds, window, horizon, holidays, keyword table,
    reference inventory). Changing one that an example uses means re-deriving that example by hand first.
    **Default: as written.**
