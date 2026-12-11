import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';

// Phase 4 exit criterion 2 (PHASE-4-PLAN step 4.5): docs/DEMO.md end to end on the seeded data, signed in through
// /demo. Every figure is one `npm run stack:demo-numbers` prints. Seeded as a child process, as demo.spec.ts does (F-08).
// Decisions are append-only, so on a database this spec has already run against, Mail is already decided; the spec
// asserts what holds on every run (the trail grows by one and Mail ends decided). The before-state ("1 at risk") is
// checked by tests/integration/stack-seed.test.ts and e2e/stack-flow.spec.ts on the same inventory and date.

const IM: string = JSON.parse(readFileSync('fixtures/golden/import.json', 'utf8')).file;

test.beforeAll(() => {
  // The seed is idempotent. demo.spec.ts and security-pages.spec.ts seed the same demo org; with more than one worker
  // two seeds can race on Org_slug_key (NEXT.md, 2026-12-08), so one retry.
  try { execSync('npm run seed:stack:test', { stdio: 'pipe' }); } catch { execSync('npm run seed:stack:test', { stdio: 'pipe' }); }
});

async function demoSignIn(page: Page, email: string) {
  await page.goto('/demo');
  await page.getByRole('button', { name: email }).click();
  await expect(page.getByRole('heading', { name: 'Your orgs' })).toBeVisible();
  await page.getByRole('link', { name: 'Acme Studio' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Stack dashboard' })).toBeVisible();
  await expect(page.getByText('Viewing as of 2027-03-01 (pinned in configuration)')).toBeVisible();
}

const tile = (page: Page, name: string) => page.locator(`[data-count="${name}"]`);
const tabs = (page: Page) => page.getByRole('navigation', { name: 'Stack' });

test('the demo script on the seeded Acme Studio inventory', async ({ page }) => {
  // 1. The dashboard, as the ops lead.
  await demoSignIn(page, 'admin@acme.demo.test');
  await expect(tile(page, 'overlap')).toHaveText('3overlapping capabilities · $153,600.00');
  await expect(tile(page, 'shelfware')).toHaveText('3shelfware flags · $36,840.00 idle seats');
  await expect(tile(page, 'orphans')).toHaveText('2orphaned tools');

  // 2. The renewal at risk.
  await tabs(page).getByRole('link', { name: 'Inventory' }).click();
  await expect(page).toHaveURL(/\/stack\/tools$/); // the dashboard links Mail too: wait for the inventory
  await page.getByRole('main').getByRole('link', { name: 'Mail', exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Mail' })).toBeVisible();
  await expect(page.getByRole('definition').filter({ hasText: '2027-03-02' })).toBeVisible();

  // 3. The renewal calendar.
  await tabs(page).getByRole('link', { name: 'Calendar' }).click();
  await expect(page.getByText('Active tools renewing up to 2027-08-28: $93,600.00')).toBeVisible();
  for (const [month, total] of [['2027-04', '$18,000.00'], ['2027-05', '$24,000.00'], ['2027-06', '$51,600.00']]) {
    await expect(page.getByRole('heading', { name: `${month} · ${total}` })).toBeVisible();
  }

  // 4. A consolidation scenario.
  await tabs(page).getByRole('link', { name: 'Scenario' }).click();
  await page.getByRole('checkbox', { name: 'Mail', exact: true }).check();
  await page.getByRole('button', { name: 'Run scenario' }).click();
  await expect(page).toHaveURL(/remove=sendquill$/);
  const out = (name: string) => page.locator(`[data-out="${name}"]`);
  await expect(out('runRate')).toHaveText('$18,000.00');
  await expect(out('avoidable')).toHaveText('$18,000.00');
  await expect(out('lockedIn')).toHaveText('$0.00');
  await expect(out('broken')).toHaveText('Forms → Mail (list sign-ups)');
  await expect(out('overlapsAfter').getByRole('listitem')).toHaveCount(2);

  // 5. A messy import: previewed, refused, nothing written.
  await tabs(page).getByRole('link', { name: 'Import' }).click();
  await page.getByLabel('Or paste CSV text').fill(IM);
  await page.getByRole('button', { name: 'Preview' }).click();
  await expect(page.getByText('9 data rows · 9 with errors · 3 warnings · 0 would be added')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Commit import' })).toBeDisabled();

  // 6. The configuration.
  await tabs(page).getByRole('link', { name: 'Configuration' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Configuration' })).toBeVisible();

  // 7. The tool owner decides.
  await demoSignIn(page, 'member@acme.demo.test');
  await expect(tabs(page).getByRole('link', { name: 'Import' })).toHaveCount(0);
  await tabs(page).getByRole('link', { name: 'Inventory' }).click();
  await expect(page).toHaveURL(/\/stack\/tools$/); // the dashboard links Mail too: wait for the inventory
  await page.getByRole('main').getByRole('link', { name: 'Mail', exact: true }).click();
  const rows = page.getByRole('table').filter({ hasText: 'Newest first' }).locator('tbody tr');
  const before = await rows.count();
  await page.getByRole('radio', { name: 'renegotiate' }).check();
  await page.getByLabel(/^Reason/).fill('Ask for 15 fewer seats at renewal');
  await page.getByRole('button', { name: 'Record decision' }).click();
  await expect(page.locator('p.stk-head [data-status]')).toHaveAttribute('data-status', 'decided');
  await expect(rows).toHaveCount(before + 1);
  await expect(rows.first()).toContainText('renegotiate');
  await expect(rows.first()).toContainText('Ben Okafor (member)');
  await tabs(page).getByRole('link', { name: 'Dashboard' }).click();
  await expect(tile(page, 'renewal')).toHaveText('0renewals at risk or missed');
});
